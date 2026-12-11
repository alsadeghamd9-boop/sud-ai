/**
 * Camada inteligente da Consulta: fan-out multi-API, vínculo CRM,
 * ações (lead / esteira / cópia), typos e recusas com humor.
 */
import { db, uid } from './db.mjs';
import { PUBLIC_API_CATALOG } from './api-catalog.mjs';
import { getLiveMindMap, rebuildKnowledgeGraph } from './intel/graph.mjs';

function onlyDigits(s) {
  return String(s || '').replace(/\D/g, '');
}

function fold(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function lines(...parts) {
  return parts.filter((p) => p != null && String(p).trim() !== '').join('\n');
}

function clip(s, n = 100) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

const TYPO_MAP = [
  [/\bcpnj\b/g, 'cnpj'],
  [/\bcnpg\b/g, 'cnpj'],
  [/\bcnjp\b/g, 'cnpj'],
  [/\bcnpjj\b/g, 'cnpj'],
  [/\bceep\b/g, 'cep'],
  [/\bcep\s*de\b/g, 'cep '],
  [/\bproseso\b/g, 'processo'],
  [/\bproce[sc]o\b/g, 'processo'],
  [/\bproceço\b/g, 'processo'],
  [/\bprossesso\b/g, 'processo'],
  [/\bandamneto\b/g, 'andamento'],
  [/\bdolar\b/g, 'dolar'],
  [/\bdollar\b/g, 'dolar'],
  [/\bdominuo\b/g, 'dominio'],
  [/\bdomino\b/g, 'dominio'],
  [/\bdominio\b/g, 'dominio'],
  [/\bwhastapp\b/g, 'whatsapp'],
  [/\bwhtasapp\b/g, 'whatsapp'],
  [/\bwpp\b/g, 'whatsapp'],
  [/\btelefne\b/g, 'telefone'],
  [/\bteleofne\b/g, 'telefone'],
  [/\bemaiil\b/g, 'email'],
  [/\be-mail\b/g, 'email'],
  [/\bferiadso\b/g, 'feriados'],
  [/\bselicc\b/g, 'selic'],
  [/\bipcaa\b/g, 'ipca'],
  [/\besteiraa\b/g, 'esteira'],
  [/\bvincula(r)?\b/g, 'vincular'],
  [/\bsoicos\b/g, 'socios'],
  [/\bsocioa\b/g, 'socios'],
];

export function fixTypos(raw) {
  let q = String(raw || '');
  const lower = fold(q);
  let fixedLower = lower;
  for (const [re, to] of TYPO_MAP) fixedLower = fixedLower.replace(re, to);
  if (fixedLower === lower) return { question: q, corrected: false };
  // reaplica trocas no texto original de forma conservadora (só tokens ASCII)
  let out = q;
  const pairs = [
    [/cpnj/gi, 'CNPJ'],
    [/cnpg/gi, 'CNPJ'],
    [/cnjp/gi, 'CNPJ'],
    [/ceep/gi, 'CEP'],
    [/proseso/gi, 'processo'],
    [/proce[sc]o/gi, 'processo'],
    [/dominuo/gi, 'domínio'],
    [/whastapp/gi, 'whatsapp'],
    [/telefne/gi, 'telefone'],
    [/emaiil/gi, 'email'],
    [/feriadso/gi, 'feriados'],
    [/selicc/gi, 'SELIC'],
    [/ipcaa/gi, 'IPCA'],
    [/dollar/gi, 'dólar'],
  ];
  for (const [re, to] of pairs) out = out.replace(re, to);
  return { question: out, corrected: out !== q, from: q };
}

const CAPABLE_HINT = 'شركة (CNPJ)، عنوان (CEP)، قضية، صرف عملة، نطاق.';

const NONSENSE = [
  {
    test: (l) =>
      /^(oi+|ola+|eai+|eae+|hey+|hello+|bom dia|boa tarde|boa noite)\b/.test(l) &&
      !/\b(cnpj|cep|processo|dolar|selic|dominio)\b/.test(l),
    answer: () =>
      lines('مرحباً. أرسل CNPJ أو CEP أو رقم قضية أو نطاق… أستعلم وأربط في CRM.', CAPABLE_HINT),
  },
  {
    test: (l) => /\b(piada|conte uma piada|me faz rir|cant[ae] uma musica|horoscopo|horóscopo)\b/.test(l),
    answer: () =>
      lines('لا أقدّم هذا.', `أستطيع: ${CAPABLE_HINT}`),
  },
  {
    test: (l) =>
      /\b(qual o sentido da vida|voce me ama|casar comigo|me da dinheiro|hackear|invadir|gerar imagem|escrever codigo|redigir peticao|fazer peticao)\b/.test(
        l
      ),
    answer: () =>
      lines('لا أستطيع هذا.', `أستطيع: ${CAPABLE_HINT}`),
  },
  {
    test: (l) =>
      /^(osh|oxe|oxi|uei|ue|ué|ha+|hã+|hum+|hmm+|aff+|mds|nossa|serio|sério|wtf|hein|ahn+)\??!?\.?$/.test(
        l
      ),
    answer: () =>
      lines('هذا ليس سؤالاً.', `أرسل طلباً مفيداً: ${CAPABLE_HINT}`),
  },
  {
    test: (l) =>
      l.length < 2 ||
      /^(.)\1{4,}$/.test(l) ||
      /^(asdf|qwer|teste123|xxx+|kkk+)\b/.test(l),
    answer: () => lines('لم أفهم.', CAPABLE_HINT),
  },
];

export function refuseIfNonsense(question) {
  const l = fold(question).trim();
  for (const rule of NONSENSE) {
    if (rule.test(l)) {
      return {
        ok: true,
        title: 'استشارة',
        answer: rule.answer(),
        sources: [],
        intent: 'refuse',
        suggestions: [],
      };
    }
  }
  return null;
}

/** Recusa curta quando não há rota — sem dump do catálogo. */
export function softRefuse(question, { corrected, from } = {}) {
  const l = fold(question);
  let nudge = CAPABLE_HINT;
  if (/\b(cpf|rg|passaporte)\b/.test(l)) {
    nudge = 'CPF/RG ليست بيانات عامة. CNPJ الشركة نعم.';
  } else if (/\b(nota fiscal|nfe|xml fiscal)\b/.test(l)) {
    nudge = 'لا فاتورة ضريبية. CNPJ وCNAE والنطاق نعم.';
  } else if (/\b(whatsapp|wpp)\b/.test(l) && !/\b(cnpj|empresa|telefone)\b/.test(l)) {
    nudge = 'لا أرسل رسائل WhatsApp من هنا. أستطيع إيجاد هاتف عام من CNPJ.';
  } else if (/\b(contrato|peticao|petição|parecer)\b/.test(l)) {
    nudge = 'لا أكتب مذكرات قانونية. قضية CNJ وشركة (CNPJ) نعم.';
  } else if (/\b(preco|preço|orcamento|orçamento|proposta comercial)\b/.test(l)) {
    nudge = 'لا أُعدّ عروض سعر. أسعار عامة (دولار، SELIC، FIPE) نعم.';
  } else if (/\b(traduz|resumo de texto|escreve(r)? (email|e-mail|mensagem))\b/.test(l)) {
    nudge = 'لست كاتباً. أستعلم بيانات عامة وأربطها في CRM.';
  }
  return {
    ok: true,
    title: 'لا أستطيع هذا',
    answer: lines(
      'لا أستطيع هذا بالصيغة الحالية.',
      corrected && from ? `Li como: ${question}` : null,
      nudge
    ),
    sources: [],
    intent: 'soft_refuse',
    suggestions: [],
  };
}

function pick(...vals) {
  for (const v of vals) {
    if (v == null) continue;
    const s = String(v).trim();
    if (s && s !== '-' && s !== 'null' && s !== 'undefined') return s;
  }
  return '';
}

function normPhone(p) {
  const d = onlyDigits(p);
  if (d.length >= 10 && d.length <= 13) return d;
  return '';
}

function extractPhones(...blobs) {
  const found = new Set();
  for (const b of blobs) {
    const s = typeof b === 'string' ? b : JSON.stringify(b || {});
    for (const m of s.matchAll(/(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?\d{4,5}[-.\s]?\d{4}/g)) {
      const n = normPhone(m[0]);
      if (n) found.add(n);
    }
  }
  return [...found];
}

function extractEmails(...blobs) {
  const found = new Set();
  for (const b of blobs) {
    const s = typeof b === 'string' ? b : JSON.stringify(b || {});
    for (const m of s.matchAll(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi)) {
      const e = m[0].toLowerCase();
      if (!e.endsWith('.png') && !e.endsWith('.jpg')) found.add(e);
    }
  }
  return [...found];
}

function extractSites(...blobs) {
  const found = new Set();
  const block =
    /brasilapi|receitaws|opencnpj|minhareceita|googleapis|github|wikipedia|w3\.org|schema\.org|gov\.br$|ibge\.gov|bcb\.gov|httpbin|example\.com|localhost|cloudflare|clearbit|crt\.sh|rdap\.org|registro\.br$|^(gmail|hotmail|outlook|yahoo|icloud|live|uol|bol|terra)\./i;
  for (const b of blobs) {
    if (!b || typeof b !== 'object') continue;
    const candidates = [
      b.website,
      b.site,
      b.url,
      b.email,
      b.correio_eletronico,
      ...(Array.isArray(b.emails) ? b.emails : []),
    ];
    for (const c of candidates) {
      if (!c) continue;
      const raw = String(c);
      const fromUrl = raw.match(/https?:\/\/(?:www\.)?([a-z0-9.-]+\.[a-z]{2,})/i);
      const fromEmail = raw.match(/@([a-z0-9.-]+\.[a-z]{2,})/i);
      const host = (fromUrl?.[1] || fromEmail?.[1] || '').toLowerCase().replace(/^www\./, '');
      if (!host || block.test(host)) continue;
      // exige TLD real (com/br/org…) — bloqueia lixo tipo 94.30-8-00
      if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(host)) continue;
      if (/\d{2,}/.test(host.split('.').pop() || '')) continue;
      found.add(host);
    }
  }
  return [...found].slice(0, 4);
}

function mergeCompany(sources) {
  const bag = {};
  for (const src of sources) {
    if (!src || typeof src !== 'object') continue;
    Object.assign(bag, {
      razao: pick(bag.razao, src.razao_social, src.nome, src.name, src.company?.name),
      fantasia: pick(bag.fantasia, src.nome_fantasia, src.fantasia, src.alias),
      cnpj: pick(bag.cnpj, src.cnpj, src.taxId),
      situacao: pick(
        bag.situacao,
        src.descricao_situacao_cadastral,
        src.situacao,
        src.situacao_cadastral,
        src.status
      ),
      abertura: pick(bag.abertura, src.data_inicio_atividade, src.abertura, src.registered_at),
      porte: pick(bag.porte, src.porte, src.descricao_porte),
      natureza: pick(bag.natureza, src.natureza_juridica, src.natureza_juridica_descricao),
      capital: pick(bag.capital, src.capital_social, src.capital),
      cnae: pick(bag.cnae, src.cnae_fiscal_descricao, src.atividade_principal?.[0]?.text, src.cnae),
      cnaeCode: pick(bag.cnaeCode, src.cnae_fiscal, src.atividade_principal?.[0]?.code),
      logradouro: pick(bag.logradouro, src.logradouro, src.street, src.endereco?.logradouro),
      numero: pick(bag.numero, src.numero, src.number, src.endereco?.numero),
      complemento: pick(bag.complemento, src.complemento, src.endereco?.complemento),
      bairro: pick(bag.bairro, src.bairro, src.neighborhood, src.endereco?.bairro),
      municipio: pick(bag.municipio, src.municipio, src.cidade, src.city, src.endereco?.municipio),
      uf: pick(bag.uf, src.uf, src.state, src.endereco?.uf),
      cep: pick(bag.cep, src.cep, src.endereco?.cep),
      email: pick(bag.email, src.email, src.correio_eletronico),
      telefone: pick(bag.telefone, src.ddd_telefone_1, src.telefone, src.phone, src.ddd_telefone_2),
      efr: pick(bag.efr, src.efr),
      tipo: pick(bag.tipo, src.descricao_identificador_matriz_filial, src.tipo),
    });
  }
  const socios = [];
  for (const src of sources) {
    const qsa = src?.qsa || src?.quadro_socios || src?.socios || [];
    if (Array.isArray(qsa)) {
      for (const s of qsa) {
        const nome = pick(s.nome_socio, s.nome, s.name);
        if (nome && !socios.find((x) => x.nome === nome)) {
          socios.push({
            nome,
            qual: pick(s.qualificacao_socio, s.qual, s.qualificacao),
            faixa: pick(s.faixa_etaria, s.faixa),
          });
        }
      }
    }
  }
  const secundarias = [];
  for (const src of sources) {
    const list = src?.cnaes_secundarios || src?.atividades_secundarias || [];
    if (Array.isArray(list)) {
      for (const a of list) {
        const text = pick(a.descricao, a.text, a.code && a.text);
        const code = pick(a.codigo, a.code);
        const label = code && text ? `${code} — ${text}` : text || code;
        if (label && !secundarias.includes(label)) secundarias.push(label);
      }
    }
  }
  return { ...bag, socios, secundarias };
}

export async function dossierCnpj(cnpj, hitCatalog) {
  const digits = onlyDigits(cnpj);
  if (digits.length !== 14) {
    return {
      ok: false,
      title: 'CNPJ',
      answer: 'أرسل CNPJ بـ 14 رقماً. مثال: 04.656.148/0001-75',
      sources: [],
    };
  }

  const ids = ['cat_cnpj', 'cat_receitaws', 'cat_minhareceita', 'cat_brasil_api_cnpj_alt'];
  const settled = await Promise.all(ids.map((id) => hitCatalog(id, digits)));
  const okSources = settled.filter((r) => r.ok && r.json);
  const company = mergeCompany(okSources.map((r) => r.json));
  const phones = [
    ...new Set(
      [
        normPhone(company.telefone),
        ...extractPhones(...okSources.map((r) => r.json)),
      ]
        .map(normPhone)
        .filter((p) => p && p.length >= 10 && p.length <= 11 && !digits.startsWith(p) && !p.startsWith(digits.slice(0, 10)))
    ),
  ];
  const emails = [
    ...new Set([company.email, ...extractEmails(...okSources.map((r) => r.json))].filter(Boolean)),
  ];
  const sites = extractSites(...okSources.map((r) => r.json));

  // CNAE detalhe + CEP geo em paralelo quando der
  const side = [];
  if (company.cnaeCode) side.push(hitCatalog('cat_cnae', onlyDigits(company.cnaeCode).slice(0, 5)));
  if (company.cep) side.push(hitCatalog('cat_cep', onlyDigits(company.cep)));
  const sideResults = side.length ? await Promise.all(side) : [];

  let cnaeExtra = '';
  let geoLine = '';
  for (const r of sideResults) {
    if (r.toolId === 'cat_cnae' && r.ok) {
      cnaeExtra = pick(r.json?.descricao, r.json?.atividades?.[0]?.descricao);
    }
    if ((r.toolId === 'cat_cep' || r.toolId === 'cat_viacep') && r.ok && r.json) {
      const loc = r.json.location?.coordinates;
      if (loc) geoLine = `Geo: ${loc.latitude}, ${loc.longitude}`;
    }
  }

  if (!okSources.length) {
    return {
      ok: false,
      title: 'CNPJ',
      answer: 'لا مصدر عام رد على هذا CNPJ الآن. أعد المحاولة بعد ثوانٍ.',
      sources: settled.map((r) => ({ name: r.toolName, toolId: r.toolId, note: r.error || `HTTP ${r.status}` })),
    };
  }

  const endereco = [company.logradouro, company.numero, company.complemento, company.bairro]
    .filter(Boolean)
    .join(', ');
  const cidadeUf = [company.municipio, company.uf].filter(Boolean).join(' / ');

  const answer = lines(
    company.razao || 'شركة',
    company.fantasia ? `الاسم التجاري: ${company.fantasia}` : null,
    `CNPJ: ${digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')} · ${company.situacao || 'الحالة —'}`,
    company.tipo ? `النوع: ${company.tipo}` : null,
    company.abertura ? `تاريخ الفتح: ${company.abertura}` : null,
    company.porte ? `الحجم: ${company.porte}` : null,
    company.natureza ? `الطبيعة القانونية: ${company.natureza}` : null,
    company.capital ? `رأس المال: ${company.capital}` : null,
    '',
    'النشاط',
    company.cnae || cnaeExtra
      ? `رمز النشاط: ${company.cnaeCode ? `${company.cnaeCode} — ` : ''}${company.cnae || cnaeExtra}`
      : 'رمز النشاط: —',
    company.secundarias?.length
      ? `أنشطة ثانوية:\n${company.secundarias
          .slice(0, 6)
          .map((s) => `· ${clip(s, 90)}`)
          .join('\n')}`
      : null,
    '',
    'العنوان',
    endereco || '—',
    cidadeUf ? `${cidadeUf}${company.cep ? ` · الرمز البريدي ${company.cep}` : ''}` : company.cep ? `الرمز البريدي ${company.cep}` : null,
    geoLine || null,
    '',
    'جهات اتصال عامة',
    phones.length ? `الهاتف: ${phones.join(' · ')}` : 'الهاتف: —',
    emails.length ? `البريد الإلكتروني: ${emails.join(' · ')}` : 'البريد الإلكتروني: —',
    sites.length ? `الموقع: ${sites.join(' · ')}` : null,
    '',
    company.socios?.length
      ? `الشركاء\n${company.socios
          .slice(0, 8)
          .map((s) => `· ${s.nome}${s.qual ? ` — ${s.qual}` : ''}`)
          .join('\n')}`
      : null,
    '',
    `المصادر: ${okSources.map((r) => r.toolName).join(', ')}`
  );

  const entities = {
    kind: 'company',
    cnpj: digits,
    name: company.razao || company.fantasia || digits,
    fantasy: company.fantasia || '',
    phones,
    emails,
    sites,
    city: company.municipio || '',
    uf: company.uf || '',
    cep: onlyDigits(company.cep),
    address: endereco,
    cnae: company.cnae || '',
    situation: company.situacao || '',
  };

  const matches = findCrmMatches(entities);
  const actions = buildActions(entities, matches);

  return {
    ok: true,
    title: clip(company.fantasia || company.razao || digits, 42),
    answer,
    sources: settled.map((r) => ({
      name: r.toolName,
      toolId: r.toolId,
      ms: r.ms,
      note: r.ok ? 'تم' : r.error || `HTTP ${r.status}`,
    })),
    data: { company, raw: okSources.map((r) => ({ id: r.toolId, json: r.json })) },
    entities,
    matches,
    actions,
    intent: 'dossier_cnpj',
  };
}

export async function dossierDomain(domain, hitCatalog) {
  const host = String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^www\./, '');
  if (!host || !host.includes('.')) {
    return {
      ok: false,
      title: 'النطاق',
      answer: 'أرسل نطاقاً صالحاً. مثال: google.com.br أو nubank.com.br',
      sources: [],
    };
  }

  const jobs = [
    hitCatalog('cat_registrobr', host),
    hitCatalog('cat_registrobr_brasilapi', host),
    hitCatalog('cat_rdap_com', host),
    hitCatalog('cat_dns_google', host),
    hitCatalog('cat_crtsh', host),
  ];
  const settled = await Promise.all(jobs);
  const rdap = settled.find((r) => r.toolId === 'cat_registrobr' && r.ok)?.json
    || settled.find((r) => r.toolId === 'cat_rdap_com' && r.ok)?.json
    || null;
  const brApi = settled.find((r) => r.toolId === 'cat_registrobr_brasilapi')?.json;
  const dns = settled.find((r) => r.toolId === 'cat_dns_google' && r.ok)?.json;
  const ssl = settled.find((r) => r.toolId === 'cat_crtsh' && r.ok)?.json;

  const status = pick(
    Array.isArray(rdap?.status) ? rdap.status.join(', ') : '',
    brApi?.status_code != null ? `الرمز ${brApi.status_code}` : '',
    brApi?.status
  );
  const events = (rdap?.events || [])
    .map((e) => `${e.eventAction}: ${String(e.eventDate || '').slice(0, 10)}`)
    .filter(Boolean);
  const dnsLines = (dns?.Answer || []).map((a) => `· ${a.name} → ${a.data}`);
  const sslLines = (Array.isArray(ssl) ? ssl : [])
    .slice(0, 6)
    .map((c) => `· ${c.common_name || c.name_value} — ${String(c.not_before || '').slice(0, 10)}`);

  const answer = lines(
    host,
    status ? `الحالة: ${status}` : null,
    events.length ? `الأحداث: ${events.join(' · ')}` : null,
    brApi?.hosts?.length ? `الخوادم المسجّلة: ${brApi.hosts.join(', ')}` : null,
    '',
    dnsLines.length ? `سجلات DNS\n${dnsLines.join('\n')}` : 'سجلات DNS: لا استجابة الآن',
    '',
    sslLines.length ? `شهادات SSL\n${sslLines.join('\n')}` : null,
    '',
    `الشعار: https://logo.clearbit.com/${host}`,
    '',
    `المصادر: ${settled.filter((r) => r.ok).map((r) => r.toolName).join(', ') || '—'}`
  );

  const entities = {
    kind: 'domain',
    name: host,
    sites: [host],
    phones: [],
    emails: extractEmails(rdap, brApi),
    cnpj: '',
    city: '',
    uf: '',
  };
  const matches = findCrmMatches(entities);
  const actions = buildActions(entities, matches);

  return {
    ok: settled.some((r) => r.ok),
    title: host,
    answer,
    sources: settled.map((r) => ({
      name: r.toolName,
      toolId: r.toolId,
      ms: r.ms,
      note: r.ok ? 'تم' : r.error || `HTTP ${r.status}`,
    })),
    entities,
    matches,
    actions,
    intent: 'dossier_domain',
    data: { rdap, brApi, dns, ssl },
  };
}

export function findCrmMatches(entities) {
  if (!entities) return [];
  const hits = [];
  const seen = new Set();

  const push = (row, reason) => {
    if (!row || seen.has(row.id)) return;
    seen.add(row.id);
    hits.push({
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email || '',
      doc: row.doc || '',
      stage: row.stage,
      origin_campaign: row.origin_campaign || '',
      origin_source: row.origin_source || '',
      last_message_at: row.last_message_at || '',
      reason,
    });
  };

  try {
    const contactCols =
      'id, name, phone, email, doc, stage, origin_campaign, origin_source, last_message_at';
    if (entities.cnpj) {
      const byDoc = db
        .prepare(
          `SELECT ${contactCols} FROM contacts WHERE REPLACE(REPLACE(REPLACE(doc, '.', ''), '/', ''), '-', '') = ?`
        )
        .all(entities.cnpj);
      for (const r of byDoc) push(r, 'نفس CNPJ في الملف');
    }
    for (const phone of entities.phones || []) {
      const variants = [phone];
      if (phone.length === 11) variants.push(phone.slice(2), '55' + phone);
      if (phone.length === 13 && phone.startsWith('55')) variants.push(phone.slice(2));
      for (const v of variants) {
        const row = db.prepare(`SELECT ${contactCols} FROM contacts WHERE phone = ?`).get(v);
        if (row) push(row, `الهاتف ${v}`);
      }
    }
    for (const email of entities.emails || []) {
      const row = db
        .prepare(`SELECT ${contactCols} FROM contacts WHERE lower(email) = lower(?)`)
        .get(email);
      if (row) push(row, `البريد ${email}`);
    }
    // processo / domínio no dossiê ou notes
    if (entities.processNumber) {
      const like = `%${entities.processNumber}%`;
      const rows = db
        .prepare(
          `SELECT ${contactCols} FROM contacts
           WHERE notes LIKE ? OR dossier_json LIKE ? LIMIT 8`
        )
        .all(like, like);
      for (const r of rows) push(r, 'قضية في السجل');
    }
    if (entities.sites?.[0]) {
      const like = `%${entities.sites[0]}%`;
      const rows = db
        .prepare(
          `SELECT ${contactCols} FROM contacts
           WHERE notes LIKE ? OR dossier_json LIKE ? OR email LIKE ? LIMIT 8`
        )
        .all(like, like, `%@${entities.sites[0]}%`);
      for (const r of rows) push(r, 'نطاق مرتبط بالملف');
    }
    // nome fantasia / razão → LIKE no CRM
    const nameHint = entities.fantasy || entities.name;
    if (nameHint && String(nameHint).length >= 3) {
      const like = `%${String(nameHint).slice(0, 40)}%`;
      const rows = db
        .prepare(
          `SELECT ${contactCols} FROM contacts WHERE name LIKE ? COLLATE NOCASE LIMIT 5`
        )
        .all(like);
      for (const r of rows) push(r, 'اسم مشابه في القاعدة');
    }
  } catch {
    /* schema parcial */
  }
  return hits.slice(0, 8);
}

export function buildActions(entities, matches = []) {
  const actions = [];
  if (!entities) return actions;

  for (const email of [...new Set(entities.emails || [])]) {
    actions.push({ id: 'copy_email', label: `انسخ البريد`, value: email, kind: 'copy' });
  }
  for (const site of entities.sites || []) {
    actions.push({ id: 'copy_site', label: 'انسخ رابط الموقع', value: site.startsWith('http') ? site : `https://${site}`, kind: 'copy' });
  }
  for (const phone of entities.phones || []) {
    actions.push({
      id: 'copy_phone',
      label: 'انسخ واتساب',
      value: phone,
      wa: `https://wa.me/55${phone.replace(/^55/, '')}`,
      kind: 'copy',
    });
  }
  if (entities.cnpj) {
    actions.push({ id: 'copy_cnpj', label: 'انسخ السجل التجاري', value: entities.cnpj, kind: 'copy' });
  }
  if (entities.processNumber) {
    actions.push({
      id: 'copy_process',
      label: 'انسخ رقم القضية',
      value: entities.processNumber,
      kind: 'copy',
    });
  }

  actions.push({
    id: 'create_lead',
    label: 'حوّله إلى عميل محتمل',
    kind: 'crm',
    payload: {
      name: entities.name || entities.fantasy || entities.sites?.[0] || 'عميل محتمل من الاستعلام',
      phone: entities.phones?.[0] || '',
      email: entities.emails?.[0] || '',
      doc: entities.cnpj || '',
      city: [entities.city, entities.uf].filter(Boolean).join(' / '),
      notes: buildSeedNotes(entities),
      stage: 'novo',
      origin_source: 'consulta',
      origin_medium: entities.kind || 'enrichment',
      origin_campaign: entities.cnpj || entities.sites?.[0] || entities.processNumber || '',
      tags: ['consulta', entities.kind].filter(Boolean),
    },
  });

  actions.push({
    id: 'pipeline',
    label: 'أضفه إلى المسار',
    kind: 'crm',
    payload: {
      name: entities.name || entities.fantasy || 'Lead consulta',
      phone: entities.phones?.[0] || '',
      email: entities.emails?.[0] || '',
      doc: entities.cnpj || '',
      city: [entities.city, entities.uf].filter(Boolean).join(' / '),
      notes: buildSeedNotes(entities),
      stage: 'qualificado',
      origin_source: 'consulta',
      origin_medium: 'pipeline',
      origin_campaign: entities.cnpj || entities.sites?.[0] || '',
      tags: ['consulta', 'esteira', entities.kind].filter(Boolean),
    },
  });

  for (const m of matches) {
    actions.push({
      id: 'link_customer',
      label: `اربط · ${m.name}`,
      kind: 'crm',
      payload: {
        contactId: m.id,
        patch: {
          doc: entities.cnpj || undefined,
          email: entities.emails?.[0] || undefined,
          city: entities.city || undefined,
          enrichment: entities,
        },
      },
    });
  }

  if (!matches.length && (entities.cnpj || entities.processNumber || entities.sites?.length)) {
    actions.push({
      id: 'link_search',
      label: 'ابحث عن عميل للربط',
      kind: 'nav',
      href: '#clientes',
    });
  }

  const seen = new Set();
  return actions.filter((a) => {
    const key = `${a.id}|${a.label}|${a.value || a.payload?.contactId || ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function buildSeedNotes(entities) {
  const bits = [];
  if (entities.cnpj) bits.push(`CNPJ ${entities.cnpj}`);
  if (entities.cnae) bits.push(`CNAE ${entities.cnae}`);
  if (entities.situation) bits.push(`الحالة ${entities.situation}`);
  if (entities.address) bits.push(entities.address);
  if (entities.processNumber) bits.push(`قضية ${entities.processNumber}`);
  if (entities.sites?.length) bits.push(`الموقع ${entities.sites.join(', ')}`);
  bits.push('المصدر: استعلام sud-ai');
  return bits.join(' · ').slice(0, 500);
}

export function attachProcessEntities(dj) {
  const entities = {
    kind: 'process',
    name: `قضية ${dj.numeroProcesso || ''}`.trim(),
    processNumber: onlyDigits(dj.numeroProcesso || ''),
    processDisplay: dj.numeroProcesso || '',
    tribunal: dj.tribunal || '',
    classe: dj.classe || '',
    phones: [],
    emails: [],
    sites: [],
    cnpj: '',
    city: '',
    uf: '',
  };
  const matches = findCrmMatches(entities);
  const actions = buildActions(entities, matches);
  return { entities, matches, actions };
}

export function applyConsultAction(body = {}) {
  const action = String(body.action || body.id || '');
  const payload = body.payload || {};

  // Copiloto prescritivo: prepara artefato, não envia WhatsApp sozinho
  if (action === 'propose_followup') {
    const contact = db.prepare('SELECT name FROM contacts WHERE id=?').get(payload.contactId || '');
    if (!contact) return {ok:false,error:'جهة الاتصال غير موجودة.'};
    const name = contact.name.split(' ')[0];
    const latest = db.prepare("SELECT body FROM messages WHERE sender='client' AND contact_id=? ORDER BY julianday(created_at) DESC,rowid DESC LIMIT 1").get(payload.contactId);
    const draft = latest ? `مرحباً ${name}! ذكرت “${latest.body.slice(0,140)}”. هل نكمل من هنا؟` : `مرحباً ${name}، عدت إلى محادثتك. أساعدك على المتابعة فيما اتفقنا عليه؟`;
    return {
      ok: true,
      action,
      prepared: true,
      draft,
      contactId: payload.contactId || null,
      message: `جهّزت المتابعة لـ ${name} — الإرسال يدوي وتحت سيطرتك.`,
    };
  }
  if (action === 'propose_agent_prompt_patch') {
    return {
      ok: true,
      action,
      prepared: true,
      agentId: payload.agentId || null,
      note: payload.note || '',
      message: 'أُعدّ اقتراح التعليمات للمراجعة في الوكلاء.',
    };
  }

  if (action === 'create_lead' || action === 'pipeline') {
    // Mover contato existente por id (ação prescritiva confirmada)
    if (payload.contactId && action === 'pipeline') {
      const cur = db.prepare('SELECT * FROM contacts WHERE id = ?').get(payload.contactId);
      if (!cur) return { ok: false, error: 'جهة الاتصال غير موجودة.' };
      const stage = String(payload.stage || 'qualificacao');
      return enrichExisting(cur, payload, stage);
    }
    let phone = onlyDigits(payload.phone || '');
    const name = String(payload.name || '').trim() || 'عميل محتمل من الاستعلام';
    if (!phone) {
      // telefone sintético único pra não travar lead PJ sem número público
      phone = `55${Date.now().toString().slice(-9)}`;
    }
    const existing = db.prepare('SELECT * FROM contacts WHERE phone = ?').get(phone);
    if (existing) {
      return enrichExisting(
        existing,
        payload,
        action === 'pipeline' ? payload.stage || 'qualificacao' : null
      );
    }
    const id = uid('cnt');
    const now = new Date().toISOString();
    const tags = Array.isArray(payload.tags) ? payload.tags : ['consulta'];
    const dossier = {
      tags,
      enrichment: payload.enrichment || null,
      fromConsult: true,
      consultedAt: now,
    };
    db.prepare(
      `INSERT INTO contacts (id, name, phone, stage, niche, deal_value, dossier_json, last_message_at, created_at,
        email, doc, city, notes, origin_source, origin_medium, origin_campaign, origin_at)
       VALUES (?, ?, ?, ?, 'geral', 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      name,
      phone,
      payload.stage || (action === 'pipeline' ? 'qualificacao' : 'novo'),
      JSON.stringify(dossier),
      now,
      now,
      String(payload.email || ''),
      String(payload.doc || ''),
      String(payload.city || ''),
      String(payload.notes || ''),
      String(payload.origin_source || 'consulta').toLowerCase(),
      String(payload.origin_medium || '').toLowerCase(),
      String(payload.origin_campaign || ''),
      now
    );
    const row = db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    return {
      ok: true,
      action,
      contact: { ...row, dossier },
      message:
        action === 'pipeline'
          ? `${name} في المسار (${payload.stage || 'qualificacao'}).`
          : `أُنشئ عميل محتمل: ${name}.`,
    };
  }

  if (action === 'link_customer') {
    const contactId = payload.contactId;
    const cur = db.prepare('SELECT * FROM contacts WHERE id = ?').get(contactId);
    if (!cur) return { ok: false, error: 'العميل غير موجود.' };
    return enrichExisting(cur, payload.patch || payload, null);
  }

  return { ok: false, error: `إجراء غير معروف: ${action}` };
}

function enrichExisting(cur, patch = {}, forceStage = null) {
  const dossier = JSON.parse(cur.dossier_json || '{}');
  const enrichment = {
    ...(dossier.enrichment || {}),
    ...(patch.enrichment || {}),
    linkedAt: new Date().toISOString(),
  };
  if (patch.doc || patch.enrichment?.cnpj) enrichment.cnpj = patch.doc || patch.enrichment.cnpj;
  if (patch.enrichment?.processNumber) {
    const list = Array.isArray(enrichment.processes) ? enrichment.processes : [];
    if (!list.includes(patch.enrichment.processNumber)) list.push(patch.enrichment.processNumber);
    enrichment.processes = list.slice(0, 20);
  }
  if (patch.enrichment?.sites) {
    enrichment.sites = [...new Set([...(enrichment.sites || []), ...patch.enrichment.sites])].slice(0, 10);
  }
  const nextDoc = pick(patch.doc, enrichment.cnpj, cur.doc);
  const nextEmail = pick(patch.email, patch.enrichment?.emails?.[0], cur.email);
  const nextCity = pick(patch.city, patch.enrichment?.city, cur.city);
  const noteExtra = patch.enrichment?.processNumber
    ? `Processo ${patch.enrichment.processNumber}`
    : patch.enrichment?.cnpj
      ? `CNPJ ${patch.enrichment.cnpj}`
      : '';
  const nextNotes = [cur.notes, noteExtra].filter(Boolean).join(' · ').slice(0, 800);
  const tags = [...new Set([...(dossier.tags || []), 'consulta', 'enriquecido'])].slice(0, 12);
  const nextDossier = { ...dossier, tags, enrichment, fromConsult: true };
  const stage = forceStage || cur.stage;
  db.prepare(
    `UPDATE contacts SET email = ?, doc = ?, city = ?, notes = ?, stage = ?, dossier_json = ? WHERE id = ?`
  ).run(nextEmail, nextDoc, nextCity, nextNotes, stage, JSON.stringify(nextDossier), cur.id);
  const row = db.prepare('SELECT * FROM contacts WHERE id = ?').get(cur.id);
  return {
    ok: true,
    action: 'link_customer',
    contact: { ...row, dossier: nextDossier },
    message: `حُدّث ملف ${cur.name}.`,
  };
}

export function getMindMap(opts = {}) {
  try {
    if (opts.rebuild) rebuildKnowledgeGraph();
    const live = getLiveMindMap(opts);
    if (live?.nodes?.length) return live;
  } catch (err) {
    console.warn('[getMindMap] استخدام الخريطة الثابتة:', err.message);
  }
  // Fallback mínimo se o grafo falhar
  return {
    title: 'الاستعلام ↔ نظام العملاء',
    live: false,
    nodes: [
      { id: 'consulta', label: 'الاستعلام', blurb: 'المحرك', group: 'hub' },
      { id: 'crm', label: 'نظام العملاء', blurb: 'جهات الاتصال · الرسائل · الطلبات', group: 'crm' },
      {
        id: 'apis',
        label: `${PUBLIC_API_CATALOG.length} APIs`,
        blurb: 'كتالوج عام',
        group: 'data',
      },
    ],
    edges: [
      ['consulta', 'crm'],
      ['consulta', 'apis'],
    ],
    branches: [],
    legend: ['نسخة احتياطية — أعد بناء الخريطة'],
  };
}
