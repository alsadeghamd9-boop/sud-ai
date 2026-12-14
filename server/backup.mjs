// GitHub backup and restore for the SQLite data folder.
// Does nothing unless BACKUP_REPO, BACKUP_GITHUB_PAT and BACKUP_PASSPHRASE are set.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.SUDAI_DATA_DIR
  ? path.resolve(process.env.SUDAI_DATA_DIR)
  : path.resolve(__dirname, '..', 'data');
// جلسة واتساب (Baileys) تعيش على قرص مؤقت في Render: تُنسخ هنا وتُشفّر بنفس المفتاح.
const AUTH_DIR = path.join(DATA_DIR, 'baileys-auth');
const AUTH_PREFIX = 'auth__';

// BACKUP_API_BASE: عنوان GitHub API، ويُبدَّل في الاختبار بخادم وهمي.
const API_BASE = (process.env.BACKUP_API_BASE || 'https://api.github.com').replace(/\/+$/, '');
// مسار الملفات الخام: لا يُحسب على حد GitHub API، ولا يُستخدم في الاختبارات المحلية.
const RAW_BASE = (process.env.BACKUP_RAW_BASE || (API_BASE === 'https://api.github.com' ? 'https://raw.githubusercontent.com' : '')).replace(/\/+$/, '');
const PAT = (process.env.BACKUP_GITHUB_PAT || '').trim();
const REPO = (process.env.BACKUP_REPO || '').trim();
const PASS = (process.env.BACKUP_PASSPHRASE || '').trim();
const BRANCH = (process.env.BACKUP_BRANCH || 'backup-data').trim();
// النسخ كل 30 ثانية افتراضيًا: قرص Render مؤقت، وكل دقيقة تأخير = خطر فقدان رسائل.
// الحد الأدنى 30 ثانية: فترات أصغر تغرق GitHub بالطلبات فيرد بـ 403/429 ويتوقف النسخ تمامًا.
const INTERVAL_SEC = Math.max(30, Number(process.env.BACKUP_INTERVAL_SECONDS) || (Number(process.env.BACKUP_INTERVAL_MINUTES) ? Number(process.env.BACKUP_INTERVAL_MINUTES) * 60 : 30));

// تبريد GitHub: عند 403/429 نوقف الرفع مدة بدل ما نضرب الحد أكثر ونبقى محجوبين.
const GH_COOLDOWN_DEFAULT_MS = 10 * 60 * 1000;
const GH_COOLDOWN_MAX_MS = 30 * 60 * 1000;
let ghCooldownUntil = 0;
function ghCooldownActive() {
  return Date.now() < ghCooldownUntil;
}
function noteGhBlock(httpStatus, response) {
  if (httpStatus !== 403 && httpStatus !== 429) return false;
  let waitMs = GH_COOLDOWN_DEFAULT_MS;
  const retryAfter = Number(response?.headers?.get?.('retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) waitMs = Math.min(retryAfter * 1000, GH_COOLDOWN_MAX_MS);
  ghCooldownUntil = Date.now() + waitMs;
  status.uploadCooldownUntil = new Date(ghCooldownUntil).toISOString();
  status.lastError = `حد GitHub (HTTP ${httpStatus}): الرفع متوقف ${Math.ceil(waitMs / 60000)} دقيقة`;
  warn(status.lastError);
  return true;
}
const INTERVAL_MIN = INTERVAL_SEC / 60;
// عدد النسخ اليومية المحفوظة لكل ملف. صفر أو أقل يوقف التقليم.
const KEEP_DAILY = Math.max(0, Number(process.env.BACKUP_KEEP_DAILY) || 20);
const lastDailyKey = new Map();

// قفلان: الاستعادة تمنع أي رفع، والرفع واحد في المرة الواحدة.
let restoreInProgress = false;
let uploadChain = Promise.resolve();

const MAGIC = Buffer.from('SUDBAK1');
const MIN_BYTES = 4096;
const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;

const status = {
  configured: Boolean(PAT && REPO && PASS),
  lastSuccessAt: null,
  lastError: null,
  lastRestoreAt: null,
  lastRestoreAttemptAt: null,
  lastRestoreCount: 0,
  lastRestoreError: null,
  lastRestoreReason: null,
  restoredFiles: [],
  skippedFiles: 0,
  uploadBlocked: false,
  uploadBlockedReason: null,
  blockedUploadFiles: [],
  skippedEmptyUploads: [],
  restoredAuthFiles: [],
  restoreChecks: [],
  restoring: false,
  uploadInProgress: false,
  lastAuthBackupAt: null,
  authBackupError: null,
  authWatchActive: false,
  authFileCount: 0,
  lastReloadAt: null,
  lastReloadError: null,
  lastReloadMode: null,
  restartRequired: false,
  uploadCooldownUntil: null,
  intervalSeconds: INTERVAL_SEC,
  intervalMinutes: Number((INTERVAL_SEC / 60).toFixed(2)),
  keepDaily: KEEP_DAILY,
  branch: BRANCH,
  // اسم الريبو اللي بترفع عليه النسخ (بدون أي مفاتيح)، عشان نعرف وين بتروح النسخة.
  repo: REPO || null,
};

export function getBackupStatus() {
  return { ...status };
}

// الدالة التي تقفل قواعد البيانات المفتوحة وتعيد فتحها من الملفات المستعادة.
// index.mjs يسجّلها، لأنها لا تكون موجودة أثناء الإقلاع (ما في اتصالات بعد).
let reopenDatabases = null;
export function setDatabaseReopenHook(fn) {
  reopenDatabases = typeof fn === 'function' ? fn : null;
}

async function reloadAfterRestore(force = false) {
  if (!force && !status.restoredFiles.length && !status.restoredAuthFiles.length) {
    status.restartRequired = false;
    return;
  }
  if (!reopenDatabases) {
    // الإقلاع: التطبيق ما فتح قواعد البيانات بعد، فلا حاجة لإعادة تشغيل.
    status.lastReloadAt = new Date().toISOString();
    status.lastReloadMode = 'boot';
    status.lastReloadError = null;
    status.restartRequired = false;
    return;
  }
  try {
    await reopenDatabases();
    status.lastReloadAt = new Date().toISOString();
    status.lastReloadMode = 'open';
    status.lastReloadError = null;
    status.restartRequired = false;
    log('أُعيد فتح قواعد البيانات من الملفات المستعادة بدون إعادة تشغيل الخدمة');
  } catch (error) {
    status.lastReloadError = String(error?.message || error);
    status.restartRequired = true;
    warn(`تعذّر إعادة فتح قواعد البيانات: ${status.lastReloadError}. تحتاج إعادة تشغيل الخدمة.`);
  }
}

function log(msg) { console.log(`[backup] ${msg}`); }
function warn(msg) { console.warn(`[backup] ${msg}`); }

function headers(extra = {}) {
  return {
    Authorization: `Bearer ${PAT}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'sud-ai-backup',
    ...extra,
  };
}

function encrypt(buffer) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.pbkdf2Sync(PASS, salt, 120000, 32, 'sha256');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

function decrypt(buffer) {
  if (buffer.length < MAGIC.length + 44) throw new Error('snapshot too short');
  if (!buffer.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('snapshot has no header');
  let at = MAGIC.length;
  const salt = buffer.subarray(at, at + 16); at += 16;
  const iv = buffer.subarray(at, at + 12); at += 12;
  const tag = buffer.subarray(at, at + 16); at += 16;
  const key = crypto.pbkdf2Sync(PASS, salt, 120000, 32, 'sha256');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(buffer.subarray(at)), decipher.final()]);
}


// ===== خزن النسخ في Postgres (Neon) بدل GitHub =====
// سبب الوجود: GitHub API كان يرفض الطلبات (403) فيتوقف النسخ، كما أن قرص Render مؤقت.
// Postgres خارجي ثابت، ولا يشكو من كثرة الطلبات.
const PG_URL = String(process.env.SUDAI_BACKUP_PG_URL || process.env.DATABASE_URL || '').trim();
let pgPool = null;
let pgReady = null;

function pgClient() {
  if (!PG_URL) return null;
  if (!pgPool) {
    const { Pool } = require_pg();
    pgPool = new Pool({ connectionString: PG_URL, ssl: PG_URL.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined, max: 2 });
  }
  return pgPool;
}

function require_pg() {
  // استيراد متأخر حتى لا يحتاج التطبيق مكتبة pg عندما لا يستخدم Neon.
  try {
    return require_pgMod;
  } catch {
    return { Pool: null };
  }
}

let require_pgMod = {};
try {
  const mod = await import('pg');
  require_pgMod = mod.default || mod;
} catch {}

async function pgInit() {
  const pool = pgClient();
  if (!pool) return false;
  if (!pgReady) {
    pgReady = (async () => {
      await pool.query(`CREATE TABLE IF NOT EXISTS sudai_snapshots (
        name text PRIMARY KEY,
        data bytea NOT NULL,
        md5 text NOT NULL,
        bytes integer NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`);
      return true;
    })().catch((error) => {
      warn(`تعذّر تجهيز جدول نسخ Neon: ${String(error?.message || error)}`);
      pgReady = null;
      return false;
    });
  }
  return pgReady;
}

// مع Neon لا نحتاج REPO ولا توكن GitHub، يكفي رابط القاعدة ومفتاح التشفير.
if (PG_URL && PASS) status.configured = true;

export function usingPgStore() {
  return Boolean(PG_URL);
}

async function pgList() {
  if (!(await pgInit())) return [];
  const pool = pgClient();
  const res = await pool.query('SELECT name FROM sudai_snapshots ORDER BY name');
  return res.rows.map((row) => row.name);
}

async function pgRaw(name) {
  if (!(await pgInit())) return null;
  const pool = pgClient();
  const res = await pool.query('SELECT data FROM sudai_snapshots WHERE name = $1', [name]);
  if (!res.rows.length) return null;
  return Buffer.from(res.rows[0].data);
}

async function pgDate(name) {
  if (!(await pgInit())) return null;
  const pool = pgClient();
  const res = await pool.query('SELECT updated_at FROM sudai_snapshots WHERE name = $1', [name]);
  if (!res.rows.length) return null;
  const at = res.rows[0].updated_at;
  return at ? new Date(at).getTime() : null;
}

async function pgPut(name, buffer) {
  if (!(await pgInit())) return false;
  const pool = pgClient();
  const md5 = crypto.createHash('md5').update(buffer).digest('hex');
  const existing = await pool.query('SELECT md5, bytes FROM sudai_snapshots WHERE name = $1', [name]);
  if (existing.rows.length && existing.rows[0].md5 === md5) return false;
  // حماية: لا نستبدل نسخة كبيرة بنسخة أصغر بكثير (علامة قاعدة فارغة بعد إعادة تشغيل).
  const prevBytes = existing.rows.length ? Number(existing.rows[0].bytes || 0) : 0;
  if (prevBytes > 0 && buffer.length * 1.5 < prevBytes) {
    warn(`تخطّي رفع ${name}: النسخة الجديدة (${buffer.length}) أصغر بكثير من المحفوظة (${prevBytes})`);
    status.uploadBlocked = false;
    status.lastSkippedShrink = `${name}: ${prevBytes} → ${buffer.length}`;
    return false;
  }
  await pool.query(
    `INSERT INTO sudai_snapshots (name, data, md5, bytes, updated_at) VALUES ($1, $2, $3, $4, now())
     ON CONFLICT (name) DO UPDATE SET data = EXCLUDED.data, md5 = EXCLUDED.md5, bytes = EXCLUDED.bytes, updated_at = now()`,
    [name, buffer, md5, buffer.length]
  );
  return true;
}

async function pgDelete(name) {
  if (!(await pgInit())) return;
  await pgClient().query('DELETE FROM sudai_snapshots WHERE name = $1', [name]);
}

async function ghRaw(name) {
  if (PG_URL) return pgRaw(name);
  // القراءة من raw.githubusercontent لا تُحسب على حد GitHub API ولا تُرجع 403 عند كثرة الطلبات.
  const rawUrl = RAW_BASE ? `${RAW_BASE}/${REPO}/${BRANCH}/snapshots/${encodeURIComponent(name)}` : '';
  try {
    if (!rawUrl) throw new Error('no raw');
    const rawRes = await fetch(rawUrl, { headers: { 'User-Agent': 'sud-ai-backup' } });
    if (rawRes.ok) return Buffer.from(await rawRes.arrayBuffer());
    if (rawRes.status === 404) return null;
  } catch {}
  const url = `${API_BASE}/repos/${REPO}/contents/snapshots/${encodeURIComponent(name)}?ref=${encodeURIComponent(BRANCH)}`;
  const res = await fetch(url, { headers: headers({ Accept: 'application/vnd.github.raw' }) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`read ${name}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// كاش لقائمة النسخ: كل استعادة كانت تطلب القائمة من GitHub API، وكثرة الطلبات
// تُرجع 403. القائمة تتغير كل دقيقتين فحفظها 10 دقايق آمن ويقلل الطلبات كثيرًا.
let listCache = { at: 0, names: [] };
async function ghListCached() {
  if (listCache.names.length && Date.now() - listCache.at < 10 * 60 * 1000) return listCache.names;
  const names = await ghList();
  if (names.length) listCache = { at: Date.now(), names };
  return names;
}

async function ghList() {
  if (PG_URL) return pgList();
  const url = `${API_BASE}/repos/${REPO}/contents/snapshots?ref=${encodeURIComponent(BRANCH)}`;
  let lastStatus = 0;
  // عند الشبكة أو حد GitHub: ثلاث محاولات. فشل قائمة النسخ يعني ما في استعادة، فلا نستسلم بسرعة.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, { headers: headers() });
      if (res.status === 404) return [];
      if (res.ok) {
        const items = await res.json();
        return Array.isArray(items) ? items.map((i) => i.name) : [];
      }
      lastStatus = res.status;
    } catch (error) {
      lastStatus = lastStatus || 0;
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 6000 * (attempt + 1)));
  }
  if (lastStatus === 403 || lastStatus === 429) noteGhBlock(lastStatus, null);
  throw new Error(`list: HTTP ${lastStatus || 'network'}`);
}

async function ensureBranch() {
  if (PG_URL) return; // مع Neon لا يوجد فرع GitHub
  const refRes = await fetch(`${API_BASE}/repos/${REPO}/git/ref/heads/${encodeURIComponent(BRANCH)}`, { headers: headers() });
  if (refRes.ok) return;
  const repoRes = await fetch(`${API_BASE}/repos/${REPO}`, { headers: headers() });
  if (!repoRes.ok) throw new Error(`repo: HTTP ${repoRes.status}`);
  const repo = await repoRes.json();
  const headRes = await fetch(`${API_BASE}/repos/${REPO}/git/ref/heads/${encodeURIComponent(repo.default_branch)}`, { headers: headers() });
  if (!headRes.ok) throw new Error(`default branch: HTTP ${headRes.status}`);
  const head = await headRes.json();
  const sha = head?.object?.sha;
  if (!sha) throw new Error('default branch has no commit');
  const create = await fetch(`${API_BASE}/repos/${REPO}/git/refs`, {
    method: 'POST',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ ref: `refs/heads/${BRANCH}`, sha }),
  });
  if (!create.ok && create.status !== 422) throw new Error(`create branch: HTTP ${create.status}`);
}

function gitBlobSha(buffer) {
  const head = Buffer.from(`blob ${buffer.length}\0`, 'utf8');
  return crypto.createHash('sha1').update(head).update(buffer).digest('hex');
}

// يرجع false عندما تكون النسخة المرفوعة مطابقة للموجودة (بلا commit جديد).
async function ghPut(name, buffer) {
  if (PG_URL) return pgPut(name, buffer);
  const url = `${API_BASE}/repos/${REPO}/contents/snapshots/${encodeURIComponent(name)}`;
  let sha;
  const existing = await fetch(`${url}?ref=${encodeURIComponent(BRANCH)}`, { headers: headers() });
  if (existing.ok) {
    const meta = await existing.json();
    sha = meta.sha;
    if (sha && sha === gitBlobSha(buffer)) return false;
  }
  const res = await fetch(url, {
    method: 'PUT',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      message: `backup ${new Date().toISOString()}`,
      content: buffer.toString('base64'),
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!res.ok) {
    noteGhBlock(res.status, res);
    throw new Error(`write ${name}: HTTP ${res.status}`);
  }
  return true;
}

async function ghDelete(name, sha) {
  if (PG_URL) return pgDelete(name);
  const url = `${API_BASE}/repos/${REPO}/contents/snapshots/${encodeURIComponent(name)}`;
  const res = await fetch(url, {
    method: 'DELETE',
    headers: headers({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ message: `prune ${name}`, sha, branch: BRANCH }),
  });
  if (!res.ok && res.status !== 404) throw new Error(`delete ${name}: HTTP ${res.status}`);
}

// النسخ السريعة تحمل أسماء ثابتة (تُستبدل في المكان)، فلا تتراكم. النسخ اليومية
// تتراكم يوميًا، فنُبقي أحدث KEEP_DAILY نسخة لكل ملف ونحذف الأقدم.
async function pruneDaily() {
  if (KEEP_DAILY <= 0) return 0;
  const url = `${API_BASE}/repos/${REPO}/contents/snapshots?ref=${encodeURIComponent(BRANCH)}`;
  const res = await fetch(url, { headers: headers() });
  if (!res.ok) return 0;
  const items = await res.json();
  if (!Array.isArray(items)) return 0;
  const groups = new Map();
  for (const item of items) {
    const name = item?.name || '';
    if (!name.startsWith('daily__') || !name.endsWith('.enc')) continue;
    const key = name.replace(/\d{4}-\d{2}-\d{2}\.enc$/, '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ name, sha: item.sha });
  }
  let removed = 0;
  for (const list of groups.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
    for (const old of list.slice(0, Math.max(0, list.length - KEEP_DAILY))) {
      try {
        await ghDelete(old.name, old.sha);
        removed += 1;
      } catch (error) {
        warn(`تعذر حذف نسخة يومية قديمة ${old.name}: ${String(error?.message || error)}`);
      }
    }
  }
  return removed;
}

function snapshotNameFor(relative) {
  return `${relative.split(path.sep).join('__')}.enc`;
}

function dbFiles() {
  const files = [];
  const central = path.join(DATA_DIR, 'crm.sqlite');
  if (fs.existsSync(central)) files.push(central);
  const tenantsDir = path.join(DATA_DIR, 'tenants');
  if (fs.existsSync(tenantsDir)) {
    for (const entry of fs.readdirSync(tenantsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(tenantsDir, entry.name, 'crm.sqlite');
      if (fs.existsSync(file)) files.push(file);
    }
  }
  return files;
}

// ملفات جلسة واتساب (creds.json وملفات المفاتيح).
function authFiles() {
  try {
    return fs.readdirSync(AUTH_DIR, { withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(AUTH_DIR, entry.name));
  } catch {
    return [];
  }
}

function authSnapshotName(file) {
  return `${AUTH_PREFIX}${path.basename(file)}.enc`;
}

function snapshotDb(file) {
  const tmp = path.join(os.tmpdir(), `sudai-snap-${crypto.randomBytes(6).toString('hex')}.sqlite`);
  const conn = new DatabaseSync(file);
  try {
    conn.exec('PRAGMA wal_checkpoint(PARTIAL)');
    conn.prepare('VACUUM INTO ?').run(tmp);
  } finally {
    conn.close();
  }
  const data = fs.readFileSync(tmp);
  fs.rmSync(tmp, { force: true });
  return data;
}

// هل النسخة البعيدة فيها بيانات تجارية؟ نفحصها مرة واحدة في هذا التشغيل فقط،
// وفقط عندما يكون الملف المحلي بلا بيانات (حالة الخطر الوحيدة).
const remoteDataCache = new Map();
async function remoteHasBusinessData(snapshotName, target) {
  if (remoteDataCache.has(snapshotName)) return remoteDataCache.get(snapshotName);
  let has = true; // ما نعرف: نحمي النسخة البعيدة، فلا نرفع فوقها
  try {
    const plain = await downloadPlain(snapshotName);
    if (!plain) {
      has = false;
    } else {
      const tmp = path.join(os.tmpdir(), `sudai-check-${crypto.randomBytes(6).toString('hex')}.sqlite`);
      fs.writeFileSync(tmp, plain);
      const info = inspectDbFile(tmp);
      fs.rmSync(tmp, { force: true });
      // قاعدة فيها حسابات فقط (بلا محادثات) ما زالت بيانات لا يجوز الكتابة فوقها.
      has = Boolean(info.ok && (info.businessRows > 0 || info.authUsers > 0));
    }
  } catch (error) {
    warn(`تعذّر فحص النسخة البعيدة ${snapshotName}: ${String(error?.message || error)}`);
    return true;
  }
  remoteDataCache.set(snapshotName, has);
  return has;
}

function dailyNamesFor(remoteNames, snapshotName) {
  const stem = `daily__${snapshotName.replace(/\.enc$/, '')}-`;
  return remoteNames.filter((name) => name.startsWith(stem));
}

async function uploadAll() {
  const files = dbFiles();
  const auth = authFiles();
  if (!files.length && !auth.length) return 0;
  // حلقة النسخ كل دقيقتين: ما ترفع أي ملف قبل ما تخلص الاستعادة.
  if (restoreInProgress) {
    warn('تخطي الرفع: استعادة شغّالة الآن');
    return 0;
  }
  // تبريد بعد 403/429: ننتظر بدل ما نكرر الطلبات ونطول الحجب.
  if (ghCooldownActive()) {
    warn(`تخطي الرفع: تبريد GitHub لحد ${new Date(ghCooldownUntil).toISOString()}`);
    return 0;
  }
  // لو الاستعادة فشلت، الرفع ممكن يكتب قاعدة فارغة فوق نسخة سليمة. نوقف الرفع بالكامل.
  if (status.uploadBlocked) {
    warn(`الرفع متوقف: ${status.uploadBlockedReason || 'فشلت الاستعادة'}. ما نرفع فوق نسخة ممكن تكون سليمة.`);
    return 0;
  }
  await ensureBranch();
  let remoteNames = [];
  try {
    remoteNames = await ghList();
  } catch (error) {
    // بلا قائمة النسخ ما نقدر نعرف إذا كانت البعيدة فيها بيانات: نحمي الملفات الفارغة فقط.
    warn(`تعذّر قراءة قائمة النسخ: ${String(error?.message || error)}`);
  }
  const remoteSet = new Set(remoteNames);
  let count = 0;
  const blocked = new Set(status.blockedUploadFiles || []);
  for (const file of files) {
    // ملف واحد فاشل ما يوقف رفع باقي الملفات ولا يوقف حلقة النسخ.
    const relative = path.relative(DATA_DIR, file);
    const relativeKey = relative.split(path.sep).join('/');
    if (blocked.has(relativeKey)) {
      warn(`تخطي رفع ${relativeKey}: استعادته فشلت في هذا التشغيل`);
      continue;
    }
    try {
      const snapshotName = snapshotNameFor(relative);
      let info = inspectDbFile(file);
      // حماية مطلقة: قاعدة محلية بلا محادثات/عملاء/طلبات ولا حسابات ما ترفع فوق نسخة فيها بيانات.
      const hasMeaningfulData = info.ok && (info.businessRows > 0 || Number(info.authUsers || 0) > 0);
      if (!hasMeaningfulData) {
        const hasRemoteCopy = remoteSet.has(snapshotName) || dailyNamesFor(remoteNames, snapshotName).length > 0;
        if (hasRemoteCopy && await remoteHasBusinessData(snapshotName, file)) {
          // أولاً نستعيد، وبعدها نقرأ الملف من جديد. ما نرفع خالص قبل الاستعادة.
          const candidates = (groupSnapshots([...remoteSet, ...dailyNamesFor(remoteNames, snapshotName)]).get(snapshotName) || [{ name: snapshotName, dateMs: null }]);
          for (const item of candidates) {
            if (item.dateMs == null) item.dateMs = await snapshotCommitDate(item.name);
          }
          const restored = await restoreOne(file, orderCandidates(candidates), { allowEmpty: false });
          if (restored.ok) {
            status.restoredFiles = [...new Set([...status.restoredFiles, relativeKey])];
            remoteDataCache.set(snapshotName, true);
            await reloadAfterRestore(true);
          }
          info = inspectDbFile(file);
        }
        if (!info.ok || info.businessRows === 0) {
          // القاعدة المركزية فيها حسابات وجلسات فقط: تُرفع، وإلا ضاع تسجيل الدخول بعد كل إقلاع.
          const centralWithAccounts = relativeKey === 'crm.sqlite' && Number(info.authUsers || 0) > 0;
          if (!centralWithAccounts) {
            if (!status.skippedEmptyUploads.includes(relativeKey)) status.skippedEmptyUploads.push(relativeKey);
            warn(`تخطي رفع ${relativeKey}: الملف بلا بيانات والنسخة البعيدة فيها بيانات. الاستعادة أولى من الكتابة فوقها.`);
            continue;
          }
          if (status.skippedEmptyUploads.includes(relativeKey)) status.skippedEmptyUploads = status.skippedEmptyUploads.filter((f) => f !== relativeKey);
        }
      }
      const raw = snapshotDb(file);
      if (raw.length < MIN_BYTES) { warn(`تخطي ${relative}: الحجم صغير`); continue; }
      const payload = encrypt(zlib.gzipSync(raw, { level: 6 }));
      if (payload.length > MAX_UPLOAD_BYTES) { warn(`تخطي ${relative}: الحجم كبير`); continue; }
      if (await ghPut(snapshotName, payload)) count += 1;
      // Keep one extra copy per day, so one bad snapshot cannot wipe good history.
      const dayKey = new Date().toISOString().slice(0, 10);
      if (lastDailyKey.get(relative) !== dayKey) {
        try {
          await ghPut(`daily__${snapshotName.replace(/\.enc$/, '')}-${dayKey}.enc`, payload);
          lastDailyKey.set(relative, dayKey);
        } catch (error) {
          warn(`تعذّر رفع النسخة اليومية لـ ${relative}: ${String(error?.message || error)}`);
        }
      }
    } catch (error) {
      warn(`تعذّر رفع ${relative}: ${String(error?.message || error)}`);
    }
  }
  // جلسة واتساب: مشفّرة بنفس المفتاح، حتى لا يضيع الربط مع كل نشر.
  for (const file of auth) {
    const name = authSnapshotName(file);
    try {
      const bytes = fs.readFileSync(file);
      if (!bytes.length) continue;
      const payload = encrypt(zlib.gzipSync(bytes, { level: 6 }));
      if (await ghPut(name, payload)) count += 1;
      const dayKey = new Date().toISOString().slice(0, 10);
      if (lastDailyKey.get(name) !== dayKey) {
        try {
          await ghPut(`daily__${name.replace(/\.enc$/, '')}-${dayKey}.enc`, payload);
          lastDailyKey.set(name, dayKey);
        } catch (error) {
          warn(`تعذّر رفع النسخة اليومية لـ ${name}: ${String(error?.message || error)}`);
        }
      }
    } catch (error) {
      warn(`تعذّر رفع جلسة واتساب ${path.basename(file)}: ${String(error?.message || error)}`);
    }
  }
  try {
    await pruneDaily();
  } catch (error) {
    warn(`تعذّر تقليم النسخ اليومية: ${String(error?.message || error)}`);
  }
  return count;
}

// الرفع واحد في المرة الواحدة: حلقة مجدولة + رفع جلسة واتساب متزامنان يضيعان على
// GitHub (تعارض sha) وقد يكتبان فوق بعضهما.
function serializedUpload(reason, task) {
  const run = uploadChain.then(async () => {
    if (restoreInProgress) return null;
    status.uploadInProgress = true;
    try {
      return await task();
    } finally {
      status.uploadInProgress = false;
    }
  });
  uploadChain = run.catch((error) => {
    warn(`فشل الرفع (${reason}): ${String(error?.message || error)}`);
  });
  return run;
}

async function runBackup(reason) {
  if (!status.configured) return;
  await serializedUpload(reason, async () => {
    const count = await uploadAll();
    if (count > 0) {
      status.lastSuccessAt = new Date().toISOString();
      status.lastError = null;
      log(`تم رفع نسخة احتياطية (${count} ملف، ${reason})`);
    } else {
      warn('لا توجد قاعدة بيانات لرفعها');
    }
  });
}

// رفع جلسة واتساب فقط، فورًا. يُستدعى بعد كل اتصال ناجح وعند أي تغيير في مجلد الجلسة.
export async function backupWhatsAppNow(reason = 'يدوي') {
  if (!status.configured) {
    return { ok: false, configured: false, count: 0, error: 'النسخ الاحتياطي غير مضبوط: BACKUP_REPO وBACKUP_GITHUB_PAT وBACKUP_PASSPHRASE.' };
  }
  if (restoreInProgress) {
    return { ok: false, count: 0, error: 'استعادة شغّالة الآن؛ تأجل رفع الجلسة.' };
  }
  const files = authFiles();
  status.authFileCount = files.length;
  if (!files.length) {
    return { ok: true, configured: true, count: 0, files: [], error: null };
  }
  const result = await serializedUpload(`جلسة واتساب: ${reason}`, async () => {
    await ensureBranch();
    let count = 0;
    const uploaded = [];
    for (const file of files) {
      const name = authSnapshotName(file);
      try {
        const bytes = fs.readFileSync(file);
        if (!bytes.length) continue;
        const payload = encrypt(zlib.gzipSync(bytes, { level: 6 }));
        if (await ghPut(name, payload)) count += 1;
        uploaded.push(path.basename(file));
      } catch (error) {
        warn(`تعذّر رفع جلسة واتساب ${path.basename(file)}: ${String(error?.message || error)}`);
      }
    }
    return { count, uploaded };
  });
  if (!result) {
    return { ok: false, configured: true, count: 0, error: 'استعادة شغّالة الآن؛ تأجل رفع الجلسة.' };
  }
  status.authFileCount = files.length;
  status.lastAuthBackupAt = new Date().toISOString();
  status.authBackupError = null;
  if (result.count > 0) log(`رُفعت جلسة واتساب (${result.count} ملف، ${reason})`);
  return { ok: true, configured: true, count: result.count, files: result.uploaded };
}

// مراقب مجلد الجلسة: أي تغيير (بعد QR أو تجديد مفاتيح) يُرفع خلال ثوانٍ،
// فلا يضيع الربط إذا نامت الخدمة قبل حلقة النسخ التالية.
export function startAuthWatcher() {
  if (!status.configured) {
    log('مراقب جلسة واتساب متوقف: النسخ الاحتياطي غير مضبوط');
    return;
  }
  if (status.authWatchActive) return;
  try {
    fs.mkdirSync(AUTH_DIR, { recursive: true });
    let timer = null;
    const watcher = fs.watch(AUTH_DIR, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        backupWhatsAppNow('تغيير في ملفات الجلسة').catch((error) => {
          status.authBackupError = String(error?.message || error);
        });
      }, 2500);
    });
    watcher.unref?.();
    status.authWatchActive = true;
    log('مراقب جلسة واتساب شغّال: أي تغيير يُرفع فورًا');
  } catch (error) {
    status.authBackupError = String(error?.message || error);
    warn(`تعذّر تشغيل مراقب جلسة واتساب: ${status.authBackupError}`);
  }
}

// جداول تُحسب في كل ملف: وجودها يمكن الملف وجدول settings يُثبت أن التهيئة تمت.
// الجداول التجارية تقيس وجود بيانات حقيقية (محادثات، عملاء، طلبات).
const COUNTED_TABLES = ['settings', 'contacts', 'messages', 'proposals', 'orders', 'products', 'auth_users', 'auth_sessions'];

// فحص ما بعد الاستعادة: عدد المحادثات/الرسائل/الطلبات في كل ملف مسترجع.
function businessCounts(file) {
  const out = { contacts: 0, messages: 0, orders: 0 };
  try {
    const conn = new DatabaseSync(file, { readOnly: true });
    try {
      for (const table of Object.keys(out)) out[table] = countRows(conn, table);
    } finally {
      conn.close();
    }
  } catch {}
  return out;
}
const BUSINESS_TABLES = ['contacts', 'messages', 'proposals', 'orders', 'products'];

function countRows(conn, table) {
  try {
    const row = conn.prepare(`SELECT count(*) AS n FROM "${table}"`).get();
    return Number(row?.n || 0);
  } catch {
    return 0;
  }
}

// يفتح ملف قاعدة ويقول: موجود؟ سليم؟ كم جدول وكم صف؟
export function inspectDbFile(file) {
  const out = { exists: false, ok: false, mtimeMs: 0, tables: 0, rows: 0, businessRows: 0, authUsers: 0, authSessions: 0 };
  try {
    if (!fs.existsSync(file)) return out;
    out.exists = true;
    out.mtimeMs = fs.statSync(file).mtimeMs;
    const conn = new DatabaseSync(file, { readOnly: true });
    try {
      const tables = conn.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get();
      out.tables = Number(tables?.n || 0);
      out.ok = out.tables > 0;
      for (const table of COUNTED_TABLES) out.rows += countRows(conn, table);
      for (const table of BUSINESS_TABLES) out.businessRows += countRows(conn, table);
      // القاعدة المركزية قد تكون بلا محادثات لكن فيها المستخدمون والجلسات: ليست فارغة.
      out.authUsers = countRows(conn, 'auth_users');
      out.authSessions = countRows(conn, 'auth_sessions');
    } finally {
      conn.close();
    }
  } catch {
    out.ok = false;
  }
  return out;
}


// فحص نسخة موجودة في GitHub بدون كتابتها فوق أي ملف: تنزيل، فك تشفير، قراءة أسماء الجداول وعدد صفوفها.
export async function inspectRemoteSnapshot(name) {
  if (!status.configured) return { ok: false, error: 'النسخ غير مضبوط' };
  const plain = await downloadPlain(String(name));
  if (!plain || !plain.length) return { ok: false, error: 'النسخة غير موجودة' };
  const tmp = path.join(os.tmpdir(), `insp-${crypto.randomBytes(6).toString('hex')}.sqlite`);
  fs.writeFileSync(tmp, plain);
  const out = { ok: true, snapshot: name, bytes: plain.length, tables: {} };
  try {
    const conn = new DatabaseSync(tmp, { readOnly: true });
    try {
      const names = conn.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all();
      for (const row of names) out.tables[row.name] = countRows(conn, row.name);
    } finally {
      conn.close();
    }
  } catch (error) {
    out.ok = false;
    out.error = String(error?.message || error);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return out;
}

// اسم النسخة في GitHub (tenants__usr_x__crm.sqlite.enc) إلى مسار الملف المحلي،
// أو auth__creds.json.enc إلى ملف داخل مجلد جلسة واتساب.
export function restoreTargetFor(snapshotName) {
  const base = String(snapshotName).replace(/^daily__/, '').replace(/\.enc$/, '');
  if (base.startsWith(AUTH_PREFIX)) {
    const fileName = base.slice(AUTH_PREFIX.length);
    if (!fileName || /[\\/]/.test(fileName) || fileName.includes('__') || fileName.startsWith('.')) return null;
    return path.join(AUTH_DIR, fileName);
  }
  if (!base.endsWith('crm.sqlite')) return null;
  const target = path.resolve(DATA_DIR, base.split('__').join(path.sep));
  if (!target.startsWith(DATA_DIR + path.sep)) return null;
  return target;
}

// قرار الاستعادة لملف قاعدة: إذا كان محلياً سليماً وفيه بيانات وأحدث من النسخة، ما نلمسه.
// ملف بلا محادثات/عملاء/طلبات يُعتبر فارغاً حتى لو فيه إعدادات.
export function shouldRestore(local, newestSnapshotMs, force = false) {
  if (force) return true;
  if (!local?.ok) return true;
  if (!local?.businessRows && !local?.authUsers) return true;
  if (!newestSnapshotMs) return false;
  return local.mtimeMs < newestSnapshotMs;
}

// ترتيب محاولات الاستعادة: النسخة السريعة أولاً، بعدها اليومية من الأحدث.
function orderCandidates(list) {
  return list
    .map((item, index) => ({ ...item, index }))
    .sort((a, b) => {
      if (a.dateMs == null && b.dateMs == null) return a.index - b.index;
      if (a.dateMs == null) return -1;
      if (b.dateMs == null) return 1;
      return b.dateMs - a.dateMs;
    });
}

// يجمع النسخ السريعة واليومية في مجموعات، كل مجموعة لملف واحد.
export function groupSnapshots(names) {
  const groups = new Map();
  for (const name of names) {
    if (!name.endsWith('.enc')) continue;
    if (name.startsWith('daily__')) {
      const match = name.match(/^(daily__.*)-(\d{4}-\d{2}-\d{2})\.enc$/);
      if (!match) continue;
      const key = `${match[1].replace(/^daily__/, '')}.enc`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ name, dateMs: Date.parse(`${match[2]}T23:59:59Z`) });
    } else {
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push({ name, dateMs: null });
    }
  }
  return groups;
}

// تاريخ آخر commit للنسخة السريعة (اسمها ثابت، فالتاريخ من GitHub).
async function snapshotCommitDate(name) {
  if (PG_URL) return pgDate(name);
  try {
    const url = `${API_BASE}/repos/${REPO}/commits?path=${encodeURIComponent(`snapshots/${name}`)}&sha=${encodeURIComponent(BRANCH)}&per_page=1`;
    const res = await fetch(url, { headers: headers() });
    if (!res.ok) return null;
    const data = await res.json();
    const date = Array.isArray(data) ? data[0]?.commit?.committer?.date || data[0]?.commit?.author?.date : null;
    return date ? Date.parse(date) : null;
  } catch {
    return null;
  }
}

// ينزّل نسخة ويفك تشفيرها (بلا كتابة).
async function downloadPlain(name) {
  const body = await ghRaw(name);
  if (!body) return null;
  return zlib.gunzipSync(decrypt(body));
}

// ينزّل النسخة ويفك تشفيرها في ملف مؤقت جوّا مجلد الهدف، ويتحقق منها قبل الاستبدال.
async function downloadSnapshot(name, target) {
  const plain = await downloadPlain(name);
  if (!plain) return null;
  if (plain.length < MIN_BYTES) return null;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = path.join(path.dirname(target), `.restore-${crypto.randomBytes(6).toString('hex')}.sqlite`);
  fs.writeFileSync(tmp, plain);
  const check = inspectDbFile(tmp);
  return { tmp, check };
}

// يكتب الملف بعد التحقق، ويحتفظ بنسخة من الملف المحلي القديم قبل الاستبدال.
function commitRestore(target, tmp, snapshotName, check) {
  const hadLocal = fs.existsSync(target) && fs.statSync(target).size > 0;
  if (hadLocal) {
    try {
      fs.copyFileSync(target, `${target}.pre-restore.bak`);
    } catch (error) {
      warn(`تعذّر حفظ نسخة أمان من ${target}: ${String(error?.message || error)}`);
    }
  }
  for (const suffix of ['-wal', '-shm']) fs.rmSync(`${target}${suffix}`, { force: true });
  try {
    fs.renameSync(tmp, target);
  } catch {
    fs.copyFileSync(tmp, target);
    fs.rmSync(tmp, { force: true });
  }
  const after = inspectDbFile(target);
  if (after.ok && after.tables > 0) {
    return { ok: true, snapshot: snapshotName, tables: after.tables, rows: after.rows, businessRows: after.businessRows, hadLocal };
  }
  // الكتابة لم تنتج قاعدة سليمة: نرجّع الملف القديم إن كان موجوداً.
  try {
    if (hadLocal) fs.copyFileSync(`${target}.pre-restore.bak`, target);
    else fs.rmSync(target, { force: true });
  } catch {}
  return { ok: false, error: `النسخة ${snapshotName} كُتبت لكنها لم تُفتح بعد الكتابة` };
}

// يجرّب النسخ بالترتيب (الأحدث أولاً)، ويفضّل أي نسخة فيها بيانات تجارية حقيقية
// حتى لو كانت النسخة الأحدث فارغة (نسخة أخذت بعد نشر ضاع فيه البيانات).
async function restoreOne(target, candidates, { allowEmpty = true } = {}) {
  let emptyFallback = null;
  let lastError = '';
  for (const candidate of candidates) {
    let got = null;
    try {
      got = await downloadSnapshot(candidate.name, target);
    } catch (error) {
      lastError = String(error?.message || error);
      continue;
    }
    if (!got) continue;
    if (!got.check.ok) {
      lastError = `النسخة ${candidate.name} تالفة`;
      fs.rmSync(got.tmp, { force: true });
      continue;
    }
    if (got.check.businessRows > 0 || got.check.authUsers > 0) {
      if (emptyFallback) fs.rmSync(emptyFallback.tmp, { force: true });
      return commitRestore(target, got.tmp, candidate.name, got.check);
    }
    if (!emptyFallback) emptyFallback = got;
    else fs.rmSync(got.tmp, { force: true });
  }
  if (emptyFallback) {
    if (!allowEmpty) {
      fs.rmSync(emptyFallback.tmp, { force: true });
      return { ok: false, noData: true, error: 'كل النسخ بلا بيانات' };
    }
    return commitRestore(target, emptyFallback.tmp, emptyFallback.name, emptyFallback.check);
  }
  return { ok: false, error: lastError || 'ما في نسخة صالحة' };
}

// استعادة ملف من جلسة واتساب: نتحقق أن JSON سليم قبل الاستبدال.
async function restoreAuthOne(target, candidates) {
  let lastError = '';
  for (const candidate of candidates) {
    try {
      const plain = await downloadPlain(candidate.name);
      if (!plain || !plain.length) { lastError = `النسخة ${candidate.name} فارغة`; continue; }
      if (target.endsWith('.json')) {
        try { JSON.parse(plain.toString('utf8')); } catch { lastError = `النسخة ${candidate.name} تالفة`; continue; }
      }
      fs.mkdirSync(path.dirname(target), { recursive: true });
      if (fs.existsSync(target)) fs.copyFileSync(target, `${target}.pre-restore.bak`);
      const tmp = `${target}.restore-${crypto.randomBytes(4).toString('hex')}`;
      fs.writeFileSync(tmp, plain);
      fs.renameSync(tmp, target);
      return { ok: true, snapshot: candidate.name };
    } catch (error) {
      lastError = String(error?.message || error);
    }
  }
  return { ok: false, error: lastError || 'ما في نسخة صالحة' };
}

// الاستعادة: كل ملف على حدة. يُستعاد الملف الغائب أو الفارغ أو الأقدم من النسخة.
// لازم تشتغل قبل ما التطبيق يفتح قواعد البيانات.
export async function restoreIfNeeded({ force = false, reason = 'بداية' } = {}) {
  if (!status.configured) {
    warn('الاستعادة متوقفة: لم تضبط BACKUP_REPO وBACKUP_GITHUB_PAT وBACKUP_PASSPHRASE');
    return getBackupStatus();
  }
  // ننتظر أي رفع شغّال قبل ما نبدأ، حتى لا تكتب حلقة النسخ ملفًا أثناء الاستعادة.
  await Promise.race([uploadChain.catch(() => {}), new Promise((resolve) => setTimeout(resolve, 15000))]);
  restoreInProgress = true;
  status.restoring = true;
  status.lastRestoreAttemptAt = new Date().toISOString();
  status.lastRestoreReason = reason;
  status.restoredFiles = [];
  status.restoredAuthFiles = [];
  status.restoreChecks = [];
  const restored = [];
  const restoredAuth = [];
  const failed = [];
  let skipped = 0;
  try {
    const names = await ghListCached();
    const groups = groupSnapshots(names);
    if (!groups.size) {
      log('ما في نسخة احتياطية للاستعادة');
    }
    const blockedNow = new Set(status.blockedUploadFiles || []);
    for (const [baseName, list] of groups) {
      const target = restoreTargetFor(baseName);
      if (!target) continue;
      const isAuth = target.startsWith(AUTH_DIR + path.sep);
      const relative = path.relative(DATA_DIR, target).split(path.sep).join('/');
      try {
        let newest = 0;
        for (const item of list) {
          if (item.dateMs == null) item.dateMs = await snapshotCommitDate(item.name);
          if (item.dateMs && item.dateMs > newest) newest = item.dateMs;
        }
        const candidates = orderCandidates(list);
        // جلسة واتساب: ما نستبدل ملفاً محلياً أحدث حتى لو الاستعادة يدوية (الربط الشغال أولى).
        if (isAuth) {
          const exists = fs.existsSync(target) && fs.statSync(target).size > 0;
          const localMs = exists ? fs.statSync(target).mtimeMs : 0;
          if (exists && newest && localMs >= newest) {
            skipped += 1;
            continue;
          }
          const result = await restoreAuthOne(target, candidates);
          if (result.ok) {
            restoredAuth.push(relative);
            log(`تمت استعادة جلسة واتساب ${relative}`);
          } else {
            failed.push(`${relative}: ${result.error}`);
            warn(`تعذّرت استعادة ${relative}: ${result.error}`);
          }
          continue;
        }
        const local = inspectDbFile(target);
        const localHasData = local.ok && (local.businessRows > 0 || local.authUsers > 0);
        if (!localHasData) {
          // ملف بلا بيانات: نستعيد فقط إذا في نسخة فيها بيانات. النسخة الفارغة
          // ما تكتب فوق إعدادات ومستخدمين أحدث محلياً.
          const hasData = await remoteHasBusinessData(baseName, target);
          if (!hasData) { skipped += 1; continue; }
        } else if (!shouldRestore(local, newest, force)) {
          skipped += 1;
          continue;
        }
        const result = await restoreOne(target, candidates, { allowEmpty: false });
        if (result.ok) {
          restored.push(relative);
          if (result.businessRows > 0) remoteDataCache.set(baseName, true);
          blockedNow.delete(relative);
          log(`تمت استعادة ${relative} (${result.rows} صف، ${result.tables} جدول)`);
        } else if (result.noData) {
          skipped += 1;
        } else {
          failed.push(`${relative}: ${result.error}`);
          blockedNow.add(relative);
          warn(`تعذّرت استعادة ${relative}: ${result.error}`);
        }
      } catch (error) {
        failed.push(`${relative}: ${String(error?.message || error)}`);
        blockedNow.add(relative);
        warn(`تعذّرت استعادة ${relative}: ${String(error?.message || error)}`);
      }
    }
    status.uploadBlocked = false;
    status.uploadBlockedReason = null;
    status.blockedUploadFiles = [...blockedNow];
    status.lastRestoreAt = restored.length > 0 || restoredAuth.length > 0 ? new Date().toISOString() : status.lastRestoreAt;
    status.lastRestoreCount = restored.length;
    status.restoredFiles = restored;
    status.restoredAuthFiles = restoredAuth;
    status.skippedFiles = skipped;
    status.lastRestoreError = failed.length > 0 ? `تعذّرت استعادة: ${failed.join('، ')}` : null;
    log(`الاستعادة (${reason}): ${restored.length} قاعدة مستعادة، ${restoredAuth.length} ملف جلسة${skipped ? `، ${skipped} متروك لأن محلي أحدث أو النسخة فارغة` : ''}${failed.length ? `، ${failed.length} فشل` : ''}`);
    await reloadAfterRestore();
  } catch (error) {
    status.lastRestoreError = `فشلت الاستعادة: ${String(error?.message || error)}`;
    // قائمة النسخ نفسها فشلت: ما نعرف أي ملف سليم، فالرفع كله يتوقف لهذا التشغيل.
    status.uploadBlocked = true;
    status.uploadBlockedReason = status.lastRestoreError;
    warn(`${status.lastRestoreError} — الرفع متوقف لحماية النسخ القديمة`);
  } finally {
    restoreInProgress = false;
    status.restoring = false;
  }
  // تحقق بعد الاستعادة: نقرأ كل ملف مسترجع ونسجّل أرقامه في status.
  status.restoreChecks = restored.map((relative) => ({
    file: relative,
    ...businessCounts(path.join(DATA_DIR, relative.split('/').join(path.sep))),
  }));
  for (const check of status.restoreChecks) {
    log(`تحقق ${check.file}: ${check.contacts} محادثة، ${check.messages} رسالة، ${check.orders} طلب`);
  }
  return getBackupStatus();
}

// إنقاذ الحسابات: لو ضاعت القاعدة المركزية، نأخذ أحدث نسخة مستأجر فيها حسابات ونجعلها مركزية.
// نسخة المستأجر تُنسخ من المركزية عند إنشاء الحساب، ففيها auth_users.
// تُستدعى بعد الاستعادة وقبل فتح قواعد البيانات (في boot.mjs).
export function recoverCentralAuth() {
  const centralPath = path.join(DATA_DIR, 'crm.sqlite');
  let centralUsers = inspectDbFile(centralPath).authUsers;
  if (centralUsers > 0) return { recovered: false, users: centralUsers };
  const tenantsDir = path.join(DATA_DIR, 'tenants');
  let best = null;
  try {
    for (const entry of fs.readdirSync(tenantsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const file = path.join(tenantsDir, entry.name, 'crm.sqlite');
      const info = inspectDbFile(file);
      if (!info.ok || info.authUsers === 0) continue;
      if (!best || info.mtimeMs > best.info.mtimeMs) best = { file, info };
    }
  } catch {}
  if (!best) {
    warn('لا توجد قاعدة مركزية ولا نسخة مستأجر فيها حسابات: يلزم إنشاء الحساب من جديد.');
    return { recovered: false, users: 0 };
  }
  try {
    const tmp = `${centralPath}.recover-${crypto.randomBytes(4).toString('hex')}`;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.copyFileSync(best.file, tmp);
    for (const suffix of ['-wal', '-shm']) fs.rmSync(`${centralPath}${suffix}`, { force: true });
    fs.renameSync(tmp, centralPath);
    centralUsers = inspectDbFile(centralPath).authUsers;
    log(`أُنقذت القاعدة المركزية من ${path.relative(DATA_DIR, best.file)}: ${centralUsers} حساب`);
    return { recovered: true, users: centralUsers, from: path.relative(DATA_DIR, best.file) };
  } catch (error) {
    warn(`تعذّر إنقاذ القاعدة المركزية: ${String(error?.message || error)}`);
    return { recovered: false, users: centralUsers };
  }
}

// تشخيص محمي: كل الملفات المحلية والنسخ في GitHub.
export async function getBackupDiagnostics() {
  const localFiles = [];
  for (const file of dbFiles()) {
    const info = inspectDbFile(file);
    localFiles.push({
      file: path.relative(DATA_DIR, file).split(path.sep).join('/'),
      bytes: fs.existsSync(file) ? fs.statSync(file).size : 0,
      tables: info.tables,
      rows: info.rows,
      businessRows: info.businessRows,
      modifiedAt: info.mtimeMs ? new Date(info.mtimeMs).toISOString() : null,
    });
  }
  let snapshots = [];
  let remoteError = null;
  if (status.configured) {
    try {
      snapshots = await ghList();
    } catch (error) {
      remoteError = String(error?.message || error);
    }
  }
  const authList = authFiles();
  status.authFileCount = authList.length;
  return {
    ...getBackupStatus(),
    localFileCount: localFiles.length,
    localFiles,
    authFileCount: authList.length,
    authFiles: authList.map((file) => path.basename(file)),
    knownRemoteDataFiles: [...remoteDataCache.entries()].filter(([, has]) => has).map(([name]) => name),
    remoteSnapshotCount: snapshots.length,
    remoteSnapshots: snapshots.sort().slice(-60),
    remoteError,
  };
}

// زر «استعادة الآن»: استعادة كاملة من النسخ حتى لو الملف المحلي أحدث.
// قواعد البيانات المفتوحة تُقفل وتُعاد فتحها في نفس العملية، فلا حاجة لإعادة تشغيل.
export async function runRestoreNow() {
  const result = await restoreIfNeeded({ force: true, reason: 'يدوي' });
  return {
    ...result,
    restartRequired: result.restartRequired,
    whatsappReconnectRequired: result.restoredAuthFiles.length > 0,
  };
}

export async function runBackupNow(reason = 'يدوي') {
  await runBackup(reason);
  return getBackupStatus();
}

export function startBackupLoop() {
  if (!status.configured) {
    log('النسخ الاحتياطي متوقف: لم تضبط متغيرات البيئة');
    return;
  }
  const first = setTimeout(() => { runBackup('بداية').catch(() => {}); }, Math.min(60 * 1000, INTERVAL_SEC * 1000));
  first.unref?.();
  // أي فشل داخل الحلقة يُسجّل فقط، والحلقة تكمل.
  const timer = setInterval(() => { runBackup('مجدول').catch(() => {}); }, INTERVAL_SEC * 1000);
  timer.unref?.();
  startAuthWatcher();
}
