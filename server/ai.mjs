import { db, getSetting, setSetting, uid } from './db.mjs';
import { sdg } from './money.mjs';
import { queryDataJudProcess, auditLeadWebsite } from './packs.mjs';
import { attributeFromText } from './tracking.mjs';
import { listCatalogProducts } from './catalog-v3.mjs';
import { AGENT_SKILL_INSTRUCTIONS } from './agent-skills.mjs';
import { CONNECTION_GROUPS, getDecryptedConnectionConfig } from './garimpo-system.mjs';
import { getEnvAiConfig, getEnvAiKey } from './ai-env.mjs';
import { guardReplyLanguage, looksPortuguese } from './lang-guard.mjs';
import {
  calculateAiCost,
  checkAndReserveBudget,
  computeContextBreakdown,
  estimateTokens,
  recordAiUsage,
  releaseBudgetReservation,
} from './ai-metering.mjs';

const PROVIDER_ENDPOINTS = {
  openai: 'https://api.openai.com/v1/chat/completions',
  grok: 'https://api.x.ai/v1/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  ollama: 'http://127.0.0.1:11434/v1/chat/completions',
};

const PROVIDER_DEFAULT_MODELS = {
  anthropic: 'claude-sonnet-5-5',
  openai: 'gpt-5-mini',
  gemini: 'gemini-flash-latest',
  grok: 'grok-4.3',
  deepseek: 'deepseek-chat',
  openrouter: 'openai/gpt-5-mini',
  ollama: 'llama3.2',
};

// Modelos aposentados pelos provedores: quem salvou um desses antes não pode ficar quebrado.
const RETIRED_MODELS = {
  anthropic: /^claude-(3|3-5|3-7|instant|2)(-|$)|^claude-3/i,
  gemini: /^gemini-(1\.0|1\.5|2\.0)(-|$)|^gemini-pro$/i,
  grok: /^grok-(beta|vision-beta|2|3)(-|$)/i,
};

export function upgradeModel(provider, model) {
  const m = String(model || '').trim();
  const rx = RETIRED_MODELS[provider];
  if (!m) return PROVIDER_DEFAULT_MODELS[provider] || m;
  if (rx && rx.test(m)) return PROVIDER_DEFAULT_MODELS[provider];
  return m;
}

// --- ردود واتساب: توليد حقيقي من النموذج بلا قوالب ثابتة ---------------------
const FALLBACK_REPEAT_WINDOW_MS = 10 * 60 * 1000;
const MAX_REPLY_LINES = 3;
const MAX_REPLY_CHARS = 420;

// تطبيع للمقارنة: نتجاهل الترقيم والتشكيل والمسافات، فنكتشف تكرار نفس الجملة.
function normalizeReply(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// نفس الرد السابق أو جزء منه = تكرار ممنوع.
export function isRepeatOfPrevious(reply, previous = []) {
  const fresh = normalizeReply(reply);
  if (!fresh) return false;
  return previous.some((old) => {
    const prev = normalizeReply(old);
    if (!prev) return false;
    if (fresh === prev) return true;
    return fresh.length > 24 && prev.length > 24 && (prev.includes(fresh) || fresh.includes(prev));
  });
}

// بدون نموذج: سؤال سعر يتاخد من الكتالوج الحقيقي (بلا اختراع)، ويتغير النص كل مرة.
function catalogPriceFallback(text, products, contactId) {
  if (!/pre[çc]o|valor|proposta|quanto|custa|سعر|بكم|تكلفة/i.test(String(text || ''))) return '';
  const offerable = (products || []).filter(
    (p) =>
      p.item_type !== 'raw_material' &&
      p.availability !== 'paused' &&
      (p.production_capacity
        ? p.production_capacity.unlimited || p.production_capacity.producibleUnits > 0
        : !p.track_stock || (p.available_stock ?? 0) > 0)
  );
  if (!offerable.length) return '';
  const lastAi = db
    .prepare("SELECT body FROM messages WHERE contact_id = ? AND sender = 'ai' ORDER BY created_at DESC LIMIT 1")
    .get(contactId)?.body || '';
  const pick = offerable.find((p) => !lastAi.includes(p.name)) || offerable[0];
  const price = sdg(pick.price);
  const variants = [
    `"${pick.name}" متاح بسعر ${price}. تحب أرسل لك التفاصيل؟`,
    `من المتاح عندنا: "${pick.name}" بـ ${price}. أقدر أجهّز لك عرض سريع.`,
    `"${pick.name}" بـ ${price} وهو الأنسب لطلبك. أرسل التفاصيل ولا نحدد مكالمة قصيرة؟`,
  ];
  const sent = db.prepare("SELECT count(*) AS n FROM messages WHERE contact_id = ? AND sender = 'ai'").get(contactId)?.n || 0;
  return variants[Number(sent) % variants.length];
}

// جواب محايد قصير، مختلف حسب السؤال، يُستخدم فقط لو النموذج فشل.
export function neutralFallback(text) {
  const q = String(text || '');
  if (/سعر|بكم|تكلفة|قيمة|price|pre[çc]o|valor|cost|quanto|custa/i.test(q)) {
    return 'بتحقق من السعر الحالي عند المسؤول وأرد عليك بعد قليل.';
  }
  if (/استشارة|موعد|اجتماع|consult|agenda|meeting/i.test(q)) {
    return 'بسأل المسؤول عن أقرب وقت متاح وأرد عليك بعد قليل.';
  }
  if (/خدمة|منتج|عرض|service|produto|oferta/i.test(q)) {
    return 'بسأل المسؤول عن التفاصيل الدقيقة وأرد عليك بعد قليل.';
  }
  return 'وصلتني رسالتك. بسأل المسؤول وأرد عليك بعد قليل.';
}

// رد نظيف: بلا ترقيم زائد، بحد أقصى ثلاثة أسطر، وبلا اقتباس حول النص.
export function cleanReply(raw) {
  const value = String(raw || '').trim().replace(/^["'«»]+|["'«»]+$/g, '').trim();
  if (!value) return '';
  const lines = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  let out = lines.slice(0, MAX_REPLY_LINES).join('\n');
  if (out.length > MAX_REPLY_CHARS) out = `${out.slice(0, MAX_REPLY_CHARS - 1).trim()}…`;
  return out;
}

function stageLabelFor(stageId) {
  const stages = getSetting('commercial_stages', []);
  const hit = Array.isArray(stages) ? stages.find((stage) => stage.id === stageId) : null;
  return hit?.label ? `${hit.label} (${stageId})` : String(stageId || 'novo');
}

// تعليمات صريحة: موظف بيع/خدمة حقيقي يرد على السؤال نفسه، بلغة العميل، بلا تكرار.
function buildSalespersonPrompt({ agentPrompt, companyContext, skills, catalogSummary, dossier, stage, recentClientText, previousReplies, packInsight }) {
  const banned = previousReplies.length ? previousReplies.map((r) => `«${r}»`).join(' | ') : '(لا شيء بعد)';
  return `${agentPrompt}${companyContext}${skills}

أنت موظف خدمة وبيع حقيقي على واتساب، تكتب ردك بنفسك ولا تستخدم أي قالب جاهز.
اقرأ آخر رسالة للعميل أولاً، ثم رد على السؤال اللي فيها نفسه، لا على موضوع آخر.

اللغة والأسلوب:
- اكتب بالعربي السوداني البسيط إذا كتب العميل بالعربي. إذا كتب بلغة أخرى، رد بنفس لغته بنفس البساطة.
- من 2 إلى 3 أسطر قصيرة بحد أقصى، بأسلوب واتساب، بلا عناوين وبلا نقاط وبلا إيموجي كثير.
- لا تبدأ برد بتحية ثابتة ولا بعبارة مثل «وصل، فلان» أو «سجلت كل شي في ملفك». بدّل بداية كل رد.
- لا تعيد أي جملة كتبتها قبل في هذه المحادثة. آخر ردودك (ممنوعة حرفياً): ${banned}
- لا تكرر نفس الرد مرتين. إذا ما عندك جديد، اسأل سؤالاً واحداً مختلفاً عن اللي قبل.

حدود البيع (إلزامية):
- اذكر فقط الأسعار والخدمات المكتوبة في الكتالوج أدناه. لا تخترع سعراً أو خصماً أو موعداً أو نتيجة.
- إذا ما عندك سعر مؤكد قل: «بتحقق من السعر وأرد عليك».
- لا توعد بشيء غير موجود أو غير متاح. لا تعرض عنصراً مكتوباً عليه «بدون مخزون» أو «غير متاح».
- إذا السؤال خارج نطاق الخدمة أو يحتاج صلاحية أو معلومة ما عندك، قل بصراحة: «بسأل المسؤول وأرد عليك».

سياق العميل: المرحلة الحالية «${stage}».
${recentClientText ? `آخر رسالة للعميل: «${String(recentClientText).slice(0, 400)}»` : ''}
ملف العميل: ${JSON.stringify(dossier)}

الكتالوج الحقيقي (المصدر الوحيد للأسعار):
${catalogSummary || '(لا يوجد عنصر نشط في الكتالوج)'}
${packInsight ? `\nمعلومة مستعلم عنها الآن: ${packInsight}` : ''}`;
}

// Família GPT-5 e o-series (raciocínio) só aceitam max_completion_tokens e temperatura padrão.
const isOpenAiReasoning = (model) => /^(gpt-5|o\d)/i.test(String(model || '').replace(/^openai\//, ''));

export function formatFriendlyAiError(rawErr, provider = '', model = '') {
  const msg = String(rawErr || '').trim();
  const l = msg.toLowerCase();
  if (!msg) return 'Não foi possível comunicar com o provedor de IA.';
  if (/incorrect api key|invalid x-api-key|invalid api key|api_key_invalid|401|unauthorized/.test(l)) {
    return `مفتاح API غير صالح أو ملغى لـ ${provider || 'المزوّد'}. تحقّق في الإعدادات → التوصيلات → الذكاء الاصطناعي.`;
  }
  if (/insufficient_quota|credit balance|billing|402|payment required/.test(l)) {
    return `Saldo ou cota esgotada no provedor ${provider || 'de IA'}. Confira o faturamento da sua conta.`;
  }
  if (/rate limit|429|too many requests|quota exceeded/.test(l)) {
    return `Limite de requisições atingido em ${provider || 'IA'} (HTTP 429). Tente novamente em instantes.`;
  }
  if (/model.*not found|does not exist|404|unsupported model/.test(l)) {
    return `النموذج "${model || 'المحدد'}" غير موجود أو غير متاح لهذا المفتاح (${provider || 'الذكاء الاصطناعي'}).`;
  }
  if (/econnrefused|fetch failed|enotfound|network/.test(l)) {
    if (provider === 'ollama') {
      return 'Ollama local não respondeu em 127.0.0.1:11434. Verifique se o serviço está aberto e rodando.';
    }
    return `Falha de rede ao alcançar o servidor de ${provider || 'IA'}. Verifique internet e URL base.`;
  }
  if (/timeout|aborted/.test(l)) {
    return `انتهت المهلة في انتظار رد من ${provider || 'IA'}.`;
  }
  return msg.slice(0, 220);
}

export function getConfiguredAiProviders() {
  const iaGroup = CONNECTION_GROUPS.find((g) => g.id === 'ia');
  const aiCfg = getSetting('ai_config', {});
  const store = getSetting('garimpo_connections', { active: {}, providers: {} });
  const envAi = getEnvAiConfig();
  const activeConn = store?.active?.ia || (aiCfg?.apiKey ? aiCfg.provider : null) || (envAi?.provider || null);
  const providers = [];

  for (const p of iaGroup?.provedores || []) {
    const dec = getDecryptedConnectionConfig('ia', p.id);
    const hasNative = aiCfg?.provider === p.id && Boolean(aiCfg?.apiKey);
    const dbApiKey = dec.chave || (hasNative ? aiCfg.apiKey : '');
    const envApiKey = getEnvAiKey(p.id);
    const apiKey = dbApiKey || envApiKey;
    const keySource = dbApiKey ? 'db' : envApiKey ? 'env' : '';
    const baseUrl = dec.url || (aiCfg?.provider === p.id ? aiCfg.baseUrl || '' : '');
    const envModel = keySource === 'env' && envAi?.provider === p.id ? envAi.model : '';
    const savedModel = dec.modelo || (aiCfg?.provider === p.id ? aiCfg.model : '') || envModel || PROVIDER_DEFAULT_MODELS[p.id] || '';
    const modelField = p.campos.find((c) => c.id === 'modelo');
    const suggestedModels = Array.isArray(modelField?.sugestoes) ? [...modelField.sugestoes] : [];
    if (savedModel && !suggestedModels.includes(savedModel)) suggestedModels.unshift(savedModel);

    const configured = p.id === 'ollama'
      ? Boolean(dec.modelo || dec.url || store?.providers?.ia?.ollama)
      : Boolean(apiKey);

    providers.push({
      id: p.id,
      name: p.nome,
      summary: p.resumo,
      configured,
      isDefault: activeConn === p.id,
      keySource,
      savedModel,
      models: suggestedModels.length ? suggestedModels : [PROVIDER_DEFAULT_MODELS[p.id] || 'default'],
      hasBaseUrl: Boolean(baseUrl),
      keyHint: apiKey ? `••••${apiKey.slice(-4)}` : '',
    });
  }
  return { providers, defaultProvider: activeConn };
}

export function resolveConsultAiConfig(override = null) {
  const pref = getSetting('consult_ai_preference', null);
  const { providers, defaultProvider } = getConfiguredAiProviders();
  const configuredMap = new Map(providers.filter((p) => p.configured).map((p) => [p.id, p]));

  const requestedMode = override?.mode || pref?.mode || (configuredMap.size > 0 ? 'llm' : 'local');
  if (requestedMode === 'local') {
    return { mode: 'local', effectiveMode: 'local', provider: null, model: null, apiKey: '', baseUrl: '', configured: false };
  }

  const chosenProvider =
    override?.provider ||
    (pref?.provider && configuredMap.has(pref.provider) ? pref.provider : null) ||
    (defaultProvider && configuredMap.has(defaultProvider) ? defaultProvider : null) ||
    Array.from(configuredMap.keys())[0] ||
    null;

  if (!chosenProvider || !configuredMap.has(chosenProvider)) {
    return {
      mode: requestedMode,
      effectiveMode: 'local',
      provider: chosenProvider,
      model: null,
      apiKey: '',
      baseUrl: '',
      configured: false,
      reason: 'Nenhum provedor de IA configurado em Configurações → Conexões.',
    };
  }

  const dec = getDecryptedConnectionConfig('ia', chosenProvider);
  const aiCfg = getSetting('ai_config', {});
  const envAi = getEnvAiConfig();
  const dbApiKey = dec.chave || (aiCfg.provider === chosenProvider ? aiCfg.apiKey || '' : '');
  const apiKey = dbApiKey || getEnvAiKey(chosenProvider);
  const keySource = dbApiKey ? 'db' : apiKey ? 'env' : '';
  const baseUrl = dec.url || (aiCfg.provider === chosenProvider ? aiCfg.baseUrl || '' : '');
  const envModel = keySource === 'env' && envAi?.provider === chosenProvider ? envAi.model : '';
  const model =
    String(override?.model || pref?.model || dec.modelo || (aiCfg.provider === chosenProvider ? aiCfg.model : '') || envModel || PROVIDER_DEFAULT_MODELS[chosenProvider] || '').trim();

  return {
    mode: 'llm',
    effectiveMode: 'llm',
    provider: chosenProvider,
    model,
    apiKey,
    baseUrl,
    keySource,
    configured: true,
    providerName: configuredMap.get(chosenProvider)?.name || chosenProvider,
  };
}

export function getConsultAiStatus() {
  const { providers, defaultProvider } = getConfiguredAiProviders();
  const pref = getSetting('consult_ai_preference', null);
  const resolved = resolveConsultAiConfig();
  return {
    mode: resolved.effectiveMode,
    requestedMode: pref?.mode || resolved.effectiveMode,
    provider: resolved.provider,
    providerName: resolved.providerName || null,
    model: resolved.model,
    configuredCount: providers.filter((p) => p.configured).length,
    defaultProvider,
    lastTest: pref?.lastTest || null,
    providers,
  };
}

export function setConsultAiPreference({ mode, provider, model } = {}) {
  const cur = getSetting('consult_ai_preference', {});
  const cleanMode = mode === 'local' ? 'local' : 'llm';
  if (cleanMode === 'local') {
    const next = { ...cur, mode: 'local', updatedAt: new Date().toISOString() };
    setSetting('consult_ai_preference', next);
    return { ok: true, status: getConsultAiStatus() };
  }

  const { providers } = getConfiguredAiProviders();
  const target = providers.find((p) => p.id === provider) || providers.find((p) => p.configured);
  if (!target || !target.configured) {
    return {
      ok: false,
      error: 'اضبط مفتاح ذكاء اصطناعي أولاً في الإعدادات → التوصيلات → الذكاء الاصطناعي.',
      status: getConsultAiStatus(),
    };
  }

  const nextModel = String(model || target.savedModel || PROVIDER_DEFAULT_MODELS[target.id] || '').trim();
  const next = {
    ...cur,
    mode: 'llm',
    provider: target.id,
    model: nextModel,
    updatedAt: new Date().toISOString(),
  };
  setSetting('consult_ai_preference', next);
  return { ok: true, status: getConsultAiStatus() };
}

export async function testConsultAiConnection({ provider = null, model = null, fetchImpl = fetch } = {}) {
  const { providers } = getConfiguredAiProviders();
  const resolved = provider
    ? resolveConsultAiConfig({ mode: 'llm', provider, model })
    : resolveConsultAiConfig({ mode: 'llm', model });

  if (!resolved.configured || !resolved.provider) {
    return {
      ok: false,
      error: 'مزود الذكاء الاصطناعي غير مضبوط. احفظ مفتاحك في الإعدادات → التوصيلات → الذكاء الاصطناعي.',
      provider: provider || null,
      model: model || null,
    };
  }

  const started = Date.now();
  const out = await callBYOK({
    system: 'أجب فقط: OK.',
    messages: [{ role: 'user', content: 'Teste de conexão ZapFlow.' }],
    maxTokens: 20,
    temperature: 0,
    signal: AbortSignal.timeout(15000),
    fetchImpl,
    providerOverride: resolved.provider,
    modelOverride: resolved.model,
    apiKeyOverride: resolved.apiKey,
    baseUrlOverride: resolved.baseUrl,
    telemetry: {
      module: 'consult',
      feature: 'connection_test',
    },
  });

  const latencyMs = Date.now() - started;
  const friendlyError = out.ok ? null : formatFriendlyAiError(out.error || (out.noKey ? 'Chave não configurada' : ''), resolved.provider, resolved.model);

  const cur = getSetting('consult_ai_preference', {});
  setSetting('consult_ai_preference', {
    ...cur,
    lastTest: {
      ok: Boolean(out.ok),
      provider: resolved.provider,
      model: resolved.model,
      latencyMs,
      error: friendlyError,
      checkedAt: new Date().toISOString(),
    },
  });

  const provName = providers.find((p) => p.id === resolved.provider)?.name || resolved.provider;
  return {
    ok: Boolean(out.ok),
    provider: resolved.provider,
    providerName: provName,
    model: resolved.model,
    latencyMs,
    reply: out.ok ? String(out.text || 'OK').trim().slice(0, 80) : '',
    message: out.ok ? `${provName} (${resolved.model}) respondeu em ${latencyMs}ms.` : undefined,
    error: friendlyError || undefined,
    telemetry: out.telemetry || null,
  };
}

export async function callBYOK({
  system,
  messages,
  maxTokens = 700,
  temperature = 0.5,
  signal,
  telemetry = {},
  maxRetries = 0,
  fetchImpl = fetch,
  providerOverride = null,
  modelOverride = null,
  apiKeyOverride = null,
  baseUrlOverride = null,
}) {
  const cfg = getSetting('ai_config', {});
  const envAi = getEnvAiConfig();
  const provider = String(
    providerOverride || (cfg.apiKey && cfg.provider ? cfg.provider : '') || envAi?.provider || cfg.provider || 'openai'
  ).toLowerCase();
  const decConn = providerOverride ? getDecryptedConnectionConfig('ia', provider) : {};
  const apiKey = String(
    apiKeyOverride !== null
      ? apiKeyOverride
      : providerOverride
        ? decConn.chave || (cfg.provider === provider ? cfg.apiKey || '' : '') || getEnvAiKey(provider)
        : cfg.apiKey || decConn.chave || getEnvAiKey(provider)
  ).trim();
  const baseUrl = String(
    baseUrlOverride !== null
      ? baseUrlOverride
      : providerOverride
        ? decConn.url || (cfg.provider === provider ? cfg.baseUrl || '' : '')
        : cfg.baseUrl || ''
  ).trim();
  const envModel = envAi?.provider === provider ? envAi.model : '';
  const model = upgradeModel(provider,
    String(modelOverride || decConn.modelo || (cfg.provider === provider ? cfg.model : '') || envModel || '').trim() ||
    PROVIDER_DEFAULT_MODELS[provider] ||
    'gpt-5-mini');

  if (!apiKey && provider !== 'ollama') {
    return { ok: false, noKey: true, text: '' };
  }

  const executionId = telemetry.executionId || uid('aiexec');
  const ctxParts = telemetry.contextParts || {
    system: system || '',
    history: Array.isArray(messages) ? messages.slice(0, -1).map((m) => m.content || '').join('\n') : '',
    user: Array.isArray(messages) && messages.length ? messages[messages.length - 1]?.content || '' : '',
  };
  const estimatedIn = estimateTokens(system || '') + estimateTokens(Array.isArray(messages) ? messages.map((m) => m.content || '').join('\n') : '');
  const preCost = calculateAiCost({
    provider,
    model,
    inputTokens: estimatedIn,
    outputTokens: Math.min(maxTokens, 300),
  });

  // Checagem de orçamento / limites com reserva concorrente
  const budgetCheck = checkAndReserveBudget({
    module: telemetry.module || 'general',
    provider,
    model,
    agentId: telemetry.agentId || null,
    agentName: telemetry.agentName || null,
    projectId: telemetry.projectId || null,
    estimatedBrlMicro: preCost.estimatedCostBrlMicro || 0,
  });

  if (!budgetCheck.allowed) {
    recordAiUsage({
      executionId,
      provider,
      requestedModel: model,
      usedModel: model,
      module: telemetry.module || 'general',
      feature: telemetry.feature || 'completion',
      agentId: telemetry.agentId || null,
      agentName: telemetry.agentName || null,
      contactId: telemetry.contactId || null,
      conversationId: telemetry.conversationId || null,
      projectId: telemetry.projectId || null,
      investigationId: telemetry.investigationId || null,
      status: 'blocked_budget',
      errorMessage: budgetCheck.warnings[0] || 'Orçamento excedido.',
      contextBreakdown: computeContextBreakdown(ctxParts),
      toolsUsed: telemetry.toolsUsed || [],
      roundsCount: telemetry.roundsCount || 1,
    });
    return {
      ok: false,
      budgetBlocked: true,
      blockedBy: budgetCheck.blockedBy,
      error: budgetCheck.warnings[0] || 'Orçamento configurado atingido.',
      text: '',
    };
  }

  const startedAt = Date.now();
  let attempt = 0;
  let lastError = '';
  const attemptsLimit = Math.max(0, Math.min(3, Number(maxRetries) || 0));

  try {
    while (attempt <= attemptsLimit) {
      try {
        let text = '';
        let usedModel = model;
        let externalCallId = null;
        let inputTokens = 0;
        let outputTokens = 0;
        let cacheReadTokens = 0;
        let cacheWriteTokens = 0;
        let reasoningTokens = 0;
        let confirmedCostOrig = null;
        let confirmedCurrency = null;
        let cacheIncludedInInput = provider !== 'anthropic';

        if (provider === 'anthropic') {
          const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            signal,
            headers: {
              'x-api-key': apiKey,
              'anthropic-version': '2023-06-01',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model,
              max_tokens: maxTokens,
              system,
              messages: messages.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error?.message || `Anthropic HTTP ${res.status}`);
          text = (data?.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
          usedModel = data?.model || model;
          externalCallId = data?.id || null;
          inputTokens = Number(data?.usage?.input_tokens || 0);
          outputTokens = Number(data?.usage?.output_tokens || 0);
          cacheReadTokens = Number(data?.usage?.cache_read_input_tokens || 0);
          cacheWriteTokens = Number(data?.usage?.cache_creation_input_tokens || 0);
          cacheIncludedInInput = false;
        } else if (provider === 'gemini') {
          // نماذج Gemini 2.5/3 تصرف جزءاً من حد الإخراج على "التفكير" فيُقطع الرد في منتصفه.
          // نمنع التفكير في نماذج flash ونرفع حد الإخراج حتى يكتمل الجواب.
          const generationConfig = { temperature, maxOutputTokens: maxTokens };
          if (/gemini-(2\.5|3)/i.test(model)) {
            generationConfig.maxOutputTokens = Math.max(maxTokens, 900);
            if (!/pro/i.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
          }
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
          const res = await fetchImpl(url, {
            method: 'POST',
            signal,
            // Chave no header (x-goog-api-key), não na URL, para não vazar em logs.
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: messages.map((m) => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.content }],
              })),
              generationConfig,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
          text = (data?.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
          usedModel = data?.modelVersion || model;
          externalCallId = data?.responseId || null;
          inputTokens = Number(data?.usageMetadata?.promptTokenCount || 0);
          outputTokens = Number(data?.usageMetadata?.candidatesTokenCount || 0);
          cacheReadTokens = Number(data?.usageMetadata?.cachedContentTokenCount || 0);
          reasoningTokens = Number(data?.usageMetadata?.thoughtsTokenCount || 0);
        } else {
          // OpenAI-compatible (OpenAI, Grok/xAI, DeepSeek, OpenRouter, Ollama, custom baseUrl)
          let endpoint = baseUrl || PROVIDER_ENDPOINTS[provider] || PROVIDER_ENDPOINTS.openai;
          if (baseUrl && !/\/chat\/completions\/?$/i.test(baseUrl)) {
            endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
          }
          const headers = { 'Content-Type': 'application/json' };
          if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
          const res = await fetchImpl(endpoint, {
            method: 'POST',
            signal,
            headers,
            body: JSON.stringify({
              model,
              ...(isOpenAiReasoning(model)
                ? { max_completion_tokens: Math.max(maxTokens, 2048) }
                : { temperature, max_tokens: maxTokens }),
              messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages],
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error?.message || `${provider} HTTP ${res.status}`);
          text = data?.choices?.[0]?.message?.content || '';
          usedModel = data?.model || model;
          externalCallId = data?.id || null;
          inputTokens = Number(data?.usage?.prompt_tokens || 0);
          outputTokens = Number(data?.usage?.completion_tokens || 0);
          cacheReadTokens = Number(data?.usage?.prompt_tokens_details?.cached_tokens || 0);
          reasoningTokens = Number(data?.usage?.completion_tokens_details?.reasoning_tokens || 0);
          if (data?.usage?.cost !== undefined && data?.usage?.cost !== null) {
            confirmedCostOrig = Number(data.usage.cost);
            confirmedCurrency = 'USD';
          }
        }

        const ctxBreakdown = computeContextBreakdown({ ...ctxParts, output: text });
        const recorded = recordAiUsage({
          executionId,
          provider,
          requestedModel: model,
          usedModel,
          module: telemetry.module || 'general',
          feature: telemetry.feature || 'completion',
          agentId: telemetry.agentId || null,
          agentName: telemetry.agentName || null,
          contactId: telemetry.contactId || null,
          conversationId: telemetry.conversationId || null,
          projectId: telemetry.projectId || null,
          investigationId: telemetry.investigationId || null,
          externalCallId,
          inputTokens,
          outputTokens,
          cacheReadTokens,
          cacheWriteTokens,
          reasoningTokens,
          cacheIncludedInInput,
          confirmedCostOrig,
          confirmedCurrency,
          callsCount: attempt + 1,
          latencyMs: Date.now() - startedAt,
          status: 'ok',
          retryCount: attempt,
          contextBreakdown: ctxBreakdown,
          toolsUsed: telemetry.toolsUsed || [],
          roundsCount: telemetry.roundsCount || 1,
        });

        return {
          ok: true,
          text,
          usage: { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens },
          telemetry: recorded,
          budgetWarnings: budgetCheck.warnings,
        };
      } catch (err) {
        lastError = err?.message || String(err);
        if (attempt < attemptsLimit) {
          attempt += 1;
          continue;
        }
        recordAiUsage({
          executionId,
          provider,
          requestedModel: model,
          usedModel: model,
          module: telemetry.module || 'general',
          feature: telemetry.feature || 'completion',
          agentId: telemetry.agentId || null,
          agentName: telemetry.agentName || null,
          contactId: telemetry.contactId || null,
          conversationId: telemetry.conversationId || null,
          projectId: telemetry.projectId || null,
          investigationId: telemetry.investigationId || null,
          callsCount: attempt + 1,
          latencyMs: Date.now() - startedAt,
          status: 'error',
          retryCount: attempt,
          errorMessage: lastError,
          contextBreakdown: computeContextBreakdown(ctxParts),
          toolsUsed: telemetry.toolsUsed || [],
          roundsCount: telemetry.roundsCount || 1,
        });
        return { ok: false, error: lastError, text: '' };
      }
    }
    return { ok: false, error: lastError || 'Falha desconhecida', text: '' };
  } finally {
    for (const rid of budgetCheck.reservationIds || []) releaseBudgetReservation(rid);
  }
}

// live = mensagem real de um cliente no WhatsApp. Os lembretes de configuração ("conecte sua chave")
// só aparecem no simulador: no WhatsApp eles chegariam ao cliente final.
export async function processIncomingMessage(
  contactId,
  text,
  { live = false, fetchImpl = null, providerOverride = null, apiKeyOverride = null } = {}
) {
  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(contactId);
  if (!contact) return null;
  try { attributeFromText(contactId, text); } catch {}

  const products = listCatalogProducts();
  const agents = db.prepare('SELECT * FROM agents WHERE active = 1').all();
  const history = db
    .prepare('SELECT sender, body FROM messages WHERE contact_id = ? ORDER BY created_at DESC LIMIT 15')
    .all(contactId)
    .reverse();

  // Detect niche super-power triggers automatically (CNJ number or Website URL)
  let packInsight = '';
  let chosenAgent = agents.find((a) => a.role === 'sdr') || agents[0];
  const cnjMatch = text.match(/\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}/);
  const urlMatch = text.match(/https?:\/\/[^\s]+/i);

  if (cnjMatch) {
    chosenAgent = agents.find((a) => a.niche === 'advogado') || chosenAgent;
    const dj = await queryDataJudProcess(cnjMatch[0]);
    if (dj.ok) {
      packInsight = `[DataJud CNJ · ${dj.tribunal}] Classe: ${dj.classe}. Órgão: ${dj.orgaoJulgador}. ${dj.resumoCliente}`;
    } else {
      packInsight = `[DataJud CNJ] ${dj.error}`;
    }
  } else if (urlMatch) {
    const audit = await auditLeadWebsite(urlMatch[0]);
    if (audit.ok) {
      packInsight = `[Auditoria de Site] ${audit.pitchHook}`;
    }
  } else if (/pre[çc]o|valor|proposta|quanto custa|or[çc]amento/i.test(text)) {
    chosenAgent = agents.find((a) => a.role === 'closer') || chosenAgent;
  }

  const catalogSummary = products
    .filter((p) => p.item_type !== 'raw_material')
    .map((p) => {
      const availLabel =
        p.availability === 'paused'
          ? 'غير متاح (موقوف)'
          : p.production_capacity
            ? p.production_capacity.unlimited
              ? 'متاح'
              : `${p.production_capacity.producibleUnits} وحدة قابلة للإنتاج`
            : !p.track_stock
              ? 'متاح (خدمة/رقمي)'
              : (p.available_stock ?? 0) > 0
                ? `${p.available_stock} ${p.unit} متاح`
                : 'بدون مخزون (لا تعرضه)';
      const varLabel =
        Array.isArray(p.variants) && p.variants.length > 0
          ? ` | الخيارات: ${p.variants.filter((v) => v.active !== false).map((v) => `${v.name} ${sdg(v.price)}`).join(', ')}`
          : '';
      return `- ${p.name} [${p.category}] · ${sdg(p.price)}/${p.unit} · ${availLabel}${varLabel}: ${p.description}`;
    })
    .join('\n');

  const dossier = JSON.parse(contact.dossier_json || '{}');
  const companyProfile = getSetting('company_profile', null);
  let companyContextText = '';
  if (companyProfile && typeof companyProfile === 'object') {
    const lines = [];
    if (companyProfile.companyName) lines.push(`الشركة: ${companyProfile.companyName}${companyProfile.segment ? ` (${companyProfile.segment})` : ''}`);
    if (companyProfile.whatWeDo) lines.push(`ما نقدّمه: ${companyProfile.whatWeDo}`);
    if (companyProfile.whoWeServe) lines.push(`لمن نعمل (ICP): ${companyProfile.whoWeServe}`);
    if (companyProfile.differentials) lines.push(`الفروق الحقيقية: ${companyProfile.differentials}`);
    if (companyProfile.toneOfVoice) lines.push(`نبرة الصوت المطلوبة: ${companyProfile.toneOfVoice}`);
    if (companyProfile.businessHours) lines.push(`ساعات العمل: ${companyProfile.businessHours}`);
    if (companyProfile.serviceRules) lines.push(`قواعد خدمة العملاء: ${companyProfile.serviceRules}`);
    if (Array.isArray(companyProfile.blacklist) && companyProfile.blacklist.length) {
      lines.push(`قائمة الحجب (لا تخاطبها ولا تذكرها ولا تخدمها خارج السياسة): ${companyProfile.blacklist.join(', ')}`);
    }
    if (Array.isArray(companyProfile.forbiddenJargon) && companyProfile.forbiddenJargon.length) {
      lines.push(`كلمات ومصطلحات ممنوعة (لا تستخدمها في الجواب أبداً): ${companyProfile.forbiddenJargon.join(', ')}`);
    }
    if (lines.length) {
      companyContextText = `\n\nهوية الشركة وقواعدها:\n${lines.join('\n')}`;
    }
  }
  const agentPromptText = chosenAgent?.system_prompt || 'أنت مساعد تجاري استشاري على WhatsApp.';
  let skillPromptText = '';
  try {
    const skillIds = JSON.parse(chosenAgent?.skills_json || '[]');
    const storedSkills = getSetting('agent_skills_imported', []);
    const importedSkills = Array.isArray(storedSkills) ? storedSkills : [];
    skillPromptText = skillIds.map((id) => {
      const imported = importedSkills.find((skill) => skill.id === id);
      const instructions = AGENT_SKILL_INSTRUCTIONS[id] || imported?.instructions;
      return instructions ? `\n\nSkill ${id}: ${instructions}` : '';
    }).join('');
  } catch {}
  const crmText = `Catálogo:\n${catalogSummary}\nDossiê:\n${JSON.stringify(dossier)}`;
  const previousReplies = history
    .filter((m) => m.sender !== 'client')
    .slice(-3)
    .map((m) => String(m.body || '').trim())
    .filter(Boolean);
  const systemPrompt = buildSalespersonPrompt({
    agentPrompt: agentPromptText,
    companyContext: companyContextText,
    skills: skillPromptText,
    catalogSummary,
    dossier,
    stage: stageLabelFor(contact.stage),
    recentClientText: text,
    previousReplies,
    packInsight,
  });

  const aiMessages = history.map((m) => ({
    role: m.sender === 'client' ? 'user' : 'assistant',
    content: m.body,
  }));
  // آخر رسالة لازم تكون سؤال العميل الحالي.
  const lastTurn = aiMessages[aiMessages.length - 1];
  if (!lastTurn || lastTurn.role !== 'user' || normalizeReply(lastTurn.content) !== normalizeReply(text)) {
    aiMessages.push({ role: 'user', content: text });
  }

  const telemetryFor = {
    module: 'agents',
    feature: 'whatsapp_reply',
    agentId: chosenAgent?.id || null,
    agentName: chosenAgent?.name || 'Agente IA',
    contactId,
    conversationId: contactId,
    contextParts: {
      agent: agentPromptText,
      crm: crmText,
      tools: packInsight,
      history: aiMessages.slice(0, -1).map((m) => m.content).join('\n'),
      user: text,
    },
  };

  const askModel = (messages, temperature) => callBYOK({
    system: systemPrompt,
    messages,
    maxTokens: 600,
    temperature,
    ...(fetchImpl ? { fetchImpl } : {}),
    ...(providerOverride ? { providerOverride } : {}),
    ...(apiKeyOverride ? { apiKeyOverride } : {}),
    telemetry: telemetryFor,
  });

  let res = await askModel(aiMessages, 0.75);
  let replyText = cleanReply(res.text);
  // نفس الرد السابق ممنوع: محاولة ثانية بتعليم صريح، وإن كرر نرد بجملة محايدة.
  if (replyText && isRepeatOfPrevious(replyText, previousReplies)) {
    res = await askModel(
      [...aiMessages, { role: 'system', content: 'ممنوع تكرار أي رد سابق. اكتب رداً جديداً مختلفاً تماماً، يجيب سؤال العميل الحالي في 2-3 أسطر.' }],
      0.9
    );
    const second = cleanReply(res.text);
    replyText = second && !isRepeatOfPrevious(second, previousReplies) ? second : '';
  }

  // العميل اللي بيكتب بالعربي ما يستقبل رد برتغالي: محاولة تانية بتعليم صريح، وإن رجعت برتغالي نرد بعربي محايد.
  if (replyText && looksPortuguese(replyText) && guardReplyLanguage(replyText, text).replaced) {
    res = await askModel(
      [...aiMessages, { role: 'system', content: 'ممنوع الكتابة بالبرتغالية نهائياً. اكتب الرد بالعربي السوداني البسيط فقط، 2-3 أسطر، ويجيب سؤال العميل.' }],
      0.7
    );
    const retry = cleanReply(res.text);
    replyText = retry && !looksPortuguese(retry) && !isRepeatOfPrevious(retry, previousReplies)
      ? retry
      : guardReplyLanguage(replyText, text).text;
  }

  const aiCfgNow = getSetting('ai_config', {});
  const envAiNow = getEnvAiConfig();
  const aiProvider = String(aiCfgNow.provider || envAiNow?.provider || '');
  const aiModel = String(aiCfgNow.model || envAiNow?.model || '');
  let aiError = null;
  if (!replyText) {
    aiError = res.noKey
      ? 'مفتاح الذكاء الاصطناعي غير مضبوط، فما تولّد رد من النموذج. اضبط المفتاح في التوصيلات → الذكاء الاصطناعي.'
      : formatFriendlyAiError(res.error || '', aiProvider, aiModel);
    if (packInsight) {
      replyText = cleanReply(packInsight);
    } else {
      replyText = catalogPriceFallback(text, products, contactId);
    }
    if (replyText) {
      if (!live) replyText = `${replyText}\n(للتجربة فقط: ${aiError})`;
    } else {
      // رسالة محايدة قصيرة، مرة واحدة فقط: ما نكررها للعميل في نفس المحادثة.
      const neutral = neutralFallback(text);
      const lastAi = db
        .prepare("SELECT body, created_at FROM messages WHERE contact_id = ? AND sender = 'ai' ORDER BY created_at DESC LIMIT 1")
        .get(contactId);
      const sameRecent = lastAi
        && Date.now() - Date.parse(lastAi.created_at) < FALLBACK_REPEAT_WINDOW_MS
        && (lastAi.body || '').includes(neutral);
      if (sameRecent) {
        replyText = '';
        aiError = `${aiError} (ما تكرر الرد المحايد حتى لا يزعج العميل.)`;
      } else {
        replyText = live ? neutral : `${neutral}\n(للتجربة فقط: ${aiError})`;
      }
    }
  }

  // Lightweight live dossier enrichment (works with or without API key)
  const nextDossier = {
    ...dossier,
    lastIntent: text.slice(0, 140),
    pain: dossier.pain || (/site|lento|venda|processo|peso|dieta|estoque/i.test(text) ? text.slice(0, 120) : 'قيد الاستكشاف'),
    updatedAt: new Date().toISOString(),
  };
  if (packInsight) nextDossier.packInsight = packInsight;

  // Auto-match best product from catalog by keyword overlap
  let matchedProdId = contact.recommended_product_id;
  const lower = text.toLowerCase();
  for (const p of products) {
    const words = `${p.name} ${p.category}`.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (words.some((w) => lower.includes(w))) {
      matchedProdId = p.id;
      break;
    }
  }

  const now = new Date().toISOString();
  db.prepare('UPDATE contacts SET dossier_json = ?, recommended_product_id = ?, last_message_at = ? WHERE id = ?').run(
    JSON.stringify(nextDossier),
    matchedProdId || null,
    now,
    contactId
  );

  // ما في رد جديد (توليد فشل والرد المحايد اتكرر): ما نكتب ولا نرسل شي.
  if (!replyText) {
    return {
      messageId: null,
      agentName: chosenAgent?.name || 'Agente IA',
      replyText: '',
      packInsight,
      dossier: nextDossier,
      usedBYOK: res.ok,
      aiError,
      skippedRepeat: true,
    };
  }

  const msgId = uid('msg');
  db.prepare(
    'INSERT INTO messages (id, contact_id, sender, agent_name, body, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    msgId,
    contactId,
    'ai',
    chosenAgent?.name || 'Agente IA',
    replyText,
    JSON.stringify({ packInsight, byok: res.ok, aiError, aiProvider: aiProvider || null, aiModel: aiModel || null }),
    now
  );

  return {
    messageId: msgId,
    agentName: chosenAgent?.name || 'Agente IA',
    replyText,
    packInsight,
    dossier: nextDossier,
    usedBYOK: res.ok,
    aiError,
  };
}

export async function generateProposalForContact(contactId, productId) {
  const contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(contactId);
  if (!contact) throw new Error('جهة الاتصال غير موجودة');
  const product = productId
    ? db.prepare('SELECT * FROM products WHERE id = ?').get(productId)
    : db.prepare('SELECT * FROM products WHERE id = ?').get(contact.recommended_product_id) ||
      db.prepare('SELECT * FROM products WHERE active = 1 LIMIT 1').get();

  const dossier = JSON.parse(contact.dossier_json || '{}');
  const profile = getSetting('workspace_profile', { businessName: 'Nosso Escritório' });
  const amount = product ? Number(product.price) : Number(contact.deal_value || 0);
  const title = product ? `Proposta · ${product.name} para ${contact.name}` : `Proposta sob medida para ${contact.name}`;

  const crmPayload = `Empresa: ${profile.businessName}\nCliente: ${contact.name}\nDossiê: ${JSON.stringify(dossier)}\nProduto: ${JSON.stringify(product || {})}`;
  const aiRes = await callBYOK({
    system: 'Escreva uma proposta comercial objetiva, persuasiva e limpa em Markdown (PT-BR) pronta para enviar no WhatsApp.',
    messages: [{ role: 'user', content: crmPayload }],
    maxTokens: 500,
    telemetry: {
      module: 'proposals',
      feature: 'proposal_generation',
      contactId,
      contextParts: {
        system: 'اكتب عرضًا تجاريًا واضحًا ومقنعًا بصيغة Markdown بالعربية الفصحى، جاهزًا للإرسال على واتساب.',
        crm: crmPayload,
      },
    },
  });

  const contentMd =
    aiRes.ok && aiRes.text
      ? aiRes.text.trim()
      : `# ${title}\n\n**أُعدّ بواسطة:** ${profile.businessName}\n**لصالح:** ${contact.name}\n\n## ما فهمناه من حالتكم\n- **الاحتياج:** ${dossier.pain || dossier.summary || 'خدمة مخصصة حسب المحادثة على واتساب.'}\n- **الهدف / الاستعجال:** ${dossier.urgency || 'البدء فورًا'}\n\n## العرض المقترح\n- **الحل:** ${product?.name || 'مشروع مخصص'}\n- **الوصف:** ${product?.description || 'نطاق مخصص.'}\n- **المبلغ:** ${sdg(amount)}\n\n## الخطوة التالية\nأرسل كلمة **«موافق»** هنا على واتساب لنبدأ اليوم نفسه، أو أخبرني بالوقت المناسب لمكالمة قصيرة على Google Meet.`;

  const id = uid('prop');
  const now = new Date().toISOString();
  db.prepare(
    'INSERT INTO proposals (id, contact_id, product_id, title, amount, content_md, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, contactId, product?.id || null, title, amount, contentMd, 'draft', now);

  db.prepare("UPDATE contacts SET stage = 'proposta', deal_value = ? WHERE id = ?").run(amount, contactId);

  return db.prepare('SELECT * FROM proposals WHERE id = ?').get(id);
}
