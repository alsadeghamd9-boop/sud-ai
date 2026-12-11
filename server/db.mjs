import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AsyncLocalStorage } from 'node:async_hooks';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// SUDAI_DATA_DIR: مجلد البيانات. الافتراضي data/ بجانب المشروع، ويُبدَّل في الاختبار.
export const DATA_DIR = process.env.SUDAI_DATA_DIR
  ? path.resolve(process.env.SUDAI_DATA_DIR)
  : path.resolve(__dirname, '..', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = process.env.NODE_ENV === 'test' && process.env.ZAPFLOW_TEST_MEMORY === '1' ? ':memory:' : path.join(DATA_DIR, 'crm.sqlite');

// المقبض الحالي للمركزي. الاستعادة تستبدل الملف، فنستبدل المقبض بدل إعادة تشغيل الخدمة.
let centralHandle = new DatabaseSync(DB_PATH);

const tenantStorageStore = new AsyncLocalStorage();
const tenantDbs = new Map();

// كل طلب يخزّن معرّف المستأجر فقط، والمقبض يُقرأ من جديد. بعد الاستعادة يُغلق المقبض
// ويُفتح من الملف الجديد، والطلبات التي ما زالت تعمل تستخدم الملف المستعاد.
function tenantHandle(tenantId) {
  let handle = tenantDbs.get(tenantId);
  if (!handle) {
    const tenantDir = path.join(DATA_DIR, 'tenants', tenantId);
    fs.mkdirSync(tenantDir, { recursive: true });
    handle = new DatabaseSync(path.join(tenantDir, 'crm.sqlite'));
    handle.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    tenantDbs.set(tenantId, handle);
  }
  return handle;
}

export const centralDb = new Proxy({}, {
  get(_target, prop) {
    const value = Reflect.get(centralHandle, prop, centralHandle);
    return typeof value === 'function' ? value.bind(centralHandle) : value;
  },
});

export const db = new Proxy({}, {
  get(_target, prop) {
    const tenant = tenantStorageStore.getStore();
    const actual = tenant?.tenantId ? tenantHandle(tenant.tenantId) : centralHandle;
    const value = Reflect.get(actual, prop, actual);
    return typeof value === 'function' ? value.bind(actual) : value;
  },
});

// جداول إضافية تُنشئها وحدات أخرى (مثل wa_jids) تُعاد بعد إعادة الفتح.
const reopenTasks = [];
export function onDatabaseReopen(task) {
  if (typeof task === 'function') reopenTasks.push(task);
}

export function runWithTenant(tenantId, callback) {
  if (!tenantId || DB_PATH === ':memory:') return callback();
  tenantHandle(tenantId);
  return tenantStorageStore.run({ tenantId }, callback);
}

export function initializeTenantDb(tenantId, { legacy = false } = {}) {
  if (!tenantId) throw new Error('Tenant id is required');
  if (DB_PATH === ':memory:') {
    seedDefaults();
    return centralDb;
  }
  const tenantDir = path.join(DATA_DIR, 'tenants', tenantId);
  fs.mkdirSync(tenantDir, { recursive: true });
  const tenantPath = path.join(tenantDir, 'crm.sqlite');
  const isNewTenant = !fs.existsSync(tenantPath);
  if (isNewTenant) {
    centralDb.exec('PRAGMA wal_checkpoint(PASSIVE)');
    fs.copyFileSync(DB_PATH, tenantPath);
  }

  const tenantDb = tenantHandle(tenantId);

  if (isNewTenant && !legacy) {
    tenantDb.exec('BEGIN');
    try {
      const tables = tenantDb.prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
      ).all();
      for (const row of tables) {
        if (/^(auth_|sqlite)/i.test(String(row.name))) continue;
        if (/(_fts|^consult_fts)/i.test(String(row.name))) continue;
        tenantDb.prepare(`DELETE FROM "${String(row.name).replace(/"/g, '""')}"`).run();
      }
      tenantDb.exec('COMMIT');
    } catch (error) {
      try { tenantDb.exec('ROLLBACK'); } catch {}
      throw error;
    }
  }

  runWithTenant(tenantId, () => {
    seedDefaults();
  });
  return tenantDb;
}

// بعد استعادة الملفات من النسخة الاحتياطية: نقفل الاتصالات المفتوحة (تشير إلى inode قديم)
// ونعيد فتحها من الملفات الجديدة في نفس العملية، بدون إعادة تشغيل الخدمة.
export function reloadOpenDatabases() {
  if (DB_PATH === ':memory:') return { reloaded: 0 };
  let closed = 0;
  for (const [tenantId, handle] of [...tenantDbs.entries()]) {
    try { handle.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch {}
    try { handle.close(); } catch {}
    tenantDbs.delete(tenantId);
    closed += 1;
  }
  try { centralHandle.exec('PRAGMA wal_checkpoint(TRUNCATE)'); } catch {}
  try { centralHandle.close(); } catch {}
  centralHandle = new DatabaseSync(DB_PATH);
  centralHandle.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  // الملف المستعاد قد ينقصه جدول أو عمود من نسخة قديمة: نضمن الأساسيات فقط.
  ensureCentralSchema();
  for (const task of reopenTasks) {
    try { task(); } catch {}
  }
  return { reloaded: closed + 1 };
}

function ensureCentralSchema() {
  centralHandle.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contacts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    stage TEXT NOT NULL DEFAULT 'novo',
    niche TEXT NOT NULL DEFAULT 'geral',
    deal_value REAL NOT NULL DEFAULT 0,
    dossier_json TEXT NOT NULL DEFAULT '{}',
    recommended_product_id TEXT,
    last_message_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    sender TEXT NOT NULL, -- 'client' | 'ai' | 'human' | 'system'
    agent_name TEXT,
    body TEXT NOT NULL,
    meta_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL, -- 'sdr' | 'closer' | 'marketing' | 'followup' | 'support' | 'niche'
    niche TEXT NOT NULL DEFAULT 'geral',
    system_prompt TEXT NOT NULL,
    tools_json TEXT NOT NULL DEFAULT '[]',
    skills_json TEXT NOT NULL DEFAULT '[]',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS workflows (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    nodes_json TEXT NOT NULL,
    edges_json TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Serviço',
    price REAL NOT NULL DEFAULT 0,
    stock INTEGER NOT NULL DEFAULT -1, -- -1 = ilimitado / serviço
    description TEXT NOT NULL DEFAULT '',
    pitch TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    product_id TEXT,
    title TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    content_md TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft', -- 'draft' | 'sent' | 'accepted' | 'rejected'
    created_at TEXT NOT NULL,
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS meetings (
    id TEXT PRIMARY KEY,
    contact_id TEXT NOT NULL,
    title TEXT NOT NULL,
    scheduled_at TEXT NOT NULL,
    meet_url TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'scheduled', -- 'scheduled' | 'done' | 'canceled'
    created_at TEXT NOT NULL,
    FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Insumos',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    contact_id TEXT,
    customer_name TEXT NOT NULL,
    product_id TEXT,
    item_name TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    total_amount REAL NOT NULL DEFAULT 0,
    op_stage TEXT NOT NULL DEFAULT 'recebido', -- 'recebido' | 'preparo' | 'entrega' | 'concluido'
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Operacional',
    amount REAL NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS custom_tools (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    method TEXT NOT NULL DEFAULT 'GET',
    url TEXT NOT NULL,
    headers_json TEXT NOT NULL DEFAULT '{}',
    body_template TEXT NOT NULL DEFAULT '',
    sample_input TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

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

  CREATE TABLE IF NOT EXISTS consult_chats (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT 'Nova consulta',
    preview TEXT NOT NULL DEFAULT '',
    saved INTEGER NOT NULL DEFAULT 0,
    turns_json TEXT NOT NULL DEFAULT '[]',
    focus_json TEXT NOT NULL DEFAULT 'null',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

  // Safe migrations for existing SQLite databases
  try { centralHandle.exec('ALTER TABLE products ADD COLUMN min_stock INTEGER NOT NULL DEFAULT 5'); } catch {}
  try { centralHandle.exec('ALTER TABLE products ADD COLUMN supplier_id TEXT'); } catch {}
  try { centralHandle.exec("ALTER TABLE custom_tools ADD COLUMN sample_input TEXT NOT NULL DEFAULT ''"); } catch {}
  try { centralHandle.exec("ALTER TABLE proposals ADD COLUMN doc_type TEXT NOT NULL DEFAULT 'proposta'"); } catch {}
  try { centralHandle.exec("ALTER TABLE agents ADD COLUMN skills_json TEXT NOT NULL DEFAULT '[]'"); } catch {}
}

ensureCentralSchema();

export function getSetting(key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

export function setSetting(key, value) {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, serialized);
}

// Data "YYYY-MM-DD" no fuso da operação. O servidor costuma rodar em UTC, e
// toISOString().slice(0, 10) vira o dia seguinte a partir das 21h de Brasília.
// O fuso é o configurado em Conexões → Agenda (o mesmo da agenda); padrão: São Paulo.
export const OPERATION_TZ = 'America/Sao_Paulo';
export function operationTimezone() {
  const tz = getSetting('google_calendar_config', {})?.automation?.timezone;
  try {
    if (tz) {
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
      return tz;
    }
  } catch {}
  return OPERATION_TZ;
}
export function localDate(d = new Date()) {
  return new Date(d).toLocaleDateString('en-CA', { timeZone: operationTimezone() });
}

export function uid(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function seedDefaults() {
  // Remove registros de demonstração antigos. A aplicação começa vazia e só
  // mostra dados criados pelo usuário ou recebidos de integrações reais.
  try {
    db.prepare("DELETE FROM messages WHERE contact_id IN ('cnt_demo1', 'cnt_demo2')").run();
    db.prepare("DELETE FROM contacts WHERE id IN ('cnt_demo1', 'cnt_demo2')").run();
    db.prepare("DELETE FROM orders WHERE id = 'ord_demo1'").run();
    db.prepare("DELETE FROM expenses WHERE id = 'exp_demo1'").run();
    db.prepare("DELETE FROM suppliers WHERE id = 'sup_demo1'").run();
    db.prepare("DELETE FROM products WHERE id IN ('prod_site', 'prod_nutri', 'prod_adv', 'prod_kit')").run();
  } catch {}

  if (!getSetting('mcp_token')) {
    setSetting('mcp_token', 'zfw_' + crypto.randomBytes(20).toString('hex'));
  }
  if (!getSetting('ai_config')) {
    setSetting('ai_config', {
      provider: 'openai',
      model: 'gpt-5-mini',
      apiKey: '',
      baseUrl: '',
      autoReply: true,
      autoDossier: true,
    });
  }
  if (!getSetting('active_packs')) {
    setSetting('active_packs', ['advogado', 'nutricionista', 'agencia', 'loja', 'imobiliaria', 'infoprodutor']);
  }
  if (!getSetting('workspace_profile')) {
    setSetting('workspace_profile', {
      businessName: 'شركتي',
      ownerName: 'أنت',
      defaultMeetBase: 'https://meet.google.com/new',
      tone: 'استشاري ومباشر وإنساني',
    });
  }
  if (!getSetting('commercial_stages')) {
    setSetting('commercial_stages', [
      { id: 'novo', label: 'جديد' },
      { id: 'qualificacao', label: 'قيد المراجعة' },
      { id: 'proposta', label: 'عرض سعر' },
      { id: 'reuniao', label: 'اجتماع' },
      { id: 'fechado', label: 'مغلق' },
    ]);
  }
  if (!getSetting('operational_stages')) {
    setSetting('operational_stages', [
      { id: 'recebido', label: 'تم الاستلام' },
      { id: 'preparo', label: 'قيد التنفيذ' },
      { id: 'entrega', label: 'جاهز / قيد الشحن' },
      { id: 'concluido', label: 'مكتمل' },
    ]);
  }

  // Seed default agents if empty
  const agentCount = db.prepare('SELECT COUNT(*) as c FROM agents').get().c;
  if (agentCount === 0) {
    const now = new Date().toISOString();
    const defaultAgents = [
      {
        id: 'ag_sdr',
        name: 'كلارا · استقبال وفرز',
        role: 'sdr',
        niche: 'geral',
        system_prompt:
          'تقدمين أول رد في واتساب بتعاطف ووضوح. اكتشفي الحاجة الحقيقية والموعد والميزانية بسؤال واحد في كل مرة. حدّثي ملف العميل واقترحى الأنسب من الكتالوج.',
        tools: ['update_dossier', 'match_product', 'schedule_meet'],
      },
      {
        id: 'ag_closer',
        name: 'ماركوس · عرض وعرض سعر',
        role: 'closer',
        niche: 'geral',
        system_prompt:
          'تحلل ملف العميل والكتالوج والمخزون، وتجهز عرضاً مخصصاً يوضح الحل ويقود إلى الإقفال أو اجتماع عبر جوجل ميت.',
        tools: ['match_product', 'create_proposal', 'check_stock'],
      },
      {
        id: 'ag_followup',
        name: 'ليا · المتابعة والتسويق',
        role: 'followup',
        niche: 'geral',
        system_prompt:
          'تقوم بمتابعة ذكية مبنية على معلومات ملف العميل الفعلية، مع معلومة مفيدة أو دليل اجتماعي أو عرض مرتبط باحتياج العميل.',
        tools: ['read_dossier', 'send_campaign'],
      },
      {
        id: 'ag_adv',
        name: 'المستشار الذكي · الفرز والاستعلام القضائي',
        role: 'niche',
        niche: 'advogado',
        system_prompt:
          'تستقبل عملاء مكتب المحاماة وتنظم الوقائع لخلاصة القضية للمحامي دون رأي نهائي أو وعد بالنتيجة، وتستعلم التحركات الرسمية وتلخصها بلغة بسيطة.',
        tools: ['datajud_lookup', 'update_dossier'],
      },
    ];
    const stmt = db.prepare(
      'INSERT INTO agents (id, name, role, niche, system_prompt, tools_json, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    );
    for (const a of defaultAgents) {
      stmt.run(a.id, a.name, a.role, a.niche, a.system_prompt, JSON.stringify(a.tools), now);
    }
  }

  // Seed default visual workflow (React Flow)
  const wfCount = db.prepare('SELECT COUNT(*) as c FROM workflows').get().c;
  if (wfCount === 0) {
    const nodes = [
      { id: 'n1', type: 'default', position: { x: 40, y: 150 }, data: { label: 'محفز: رسالة واتساب جديدة', kind: 'trigger', config: 'أي رسالة واردة عبر واتساب' } },
      { id: 'n2', type: 'default', position: { x: 310, y: 150 }, data: { label: 'دراسة العميل وملفه', kind: 'dossier', config: 'استخرج الحاجة والميزانية والمجال والنية' } },
      { id: 'n3', type: 'default', position: { x: 590, y: 40 }, data: { label: 'وكيل الاستقبال والفرز', kind: 'agent', agentId: 'ag_sdr', config: 'يصنف العميل ويربطه بالكتالوج' } },
      { id: 'n4', type: 'default', position: { x: 590, y: 165 }, data: { label: 'أداة اختصاص المجال', kind: 'pack', config: 'تنفذ الاستعلام الخارجي حسب المجال' } },
      { id: 'n5', type: 'default', position: { x: 590, y: 290 }, data: { label: 'وكيل العرض وعرض السعر', kind: 'agent', agentId: 'ag_closer', config: 'ينشئ عرضاً مخصصاً ويتحقق من المخزون' } },
      { id: 'n6', type: 'default', position: { x: 900, y: 100 }, data: { label: 'جدولة جوجل ميت', kind: 'meeting', config: 'يقترح وقتاً وينشئ رابط الاجتماع' } },
      { id: 'n7', type: 'default', position: { x: 900, y: 245 }, data: { label: 'وكيل المتابعة (24 ساعة)', kind: 'followup', agentId: 'ag_followup', config: 'يعيد التواصل استناداً إلى ملف العميل' } },
    ];
    const edges = [
      { id: 'e1-2', source: 'n1', target: 'n2', animated: true },
      { id: 'e2-3', source: 'n2', target: 'n3', label: 'عميل محتمل جديد', animated: true },
      { id: 'e2-4', source: 'n2', target: 'n4', label: 'رقم الإجراء / الرابط / الاستبيان', animated: true },
      { id: 'e2-5', source: 'n2', target: 'n5', label: 'طلب سعر / عرض', animated: true },
      { id: 'e3-6', source: 'n3', target: 'n6', label: 'مؤهل' },
      { id: 'e5-7', source: 'n5', target: 'n7', label: 'بلا رد' },
    ];
    db.prepare(
      'INSERT INTO workflows (id, name, description, nodes_json, edges_json, active, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?)'
    ).run(
      'wf_main',
      'مسار رئيسي · من الاستقبال إلى الإقفال',
      'يستقبل رسائل واتساب، ويدرس العميل، وينفذ الأدوات المناسبة، ويرسل عرضاً ويحدد اجتماعاً.',
      JSON.stringify(nodes),
      JSON.stringify(edges),
      new Date().toISOString()
    );
  }

}

seedDefaults();
