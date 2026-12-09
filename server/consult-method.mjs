/**
 * MÉTODO DA CONSULTA (o que uma IA de operação faz)
 *
 * 1. ENTENDER   — tipar, corrigir typo, extrair assunto
 * 2. LEMBRAR    — conhecimento salvo + CRM + marcas locais
 * 3. ROTEAR     — atalho duro (CNPJ/CEP/processo/câmbio) ou who_is/site
 * 4. BUSCAR     — camadas: local → wiki → DNS/site → GitHub → web curta
 * 5. MONTAR     — board só com entidade; senão texto curto
 * 6. AGIR       — lead / esteira / copiar / abrir ficha
 * 7. FALHAR BEM — se zero achado: frase zoada + “formule melhor, chefe”
 * 8. APRENDER   — pessoa pode SALVAR o que a busca achou (persistente)
 */

import { db, uid } from './db.mjs';

export const CONSULT_METHOD = {
  version: 1,
  name: 'الاستعلام · المنهج التشغيلي',
  steps: [
    { id: 'entender', label: 'الفهم', do: 'تصحيح الأخطاء واستخراج الموضوع وتحديد النية.' },
    { id: 'lembrar', label: 'التذكر', do: 'المعرفة المحفوظة وCRM والأسماء المحلية.' },
    { id: 'rotear', label: 'التوجيه', do: 'مسار مباشر (CNPJ/CEP/قضية) أو who_is/الموقع.' },
    { id: 'buscar', label: 'البحث', do: 'طبقات: محلي → ويكي → DNS/الموقع → GitHub → الويب.' },
    { id: 'montar', label: 'التركيب', do: 'لوحة عند وجود كيان؛ وإلا جواب قصير.' },
    { id: 'agir', label: 'التصرف', do: 'عميل محتمل، مسار، نسخ، فتح الملف.' },
    { id: 'falhar', label: 'الفشل الحسن', do: 'لا نتيجة → رسالة واضحة وطلب صياغة أخرى.' },
    { id: 'aprender', label: 'التعلم', do: 'المستخدم يحفظ ما وجده البحث.' },
  ],
};

const MISS_LINES = [
  'لم أجد هذا في المصادر المتاحة.',
  'لم يظهر أي شيء بهذا الاسم في البحث.',
  'لا نتائج. جرّب صياغة أوضح.',
  'لم أعثر على نتيجة. أضف CNPJ أو اسم النطاق أو الاسم الرسمي.',
  'البحث لم يرجع شيئاً. أعد الصياغة من فضلك.',
  'لم أنجح. أعطني مرجعاً: موقع، CNPJ، رقم قضية…',
  'بحثت ولم أجد. جرّب صيغة مختلفة.',
  'لا ملف بهذا الاسم. أرسل النطاق أو رقم CNPJ.',
];

const MISS_NUDGES = [
  'مثال: `من هي Korely` · `نطاق notholy.com` · `CNPJ 00.000.000/0001-91`.',
  'الاسم وحده قد لا يكفي. الموقع أو رقم CNPJ يحسم الأمر.',
  'أعيد السؤال الغامض بصياغة أوضح.',
];

function fold(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function ensureKnowledgeTable() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS consult_knowledge (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      blurb TEXT NOT NULL DEFAULT '',
      site TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      payload_json TEXT NOT NULL DEFAULT '{}',
      hits INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

ensureKnowledgeTable();

export function knowledgeKey(name) {
  return fold(name).replace(/[^a-z0-9]+/g, '').slice(0, 64);
}

export function getKnowledge(nameOrKey) {
  const key = knowledgeKey(nameOrKey);
  if (!key) return null;
  const row = db.prepare('SELECT * FROM consult_knowledge WHERE key = ?').get(key);
  if (!row) return null;
  let tags = [];
  let payload = {};
  try {
    tags = JSON.parse(row.tags_json || '[]');
  } catch {}
  try {
    payload = JSON.parse(row.payload_json || '{}');
  } catch {}
  return {
    id: row.id,
    key: row.key,
    name: row.name,
    blurb: row.blurb,
    site: row.site,
    tags,
    payload,
    hits: row.hits,
    updatedAt: row.updated_at,
  };
}

export function listKnowledge(limit = 40) {
  return db
    .prepare(
      'SELECT id, key, name, blurb, site, tags_json, hits, updated_at FROM consult_knowledge ORDER BY updated_at DESC LIMIT ?'
    )
    .all(limit)
    .map((row) => {
      let tags = [];
      try {
        tags = JSON.parse(row.tags_json || '[]');
      } catch {}
      return {
        id: row.id,
        key: row.key,
        name: row.name,
        blurb: row.blurb,
        site: row.site,
        tags,
        hits: row.hits,
        updatedAt: row.updated_at,
      };
    });
}

export function saveKnowledge({ name, blurb = '', site = '', tags = [], payload = {} }) {
  const key = knowledgeKey(name);
  if (!key || !String(name || '').trim()) {
    return { ok: false, error: 'أدخل اسماً للحفظ.' };
  }
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT id, hits FROM consult_knowledge WHERE key = ?').get(key);
  if (existing) {
    db.prepare(
      `UPDATE consult_knowledge
       SET name = ?, blurb = ?, site = ?, tags_json = ?, payload_json = ?, hits = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      String(name).trim(),
      String(blurb || ''),
      String(site || ''),
      JSON.stringify(tags || []),
      JSON.stringify(payload || {}),
      Number(existing.hits || 0) + 1,
      now,
      existing.id
    );
    return { ok: true, id: existing.id, key, updated: true };
  }
  const id = uid('know');
  db.prepare(
    `INSERT INTO consult_knowledge
      (id, key, name, blurb, site, tags_json, payload_json, hits, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  ).run(
    id,
    key,
    String(name).trim(),
    String(blurb || ''),
    String(site || ''),
    JSON.stringify(tags || []),
    JSON.stringify(payload || {}),
    now,
    now
  );
  return { ok: true, id, key, created: true };
}

export function bumpKnowledgeHit(nameOrKey) {
  const key = knowledgeKey(nameOrKey);
  if (!key) return;
  db.prepare(
    'UPDATE consult_knowledge SET hits = hits + 1, updated_at = ? WHERE key = ?'
  ).run(new Date().toISOString(), key);
}

export function deleteKnowledge(idOrKey) {
  const byId = db.prepare('DELETE FROM consult_knowledge WHERE id = ?').run(idOrKey);
  if (byId.changes) return { ok: true };
  const key = knowledgeKey(idOrKey);
  const byKey = db.prepare('DELETE FROM consult_knowledge WHERE key = ?').run(key);
  return { ok: byKey.changes > 0 };
}

/** Frase zoada + pedido de reformular — método passo 7 */
export function missAnswer(subject = '', { tried = [] } = {}) {
  const who = subject ? `**${subject}**` : 'هذا';
  return {
    ok: true,
    title: 'لم أجد',
    answer: [pick(MISS_LINES), `بخصوص ${who}.`, tried.length ? `Tentei: ${tried.join(' · ')}.` : null, pick(MISS_NUDGES)]
      .filter(Boolean)
      .join('\n'),
    intent: 'miss',
    suggestions: subject
      ? [`نطاق ${knowledgeKey(subject) || 'empresa'}.com`, `CNPJ لـ ${subject}`, 'مساعدة']
      : ['مساعدة'],
    followUps: subject ? [`نطاق ${knowledgeKey(subject)}.com`, 'صغ السؤال مع CNPJ'] : ['مساعدة'],
    methodStep: 'falhar',
  };
}

/** Soft refuse com o mesmo espírito do método (sem dump de API) */
export function methodRefuse(question, { corrected, from, nudge } = {}) {
  return {
    ok: true,
    title: 'لم أستطع',
    answer: [
      pick(MISS_LINES),
      corrected && from ? `فهمت السؤال: ${question}` : null,
      nudge || pick(MISS_NUDGES),
    ]
      .filter(Boolean)
      .join('\n'),
    intent: 'soft_refuse',
    suggestions: [],
    methodStep: 'falhar',
  };
}

export function attachMethodMeta(payload, step) {
  if (!payload || typeof payload !== 'object') return payload;
  const intent = String(payload.intent || '');
  // Só salva quando a busca ACHOU de verdade — nunca em miss/refuse/lero
  const canSave =
    payload.canSaveKnowledge === true &&
    payload.ok !== false &&
    !/^(miss|soft_refuse|refuse|chat_react|help)$/.test(intent);
  return {
    ...payload,
    method: CONSULT_METHOD.name,
    methodStep: step || payload.methodStep || null,
    canSaveKnowledge: canSave,
    // não vaza draft em falha
    knowledgeDraft: canSave ? payload.knowledgeDraft : undefined,
  };
}
