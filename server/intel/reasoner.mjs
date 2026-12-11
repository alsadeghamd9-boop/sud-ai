/**
 * Reasoning Engine 2.0 — interpret → plan → tools → analyze → gap-fill → evidence → answer.
 * Sem BYOK: plano local + execução multi-round. Com BYOK: plano LLM JSON; fallback local.
 * BYOK nunca obrigatório para CRM.
 */
import { callBYOK, resolveConsultAiConfig, formatFriendlyAiError } from '../ai.mjs';
import { listToolDefs, runTool, TOOL_DEFS, getToolDef } from './tool-registry.mjs';
import { rankToolsByQuery } from './embeddings-local.mjs';
import {
  groundContext,
  followUpSlots,
  buildInvestigationFocus,
} from './session-context.mjs';
import { mentionedAgents, agentRoster, kindLabel } from './ops-intel.mjs';
import { resolveComparePeriods } from './periods.mjs';
import { NO, stallAr, stageAr, phaseAr, toolAr } from './ui-ar.mjs';
import { sdg } from '../money.mjs';

const PRIORITY_LABELS = { alta: 'عالية', media: 'متوسطة', baixa: 'منخفضة' };

const BUDGET = {
  maxRounds: 3,
  maxStepsPerRound: 8,
  maxToolCalls: 14,
  timeoutMs: 28000,
};

function lines(...parts) {
  return parts.filter((p) => p != null && String(p).trim() !== '').join('\n');
}

function fold(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function extractNameHint(question) {
  const l = fold(question);
  const m =
    l.match(
      /(?:como (?:ta|tá|esta|está|anda|vai)|ficha|jornada|investigue|investigar|sobre|e a|e o|cad[eê]|status d[aeo]|situacao d[aeo]|situação d[aeo])\s+(?:a |o |as |os |da |do )?(.+)$/
    ) ||
    l.match(/^(?:quem e|quem é)\s+(?:a |o )?(.+)$/) ||
    l.match(/\b([A-ZÁÉÍÓÚÂÊÔÃÕ][\wÁÉÍÓÚÂÊÔÃÕáéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕ][\wÁÉÍÓÚÂÊÔÃÕáéíóúâêôãõç]+){0,3})\b/);
  if (!m?.[1]) return '';
  return String(m[1])
    .replace(/[?!.]+$/g, '')
    .replace(/^(?:a |o |as |os |da |do |de )+/i, '')
    .trim();
}

function extractDays(question, fallback = 5) {
  const l = fold(question);
  const m = l.match(/\b(\d+)\s*dias?\b/);
  if (m) return Number(m[1]);
  const words = {
    um: 1,
    dois: 2,
    tres: 3,
    três: 3,
    quatro: 4,
    cinco: 5,
    seis: 6,
    sete: 7,
    oito: 8,
    nove: 9,
    dez: 10,
    quinze: 15,
    trinta: 30,
  };
  for (const [w, n] of Object.entries(words)) {
    if (new RegExp(`\\b${w}\\s*dias?\\b`).test(l)) return n;
  }
  return fallback;
}

function extractSourceHint(question) {
  const l = fold(question);
  if (/\b(instagram|insta|\big\b)\b/.test(l)) return 'instagram';
  if (/\b(facebook|meta|fb)\b/.test(l)) return 'facebook';
  if (/\b(google|ads|gclid)\b/.test(l)) return 'google';
  if (/\b(whatsapp|zap)\b/.test(l) && /\b(origem|vieram|veio|campanha)\b/.test(l)) return 'whatsapp';
  return '';
}

function extractAgentHint(question) {
  const m = String(question).match(
    /\b(?:pela|pelo|com (?:a |o )?|atendid[oa]s? (?:pela|pelo|por)|desempenho d[aeo]|msgs? d[aeo]|mensagens? d[aeo]|agente\s+)\s*([A-ZÁÉÍÓÚÂÊÔÃÕ][\wÁÉÍÓÚÂÊÔÃÕáéíóúâêôãõç]+)/i
  );
  if (m?.[1]) return String(m[1]).trim();
  const known = String(question).match(/\b(Lia|Clara)\b/);
  return known?.[1] || '';
}

/** Par agente × contato ("Lia com a Mariana", "Lia × Mariana"). */
function extractAgentContactPair(question) {
  const raw = String(question || '');
  const m =
    raw.match(
      /\b([A-ZÁÉÍÓÚÂÊÔÃÕ][\wÁÉÍÓÚÂÊÔÃÕáéíóúâêôãõç]+)\s*(?:×|x|\bcom\b|\be\b|\bvs\b|\bversus\b)\s*(?:a |o )?([A-ZÁÉÍÓÚÂÊÔÃÕ][\wÁÉÍÓÚÂÊÔÃÕáéíóúâêôãõç]+)/i
    ) ||
    raw.match(
      /\bo que a\s+([A-ZÁÉÍÓÚÂÊÔÃÕ][\wÁÉÍÓÚÂÊÔÃÕáéíóúâêôãõç]+)\s+(?:já\s+)?(?:falou|disse|mandou).{0,20}?\b(?:com|pra|para)\s+(?:a |o )?([A-ZÁÉÍÓÚÂÊÔÃÕ][\wÁÉÍÓÚÂÊÔÃÕáéíóúâêôãõç]+)/i
    );
  if (!m) return null;
  return { agent: m[1], contact: m[2] };
}

export function isCrmish(question) {
  const l = fold(question);
  return (
    /\b(lead|leads|cliente|clientes|funil|pipeline|campanha|campanhas|utm|pedido|conversa|whatsapp|inbox|agente|atencao|atenção|obje[cç]|abandon|negoci|fernanda|mariana|contato|crm|oportun|vendas?|proposta|instagram|analise|análise|operacao|operação|aprend|agenda|reuni|compromisso|tracking|rastre|deal|origem|recuper|perdendo|convert|jornada|investig|plano de acao|plano de ação|dinheiro|roas|cpa|cpl|cpc|trafego|tráfego|anuncio|anúncio|palavra-chave|palavras-chave|relatorio|relatório|atribuicao|atribuição|coorte|orcamento|orçamento|divergencia|divergência|vazamento|desperdicio|desperdício|google ads|meta ads)\b/.test(
      l
    ) || /como (ta|tá|esta|está)/.test(l)
  );
}

function isAutonomousOps(l) {
  return (
    /\binvestig\w*\s+(minha\s+)?(opera|comercial|crm)/.test(l) ||
    /\bonde (estou|to|tô) perdendo/.test(l) ||
    /\bpor que .{0,40}nao (estao|estão) convert/.test(l) ||
    /\boportunidades?\s+(posso\s+)?recuper/.test(l) ||
    /\banalise?\s+meus\s+agentes/.test(l) ||
    /\bplano de acao\b|\bplano de ação\b/.test(l) ||
    /\bdescubra onde\b|\braio-?x da opera/.test(l) ||
    /\binvestigue minha opera/.test(l)
  );
}

/** Pergunta específica demais para dump genérico de funil. */
function isSpecificCrmQuestion(l, goals) {
  return (
    goals.some((g) =>
      [
        'meetings',
        'tracking',
        'utm_contact',
        'agent_messages',
        'period_compare',
        'campaign_agent_orders',
        'followup_focus',
        'origin_funnel',
        'without_purchase',
        'ops_autonomous',
        'agent_intel',
        'compare_agents',
        'journey',
        'recovery',
        'purchase_intent',
      ].includes(g)
    ) ||
    /\b(utm|utms|tracking|agenda|reuni|compromisso|lia|origem d|deal|jornada|recuper)\b/.test(l)
  );
}

function isExternalLookup(question) {
  const l = fold(question);
  const digits = String(question).replace(/\D/g, '');
  if (digits.length === 14 || digits.length === 8) return true;
  if (/\b(cnpj|cep|dominio|domínio|processo|datajud|cotacao|cotação|dolar|dólar)\b/.test(l)) return true;
  if (/\b[a-z0-9-]+\.(com|com\.br|io|net|org)\b/.test(l)) return true;
  return false;
}

/** Interpretação semântica local (LLM opcional no plan). */
export function interpret(question, context = null) {
  const l = fold(question);
  const candidatePair = extractAgentContactPair(question);
  const pair = candidatePair && mentionedAgents(candidatePair.agent).length ? candidatePair : null;
  const focusId =
    context?.entities?.contactId ||
    context?.matches?.[0]?.id ||
    context?.investigationFocus?.contactId ||
    null;
  const focusName =
    context?.entities?.name ||
    context?.matches?.[0]?.name ||
    context?.investigationFocus?.focusName ||
    '';
  let nameHint =
    extractNameHint(question) ||
    (context?.followUp ? focusName : '') ||
    '';
  // Em follow-up de métrica, não tratar "deal value" como nome
  if (context?.followUp && /\b(deal|origem|utm|valor|stage)\b/.test(l)) {
    nameHint = focusName;
  }
  const source = extractSourceHint(question) || context?.investigationFocus?.filters?.source || '';
  let agent = extractAgentHint(question) || pair?.agent || context?.investigationFocus?.agentHint || '';
  const contactFromPair = pair?.contact || '';
  if (contactFromPair) nameHint = contactFromPair;
  const days = extractDays(question, /\bparad|sem resposta|esquec/.test(l) ? 5 : 7);
  const periods = resolveComparePeriods(question);

  const named = mentionedAgents(question);
  if (named.length===1) agent=named[0].name;
  const prior = context?.investigationFocus;
  const agentFollow = context?.followUp && prior?.agentIds?.length && !named.length &&
    /\b(delas?|deles?|essas?|esses?|isso|plano|conversas?|oportunidades?|instrucoes|periodo|ontem|semana|mes)\b/.test(l);
  const team = /\bagentes?\b/.test(l) && /analis|compar|melhor|instruc|perd|oportun|atend|objec|comport/.test(l) && !/campanh/.test(l);
  const namedReview = named.length && /compar|diferent|instruc|comport|entend|melhor|desempenho|oportun|repet|qualidade|objec|analise/.test(l) && !/campanh/.test(l);
  if (namedReview && named.length===1 && /compar|diferent|versus|\bvs\b/.test(l) && pair && !mentionedAgents(pair.contact).length && !/mes|semana|dia|ontem/.test(pair.contact)) {
    return {question,goals:['compare_agents'],requiredSlots:[],unresolved:pair.contact};
  }
  if (namedReview || team || agentFollow) {
    const agentIds = named.length ? named.map(a=>a.id) : agentFollow ? prior.agentIds : agentRoster().map(a=>a.id);
    const window = periods?.current || (/\bontem\b/.test(l) ? resolveComparePeriods('hoje vs ontem').previous : /\bhoje\b/.test(l) ? resolveComparePeriods('hoje vs ontem').current : agentFollow ? prior.window : null);
    const tool = agentIds.length === 1 ? 'agent_intel' : 'compare_agents';
    return {question, agentIds, window, priorWindow:periods && /antes.+depois|anterior|passad|ontem.*hoje|hoje.*ontem/.test(l)?periods.previous:null, goals:[tool], requiredSlots:[tool], specific:true, agent:agentIds[0]};
  }
  const commercialSignal = /intencao|sinais? de compra|quer(?:em)? (?:comprar|fechar)|demonstrar\w* interesse/.test(l);
  const mismatch = /(?:status|stage|estagio|cadastro).*(?:difer|contrad|comport)|(?:comport|contrad|difer).*(?:status|stage|estagio|cadastro)/.test(l);
  const qualified = /campanh/.test(l) && /qualific|intencao/.test(l);
  if (commercialSignal || mismatch || qualified) {
    const mode = mismatch ? 'mismatch' : qualified ? 'qualified' : /sem (?:retorno|resposta|acompanhamento|continuidade)|nao (?:receb|tiver|foram atend)/.test(l) ? 'unanswered' : 'all';
    return {question,goals:['purchase_intent'],requiredSlots:['purchase_intent_scan'],mode,window:periods?.current};
  }
  const goals = [];
  const requiredSlots = [];

  if (context?.followUp && focusId) {
    goals.push('followup_focus');
    requiredSlots.push('get_client_context');
    for (const s of followUpSlots(question, context.investigationFocus || { contactId: focusId })) {
      if (s === 'origin' || s === 'deal_value' || s === 'stage' || s === 'client_status') {
        requiredSlots.push('get_client_context');
      }
      if (s === 'messages') requiredSlots.push('agent_contact_messages');
      if (s === 'compare_entity') requiredSlots.push('resolve_entity');
    }
  }

  if (/\b(agenda|reuni\w*|compromisso|marcar reun\w*)/.test(l)) {
    goals.push('meetings');
    requiredSlots.push('list_meetings');
  }
  if (/\b(tracking|rastre|zf[_-]?click|utm click|cliques? de rastre)/.test(l)) {
    goals.push('tracking');
    requiredSlots.push('tracking_stats');
  }
  if (
    /\butms?\b/.test(l) &&
    (nameHint || focusName || /\b(fernanda|mariana|contato|lead|cliente)\b/.test(l))
  ) {
    goals.push('utm_contact');
    requiredSlots.push('search_contacts', 'get_client_context');
  }
  // "UTMs da X" / "origem da X" — extrai nome após da/do
  if (!nameHint && /\b(?:utm|origem|ficha|deal)\w*\s+d[aeo]\s+(.+)$/i.test(question)) {
    const nm = question.match(/\b(?:utm|origem|ficha|deal)\w*\s+d[aeo]\s+(.+)$/i)?.[1];
    if (nm) {
      nameHint = String(nm).replace(/[?!.]+$/g, '').trim();
      if (!goals.includes('utm_contact') && /\butm|origem/.test(l)) {
        goals.push('utm_contact');
        requiredSlots.push('search_contacts', 'get_client_context');
      }
      if (!goals.includes('client_status') && /\bficha|deal/.test(l)) {
        goals.push('client_status');
        requiredSlots.push('get_client_context');
      }
    }
  }
  if (pair || (agent && nameHint && agent.toLowerCase() !== fold(nameHint).split(/\s+/)[0])) {
    if (/\b(falou|disse|mensagem|atend|compar|desempenho|com a|com o|×|vs)\b/.test(l) || pair) {
      goals.push('agent_messages');
      requiredSlots.push('resolve_entity', 'agent_contact_messages');
    }
  }
  if (agent && /\b(desempenho|performance|converteu|atendeu)\b/.test(l)) {
    goals.push('agent_perf');
    requiredSlots.push('agent_performance');
  }
  if (periods && !isAutonomousOps(l)) {
    goals.push('period_compare');
    requiredSlots.push('compare_periods');
  }
  if (
    /\bcampanha/.test(l) &&
    /\b(agente|pedido|lia|cruz)/.test(l)
  ) {
    goals.push('campaign_agent_orders');
    requiredSlots.push('campaign_agent_orders');
  }

  if (isAutonomousOps(l) || /\b(leads?|clientes?)\b.*nao conver|perdendo vendas|problemas? comercia|receita.*explor|investig.*campanh/.test(l)) {
    goals.push('ops_autonomous');
    requiredSlots.push('investigate_operation');
  }
  if (/\b(recuper|reativar|follow-?up hoje|oportunidades posso)\b/.test(l)) {
    goals.push('recovery');
    requiredSlots.push('recovery_opportunities');
  }
  if (/\b(intencao|intenção|quer(em)? comprar|sinais? de compra)\b/.test(l)) {
    goals.push('purchase_intent');
    requiredSlots.push('purchase_intent_scan');
  }
  if (/\bjornada\b|\btrajetoria\b|\btrajetória\b|\bhistorico (completo|do lead|do contato)\b|\bhistórico (completo|do lead|do contato)\b/.test(l)) {
    goals.push('journey');
    requiredSlots.push('contact_journey');
  }
  if (/\b(analise|análise|audite|desempenho|melhorar).{0,40}\bagente/.test(l) || /\bo que (a |o )?\w+ faz diferente/.test(l)) {
    if (pair) {
      goals.push('compare_agents');
      requiredSlots.push('compare_agents', 'resolve_entity');
    } else if (agent) {
      goals.push('agent_intel');
      requiredSlots.push('agent_intel');
    }
  }
  if (pair && /\b(diferente|compar|vs|versus|×)\b/.test(l)) {
    goals.push('compare_agents');
    requiredSlots.push('compare_agents');
  }

  if (/\b(situacao|situação|como (ta|tá|esta|está)|ficha|jornada)\b/.test(l) && (nameHint || focusId)) {
    goals.push('client_status');
    requiredSlots.push('get_client_context');
  }
  if (source || (/\b(vieram|origem|campanha)\b/.test(l) && !goals.includes('utm_contact'))) {
    goals.push('origin_funnel');
    requiredSlots.push('crm_origin_funnel');
  }
  if (/\b(proposta|orcamento|orçamento)\b/.test(l) && /\b(nao|não|sem|responder|resposta)\b/.test(l)) {
    goals.push('proposals_no_reply');
    requiredSlots.push('proposals_no_reply');
  }
  if (/\b(campanha|utm)\b/.test(l) && /\b(venda|comprou|melhor|mais|gerou)\b/.test(l)) {
    goals.push('campaign_sales');
    requiredSlots.push('campaign_stats');
  }
  if (/\bobjec/.test(l)) {
    goals.push('objections');
    requiredSlots.push('objection_stats');
  }
  if (/\b(parad|sem resposta|cinco dias|5 dias|\d+\s*dias)\b/.test(l) && !periods) {
    goals.push('stale');
    requiredSlots.push('stale_leads');
  }
  if (/\b(tempo de resposta|resposta.*(convers|fech)|relacao|relação)\b/.test(l)) {
    goals.push('response_conversion');
    requiredSlots.push('response_vs_conversion');
  }
  if (/\b(oportun|perdendo|deixando passar)\b/.test(l)) {
    goals.push('opportunities');
    requiredSlots.push('open_opportunities');
  }
  if (/\b(aprend|ultimas conversas|últimas conversas|padrao|padrão)\b/.test(l)) {
    goals.push('learnings');
    requiredSlots.push('conversation_learnings');
  }
  if (
    /\b(analise completa|análise completa|analiza|opera[cç][aã]o|diagnost|visão 360|visao 360)\b/.test(l)
  ) {
    if (periods) return {question,periods,goals:['ops_autonomous'],requiredSlots:['investigate_operation']};
    goals.push('full_ops');
    requiredSlots.push('operation_diagnosis');
  }
  if (/\b(nao compr|não compr|ainda nao|ainda não)\b/.test(l)) {
    goals.push('without_purchase');
    requiredSlots.push('crm_origin_funnel');
  }
  if (!goals.length && isCrmish(question)) {
    goals.push('crm_explore');
    requiredSlots.push('ops_snapshot');
  }
  if (isExternalLookup(question)) {
    goals.push('external_api');
    requiredSlots.push('list_public_apis');
  }

  const needsClarification =
    Boolean(context?.followUp) &&
    !focusId &&
    /\b(dela|dele|deles|deal|origem)\b/.test(l);

  return {
    question,
    nameHint,
    source,
    agent,
    contactFromPair,
    days,
    goals,
    requiredSlots: [...new Set(requiredSlots)],
    periods,
    needsClarification,
    followUpRef: Boolean(context?.followUp || context?.entities || context?.matches?.length),
    focusId,
    focusName,
    entities: context?.entities || null,
    specific: false,
  };
}

function pushUnique(steps, step) {
  if (!step?.tool) return;
  if (steps.some((s) => s.tool === step.tool && JSON.stringify(s.args) === JSON.stringify(step.args || {}))) {
    return;
  }
  if (steps.filter((s) => s.tool === step.tool).length >= 2) return;
  steps.push({ tool: step.tool, args: step.args || {} });
}

function pairSafe(question) {
  const p = extractAgentContactPair(question);
  return { a: p?.agent || '', b: p?.contact || '' };
}

function argsForTool(tool, i, question, context, round = 1) {
  const nameHint = i.nameHint;
  const focusId = i.focusId || context?.entities?.contactId || context?.matches?.[0]?.id;
  switch (tool) {
    case 'hybrid_retrieve':
      return { q: question, limit: 8 };
    case 'get_client_context':
      return focusId ? { contactId: focusId } : nameHint ? { name: nameHint } : {};
    case 'search_contacts':
      return { q: nameHint || question, limit: 5 };
    case 'list_meetings':
      return { contactId: focusId || null, contactName: nameHint || '', limit: 30 };
    case 'tracking_stats':
      return { contactId: focusId || null, limit: 30 };
    case 'resolve_entity':
      return { name: i.agent || nameHint || '' };
    case 'agent_contact_messages':
      return {
        agent: i.agent || '',
        contactName: i.contactFromPair || nameHint || '',
        contactId: focusId || '',
        limit: 20,
      };
    case 'agent_performance':
      return { agent: i.agent || nameHint || '', limit: 20 };
    case 'compare_periods':
      return { question };
    case 'campaign_agent_orders':
      return { agent: i.agent || '', limit: 20 };
    case 'investigate_operation':
      return { question, periods:i.periods };
    case 'recovery_opportunities':
      return { days: i.days || 5, limit: 15 };
    case 'purchase_intent_scan':
      return { limit: 80, mode:i.mode, window:i.window };
    case 'contact_journey':
      return focusId ? { contactId: focusId } : { name: nameHint || i.focusName || '' };
    case 'agent_intel':
      return { agent:i.agentIds?.[0] || i.agent || nameHint, window:i.window, priorWindow:i.priorWindow };
    case 'compare_agents':
      return {
        agents:i.agentIds, window:i.window, priorWindow:i.priorWindow,
        agentA: i.agent || i.contactFromPair || pairSafe(question).a,
        agentB: pairSafe(question).b || nameHint || '',
      };
    case 'crm_origin_funnel':
      return {
        source: i.source || '',
        agent: i.agent || '',
        withoutPurchase:
          i.goals.includes('without_purchase') ||
          /\bnao compr|não compr|ainda nao|ainda não\b/.test(fold(question)),
        limit: 30,
      };
    case 'stale_leads':
      return { days: i.days, limit: 15 };
    case 'campaign_stats':
      return { limit: 12 };
    case 'top_buyers':
      return { limit: 8 };
    case 'objection_stats':
      return {};
    case 'search_messages':
      return round === 1
        ? { q: i.agent ? i.agent : 'caro OR depois OR pensar OR preço', limit: 12 }
        : { q: question.slice(0, 80), limit: 12 };
    case 'ops_snapshot':
      return {};
    case 'list_public_apis':
      return { q: question, limit: 8 };
    case 'conversation_learnings':
    case 'list_learnings':
      return { q: question, limit: 8 };
    case 'operation_diagnosis':
      return {};
    case 'open_opportunities':
      return { limit: 20 };
    case 'proposals_no_reply':
      return { days: i.days, limit: 20 };
    case 'response_vs_conversion':
      return { sample: 80 };
    case 'graph_neighbors':
      return { q: nameHint || '', limit: 40 };
    default:
      return {};
  }
}

/**
 * Plano magro na 1ª rodada (só slots obrigatórios).
 * round>=2 preenche lacunas sem dump genérico.
 */
export function planLocal(question, context, interp = null, { round = 1, missingSlots = [] } = {}) {
  const i = interp || interpret(question, context);
  const l = fold(question);
  const steps = [];
  i.specific = isSpecificCrmQuestion(l, i.goals);

  const report = question.match(/\brelat[oó]rio (imp_[a-z0-9]+)\b/i);
  if (report) {
    i.requiredSlots = ['imported_report_search'];
    i.specific = true;
    return [{tool:'imported_report_search',args:{reportId:report[1]}}];
  }
  const focus = question.match(/\bcampanha (cmp_[a-z0-9]+)\b/i);
  if (focus && /investigue|investigar|explicar|explique|vazamento/i.test(question)) {
    const campaignId = focus[1];
    const model = question.match(/modelo (first_touch|last_touch|last_paid|last_non_direct|linear|time_decay|assisted|manual)\b/i)?.[1];
    const windowDays = Number(question.match(/(\d+) dias/i)?.[1]) || 30;
    i.requiredSlots = ['get_campaign_context'];
    i.specific = true;
    return [{tool:'get_campaign_context', args:{campaignId, model, windowDays}},
      {tool:'revenue_leakage', args:{campaignId}}];
  }

  const slotList =
    round === 1
      ? i.requiredSlots || []
      : missingSlots.length
        ? missingSlots
        : i.requiredSlots || [];

  for (const tool of slotList) {
    pushUnique(steps, { tool, args: argsForTool(tool, i, question, context, round) });
  }

  // 1ª rodada: no máximo hybrid leve se não for específico demais
  if (round === 1 && !i.specific && !steps.some((s) => s.tool === 'hybrid_retrieve')) {
    pushUnique(steps, { tool: 'hybrid_retrieve', args: { q: question, limit: 8 } });
  }

  if (round === 1 && i.goals.includes('full_ops')) {
    pushUnique(steps, { tool: 'operation_diagnosis', args: {} });
  }

  if (round === 1 && i.goals.includes('client_status') && !slotList.includes('get_client_context')) {
    const focusId = i.focusId;
    if (focusId) pushUnique(steps, { tool: 'get_client_context', args: { contactId: focusId } });
    else if (i.nameHint) {
      pushUnique(steps, { tool: 'search_contacts', args: { q: i.nameHint, limit: 5 } });
      pushUnique(steps, { tool: 'get_client_context', args: { name: i.nameHint } });
    }
  }

  if (round === 1 && (i.goals.includes('origin_funnel') || i.goals.includes('without_purchase'))) {
    pushUnique(steps, {
      tool: 'crm_origin_funnel',
      args: argsForTool('crm_origin_funnel', i, question, context, round),
    });
  }

  if (round === 1 && i.goals.includes('campaign_sales')) {
    pushUnique(steps, { tool: 'campaign_stats', args: { limit: 12 } });
    pushUnique(steps, { tool: 'search_campaigns', args: {} });
    if (!i.specific) pushUnique(steps, { tool: 'top_buyers', args: { limit: 8 } });
  }

  // Rastreamento 3.0 — Paid Media & Revenue Intelligence planning
  if (round === 1 && /\b(roas|cpa|cpl|trafego|tráfego|campanha|campanhas|google ads|meta ads|anuncio|anúncio|palavra-chave|palavras-chave|relatorio|relatório|atribuicao|atribuição|coorte|orcamento|orçamento|divergencia|divergência|vazamento|desperdicio|desperdício|saude do rastreamento)\b/.test(l)) {
    const campIdMatch = String(question).match(/\b(cmp_[a-z0-9]+)\b/i);
    if (campIdMatch) {
      pushUnique(steps, { tool: 'get_campaign_context', args: { campaignId: campIdMatch[1], model: question.match(/modelo (first_touch|last_touch|last_paid|last_non_direct|linear|time_decay|assisted|manual)\b/i)?.[1], windowDays: Number(question.match(/(\d+) dias/i)?.[1]) || 30 } });
    } else {
      pushUnique(steps, { tool: 'search_campaigns', args: {} });
    }
    if (/\b(vazamento|desperdicio|desperdício|perdendo|sem atendimento|sem acompanhamento)\b/.test(l)) {
      pushUnique(steps, { tool: 'revenue_leakage', args: { campaignId: campIdMatch?.[1] } });
    }
    if (/\b(relatorio|relatório|importad|divergencia|divergência|google informa mais)\b/.test(l)) {
      pushUnique(steps, { tool: 'imported_report_search', args: {} });
      pushUnique(steps, { tool: 'conversion_discrepancies', args: {} });
    }
    if (/\b(palavra-chave|palavras-chave|termo|anuncio|anúncio|criativo)\b/.test(l)) {
      pushUnique(steps, { tool: 'keyword_to_sale', args: { campaignId: campIdMatch?.[1] } });
    }
    if (/\b(primeira origem|ultima origem|última origem|atribuicao|atribuição|multitoque)\b/.test(l)) {
      pushUnique(steps, { tool: 'attribution_model_compare', args: {} });
    }
    if (/\b(coorte|voltam a comprar|recorrent)\b/.test(l)) {
      pushUnique(steps, { tool: 'campaign_cohort_analysis', args: {} });
    }
    if (/\b(orcamento|orçamento|simule|simulacao|simulação|redistribu)\b/.test(l)) {
      pushUnique(steps, { tool: 'budget_simulation', args: {} });
    }
    if (/\b(saude|saúde|instalacao|instalação|sdk|nao esta rastreando)\b/.test(l)) {
      pushUnique(steps, { tool: 'tracking_health', args: {} });
    }
  }

  // Financeiro 3.0 — Financial Intelligence & AI Cost Control planning
  if (
    round === 1 &&
    /\b(financeir|fluxo de caixa|contas a pagar|contas a receber|receber e .*pagar|pagar e .*receber|despesa|despesas|dre|lucro|margem|contrato|contratos|projeto|projetos|token|tokens|custo.*ia|gastei.*ia|gasto.*ia|inteligencia artificial|modelo.*consum|agente.*gast|custa cada atendimento|consulta.*cust|desperdic.*dinheiro|revisar despesa|previsao|previsão|ritmo|orcamento|orçamento|limite.*ia|contexto.*token)\b/.test(
      l
    )
  ) {
    const daysMatch = Number(String(question).match(/(\d+)\s*dias?/i)?.[1]) || 30;
    if (/\b(token|tokens|ia|inteligencia artificial|modelo|provedor|contexto|consulta.*cust|custa cada atendimento|agente.*gast)\b/.test(l)) {
      pushUnique(steps, { tool: 'ai_usage_summary', args: { days: daysMatch } });
      if (/\b(modelo|provedor)\b/.test(l)) {
        pushUnique(steps, { tool: 'ai_cost_by_model', args: { days: daysMatch } });
        pushUnique(steps, { tool: 'ai_cost_by_provider', args: { days: daysMatch } });
      }
      if (/\b(agente|atendimento|lia|clara|marcos)\b/.test(l)) {
        pushUnique(steps, { tool: 'agent_profitability', args: { days: daysMatch } });
      }
      if (/\b(consulta)\b/.test(l)) {
        pushUnique(steps, { tool: 'consultation_cost_analysis', args: { days: daysMatch } });
      }
      if (/\b(contexto)\b/.test(l)) {
        pushUnique(steps, { tool: 'ai_context_breakdown', args: { days: daysMatch } });
      }
      if (/\b(aumentou|pico|anomalia|desperdic|por que)\b/.test(l)) {
        pushUnique(steps, { tool: 'ai_cost_anomalies', args: { days: daysMatch } });
      }
    }
    if (/\b(contrato|contratos|vencem|renovacao|renovação)\b/.test(l)) {
      pushUnique(steps, { tool: 'contract_financial_status', args: {} });
    }
    if (/\b(receber|pagar|inadimpl|vencid)\b/.test(l)) {
      pushUnique(steps, { tool: 'accounts_receivable', args: {} });
      pushUnique(steps, { tool: 'accounts_payable', args: {} });
    }
    if (/\b(projeto|projetos|centro de custo|menor margem)\b/.test(l)) {
      pushUnique(steps, { tool: 'project_profitability', args: { days: 90 } });
    }
    if (/\b(campanha|google ads|meta ads|adquirir e atender|cliente.*custa)\b/.test(l)) {
      pushUnique(steps, { tool: 'campaign_profitability', args: { days: daysMatch } });
    }
    if (/\b(despesa|despesas|revisar|otimiz|desperdic.*dinheiro)\b/.test(l)) {
      pushUnique(steps, { tool: 'expense_breakdown', args: { days: daysMatch } });
      pushUnique(steps, { tool: 'cost_optimization', args: { days: daysMatch } });
    }
    if (/\b(previsao|previsão|ritmo|final do mes|final do mês)\b/.test(l)) {
      pushUnique(steps, { tool: 'financial_forecast', args: { horizonDays: daysMatch } });
      pushUnique(steps, { tool: 'budget_status', args: {} });
    }
    if (/\b(orcamento|orçamento|limite)\b/.test(l)) {
      pushUnique(steps, { tool: 'budget_status', args: {} });
    }
    if (/\b(financeir|fluxo de caixa|dre|lucro|saldo|resumo)\b/.test(l) || steps.length === 0) {
      pushUnique(steps, { tool: 'financial_snapshot', args: { days: daysMatch } });
    }
  }

  // Catálogo 3.0 — Produtos, Estoque, Composição, Reposição & Fornecedores
  if (
    round === 1 &&
    /\b(mais vendi|vendi hoje|quanto custaram os pedidos|custo dos pedidos|maior margem|baixa rentabilidade|vendem muito|comprar amanha|comprar amanhã|repor|reposicao|reposição|insumos.*acabar|acabar primeiro|estoque atual|consigo produzir|produzir|ficha tecnica|ficha técnica|melhores condicoes|melhores condições|fornecedor|fornecedores|estoque|catalogo|catálogo)\b/.test(
      l
    )
  ) {
    const isToday = /\bhoje\b/.test(l);
    const daysMatch = isToday ? 1 : Number(String(question).match(/(\d+)\s*dias?/i)?.[1]) || 30;
    if (/\b(mais vendi|vendi hoje|quanto custaram os pedidos|custo dos pedidos)\b/.test(l)) {
      pushUnique(steps, { tool: 'catalog_top_sellers', args: { days: daysMatch } });
    }
    if (/\b(maior margem|baixa rentabilidade|vendem muito)\b/.test(l)) {
      pushUnique(steps, { tool: 'catalog_margin_analysis', args: { days: Math.max(daysMatch, 30) } });
    }
    if (/\b(comprar|repor|reposicao|reposição|insumos.*acabar|acabar primeiro|estoque critico|estoque crítico)\b/.test(l)) {
      pushUnique(steps, { tool: 'catalog_restock_forecast', args: { lookbackDays: 14 } });
    }
    if (/\b(produzir|ficha tecnica|ficha técnica|composicao|composição)\b/.test(l)) {
      pushUnique(steps, { tool: 'catalog_production_capacity', args: {} });
    }
    if (/\b(fornecedor|fornecedores|melhores condicoes|melhores condições)\b/.test(l)) {
      pushUnique(steps, { tool: 'catalog_supplier_comparison', args: {} });
    }
    if (steps.length === 0) {
      pushUnique(steps, { tool: 'catalog_search', args: {} });
    }
  }

  if (round === 1 && i.goals.includes('objections')) {
    pushUnique(steps, { tool: 'objection_stats', args: {} });
  }

  if (round === 1 && i.goals.includes('stale')) {
    pushUnique(steps, { tool: 'stale_leads', args: { days: i.days, limit: 15 } });
  }

  if (
    round === 1 &&
    !i.specific &&
    /\b(visao|visão|funil|pipeline|como (estao|estão) (meus )?leads|resumo|snapshot|geral)\b/.test(l)
  ) {
    pushUnique(steps, { tool: 'ops_snapshot', args: {} });
  }

  if (round === 1 && i.goals.includes('crm_explore') && !i.specific && steps.length < 3) {
    pushUnique(steps, { tool: 'ops_snapshot', args: {} });
  }

  // NÃO completar com rank semântico em perguntas específicas (anti-dump)
  if (round === 1 && !i.specific && steps.length < 2) {
    const ranked = rankToolsByQuery(
      question,
      TOOL_DEFS.filter((t) => !t.sensitive && t.name !== 'call_public_api' && t.name !== 'ops_snapshot'),
      3
    );
    for (const t of ranked) {
      pushUnique(steps, { tool: t.name, args: argsForTool(t.name, i, question, context, round) });
    }
  }

  return steps.slice(0, round === 1 ? 5 : BUDGET.maxStepsPerRound);
}

async function planWithLlm(question, context, interp, aiConfig, fetchImpl = fetch) {
  if (!aiConfig || aiConfig.effectiveMode !== 'llm' || !aiConfig.configured) return null;
  const defs = listToolDefs().filter(t => !t.sensitive && !['list_public_apis','call_public_api'].includes(t.name));
  const catalog = defs.map((t) => `- ${t.name}: ${t.description}`).join('\n');
  const sys = `أنت مُخطِّط الاستعلام في sud-ai. أخرج JSON صالحاً فقط:
{"steps":[{"tool":"nome","args":{...}}]}
Tools:
${catalog}
القواعد: استخدم أدوات CRM للعملاء؛ لا تطلب CNPJ إذا كان السؤال عن شخص أو عن CRM؛ بحد أقصى 6 خطوات؛ وسائط قصيرة؛ استخدم crm_origin_funnel / proposals_no_reply / objection_stats / operation_diagnosis / finance_summary / catalog_overview عند الحاجة.`;
  const res = await callBYOK({
    system: sys,
    messages: [
      {
        role: 'user',
        content: lines(
          `السؤال: ${question}`,
          `الأهداف: ${(interp?.goals || []).join(', ')}`,
          interp?.nameHint ? `الاسم: ${interp.nameHint}` : null,
          interp?.source ? `المصدر: ${interp.source}` : null,
          context?.entities ? `التركيز: ${JSON.stringify(context.entities).slice(0, 300)}` : null
        ),
      },
    ],
    maxTokens: 450,
    temperature: 0.1,
    signal: AbortSignal.timeout(8000),
    fetchImpl,
    providerOverride: aiConfig.provider,
    modelOverride: aiConfig.model,
    apiKeyOverride: aiConfig.apiKey,
    baseUrlOverride: aiConfig.baseUrl,
    telemetry: {
      module: 'consult',
      feature: 'investigation_planning',
      investigationId: context?.investigationId || null,
      contextParts: {
        system: sys,
        investigation: question,
        memory: context?.entities ? JSON.stringify(context.entities).slice(0, 300) : '',
      },
    },
  });
  if (!res.ok || !res.text) return null;
  try {
    const raw = res.text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.steps)) return null;
    return parsed.steps
      .filter((s) => s && defs.some((d) => d.name === s.tool))
      .slice(0, 6)
      .map((s) => ({ tool: s.tool, args: s.args || {} }));
  } catch {
    return null;
  }
}

async function synthesizeWithLlm(question, baseOut, traces, context, aiConfig, meta, fetchImpl = fetch) {
  if (!aiConfig || aiConfig.effectiveMode !== 'llm' || !aiConfig.configured) {
    return {
      out: baseOut,
      aiEngine: {
        mode: 'local',
        provider: null,
        providerName: 'الوضع المحلي',
        model: null,
        usedLlm: false,
      },
    };
  }

  const traceDigest = (traces || [])
    .slice(0, 10)
    .map((t) => {
      const payload = t.ok ? JSON.stringify(t.data ?? {}).slice(0, 650) : `خطأ: ${t.error || 'فشل'}`;
      return `[${t.tool}] (${t.ok ? 'نجح' : 'فشل'}): ${payload}`;
    })
    .join('\n');

  const sys = [
    'أنت مساعد الاستعلام في sud-ai — مساعد تشغيلي متصل مباشرة بـ CRM والمالية والتتبع والكتالوج والمواعيد وواجهات API العامة.',
    'قواعد لا تُخالَف:',
    '1. اكتب الجواب بلغة رسالة الشخص نفسه: العربية للعربية، والإنجليزية للإنجليزية، وهكذا. إذا كانت الرسالة قصيرة أو غامضة أو لم تتضح لغتها، استخدم العربية. لا تستخدم البرتغالية إلا إذا كتب الشخص بالبرتغالية. لا تستخدم عبارات أو تحيات أو شخصيات بالبرتغالية.',
    '2. استخدم فقط الحقائق والأرقام والأسماء والنتائج الموجودة في أدلة الأدوات أدناه.',
    '3. لا تختلق أرقاماً أو جهات اتصال أو مبيعات أو روابط أو أرصدة أو ردوداً من تكاملات فشلت أو لم تُستعلم.',
    '4. إذا فشلت أداة أو واجهة API أو نقصت بيانات، فاذكر الحد بوضوح.',
    '5. إذا وجدت خطوة عملية مبنية على بيانات حقيقية، فبيّن الخطوة التالية باختصار.',
    '6. احتفظ باسم sud-ai والكلمات المعروفة (WhatsApp, API, CRM, PDF) كما هي.',
  ].join('\n');

  const userPrompt = lines(
    `سؤال المشغّل: ${question}`,
    '',
    'ملخص محلي حتمي (مرجع أمين):',
    String(baseOut.answer || '').slice(0, 1800),
    '',
    'أدلة جُمعت من أدوات sud-ai:',
    traceDigest || '(لم تعِد أي أداة بيانات إضافية)'
  );

  const res = await callBYOK({
    system: sys,
    messages: [{ role: 'user', content: userPrompt }],
    maxTokens: 700,
    temperature: 0.25,
    signal: AbortSignal.timeout(16000),
    fetchImpl,
    providerOverride: aiConfig.provider,
    modelOverride: aiConfig.model,
    apiKeyOverride: aiConfig.apiKey,
    baseUrlOverride: aiConfig.baseUrl,
    telemetry: {
      module: 'consult',
      feature: 'investigation_synthesis',
      contactId: context?.entities?.contactId || null,
      investigationId: context?.investigationId || null,
      toolsUsed: meta?.investigation?.toolsUsed || [],
      roundsCount: meta?.rounds || 1,
      contextParts: {
        system: sys,
        tools: traceDigest,
        user: question,
      },
    },
  });

  if (!res.ok || !res.text?.trim()) {
    return {
      out: baseOut,
      aiEngine: {
        mode: 'llm',
        provider: aiConfig.provider,
        providerName: aiConfig.providerName,
        model: aiConfig.model,
        usedLlm: false,
        fallbackReason: formatFriendlyAiError(res.error || (res.budgetBlocked ? res.error : ''), aiConfig.provider, aiConfig.model),
      },
    };
  }

  return {
    out: {
      ...baseOut,
      answer: res.text.trim(),
      sources: [
        ...(baseOut.sources || []),
        { name: `${aiConfig.providerName} · ${aiConfig.model}`, note: 'تلخيص على الأدلة' },
      ],
    },
    aiEngine: {
      mode: 'llm',
      provider: aiConfig.provider,
      providerName: aiConfig.providerName,
      model: aiConfig.model,
      usedLlm: true,
      usage: res.usage || null,
      costBrl: res.telemetry?.costBrl ?? null,
    },
  };
}

function analyzeGaps(interp, traces, question, context) {
  const gaps = [];
  const ok = (name) => traces.some((t) => t.tool === name && t.ok);

  for (const slot of interp.requiredSlots || []) {
    if (!ok(slot)) {
      gaps.push({
        reason: `حقل مطلوب: ${slot}`,
        tool: slot,
        args: argsForTool(slot, interp, question, context, 2),
      });
    }
  }

  const resolved = traces.find((t) => t.tool === 'resolve_entity' && t.ok);
  if (resolved?.data?.kind === 'agent' && !ok('agent_contact_messages') && !ok('agent_performance')) {
    const ag = resolved.data.agents?.[0]?.name || interp.agent;
    gaps.push({
      reason: 'تم تحديد الوكيل — البحث في الرسائل/الأداء',
      tool: interp.contactFromPair || interp.nameHint ? 'agent_contact_messages' : 'agent_performance',
      args: {
        agent: ag,
        contactName: interp.contactFromPair || interp.nameHint || '',
        limit: 20,
      },
    });
  }
  if (resolved?.data?.kind === 'contact' && !ok('get_client_context')) {
    const id = resolved.data.contacts?.[0]?.id;
    if (id) {
      gaps.push({
        reason: 'الاسم جهة اتصال — فتح الملف',
        tool: 'get_client_context',
        args: { contactId: id },
      });
    }
  }
  if (
    resolved?.data?.kind === 'ambiguous' &&
    /\b(falou|atend|mensagem|agente)\b/.test(fold(question)) &&
    !ok('agent_contact_messages')
  ) {
    gaps.push({
      reason: 'غامض — إعطاء الأولوية للوكيل في الخدمة',
      tool: 'agent_contact_messages',
      args: {
        agent: resolved.data.agents?.[0]?.name || interp.agent,
        contactName: interp.contactFromPair || interp.nameHint || '',
      },
    });
  }

  const search = traces.find((t) => t.tool === 'search_contacts' && t.ok && t.data?.contacts?.[0]);
  if (search && !ok('get_client_context')) {
    gaps.push({
      reason: 'إثراء جهة الاتصال الموجودة',
      tool: 'get_client_context',
      args: { contactId: search.data.contacts[0].id },
    });
  }

  if (interp.goals.includes('campaign_agent_orders') && !ok('campaign_agent_orders')) {
    gaps.push({
      reason: 'تقاطع الحملات × الوكيل × الطلبات',
      tool: 'campaign_agent_orders',
      args: { agent: interp.agent || '', limit: 20 },
    });
  }

  const seen = new Set();
  return gaps.filter((g) => {
    if (seen.has(g.tool)) return false;
    seen.add(g.tool);
    return true;
  });
}

function buildEvidence(traces) {
  const found = [];
  const calculated = [];
  const inferred = [];
  const hypotheses = [];
  const missing = [];

  for (const t of traces) {
    if (!t.ok) {
      missing.push(`${t.tool}: ${t.error || 'فشل'}`);
      continue;
    }
    const d = t.data || {};
    if (t.tool === 'get_client_context' && d.client?.contact) {
      found.push(`جهة الاتصال ${d.client.contact.name} · المرحلة ${stageAr(d.client.contact.stage)}`);
    }
    if (t.tool === 'search_contacts') found.push(`${d.count || 0} جهة اتصال في البحث`);
    if (t.tool === 'ops_snapshot') {
      found.push(`${d.totalContacts} جهة اتصال · ${d.orderCount} طلب`);
      calculated.push(`إيراد الطلبات ${sdg(d.orderSum, 0)}`);
    }
    if (t.tool === 'stale_leads') found.push(`${(d.leads || []).length} عميل محتمل متوقف (${d.days} يومًا)`);
    if (t.tool === 'campaign_stats') found.push(`${(d.campaigns || []).length} حملة مجمّعة`);
    if (t.tool === 'crm_origin_funnel') {
      found.push(`${d.count || 0} عميل محتمل في فلتر المصدر`);
      if (d.filters?.source) found.push(`فلتر المصدر: ${d.filters.source}`);
    }
    if (t.tool === 'proposals_no_reply') found.push(`${d.count || 0} عرض بلا رد`);
    if (t.tool === 'objection_stats') {
      found.push(`${d.totalTagged || 0} مقتطف باعتراض موسوم`);
      const top = d.ranked?.[0];
      if (top?.count > 0) calculated.push(`الاعتراض الأكثر تكرارًا: ${top.label} (${top.count})`);
    }
    if (t.tool === 'response_vs_conversion') {
      if (d.sampleSize >= 5) {
        calculated.push(
          `متوسط الرد في المغلق ${d.avgResponseMinutesWon ?? '—'} دقيقة مقابل المفتوح ${d.avgResponseMinutesOpen ?? '—'} دقيقة (n=${d.sampleSize})`
        );
        inferred.push(d.note || 'ارتباط ملاحَظ، وليس سببية.');
      } else {
        missing.push('العينة غير كافية لقياس الوقت × التحويل');
      }
    }
    if (t.tool === 'open_opportunities') {
      found.push(`${(d.valuedOpen || []).length} صفقة بقيمة · ${(d.stale5d || []).length} متوقفة 5 أيام`);
    }
    if (t.tool === 'operation_diagnosis') {
      found.push('تم تركيب تشخيص العمليات');
      if (d.conversionRatePct != null) calculated.push(`نسبة الإغلاق ${d.conversionRatePct}%`);
      for (const m of d.missing || []) missing.push(`لا بيانات عن ${m}`);
    }
    if (t.tool === 'conversation_learnings' || t.tool === 'list_learnings') {
      const items = d.learnings || d.items || [];
      found.push(`${items.length} تعلّم مستعاد`);
    }
    if (t.tool === 'hybrid_retrieve') {
      found.push(`${(d.hits || []).length} نتيجة هجينة (fts=${d.fts} محلي=${d.localVector} عصبي=${d.apiVector})`);
    }
    if (t.tool === 'list_meetings') {
      found.push(`${d.count || 0} موعد في أجندة CRM`);
      if (d.unavailable) missing.push(d.unavailable);
    }
    if (t.tool === 'tracking_stats') {
      found.push(`${d.count || 0} tracking_clicks`);
      if (d.unavailable) missing.push(d.unavailable);
    }
    if (t.tool === 'agent_contact_messages') {
      found.push(`${d.count || 0} رسالة وكيل×جهة اتصال`);
      if (d.unavailable) missing.push(d.unavailable);
    }
    if (t.tool === 'agent_performance') {
      found.push(`الوكيل ${d.agent}: ${d.contactsTouched || 0} جهة اتصال · طلبات ${sdg(d.orderRevenue, 0)}`);
    }
    if (t.tool === 'compare_periods') {
      const c = d.current?.metrics || {};
      const p = d.previous?.metrics || {};
      calculated.push(
        `الفترة ${d.current?.label || 'A'}: ${c.contacts || 0} جهة اتصال / ${c.orders || 0} طلب`
      );
      calculated.push(
        `الفترة ${d.previous?.label || 'B'}: ${p.contacts || 0} جهة اتصال / ${p.orders || 0} طلب`
      );
      if (d.delta?.contacts?.pct != null)       calculated.push(`فرق جهات الاتصال ${d.delta.contacts.pct}%`);
      else if (d.delta?.contacts?.note) inferred.push(d.delta.contacts.note);
    }
    if (t.tool === 'campaign_agent_orders') {
      found.push(`${(d.campaigns || []).length} حملة · ${(d.orders || []).length} طلب`);
      if (d.note) missing.push(d.note);
    }
    if (t.tool === 'resolve_entity') {
      found.push(`الاسم «${d.name}»: ${d.kind === 'agent' ? 'وكيل' : d.kind === 'contact' ? 'جهة اتصال' : d.kind === 'ambiguous' ? 'غامض' : 'غير معروف'}`);
    }
    if (t.tool === 'purchase_intent_scan') {
      found.push(`${d.count || 0} جهة اتصال فيها إشارة نية`);
      if (d.contradictions?.length) {
        calculated.push(`${d.contradictions.length} تعارض بين المرحلة والرسالة`);
      }
    }
    if (t.tool === 'contact_journey' && d.ok) {
      found.push(`رحلة ${d.contact?.name}: ${(d.events || []).length} حدث`);
      if (d.stall) inferred.push(`توقف: ${stallAr(d.stall.kind)}`);
    }
    if (t.tool === 'agent_intel' && d.agent) {
      found.push(`الوكيل ${d.agent.name}: ${d.messageCount || 0} رسالة`);
      if (d.improvements?.length) calculated.push(`${d.improvements.length} تحسينًا مقترحًا`);
    }
    if (t.tool === 'compare_agents' && d.comparison) {
      for (const r of d.reports || []) found.push(r.agent.name+' · '+r.messageCount+' رد في الفترة');
    }
    if (t.tool === 'recovery_opportunities') {
      found.push(`${d.count || 0} فرصة استعادة`);
    }
    if (t.tool === 'investigate_operation' && d.diagnosis) {
      found.push('تم تركيب تحقيق العمليات');
      if (d.diagnosis.conversionRatePct != null) {
        calculated.push(`المغلق ${d.diagnosis.conversionRatePct}% من القاعدة`);
      }
      for (const h of d.hypotheses || []) hypotheses.push(h);
    }
  }

  if (!found.length && !calculated.length) {
    missing.push('الدليل غير كافٍ في المصادر المفحوصة');
  }

  return { found, calculated, inferred, hypotheses, missing };
}

function synthesize(question, traces, context, interp, meta) {
  const okTraces = traces.filter((t) => t.ok);
  const evidenceRows = [];
  let clientBlock = null;
  let matches = [];
  let entities = context?.entities || null;
  let data = {};
  let needsConfirmation = null;
  const evidence = buildEvidence(traces);

  for (const t of okTraces) {
    evidenceRows.push({ tool: t.tool, ms: t.ms, ok: true, category: t.category });
    const d = t.data || {};
    if (t.tool === 'get_client_context' && d.dossierText) {
      clientBlock = d.dossierText;
      data.client = d.client;
      if (d.client?.contact) {
        entities = {
          kind: 'contact',
          name: d.client.contact.name,
          phones: d.client.contact.phone ? [d.client.contact.phone] : [],
          contactId: d.client.contact.id,
        };
        matches = [
          {
            id: d.client.contact.id,
            name: d.client.contact.name,
            phone: d.client.contact.phone,
            stage: d.client.contact.stage,
            reason: 'reasoner',
          },
        ];
      }
    }
    if (t.tool === 'search_contacts' && d.contacts?.length) {
      data.contacts = d.contacts;
      if (!matches.length) {
        matches = d.contacts.map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          stage: c.stage,
          reason: 'busca',
        }));
      }
    }
    if (t.tool === 'ops_snapshot') data.snapshot = d;
    if (t.tool === 'stale_leads') data.stale = d;
    if (t.tool === 'campaign_stats') data.campaigns = d.campaigns;
    if (t.tool === 'top_buyers') data.buyers = d.buyers;
    if (t.tool === 'search_messages') data.messages = d.messages;
    if (t.tool === 'list_learnings') data.learnings = d.items;
    if (t.tool === 'conversation_learnings') {
      data.learnings = d.learnings;
      data.objections = d.objections;
    }
    if (t.tool === 'graph_neighbors') data.mindmap = d;
    if (t.tool === 'hybrid_retrieve') data.retrieve = d.hits;
    if (t.tool === 'call_public_api') data.api = d;
    if (t.tool === 'crm_origin_funnel') data.originFunnel = d;
    if (t.tool === 'search_campaigns') data.paidCampaigns = d.campaigns;
    if (t.tool === 'get_campaign_context') data.campaignContext = d;
    if (t.tool === 'revenue_leakage') data.revenueLeakage = d.leakages;
    if (t.tool === 'keyword_to_sale') data.keywordDimensions = d.dimensions;
    if (t.tool === 'attribution_model_compare') data.attributionCompare = d;
    if (t.tool === 'campaign_cohort_analysis') data.cohorts = d.cohorts;
    if (t.tool === 'conversion_discrepancies') data.discrepancies = d.discrepancies;
    if (t.tool === 'imported_report_search') data.importedReports = d.imports;
    if (t.tool === 'tracking_health') data.trackingHealth = d;
    if (t.tool === 'budget_simulation') data.budgetSimulation = d;
    if (t.tool === 'financial_snapshot') data.financialSnapshot = d;
    if (t.tool === 'cashflow_analysis') data.cashflow = d;
    if (t.tool === 'financial_period_compare') data.financialCompare = d;
    if (t.tool === 'accounts_receivable') data.accountsReceivable = d;
    if (t.tool === 'accounts_payable') data.accountsPayable = d;
    if (t.tool === 'expense_breakdown') data.expenseBreakdown = d;
    if (t.tool === 'contract_financial_status') data.contracts = d;
    if (t.tool === 'project_profitability') data.projectProfitability = d;
    if (t.tool === 'campaign_profitability') data.campaignProfitability = d;
    if (t.tool === 'agent_profitability') data.agentProfitability = d;
    if (t.tool === 'ai_usage_summary') data.aiUsage = d;
    if (t.tool === 'ai_cost_by_model') data.aiByModel = d;
    if (t.tool === 'ai_cost_by_provider') data.aiByProvider = d;
    if (t.tool === 'ai_cost_by_agent') data.aiByAgent = d;
    if (t.tool === 'ai_context_breakdown') data.aiContext = d;
    if (t.tool === 'consultation_cost_analysis') data.consultCost = d;
    if (t.tool === 'ai_cost_anomalies') data.aiAnomalies = d;
    if (t.tool === 'budget_status') data.budgetStatus = d;
    if (t.tool === 'cost_optimization') data.costOptimization = d;
    if (t.tool === 'financial_forecast') data.financialForecast = d;
    if (t.tool === 'catalog_search') data.catalogSearch = d;
    if (t.tool === 'catalog_check_availability') data.catalogAvailability = d;
    if (t.tool === 'catalog_top_sellers') data.catalogSales = d;
    if (t.tool === 'catalog_margin_analysis') data.catalogMargins = d;
    if (t.tool === 'catalog_restock_forecast') data.catalogRestock = d;
    if (t.tool === 'catalog_production_capacity') data.catalogCapacity = d;
    if (t.tool === 'catalog_supplier_comparison') data.catalogSuppliers = d;
    if (t.tool === 'proposals_no_reply') data.proposalsNoReply = d;
    if (t.tool === 'objection_stats') data.objections = d;
    if (t.tool === 'response_vs_conversion') data.responseConversion = d;
    if (t.tool === 'open_opportunities') data.opportunities = d;
    if (t.tool === 'operation_diagnosis') data.diagnosis = d;
    if (t.tool === 'list_meetings') data.meetings = d;
    if (t.tool === 'tracking_stats') data.tracking = d;
    if (t.tool === 'resolve_entity') data.entityResolve = d;
    if (t.tool === 'agent_contact_messages') data.agentMessages = d;
    if (t.tool === 'agent_performance') data.agentPerf = d;
    if (t.tool === 'compare_periods') data.periodCompare = d;
    if (t.tool === 'campaign_agent_orders') data.campaignAgentOrders = d;
    if (t.tool === 'purchase_intent_scan') data.purchaseIntent = d;
    if (t.tool === 'contact_journey') data.journey = d;
    if (t.tool === 'agent_intel') data.agentIntel = d;
    if (t.tool === 'compare_agents') data.compareAgents = d;
    if (t.tool === 'recovery_opportunities') data.recovery = d;
    if (t.tool === 'investigate_operation') data.opsInvestigation = d;
    if (t.tool === 'propose_crm_action' && d.needsConfirmation) needsConfirmation = d;
  }

  // Recomendações prescritivas agregadas
  const candidates = [
    ...(data.opsInvestigation?.recommendations || []),
    ...(data.recovery?.recommendations || []),
    ...(data.agentIntel?.improvements || []),
    ...(data.compareAgents?.reports || []).flatMap(r=>r.improvements),
  ];
  const recommendations = [...new Map(candidates.map(r=>[JSON.stringify([r.problem,r.entities]),r])).values()];
  if (recommendations.length) data.recommendations = recommendations.slice(0, 15);
  const firstPending = recommendations.find((r) => r.pendingAction?.needsConfirmation);
  if (firstPending?.pendingAction && !needsConfirmation) {
    needsConfirmation = firstPending.pendingAction;
  }

  const parts = [];
  const reportsForMemory = data.compareAgents?.reports || (data.agentIntel ? [data.agentIntel] : []);
  const refs = [
    ...reportsForMemory.flatMap(r=>[...r.examples.map(e=>({type:'message',id:e.messageId,contactId:e.contactId})),{type:'agent',id:r.agent.id}]),
    ...(data.purchaseIntent?.items || []).flatMap(c=>c.samples.map(m=>({type:'message',id:m.messageId,contactId:c.contactId}))),
    ...(data.journey?.events || []).flatMap(e=>Object.entries(e.ref || {}).filter(([k,id])=>k.endsWith('Id') && typeof id==='string').map(([k,id])=>({type:k.slice(0,-2),id}))),
    ...(data.campaignAgentOrders?.orders || []).map(o=>({type:'order',id:o.id}))
  ];
  data.sourceRefs=[...new Map(refs.map(r=>[r.type+':'+r.id,r])).values()].slice(0,40);
  const ql = fold(question);
  const followMetric = /\b(deal|valor|negocio|negócio|origem|utm|stage|estagio|estágio)\b/.test(ql);

  if (clientBlock && data.client?.contact && /\b(o que (podemos|posso|da pra|da para) fazer|proxim[oa] passo|como avancar|como agir)\b/.test(ql)) {
    const c = data.client.contact;
    const last = data.client.messages?.[0];
    const nextStep = c.stage === 'fechado'
      ? 'الخطوة المقترحة: تأكيد التسليم والرضا؛ لا تقترح عرضًا جديدًا إلا إذا كانت هناك حاجة مسجّلة.'
      : c.stage === 'proposta'
        ? 'الخطوة المقترحة: تأكد أن العرض أُرسل، وجهّز المتابعة؛ أكّد قبل الإرسال.'
        : last
          ? 'الخطوة المقترحة: راجع آخر محادثة وجهّز ردًا محددًا؛ أكّد قبل الإرسال.'
          : 'الخطوة المقترحة: ابدأ التواصل وسجّل الحاجة قبل العرض أو الموعد.';
    parts.push(
      `${c.name} في مرحلة ${c.stage || 'غير محددة'}${c.dealValue ? `، بصفقة قيمتها ${sdg(c.dealValue)}` : ''}.`,
      last ? `آخر رسالة مسجّلة: ${String(last.body || '').slice(0, 180)}` : 'لا توجد رسائل مسجّلة لتقييم المحادثة.',
      data.client.proposals?.length ? `${data.client.proposals.length} عرض مسجّل.` : NO.proposals,
      data.client.meetings?.length ? `${data.client.meetings.length} موعد مسجّل.` : 'لا يوجد موعد مسجّل.',
      nextStep
    );
  } else if (clientBlock && data.client?.contact && followMetric) {
    const c = data.client.contact;
    const o = c.origin || {};
    if (/\b(deal|valor|negocio|negócio)\b/.test(ql)) {
      parts.push(
        `**${c.name}** · قيمة الصفقة: ${sdg(c.dealValue)}`,
        `المرحلة: ${stageAr(c.stage)}`
      );
    } else if (/\b(origem|utm)\b/.test(ql)) {
      parts.push(
        `**${c.name}** · origem:`,
        o.source || o.campaign || o.medium
          ? `· source=${o.source || '—'} · medium=${o.medium || '—'} · campaign=${o.campaign || '—'} · term=${o.term || '—'} · ref=${o.ref || '—'}`
          : '· المصدر غير مسنَد لهذه الجهة (حقول المصدر فارغة).'
      );
    } else if (/\b(stage|estagio|estágio)\b/.test(ql)) {
              parts.push(`**${c.name}** · المرحلة: ${stageAr(c.stage)}`);
    } else {
      parts.push(clientBlock);
    }
  } else if (clientBlock) {
    parts.push(clientBlock);
  } else if (data.contacts?.length) {
    parts.push(
      'جهات الاتصال في القاعدة:',
      ...data.contacts.map((c) => `· ${c.name} · ${stageAr(c.stage)}${c.campaign ? ` · ${c.campaign}` : ''}`)
    );
  }

  if (data.originFunnel) {
    const f = data.originFunnel;
    const hasFilter = Boolean(f.filters?.source || f.filters?.agent || f.filters?.campaign || f.filters?.withoutPurchase);
    if (!hasFilter) {
      parts.push(
        '',
        'ما في فلتر مصدر أو وكيل في السؤال — لا أُدرج القاعدة كلها كمصدر.',
        'اذكر الحملة أو المصدر (مثل Instagram) أو جهة الاتصال.'
      );
    } else {
      parts.push(
        '',
        `المصدر${f.filters?.source ? ` · ${f.filters.source}` : ''}${f.filters?.agent ? ` · الوكيل ${f.filters.agent}` : ''}${f.filters?.withoutPurchase ? ' · بلا شراء' : ''}: ${f.count} عميلًا محتملًا`,
        ...(f.leads || [])
          .slice(0, 12)
          .map(
            (c) =>
              `· ${c.name} · ${stageAr(c.stage)}${c.origin?.campaign ? ` · ${c.origin.campaign}` : ''}${c.agents?.length ? ` · ${c.agents.join(',')}` : ''}${c.proposals?.length ? ` · ${c.proposals.length} عرض` : ''}`
          )
      );
      if (!f.count) {
        parts.push('ما في عميل محتمل يطابق هذا التقاطع في البيانات الحالية (المصدر/الوكيل/الشراء).');
      }
    }
  }

  if (data.proposalsNoReply) {
    parts.push(
      '',
      `عروض بلا رد من العميل: ${data.proposalsNoReply.count}`,
      ...(data.proposalsNoReply.items || [])
        .slice(0, 10)
        .map((p) => `· ${p.name} · ${p.title || 'عرض'} · ${p.daysSince ?? '?'} يومًا · ${stageAr(p.stage)}`)
    );
  }

  if (data.snapshot) {
    const s = data.snapshot;
    parts.push(
      '',
      `المسار: ${s.totalContacts} جهة اتصال · ${s.msgCount} رسالة · ${s.orderCount} طلب · ${sdg(s.orderSum, 0)}`,
      ...Object.entries(s.byStage || {}).map(([k, v]) => `· ${k}: ${v}`),
      s.staleCount ? `${s.staleCount} عميل محتمل متوقف (7 أيام أو أكثر)` : null
    );
  }

  if (data.stale?.leads?.length) {
    parts.push(
      '',
      `يحتاجون متابعة (${data.stale.days} يومًا):`,
      ...data.stale.leads.slice(0, 10).map((c) => `· ${c.name} · ${stageAr(c.stage)} · ${c.last_message_at || 'بلا رسالة'}`)
    );
  } else if (data.stale && Array.isArray(data.stale.leads) && data.stale.leads.length === 0) {
    parts.push('', `لا عميل محتمل متوقف أكثر من ${data.stale.days} يومًا (حسب آخر رسالة).`);
  }

  if (data.campaigns?.length) {
    parts.push(
      '',
      'الحملات:',
      ...data.campaigns
        .slice(0, 8)
        .map(
          (c) =>
            `· ${c.campaign}: ${c.leads} عميل محتمل · ${c.won} مغلق · ${sdg(c.orderRevenue, 0)}`
        )
    );
  }
  if (data.buyers?.length) {
    parts.push(
      '',
      'أكثر المشترين:',
      ...data.buyers.slice(0, 8).map((b) => `· ${b.name}: ${sdg(b.revenue, 0)}`)
    );
  }
  if (data.objections?.ranked?.length) {
    parts.push(
      '',
      'الاعتراضات (رسائل حقيقية):',
      ...data.objections.ranked
        .filter((r) => r.count > 0)
        .slice(0, 6)
        .map((r) => `· ${r.label}: ${r.count}`)
    );
  }
  if (data.responseConversion) {
    const r = data.responseConversion;
    parts.push(
      '',
      `زمن الرد × التحويل (n=${r.sampleSize}):`,
      `· المغلق: ${r.avgResponseMinutesWon ?? '—'} دقيقة وسطيًا`,
      `· المفتوح: ${r.avgResponseMinutesOpen ?? '—'} دقيقة وسطيًا`,
      r.note
    );
  }
  if (data.opportunities) {
    const o = data.opportunities;
    parts.push(
      '',
      'الفرص:',
      ...(o.valuedOpen || []).slice(0, 8).map((c) => `· ${c.name} · ${stageAr(c.stage)} · ${sdg(c.deal_value, 0)}`),
      (o.stale5d || []).length ? `${o.stale5d.length} متوقف 5 أيام أو أكثر` : null,
      (o.proposalsNoReply || []).length ? `${o.proposalsNoReply.length} عرض بلا رد` : null
    );
  }
  if (data.diagnosis) {
    const d = data.diagnosis;
    parts.push(
      '',
      'تشخيص العمليات (بيانات حقيقية):',
      d.snapshot
        ? `${d.snapshot.totalContacts} جهة اتصال · ${d.snapshot.orderCount} طلب · ${sdg(d.snapshot.orderSum, 0)}`
        : null,
      d.conversionRatePct != null ? `المغلق: ${d.conversionRatePct}% من القاعدة` : null,
      d.campaigns?.[0] ? `أفضل مصدر: ${d.campaigns[0].campaign} (${d.campaigns[0].leads} عميل محتمل)` : null,
      d.objections?.ranked?.[0]?.count
        ? `أبرز اعتراض: ${d.objections.ranked[0].label} (${d.objections.ranked[0].count})`
        : null,
      (d.stale || []).length ? `${d.stale.length} عميل محتمل متوقف 5 أيام أو أكثر` : null,
      d.missing?.length ? `ناقص في القاعدة: ${d.missing.join(', ')}` : null
    );
  }
  if (data.messages?.length) {
    parts.push(
      '',
      'مقتطفات من المحادثات:',
      ...data.messages.slice(0, 6).map((m) => `· ${m.contactName}: “${m.body}”`)
    );
  }
  if (data.paidCampaigns?.length) {
    parts.push(
      '',
      'حملات الإعلان المدفوع (التتبع 3.0):',
      ...data.paidCampaigns.slice(0, 8).map(
        (c) =>
          `· ${c.name} [${c.provider}]: مصروف ${sdg(c.financial?.spend)} · ${c.observedMetrics?.leads || 0} عميل محتمل · ${c.observedMetrics?.sales || 0} بيع · صافي الإيراد ${sdg(c.observedMetrics?.netRevenue)}${c.financial?.roas != null ? ` · ROAS ${c.financial.roas}x` : ''}`
      )
    );
  }
  if (data.campaignContext?.campaign) {
    const c = data.campaignContext.campaign;
    parts.push(
      '',
      `ملف الحملة "${c.name}" (${c.provider}):`,
      `· الاستثمار: ${sdg(c.financial?.spend)} · العملاء المحتملون: ${c.observedMetrics?.leads || 0} · المبيعات: ${c.observedMetrics?.sales || 0} · صافي الإيراد: ${sdg(c.observedMetrics?.netRevenue)}`,
      c.financial?.cpl != null ? `· CPL: ${sdg(c.financial.cpl)} · CPA: ${c.financial.cpa ?? '—'} · ROAS: ${c.financial.roas ?? '—'}x` : null
    );
  }
  if (data.revenueLeakage?.length) {
    parts.push(
      '',
      'تسريبات تجارية مرصودة:',
      ...data.revenueLeakage.slice(0, 6).map((l) => `· [${l.severity}] ${l.title} — ${l.recommendation}`)
    );
  }
  if (data.discrepancies?.length) {
    parts.push(
      '',
      'اختلافات المنصة × CRM:',
      ...data.discrepancies.slice(0, 6).map(
        (d) =>
          `· ${d.campaignName}: المنصة أبلغت ${d.platformReportedConversions} تحويلًا مقابل CRM ${d.crmObservedLeads} عميل محتمل / ${d.crmAttributedSales} بيع (فرق المبيعات: ${d.diffPlatformMinusCrmSales})`
      )
    );
  }
  if (data.importedReports?.length) {
    parts.push(
      '',
      `تقارير مستوردة (${data.importedReports.length}):`,
      ...data.importedReports.slice(0,5).flatMap(r=>[
        `· ${r.filename} · ${r.platform} · ${r.valid_rows} سطرًا · ${r.status}`,
        ...(r.campaigns || []).slice(0,5).map(c=>`  ${c.name}: ${c.observedMetrics.sales} بيع مُسنَد في CRM، وصافي إيراد متراكم ${sdg(c.observedMetrics.netRevenue)}.`)
      ])
    );
  }
  if (data.attributionCompare?.first_touch) {
    const ft = data.attributionCompare.first_touch;
    const lp = data.attributionCompare.last_paid;
    parts.push(
      '',
      `مقارنة الإسناد (${data.attributionCompare.windowDays} يومًا):`,
      `· المصدر الأول: ${ft.byCampaign?.slice(0, 3).map((x) => `${x.name} (${sdg(x.netRevenue)})`).join(', ') || 'لا مبيعات مسنَدة'}`,
      `· آخر مصدر مدفوع: ${lp.byCampaign?.slice(0, 3).map((x) => `${x.name} (${sdg(x.netRevenue)})`).join(', ') || 'لا مبيعات مسنَدة'}`
    );
  }
  if (data.budgetSimulation?.allocations?.length) {
    parts.push(
      '',
      `محاكاة الميزانية (الإجمالي ${sdg(data.budgetSimulation.simulatedBudget)}):`,
      ...data.budgetSimulation.allocations.slice(0, 5).map(
        (a) => `· ${a.campaignName}: الحالي ${sdg(a.currentSpend)} → المقترح ${sdg(a.suggestedSpend)} (${a.delta >= 0 ? '+' : ''}${a.delta}) · ${a.rationale}`
      ),
      `ملاحظة: ${data.budgetSimulation.disclaimer}`
    );
  }
  if (data.trackingHealth) {
    const h = data.trackingHealth;
    parts.push(
      '',
      `سلامة التتبع: تغطية المصدر ${h.originCoveragePct}% (${h.contactsWithoutOrigin} بلا مصدر)، ${h.sitesCount} موقع، ${h.totalEvents} حدث SDK.`,
      ...(h.alerts || []).map((a) => `· تنبيه: ${a}`)
    );
  }
  if (data.learnings?.length) {
    parts.push(
      '',
      'الذاكرة:',
      ...data.learnings.slice(0, 5).map((L) => `· ${L.title} (${Math.round((L.confidence || 0) * 100)}%)`)
    );
  }
  if (data.mindmap?.stats) {
    parts.push('', `الرسم: ${data.mindmap.stats.nodes} عقدة · ${data.mindmap.stats.edges} حافة`);
  }
  if (data.api?.preview) {
    parts.push('', `API ${data.api.toolName || ''}: ${data.api.preview}`);
  }
  if (data.meetings) {
    if (/\b(marcar|agendar|criar)\b/.test(ql)) parts.push('لجدولة اجتماع أحتاج العميل والتاريخ والوقت والعنوان. لم أنشئ أي موعد بعد.');
    parts.push('', `أجندة CRM (الاجتماعات): ${data.meetings.count}`);
    if (data.meetings.count) {
      parts.push(
        ...data.meetings.meetings
          .slice(0, 10)
          .map((m) => `· ${m.scheduledAt || '—'} · ${m.title} · ${m.contactName || 'بلا جهة اتصال'}`)
      );
    } else {
      parts.push(data.meetings.unavailable || 'لا موعد مسجّل.');
    }
  }
  if (data.tracking) {
    parts.push('', `نقرات التتبع: ${data.tracking.count}`);
    if (data.tracking.count) {
      parts.push(
        ...Object.entries(data.tracking.bySource || {})
          .slice(0, 8)
          .map(([k, v]) => `· ${k}: ${v}`)
      );
    } else {
      parts.push(data.tracking.unavailable || 'لا نقرة تتبع في القاعدة.');
    }
  }
  if (data.entityResolve) {
    const e = data.entityResolve;
    parts.push('', `تحليل «${e.name}»: **${e.kind === 'agent' ? 'وكيل' : e.kind === 'contact' ? 'جهة اتصال' : e.kind === 'ambiguous' ? 'غامض' : 'غير معروف'}**`);
    if (e.agents?.length) {
      parts.push(...e.agents.slice(0, 3).map((a) => `· وكيل: ${a.name}${a.role ? ` (${a.role})` : ''}`));
    }
    if (e.contacts?.length) {
      parts.push(...e.contacts.slice(0, 3).map((c) => `· جهة اتصال: ${c.name} · ${stageAr(c.stage)}`));
    }
    if (e.note) parts.push(e.note);
  }
  if (data.agentMessages) {
    const a = data.agentMessages;
    parts.push(
      '',
      `الرسائل${a.agent ? ` · الوكيل ${a.agent}` : ''}: ${a.count}`,
      ...(a.messages || []).slice(0, 8).map((m) => `· ${m.contactName}: “${m.body}”`),
      a.unavailable || null
    );
  }
  if (data.agentPerf) {
    const a = data.agentPerf;
    parts.push(
      '',
      `الأداء · ${a.agent}: ${a.contactsTouched} جهة اتصال · طلبات ${sdg(a.orderRevenue, 0)}`,
      ...(a.contacts || []).slice(0, 8).map((c) => `· ${c.name} · ${stageAr(c.stage)} · ${c.msgs} رسالة`)
    );
  }
  if (data.periodCompare) {
    const p = data.periodCompare;
    const fmt = (m) =>
      `${m?.contacts ?? 0} جهة اتصال · ${m?.orders ?? 0} طلب · ${sdg(m?.orderRevenue, 0)} · ${m?.messages ?? 0} رسالة`;
    parts.push(
      '',
      `مقارنة الفترات${p.label ? ` (${p.label})` : ''}:`,
      `· ${p.current?.label || 'الحالية'} [${p.current?.from?.slice(0, 10)} → ${p.current?.to?.slice(0, 10)}]: ${fmt(p.current?.metrics)}`,
      `· ${p.previous?.label || 'السابقة'} [${p.previous?.from?.slice(0, 10)} → ${p.previous?.to?.slice(0, 10)}]: ${fmt(p.previous?.metrics)}`,
      p.delta?.contacts?.pct != null ? `· فرق جهات الاتصال: ${p.delta.contacts.pct}%` : `· فرق جهات الاتصال: ${p.delta?.contacts?.note || '—'}`,
      p.delta?.orders?.pct != null ? `· فرق الطلبات: ${p.delta.orders.pct}%` : `· فرق الطلبات: ${p.delta?.orders?.note || '—'}`
    );
  }
  if (data.campaignAgentOrders) {
    const x = data.campaignAgentOrders;
    parts.push(
      '',
      'تقاطع الحملات × الطلبات' + (x.agent?.agent ? ` × الوكيل ${x.agent.agent}` : '') + ':',
      ...(x.campaigns || [])
        .slice(0, 6)
        .map(
          (c) =>
            `· ${c.campaign}: ${c.leads} عميل محتمل · ${c.won} مغلق · طلبات ${sdg(c.orderRevenue, 0)}`
        ),
      ...(x.orders || [])
        .slice(0, 6)
        .map((o) => `· طلب ${o.item}: ${sdg(o.amount, 0)} · ${o.contactName} · حملة ${o.campaign || '—'} · الخدمة ${o.agents || 'بلا سجل'}`),
      x.note || null
    );
  }
  if (data.purchaseIntent) {
    const p = data.purchaseIntent;
    parts.push(
      '',
      (p.mode==='unanswered'?'نية صريحة بلا رد مسجّل':p.mode==='mismatch'?'نية صريحة في سجل جديد أو بارد':p.mode==='qualified'?'تأهيل بنية شراء صريحة':'إشارات تجارية في المحادثات')+' · '+p.count+' جهة اتصال'+(p.window?' · '+p.window.label:''),
      ...(p.mode==='qualified'?p.campaigns.map(c=>(c.name||'بلا حملة مسنَدة')+' · '+c.count):[]),
      ...(p.items || [])
        .slice(0, 8)
        .map(
          (c) =>
            `· ${c.name} · ${stageAr(c.stage)} · ${c.intents.map((i) => i.label).join(', ')} · “${c.samples?.[0]?.body}” (msg ${c.samples?.[0]?.messageId})`
        ),
      p.contradictions?.length
        ? `تعارضات المرحلة×الرسالة: ${p.contradictions.length}`
        : null
    );
  }
  if (data.journey?.ok) {
    const j = data.journey;
    parts.push(
      '',
      `الرحلة · ${j.contact?.name} (${stageAr(j.contact?.stage)})`,
      j.advanced?.length ? `التقدّم: ${j.advanced.join(' · ')}` : null,
      j.stall ? `التوقف: ${stallAr(j.stall.kind)} — ${j.stall.evidence || ''}` : null,
      ...((j.events || []).slice(-8).map((e) => `· ${String(e.at || '').slice(0, 16)} · ${e.label}`))
    );
  }
  if (data.agentIntel?.ok !== false && data.agentIntel?.agent) {
    const a = data.agentIntel;
    parts.push(
      '',
      `الوكيل · ${a.agent.name}${a.agent.role ? ` (${a.agent.role})` : ''}`,
      a.agent.promptPreview ? `التعليمات: ${a.agent.promptPreview}` : null,
      ...(a.findings || []).map((f) => `· ${f.text}`),
      a.note || null
    );
  }
  const reports = data.compareAgents?.reports || [];
  if (reports.length && /mostr|exib|quais conversa/.test(ql) && /conversa|mensage/.test(ql)) {
    const gapsOnly = context?.investigationFocus?.evidenceKind === 'unanswered';
    const examples = reports.flatMap(r=>r.examples.filter(x=>!gapsOnly || x.kind.startsWith('intenção')).map(x=>r.agent.name+' مع '+x.contact+' · '+kindLabel(x.kind)+' · “'+(x.excerpt||x.reply)+'” (الرسائل '+x.relatedId+' / '+x.messageId+')'));
    parts.push(examples.length?'محادثات تدعم النتيجة:':'لا محادثة بهذه الإشارة في الفترة.',...examples.slice(0,12));
  } else if (reports.length && /plano|recomen/.test(ql)) {
    parts.push(recommendations.length?'خطة للخدمات المفحوصة:':'العينة لا تدعم تغييرًا محددًا في الخدمة.');
  } else if (data.compareAgents?.reports?.length && /melhor|trat.*objec/.test(fold(question))) {
    parts.push('الخدمة الملاحَظة لكل وكيل:');
    for (const r of data.compareAgents.reports) {
      const cases=r.examples.filter(x=>x.kind==='resposta após objeção');
      parts.push(r.agent.name+' · '+cases.length+' ردًا على اعتراضات في العينة.',...cases.slice(0,2).map(x=>'“'+x.excerpt+'” → “'+x.reply+'” · '+x.messageId));
    }
    parts.push('السجلات تبيّن من رد. لتصنيف الجودة يجب فحص نتيجة هذه المحادثات.');
  } else if (data.compareAgents?.reports?.length && /perd|oportun|sem retorno/.test(fold(question))) {
    parts.push('إشارات شراء بلا رد حتى نهاية الفترة:');
    for (const report of data.compareAgents.reports) {
      const unanswered = report.examples.filter(x=>x.kind.startsWith('intenção'));
      parts.push(report.agent.name+' · '+unanswered.length+' في العينة',...unanswered.map(x=>x.contact+' · “'+x.excerpt+'” · رسالة '+x.relatedId));
    }
    parts.push('خسارة البيع وسببها غير مثبتين.');
  } else if (data.compareAgents?.synthesis) {
    parts.push('', 'مقارنة الوكلاء:', ...data.compareAgents.synthesis.map((s) => `· ${s}`));
  }
  if (data.opsInvestigation?.temporal) {
    const t=data.opsInvestigation.temporal;
    parts.push(t.current.label+' مقابل '+t.previous.label);
    for (const [key,label] of [['messages','الرسائل'],['orders','الطلبات المنشأة'],['contacts','جهات الاتصال الجديدة']]) parts.push(label+': '+t.current.metrics[key]+' مقابل '+t.previous.metrics[key]);
    parts.push(data.opsInvestigation.modeNote);
  }
  if (data.opsInvestigation?.diagnosis) {
    const d = data.opsInvestigation.diagnosis;
    parts.push(
      '',
      'تشخيص العمليات:',
      d.snapshot
        ? `${d.snapshot.totalContacts} جهة اتصال · ${d.snapshot.orderCount} طلب · ${sdg(d.snapshot.orderSum, 0)} · مغلق ${d.conversionRatePct ?? '—'}%`
        : null,
      `نية موسومة: ${d.purchaseIntentContacts} · تعارضات: ${d.contradictions}`,
      ...(d.learnings || []).map(k=>'ذاكرة سابقة للمراجعة: '+k.title+' ('+k.id+')'),
      data.opsInvestigation.modeNote || null
    );
    if (data.opsInvestigation.hypotheses?.length) {
      parts.push('فرضيات (ليست حقائق):', ...data.opsInvestigation.hypotheses.map((h) => `· ${h}`));
    }
  }
  // Síntese Financeiro 3.0 & AI Cost Control
  if (data.catalogSales) {
    const cs = data.catalogSales;
    const label = cs.days === 1 ? 'اليوم' : `في آخر ${cs.days} يومًا`;
    if (!cs.items?.length) {
      parts.push(`لا طلبات مسجّلة ${label} في الكتالوج.`);
    } else {
      parts.push(
        `المبيعات ${label}: ${cs.totalOrders} طلب (${cs.totalUnitsSold} وحدة) · الإيراد ${sdg(cs.totalRevenueBrl)} · التكلفة المحتسبة للطلبات ${sdg(cs.totalCostBrl)} · الربح الإجمالي ${sdg(cs.grossProfitBrl)}.`
      );
      for (const it of cs.items.slice(0, 6)) {
        parts.push(`· ${it.name}: ${it.unitsSold} وحدة · الإيراد ${sdg(it.revenueBrl)} · التكلفة ${sdg(it.costBrl)}${it.marginPct != null ? ` (هامش ${it.marginPct}%)` : ''}`);
      }
    }
  }
  if (data.catalogMargins) {
    const cm = data.catalogMargins;
    if (cm.highestMargin?.length) {
      parts.push('المنتجات بأعلى هامش مقدّر:');
      for (const p of cm.highestMargin.slice(0, 5)) {
        parts.push(`· ${p.name}: بيع ${sdg(p.price)} · تكلفة ${sdg(p.cost)} · هامش ${p.marginPct != null ? `${p.marginPct}%` : '—'} (${sdg(p.marginBrl)})`);
      }
    }
    if (cm.highVolumeLowMargin?.length) {
      parts.push('حجم عالٍ بربحية منخفضة (أقل من 30%):');
      for (const p of cm.highVolumeLowMargin.slice(0, 5)) {
        parts.push(`· ${p.name}: ${p.unitsSold} وحدة مباعة · هامش ${p.marginPct}% (تكلفة ${sdg(p.cost)} مقابل بيع ${sdg(p.price)})`);
      }
    }
  }
  if (data.catalogRestock) {
    const cr = data.catalogRestock;
    if (!cr.suggestions?.length) {
      parts.push('لا صنف ولا مادة تحت حد إعادة التعبئة الآن.');
    } else {
      parts.push(
        `إعادة تعبئة مقترحة: ${cr.totalItemsToRestock} صنف · الاستثمار المقدّر ${sdg(cr.totalEstimatedBrl)}:`
      );
      for (const s of cr.suggestions.slice(0, 6)) {
        parts.push(
          `· ${s.productName} [${s.urgency}]: المتاح ${s.available} ${s.unit} (الحد الأدنى ${s.minStock}) · المقترح شراؤه ${s.suggestedQty} ${s.unit}${s.daysOfCover != null ? ` · تغطية ${s.daysOfCover} يومًا` : ' · بلا سجل استهلاك'} · المورد: ${s.supplierName}`
        );
      }
    }
  }
  if (data.catalogCapacity) {
    const caps = data.catalogCapacity.capacities || [];
    if (!caps.length) {
      parts.push('لا منتج مركّب ولا حزمة ببطاقة فنية مسجّلة لحساب القدرة الإنتاجية.');
    } else {
      parts.push('القدرة الإنتاجية بالمخزون الحالي:');
      for (const c of caps.slice(0, 8)) {
        const gargalo = c.bottleneck ? ` (عنق الزجاجة: ${c.bottleneck.name}، المتاح ${c.bottleneck.available} ${c.bottleneck.unit})` : '';
        parts.push(`· ${c.productName}: حتى ${c.unlimited ? 'عدد غير محدود' : c.producibleUnits} وحدة${gargalo}`);
      }
    }
  }
  if (data.catalogSuppliers) {
    const offers = data.catalogSuppliers.offers || [];
    if (!offers.length) {
      parts.push('لا جدول سعر أو شرط مورد مسجّل لكل منتج بعد.');
    } else {
      parts.push('أفضل شروط الموردين المسجّلة:');
      for (const o of offers.slice(0, 6)) {
        parts.push(
          `· ${o.product_name} → ${o.supplier_name}: ${sdg(o.purchase_price)}/${o.product_unit} · مدة التوريد ${o.lead_time_days} يومًا · الحد الأدنى ${o.min_order_qty}${o.commercial_terms ? ` · ${o.commercial_terms}` : ''}`
        );
      }
    }
  }
  if (data.financialSnapshot?.summary) {
    const s = data.financialSnapshot.summary;
    parts.push(
      `الملخص المالي (${data.financialSnapshot.windowDays} يومًا): المستلم ${sdg(s.receivedBrl)} · المفوتر ${sdg(s.billedBrl)} · المصروفات (استحقاق) ${sdg(s.competenceExpensesBrl)} · النتيجة الإدارية ${sdg(s.operatingResultBrl)} · رصيد الحسابات ${sdg(s.accountsBalanceBrl)}.`,
      `مستحق لك: ${sdg(s.arOpenBrl)} (متأخر: ${sdg(s.arOverdueBrl)}) · مستحق عليك: ${sdg(s.apOpenBrl)} (متأخر: ${sdg(s.apOverdueBrl)}) · الذكاء الاصطناعي: ${s.aiCostBrl != null ? sdg(s.aiCostBrl, 4) : 'غير متاح'} (${s.aiCalls} استدعاء).`
    );
    evidence.calculated.push(`الهامش التشغيلي: ${s.operatingMarginPct != null ? `${s.operatingMarginPct}%` : 'غير متاح (لا صافي إيراد)'}`);
  }
  if (data.accountsReceivable || data.accountsPayable) {
    parts.push(
      `مستحقات لك: ${sdg(data.accountsReceivable?.totalOpenBrl)} (${data.accountsReceivable?.count || 0} قيد، المتأخر ${sdg(data.accountsReceivable?.overdueBrl)}).`,
      `مستحقات عليك: ${sdg(data.accountsPayable?.totalOpenBrl)} (${data.accountsPayable?.count || 0} قيد، المتأخر ${sdg(data.accountsPayable?.overdueBrl)}).`
    );
  }
  if (data.contracts) {
    parts.push(
      `العقود: ${data.contracts.active} نشط من ${data.contracts.total} · ${data.contracts.expiringSoon?.length || 0} ينتهي في 30 يومًا · ${data.contracts.expired?.length || 0} منتهٍ.`
    );
    for (const c of (data.contracts.expiringSoon || []).slice(0, 5)) {
      parts.push(`· ${c.title} (${c.counterpartyName}) — ينتهي في ${c.end_date} · ${sdg(c.recurringBrl || c.totalBrl)}`);
    }
  }
  if (data.aiUsage?.summary) {
    const a = data.aiUsage.summary;
    parts.push(
      `استهلاك الذكاء الاصطناعي: ${a.totalCostBrl != null ? sdg(a.totalCostBrl, 4) : 'التكلفة غير متاحة'} · ${a.totalCalls} استدعاء · ${a.totalTokens.toLocaleString('en-US')} رمز (إدخال ${a.inputTokens.toLocaleString('en-US')} / إخراج ${a.outputTokens.toLocaleString('en-US')} / ذاكرة مؤقتة ${a.cacheReadTokens.toLocaleString('en-US')}).`
    );
    if (data.aiUsage.byModel?.length) {
      parts.push(`أعلى النماذج: ${data.aiUsage.byModel.slice(0, 4).map((m) => `${m.label}: ${sdg(m.costBrl, 4)} (${m.calls}x)`).join(' · ')}.`);
    }
  }
  if (data.agentProfitability?.agents?.length) {
    const topAg = data.agentProfitability.agents.filter((a) => a.calls > 0 || a.attendances > 0).slice(0, 5);
    if (topAg.length) {
      parts.push('ربحية كل وكيل (إيراد مرتبط بلا عدّ مزدوج):');
      for (const a of topAg) {
        parts.push(`· ${a.agentName}: ${a.attendances} خدمة · ${a.calls} استدعاء ذكاء اصطناعي (${a.tokens.toLocaleString('en-US')} رمز، ${sdg(a.costBrl, 4)}) · الإيراد المرتبط ${sdg(a.associatedRevenueBrl)}`);
      }
    }
  }
  if (data.consultCost) {
    parts.push(
      `تكاليف الاستشارة: ${data.consultCost.investigationsCount} تحقيق · ${data.consultCost.totalCalls} استدعاء · ${data.consultCost.totalTokens.toLocaleString('en-US')} رمز · ${sdg(data.consultCost.totalCostBrl, 4)}.`
    );
  }
  if (data.aiContext?.parts?.length) {
    parts.push(
      `تركيب السياق المقدّر (${data.aiContext.measuredCalls} استدعاء): ${data.aiContext.parts.slice(0, 5).map((p) => `${p.part} ${p.sharePct}% (${p.tokens} رمز)`).join(' · ')}.`
    );
  }
  if (data.aiAnomalies?.anomalies?.length) {
    parts.push('شذوذ وهدر في الذكاء الاصطناعي:');
    for (const w of data.aiAnomalies.anomalies.slice(0, 5)) parts.push(`· ${w.title} — ${w.evidence}`);
  }
  if (data.projectProfitability?.projects?.length) {
    parts.push('ربحية كل مشروع:');
    for (const p of data.projectProfitability.projects.slice(0, 6)) {
      parts.push(`· ${p.name}: الإيراد ${sdg(p.revenueBrl)} · التكلفة الكلية (مباشرة+ذكاء اصطناعي+توزيع) ${sdg(p.totalCostBrl)} · النتيجة ${sdg(p.profitBrl)} · الهامش ${p.marginPct != null ? `${p.marginPct}%` : 'غير متاح'}`);
    }
  }
  if (data.campaignProfitability?.campaigns?.length) {
    parts.push('ربحية كل حملة (ROAS × الهامش مع الذكاء الاصطناعي):');
    for (const c of data.campaignProfitability.campaigns.slice(0, 6)) {
      parts.push(`· ${c.name}: الإعلان ${sdg(c.mediaSpendBrl)} + الذكاء الاصطناعي ${sdg(c.aiCostBrl, 4)} · الإيراد ${sdg(c.attributedRevenueBrl)} · ROAS ${c.roas != null ? `${c.roas}x` : '—'} · الهامش ${sdg(c.contributionMarginBrl)}`);
    }
  }
  if (data.costOptimization?.recommendations?.length) {
    parts.push('فرص خفض التكلفة:');
    for (const r of data.costOptimization.recommendations.slice(0, 5)) parts.push(`· [${r.area}] ${r.title} — ${r.action}`);
  }
  if (data.financialForecast) {
    const f = data.financialForecast;
    parts.push(
      `توقع متحفظ (${f.horizonDays} يومًا حتى ${f.until}): الرصيد الحالي ${sdg(f.currentBalanceBrl)} + مستحق لك ${sdg(f.scheduledReceivablesBrl)} − مستحق عليك ${sdg(f.scheduledPayablesBrl)} − الذكاء الاصطناعي المتوقع ${sdg(f.projectedAiCostBrl)} = الرصيد المتوقع ${sdg(f.projectedEndBalanceBrl)}.`
    );
  }
  if (data.budgetStatus?.budgets?.length) {
    parts.push(
      `الميزانيات النشطة: ${data.budgetStatus.budgets.map((b) => `${b.scope_label}: ${sdg(b.spentBrl)} / ${sdg(b.limitBrl)} (${b.pct ?? 0}%)`).join(' · ')}.`
    );
  }

  if (recommendations.length) {
    parts.push('', 'التوصيات (مساعد — الإجراءات الحساسة تحتاج تأكيدًا):');
    for (const r of recommendations.slice(0, 8)) {
      parts.push(
        `### ${PRIORITY_LABELS[r.priority] || r.priority || 'متوسطة'} · ${r.problem}`,
        `الدليل: ${(r.evidence || []).slice(0, 3).join(' · ')}`,
        `الإجراء: ${r.action}`,
        r.limitations
      );
    }
  }

  // Camadas de evidência na resposta
  if (evidence.found.length || evidence.calculated.length || evidence.missing.length) {
    parts.push('', '— الأدلة —');
    if (evidence.found.length) parts.push('موجود:', ...evidence.found.slice(0, 8).map((x) => `· ${x}`));
    if (evidence.calculated.length) {
      parts.push('محسوب:', ...evidence.calculated.slice(0, 6).map((x) => `· ${x}`));
    }
    if (evidence.inferred.length) {
      parts.push('مستنتج:', ...evidence.inferred.slice(0, 4).map((x) => `· ${x}`));
    }
    if (evidence.missing.length) {
      parts.push('غير متاح:', ...evidence.missing.slice(0, 6).map((x) => `· ${x}`));
    }
  }

  const failed = traces.filter((t) => !t.ok);
  const consulted = traces.map((t) => t.tool);

  if (!parts.filter(Boolean).length) {
    return {
      ok: true,
      title: 'تحقيق',
      answer: lines(
        isCrmish(question)
          ? 'فحصت CRM ولم أجد دليلًا كافيًا لإغلاق الإجابة.'
          : 'فحصت المصادر المتاحة ولم أصل إلى نتيجة قوية.',
        `الأدوات: ${consulted.join(', ') || '—'}`,
        failed.length ? `الإخفاقات: ${failed.map((f) => `${f.tool} (${f.error})`).join('; ')}` : null,
        isCrmish(question)
          ? 'جرّب الاسم الكامل أو الهاتف، أو «عملاء بلا رد» / «نظرة عامة على المسار».'
          : 'إن كانت شركة أو موقعًا، أرسل النطاق أو السجل التجاري.'
      ),
      intent: 'reasoner',
      evidence: evidenceRows,
      evidenceLayers: evidence,
      toolsUsed: consulted,
      sources: [{ name: 'محرك التحقيق', note: 'بلا نتيجة' }],
      confidence: 0.35,
      toolLabels: Object.fromEntries(traces.map((t) => [t.tool, toolAr(t.tool)])),
      investigation: meta.investigation,
      data: { traces: consulted, needsConfirmation },
    };
  }

  return {
    ok: true,
    title: data.opsInvestigation
      ? 'العمليات · تشخيص'
      : data.journey?.ok
        ? `الرحلة · ${data.journey.contact?.name || 'جهة اتصال'}`
        : clientBlock
          ? `الملف · ${entities?.name || 'جهة اتصال'}`
          : 'تحقيق',
    answer: lines(...parts),
    intent: 'reasoner',
    entities,
    matches,
    data: {
      ...data,
      toolsUsed: consulted,
      needsConfirmation,
      plannedVia: meta.plannedVia,
      plan: meta.plan,
      recommendations: recommendations.slice(0, 15),
    },
    recommendations: recommendations.slice(0, 15),
    evidence: evidenceRows,
    evidenceLayers: evidence,
    toolsUsed: consulted,

    investigation: meta.investigation,
    toolLabels: Object.fromEntries(traces.map((t) => [t.tool, toolAr(t.tool)])),
    sources: [
      { name: 'محرك التحقيق', note: `${okTraces.length} أداة · ${meta.rounds} جولة` },
      ...okTraces.slice(0, 8).map((t) => ({ name: t.tool, ms: t.ms, note: 'ok' })),
    ],
    followUps: interp.agentIds ? ['اعرض هذه المحادثات','جهّز خطة لتحسين هذا'] : recommendations.length
      ? ['أي فرص أستعيدها اليوم؟', 'حلّل وكلائي', 'افحص عمليتي التجارية']
      : ['من يحتاج متابعة؟', 'نظرة عامة على المسار', 'تحليل كامل للعمليات'],
    suggestions: ['استعادة العملاء المحتملين', 'نية الشراء', 'رحلة جهة الاتصال'],
    pendingAction: needsConfirmation || undefined,
  };
}

async function executeSteps(steps, traces, timeline, budget) {
  for (const step of steps) {
    if (budget.calls >= BUDGET.maxToolCalls) {
      timeline.push({ phase: 'limit', label: 'انتهت ميزانية الأدوات', ok: false });
      break;
    }
    if (Date.now() - budget.started > BUDGET.timeoutMs) {
      timeline.push({ phase: 'limit', label: 'انتهى وقت التحقيق', ok: false });
      break;
    }
    // loop prevention: same tool+args already ok
    const sig = `${step.tool}:${JSON.stringify(step.args || {})}`;
    if (budget.seen.has(sig)) continue;
    budget.seen.add(sig);

    const def = getToolDef(step.tool);
    timeline.push({
      phase: 'execute',
      label: `تشغيل ${step.tool}`,
      tool: step.tool,
      risk: def?.risk,
    });
    budget.calls += 1;
    const tr = await runTool(step.tool, step.args || {}, { allowSensitive: false });
    traces.push(tr);
    timeline.push({
      phase: 'result',
      label: tr.ok ? `${step.tool} نجح` : `${step.tool} فشل`,
      tool: step.tool,
      ok: tr.ok,
      ms: tr.ms,
      error: tr.error,
    });

    if (step.tool === 'list_public_apis' && tr.ok && tr.data?.tools?.[0]) {
      /* caller may chain */
    }
    if (step.tool === 'search_contacts' && tr.ok && tr.data?.contacts?.[0]) {
      const cid = tr.data.contacts[0].id;
      const ctxSig = `get_client_context:{"contactId":"${cid}"}`;
      if (!budget.seen.has(ctxSig) && !steps.some((s) => s.tool === 'get_client_context')) {
        budget.seen.add(ctxSig);
        budget.calls += 1;
        const ctxTr = await runTool('get_client_context', { contactId: cid });
        traces.push(ctxTr);
        timeline.push({
          phase: 'result',
          label: ctxTr.ok ? 'get_client_context نجح' : 'get_client_context فشل',
          tool: 'get_client_context',
          ok: ctxTr.ok,
          ms: ctxTr.ms,
        });
      }
    }
  }
}

/**
 * @returns {Promise<object|null>} payload consultQuery ou null se deve cair no pipeline antigo
 */
export async function reason(question, { context = null, aiOverride = null, fetchImpl = fetch } = {}) {
  const q = String(question || '').trim();
  if (!q) return null;
  // أوامر عربية قصيرة تعتمد على الكيان المفتوح: يتولاها مسار أوامر الاستشارة، لا محرك التحقيق.
  if (
    context?.entities &&
    /^(?:افتح|اعرض|اظهر|أظهر|افحص|استعلم|استعلام|انسخ|انقل|اعطني|أعطني|اضفه|أضفه|اضفها|أضفها|ضعه|ضعها|حوله|حوّله|حولها|حوّلها|انشئ|أنشئ|اجعل|احفظ|سجل|سجّل)/.test(q)
  ) {
    return null;
  }
  const aiConfig = resolveConsultAiConfig(aiOverride);

  const l = fold(q);
  if (/^(salvar|salva)\s+(conhecimento|aprendizado)/.test(l)) return null;

  const grounded = groundContext(q, context);
  const ctx = grounded.context;

  const timeline = [];
  const started = Date.now();
  timeline.push({
    phase: 'interpret',
    label: grounded.followUp
      ? 'فهم المتابعة (سياق موروث)'
      : grounded.topicChange
        ? 'فهم الطلب (تغيّر الموضوع)'
        : 'فهم الطلب',
  });
  const interp = interpret(q, ctx);

  if (/antes.+depois/.test(l) && /instru|prompt|campanh/.test(l) && !resolveComparePeriods(l)) {
    return {ok:true,intent:'reasoner',title:'مقارنة الفترات',answer:'أحتاج تاريخ مرجعي. CRM لا يسجّل تاريخ نشر الحملة ولا نسخًا مؤرخة لتعليمات الوكيل.',sources:[{name:'CRM',note:'تاريخ الحدث غير متاح'}]};
  }
  if (interp.unresolved) return {ok:true,intent:'reasoner',answer:'لم أجد '+interp.unresolved+' كاسم وكيل في السجل. ما الاسم المستخدم في صفحة الوكلاء؟',sources:[{name:'وكلاء CRM'}]};
  if (interp.needsClarification) {
    return {
      ok: true,
      title: 'توضيح',
      answer:
        'لمتابعة الطلب أحتاج جهة الاتصال المقصودة (اسم أو هاتف). السياق السابق لم يحمل عميلًا محتملًا مرجعيًا.',
      intent: 'reasoner',
      confidence: 0.3,
      investigation: { steps: timeline, toolsUsed: [], rounds: 0 },
      sources: [{ name: 'محرك التحقيق', note: 'طلب توضيح' }],
    };
  }

  timeline.push({
    phase: 'plan',
    label: `الأهداف: ${(interp.goals || []).join(', ') || 'استكشاف'} · الحقول: ${(interp.requiredSlots || []).join(', ') || '—'}`,
  });

  // Plano magro local primeiro (slots). LLM só se modo LLM ativo e não for específico / follow-up.
  let steps = planLocal(q, ctx, interp, { round: 1 });
  let plannedVia = 'local';
  if (aiConfig.effectiveMode === 'llm' && aiConfig.configured && !grounded.followUp && ((!interp.specific && !interp.requiredSlots?.length) || interp.goals.includes('crm_explore') || (interp.goals.includes('ops_autonomous') && !interp.periods))) {
    const llmSteps = await planWithLlm(q, ctx, interp, aiConfig, fetchImpl);
    if (llmSteps?.length) {
      steps = interp.goals.includes('ops_autonomous') ? [...steps,...llmSteps].slice(0,8) : llmSteps;
      if(interp.goals.includes('crm_explore')) interp.requiredSlots=[];
      plannedVia = 'llm';
    }
  }
  if (!steps.length) steps = planLocal(q, ctx, interp, { round: 1 });
  if (!steps.length) return null;

  timeline.push({
    phase: 'plan',
    label: `الخطة (${plannedVia}): ${steps.map((s) => s.tool).join(' → ')}`,
  });

  const traces = [];
  const budget = { calls: 0, started, seen: new Set() };
  let rounds = 0;
  let current = steps;

  while (rounds < BUDGET.maxRounds) {
    rounds += 1;
    timeline.push({ phase: 'round', label: `الجولة ${rounds}` });
    await executeSteps(current, traces, timeline, budget);

    const listApi = traces.filter((t) => t.tool === 'list_public_apis').at(-1);
    if (isExternalLookup(q) && listApi?.ok && listApi.data?.tools?.[0]) {
      const first = listApi.data.tools[0];
      const digits = q.replace(/\D/g, '');
      const input =
        digits.length >= 8
          ? digits
          : (q.match(/\b[a-z0-9.-]+\.[a-z.]{2,}\b/i) || [])[0] || '';
      const sig = `call_public_api:${first.id}`;
      if (!budget.seen.has(sig) && budget.calls < BUDGET.maxToolCalls) {
        budget.seen.add(sig);
        budget.calls += 1;
        const tr = await runTool('call_public_api', { id: first.id, input });
        traces.push(tr);
        timeline.push({
          phase: 'result',
          label: tr.ok ? 'call_public_api نجح' : 'call_public_api فشل',
          tool: 'call_public_api',
          ok: tr.ok,
          ms: tr.ms,
        });
      }
    }

    timeline.push({ phase: 'analyze', label: 'تحليل النتائج والثغرات' });
    const gaps = analyzeGaps(interp, traces, q, ctx);
    if (!gaps.length) break;
    if (budget.calls >= BUDGET.maxToolCalls || Date.now() - started > BUDGET.timeoutMs) break;

    timeline.push({
      phase: 'replan',
      label: `الثغرات: ${gaps.map((g) => g.reason).join('; ')}`,
    });
    current = gaps.map((g) => ({ tool: g.tool, args: g.args || {} }));
  }

  timeline.push({ phase: 'synthesize', label: 'مقاطعة الأدلة والإجابة' });

  const meta = {
    plannedVia,
    plan: steps.map((s) => s.tool),
    rounds,
    investigation: {
      steps: timeline.map((step) => ({ ...step, phaseLabel: phaseAr(step.phase) })),
      toolsUsed: traces.map((t) => t.tool),
      rounds,
      ms: Date.now() - started,
      goals: interp.goals,
      budget: { calls: budget.calls, max: BUDGET.maxToolCalls },
      followUp: Boolean(grounded.followUp),
    },
  };

  const baseOut = synthesize(q, traces, ctx, interp, meta);
  const { out, aiEngine } = await synthesizeWithLlm(q, baseOut, traces, ctx, aiConfig, meta, fetchImpl);
  if (aiEngine.usedLlm) {
    timeline.push({ phase: 'llm', label: `تلخيص بـ ${aiEngine.providerName} (${aiEngine.model}) على الأدلة` });
  } else if (aiEngine.fallbackReason) {
    timeline.push({ phase: 'llm', label: `بديل محلي: ${aiEngine.fallbackReason}` });
  }
  const focus = buildInvestigationFocus(out, q, grounded.followUp ? ctx : null);
  if (interp.agentIds) Object.assign(focus,{evidenceKind:/oportun|sem retorno|perd/.test(l)?'unanswered':grounded.followUp?ctx?.investigationFocus?.evidenceKind:null,agentIds:interp.agentIds,window:interp.window || null,contactIds:[],contactId:null,focusName:null,filters:{}});
  out.data = { ...(out.data || {}), investigationFocus: focus, agentHint: interp.agent || null };
  out.investigationFocus = focus;
  out.aiEngine = aiEngine;

  return out;
}
