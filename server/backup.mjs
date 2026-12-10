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
const DATA_DIR = path.resolve(__dirname, '..', 'data');

const PAT = (process.env.BACKUP_GITHUB_PAT || '').trim();
const REPO = (process.env.BACKUP_REPO || '').trim();
const PASS = (process.env.BACKUP_PASSPHRASE || '').trim();
const BRANCH = (process.env.BACKUP_BRANCH || 'backup-data').trim();
const INTERVAL_MIN = Math.max(1, Number(process.env.BACKUP_INTERVAL_MINUTES) || 2);
// عدد النسخ اليومية المحفوظة لكل ملف. صفر أو أقل يوقف التقليم.
const KEEP_DAILY = Math.max(0, Number(process.env.BACKUP_KEEP_DAILY) || 20);
const lastDailyKey = new Map();

const MAGIC = Buffer.from('SUDBAK1');
const MIN_BYTES = 4096;
const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;

const status = {
  configured: Boolean(PAT && REPO && PASS),
  lastSuccessAt: null,
  lastError: null,
  lastRestoreAt: null,
  intervalMinutes: INTERVAL_MIN,
  keepDaily: KEEP_DAILY,
  branch: BRANCH,
};

export function getBackupStatus() {
  return { ...status };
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

async function ghRaw(name) {
  const url = `https://api.github.com/repos/${REPO}/contents/snapshots/${encodeURIComponent(name)}?ref=${encodeURIComponent(BRANCH)}`;
  const res = await fetch(url, { headers: headers({ Accept: 'application/vnd.github.raw' }) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`read ${name}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function ghList() {
  const url = `https://api.github.com/repos/${REPO}/contents/snapshots?ref=${encodeURIComponent(BRANCH)}`;
  const res = await fetch(url, { headers: headers() });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(`list: HTTP ${res.status}`);
  const items = await res.json();
  return Array.isArray(items) ? items.map((i) => i.name) : [];
}

async function ensureBranch() {
  const refRes = await fetch(`https://api.github.com/repos/${REPO}/git/ref/heads/${encodeURIComponent(BRANCH)}`, { headers: headers() });
  if (refRes.ok) return;
  const repoRes = await fetch(`https://api.github.com/repos/${REPO}`, { headers: headers() });
  if (!repoRes.ok) throw new Error(`repo: HTTP ${repoRes.status}`);
  const repo = await repoRes.json();
  const headRes = await fetch(`https://api.github.com/repos/${REPO}/git/ref/heads/${encodeURIComponent(repo.default_branch)}`, { headers: headers() });
  if (!headRes.ok) throw new Error(`default branch: HTTP ${headRes.status}`);
  const head = await headRes.json();
  const sha = head?.object?.sha;
  if (!sha) throw new Error('default branch has no commit');
  const create = await fetch(`https://api.github.com/repos/${REPO}/git/refs`, {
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
  const url = `https://api.github.com/repos/${REPO}/contents/snapshots/${encodeURIComponent(name)}`;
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
  if (!res.ok) throw new Error(`write ${name}: HTTP ${res.status}`);
  return true;
}

async function ghDelete(name, sha) {
  const url = `https://api.github.com/repos/${REPO}/contents/snapshots/${encodeURIComponent(name)}`;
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
  const url = `https://api.github.com/repos/${REPO}/contents/snapshots?ref=${encodeURIComponent(BRANCH)}`;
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

async function uploadAll() {
  const files = dbFiles();
  if (!files.length) return 0;
  await ensureBranch();
  let count = 0;
  for (const file of files) {
    const relative = path.relative(DATA_DIR, file);
    const raw = snapshotDb(file);
    if (raw.length < MIN_BYTES) { warn(`skip ${relative}: too small`); continue; }
    const payload = encrypt(zlib.gzipSync(raw, { level: 6 }));
    if (payload.length > MAX_UPLOAD_BYTES) { warn(`skip ${relative}: too large`); continue; }
    if (await ghPut(snapshotNameFor(relative), payload)) count += 1;
    // Keep one extra copy per day, so one bad snapshot cannot wipe good history.
    const dayKey = new Date().toISOString().slice(0, 10);
    if (lastDailyKey.get(relative) !== dayKey) {
      try {
        await ghPut(`daily__${snapshotNameFor(relative).replace(/\.enc$/, '')}-${dayKey}.enc`, payload);
        lastDailyKey.set(relative, dayKey);
      } catch (error) {
        warn(`failed daily copy for ${relative}: ${String(error?.message || error)}`);
      }
    }
  }
  await pruneDaily();
  return count;
}

async function runBackup(reason) {
  if (!status.configured) return;
  try {
    const count = await uploadAll();
    if (count > 0) {
      status.lastSuccessAt = new Date().toISOString();
      status.lastError = null;
      log(`تم رفع نسخة احتياطية (${count} ملف، ${reason})`);
    } else {
      warn('لا توجد قاعدة بيانات لرفعها');
    }
  } catch (error) {
    status.lastError = String(error?.message || error);
    warn(`فشل النسخ الاحتياطي: ${status.lastError}`);
  }
}

function hasData(file) {
  try {
    if (!fs.existsSync(file)) return false;
    const conn = new DatabaseSync(file, { readOnly: true });
    try {
      const row = conn.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get();
      return Number(row?.n || 0) > 0;
    } finally {
      conn.close();
    }
  } catch {
    return false;
  }
}

// Restore only when the local database is missing or empty. Must run before the app opens it.
export async function restoreIfNeeded() {
  if (!status.configured) return;
  const central = path.join(DATA_DIR, 'crm.sqlite');
  if (hasData(central)) return;
  try {
    const names = await ghList();
    let restored = 0;
    for (const name of names.filter((n) => n.endsWith('.enc') && !n.startsWith('daily__'))) {
      const body = await ghRaw(name);
      if (!body) continue;
      const plain = zlib.gunzipSync(decrypt(body));
      if (plain.length < MIN_BYTES) continue;
      const relative = name.replace(/\.enc$/, '').split('__').join(path.sep);
      const target = path.join(DATA_DIR, relative);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      for (const suffix of ['', '-wal', '-shm']) fs.rmSync(`${target}${suffix}`, { force: true });
      fs.writeFileSync(target, plain);
      restored += 1;
    }
    if (restored > 0) {
      status.lastRestoreAt = new Date().toISOString();
      log(`تمت استعادة ${restored} ملف من النسخة الاحتياطية`);
    } else {
      log('لا توجد نسخة احتياطية للاستعادة');
    }
  } catch (error) {
    status.lastError = String(error?.message || error);
    warn(`فشلت الاستعادة: ${status.lastError}`);
  }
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
  const first = setTimeout(() => { runBackup('بداية'); }, Math.min(60 * 1000, INTERVAL_MIN * 60 * 1000));
  first.unref?.();
  const timer = setInterval(() => { runBackup('مجدول'); }, INTERVAL_MIN * 60 * 1000);
  timer.unref?.();
}
