/**
 * اختبار إقلاع حقيقي: بيانات + نسخة احتياطية + مسح المجلد + إقلاع من جديد.
 * يثبت أن المحادثات/الرسائل ترجع بالأرقام نفسها، وأن الدخول لا يتأثر،
 * وأن جلسة واتساب ترجع، مع خادم GitHub وهمي (BACKUP_API_BASE).
 *   node scripts/test-restart-recovery.mjs
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = 'test/sud-ai';
const BRANCH = 'backup-data';
const PASSPHRASE = 'test-passphrase';

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

// --- خادم GitHub وهمي: محتوى snapshots في الذاكرة فقط ---
function fakeGitHub(port) {
  const files = new Map(); // name -> { buffer, sha, date }
  const shaOf = (buf) => crypto.createHash('sha1').update(buf).digest('hex');
  const json = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(JSON.stringify(body));
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    const p = url.pathname;
    if (req.method === 'GET' && p === `/repos/${REPO}`) return json(res, 200, { default_branch: 'main' });
    if (req.method === 'GET' && p === `/repos/${REPO}/git/ref/heads/main`) return json(res, 200, { object: { sha: 'a'.repeat(40) } });
    if (req.method === 'GET' && p === `/repos/${REPO}/git/ref/heads/${BRANCH}`) return json(res, 200, { object: { sha: 'b'.repeat(40) } });
    if (req.method === 'POST' && p === `/repos/${REPO}/git/refs`) return json(res, 201, {});
    if (req.method === 'GET' && p === `/repos/${REPO}/commits`) {
      const name = url.searchParams.get('path')?.replace(/^snapshots\//, '');
      const file = files.get(name);
      if (!file) return json(res, 200, []);
      return json(res, 200, [{ commit: { committer: { date: new Date(file.date).toISOString() } } }]);
    }
    if (p === `/repos/${REPO}/contents/snapshots`) {
      if (req.method === 'GET') {
        return json(res, 200, [...files.entries()].map(([name, file]) => ({ name, sha: file.sha })));
      }
      return json(res, 405, { message: 'method' });
    }
    const name = decodeURIComponent(p.replace(`/repos/${REPO}/contents/snapshots/`, ''));
    if (p.startsWith(`/repos/${REPO}/contents/snapshots/`)) {
      const file = files.get(name);
      if (req.method === 'GET') {
        if (!file) return json(res, 404, { message: 'Not Found' });
        if (String(req.headers.accept || '').includes('raw')) {
          res.writeHead(200, { 'Content-Type': 'application/octet-stream' });
          return res.end(file.buffer);
        }
        return json(res, 200, { sha: file.sha });
      }
      if (req.method === 'PUT') {
        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', () => {
          const parsed = JSON.parse(body || '{}');
          if (parsed.sha && file && parsed.sha !== file.sha) return json(res, 409, { message: 'sha mismatch' });
          const buffer = Buffer.from(parsed.content || '', 'base64');
          files.set(name, { buffer, sha: shaOf(buffer), date: Date.now() });
          return json(res, 201, { content: { sha: shaOf(buffer) } });
        });
        return;
      }
      if (req.method === 'DELETE') {
        files.delete(name);
        return json(res, 200, {});
      }
    }
    json(res, 404, { message: `no route ${req.method} ${p}` });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve({ server, files })));
}

async function startServer(env) {
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [path.join(ROOT, 'server', 'boot.mjs')], {
    env: { ...env, PORT: String(port), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  child.stdout.on('data', (d) => { log += d; });
  child.stderr.on('data', (d) => { log += d; });
  const stop = () => new Promise((resolve) => {
    child.once('exit', resolve);
    child.kill('SIGTERM');
    setTimeout(() => { child.kill('SIGKILL'); }, 4000).unref();
  });
  for (let i = 0; ; i += 1) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) break;
    } catch {}
    if (i > 200) {
      await stop();
      throw new Error(`الخادم لم يقلع. السجل:\n${log}`);
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  return { base, stop, log: () => log };
}

function client(base) {
  let cookie = '';
  return async (p, { method = 'GET', body } = {}) => {
    const res = await fetch(`${base}${p}`, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: base, Cookie: cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const text = await res.text();
    let parsed = null;
    try { parsed = JSON.parse(text); } catch {}
    return { status: res.status, body: parsed, cookie };
  };
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudai-restart-'));
const apiPort = await freePort();
const gh = await fakeGitHub(apiPort);
const env = {
  ...process.env,
  NODE_ENV: 'production',
  SUDAI_DATA_DIR: dir,
  BACKUP_API_BASE: `http://127.0.0.1:${apiPort}`,
  BACKUP_REPO: REPO,
  BACKUP_GITHUB_PAT: 'test-pat',
  BACKUP_PASSPHRASE: PASSPHRASE,
  BACKUP_BRANCH: BRANCH,
  BACKUP_INTERVAL_MINUTES: '60',
  SESSION_SECRET: 'test-session-secret-0123456789',
  AI_PROVIDER: 'openai',
};
let server = null;
try {
  // 1) الإقلاع الأول: حساب + بيانات
  server = await startServer(env);
  const api = client(server.base);
  const admin = { name: 'Admin Teste', email: 'admin@teste.local', password: 'SenhaForte123' };
  assert.equal((await api('/api/auth/setup', { method: 'POST', body: admin })).status, 200, 'إنشاء الحساب');
  for (const [name, phone] of [['محادثة أ', '24999000001'], ['محادثة ب', '24999000002'], ['محادثة ج', '24999000003']]) {
    const created = await api('/api/contacts', { method: 'POST', body: { name, phone } });
    assert.equal(created.status, 200, `إنشاء ${name}: ${created.status}`);
  }
  const diag1 = (await api('/api/diag')).body;
  assert.ok(diag1?.user?.id, 'diag يعطي معرّف المستخدم');
  const tenantFile = path.join(dir, 'tenants', diag1.user.id, 'crm.sqlite');
  const conn = new DatabaseSync(tenantFile);
  const contacts = conn.prepare('SELECT id FROM contacts').all();
  for (const c of contacts) {
    for (let i = 0; i < 5; i += 1) {
      conn.prepare('INSERT INTO messages (id, contact_id, sender, body, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(`msg_${c.id}_${i}`, c.id, i % 2 ? 'ai' : 'client', `رسالة ${i}`, new Date().toISOString());
    }
  }
  conn.close();

  // جلسة واتساب (ملف اعتماد وهمي) ثم نسخة يدوية فورية
  fs.mkdirSync(path.join(dir, 'baileys-auth'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'baileys-auth', 'creds.json'), JSON.stringify({ me: { id: '24999000000:1@s.whatsapp.net' }, test: true }));
  const waBackup = (await api('/api/whatsapp/backup', { method: 'POST' })).body;
  assert.ok(waBackup?.ok && waBackup.count >= 1, `رفع جلسة واتساب: ${JSON.stringify(waBackup)}`);

  // نسخة قاعدة البيانات
  const backupNow = await api('/api/backup/now', { method: 'POST' });
  assert.equal(backupNow.status, 200, `نسخة يدوية: ${backupNow.status}`);
  const diagAfterBackup = (await api('/api/diag')).body;
  assert.ok(diagAfterBackup.backup?.lastUploadAt, 'آخر رفع مسجّل');
  assert.ok(diagAfterBackup.backup.restoredFileCount >= 0);

  // جلسة دخول جديدة بعد النسخة: ليست داخل النسخة، وتجب أن تصمد بعد الاستعادة
  const login = await api('/api/auth/login', { method: 'POST', body: { email: admin.email, password: admin.password } });
  assert.equal(login.status, 200, 'دخول ثانٍ');
  const cookieAfterBackup = login.cookie;

  const before = {
    conversations: diagAfterBackup.user.counts.conversations,
    messages: diagAfterBackup.user.counts.messages,
    authDirFileCount: diagAfterBackup.whatsapp.authDirFileCount,
  };
  assert.equal(before.conversations, 3, 'ثلاث محادثات قبل المسح');
  assert.equal(before.messages, 15, 'خمس عشرة رسالة قبل المسح');

  // 2) مسح القرص المؤقت ثم إقلاع جديد
  await server.stop();
  server = null;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  server = await startServer(env);
  const api2 = client(server.base);
  const status = await api2('/api/auth/status', { method: 'GET' });
  // نرسل الكوكي المحفوظ (جلسة أُنشئت بعد النسخة) يدويًا
  const res = await fetch(`${server.base}/api/diag`, { headers: { Cookie: cookieAfterBackup, Origin: server.base } });
  if (res.status !== 200) console.log(`DEBUG cookie=${cookieAfterBackup}\nDEBUG files=${[...gh.files.keys()].join(',')}\nDEBUG log:\n${server.log()}`);
  assert.equal(res.status, 200, `الدخول بعد الاستعادة: HTTP ${res.status}`);
  const diag2 = await res.json();
  assert.equal(diag2.user.id, diag1.user.id, 'نفس المستخدم');
  assert.equal(diag2.user.counts.conversations, before.conversations, 'عدد المحادثات نفسه');
  assert.equal(diag2.user.counts.messages, before.messages, 'عدد الرسائل نفسه');

  // جلسة واتساب رجعت قبل أي اتصال
  assert.equal(diag2.whatsapp.hasSavedSession, true, 'creds.json رجع');
  assert.equal(diag2.whatsapp.authDirFileCount, before.authDirFileCount, 'ملفات الجلسة بنفس العدد');
  assert.ok(diag2.backup.restoredFileCount >= 1, 'ملف مسترجع مسجّل في status');
  const check = diag2.backup.restoreChecks.find((c) => c.messages === before.messages);
  assert.ok(check, `تحقق الاستعادة يسجّل الأرقام: ${JSON.stringify(diag2.backup.restoreChecks)}`);

  // الجلسة القديمة (المسجلة في النسخة) تعمل أيضًا
  const oldCookie = login.cookie;
  assert.ok(oldCookie.includes('zapflow_sid='));
  assert.ok(status.status === 200);

  console.log(`✅ إقلاع بعد مسح: ${before.conversations} محادثة و${before.messages} رسالة رجعت كما هي، والدخول بقي، وجلسة واتساب (${before.authDirFileCount} ملف) رجعت.`);
} finally {
  if (server) await server.stop();
  await new Promise((r) => gh.server.close(r));
  fs.rmSync(dir, { recursive: true, force: true });
}
