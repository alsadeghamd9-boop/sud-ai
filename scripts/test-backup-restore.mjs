// فحص منطق الاستعادة: كل ملف على حدة، والملف الغائب أو الفارغ أو الأقدم من النسخة يُستعاد.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { groupSnapshots, inspectDbFile, restoreTargetFor, shouldRestore } from '../server/backup.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sudai-backup-test-'));

function makeDb(name, { tables = true, row = false } = {}) {
  const file = path.join(dir, name);
  const conn = new DatabaseSync(file);
  if (tables) {
    conn.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)');
    conn.exec("INSERT INTO settings VALUES ('system_config', '{}')");
    conn.exec('CREATE TABLE contacts (id TEXT PRIMARY KEY)');
    if (row) conn.exec("INSERT INTO contacts VALUES ('c1')");
  }
  conn.close();
  return file;
}

// 1. ملف غائب
const missing = inspectDbFile(path.join(dir, 'missing.sqlite'));
assert.equal(missing.exists, false);
assert.equal(missing.ok, false);
assert.equal(shouldRestore(missing, Date.now()), true, 'الملف الغائب يُستعاد');

// 2. ملف فيه جداول وإعدادات وبلا محادثات = فارغ ← يُستعاد
const empty = inspectDbFile(makeDb('empty.sqlite'));
assert.equal(empty.ok, true);
assert.ok(empty.rows > 0);
assert.equal(empty.businessRows, 0);
assert.equal(shouldRestore(empty, Date.now()), true, 'الملف الفارغ يُستعاد');
assert.equal(shouldRestore(empty, 0), true, 'الملف الفارغ يُستعاد حتى لو ما في تاريخ نسخة');

// 3. ملف فيه بيانات ومحدَّث بعد النسخة ← ما يُلمس
const full = inspectDbFile(makeDb('full.sqlite', { row: true }));
assert.equal(full.businessRows, 1);
const newerSnapshot = full.mtimeMs - 60_000;
assert.equal(shouldRestore(full, newerSnapshot), false, 'الملف أحدث من النسخة ما يُلمس');

// 4. ملف فيه بيانات لكن النسخة أحدث ← يُستعاد
assert.equal(shouldRestore(full, full.mtimeMs + 60_000), true, 'النسخة الأحدث تُستعاد');
assert.equal(shouldRestore(full, full.mtimeMs + 60_000, true), true);

// 5. ملف تالف ← يُستعاد
const broken = path.join(dir, 'broken.sqlite');
fs.writeFileSync(broken, 'this is not sqlite');
assert.equal(inspectDbFile(broken).ok, false);
assert.equal(shouldRestore(inspectDbFile(broken), 0), true);

// 6. كل ملف له مجموعته: السريعة + اليومية
const groups = groupSnapshots([
  'crm.sqlite.enc',
  'daily__crm.sqlite-2026-12-10.enc',
  'daily__crm.sqlite-2026-12-11.enc',
  'tenants__usr_1__crm.sqlite.enc',
  'notes.txt',
]);
assert.equal(groups.size, 2);
assert.equal(groups.get('crm.sqlite.enc').length, 3);
assert.equal(groups.get('tenants__usr_1__crm.sqlite.enc').length, 1);

// 7. مسار الهدف: داخل data فقط، وينتهي بـ crm.sqlite
const tenantTarget = restoreTargetFor('tenants__usr_1__crm.sqlite.enc');
assert.ok(tenantTarget && tenantTarget.endsWith(path.join('data', 'tenants', 'usr_1', 'crm.sqlite')));
assert.equal(restoreTargetFor('..__..__etc__passwd.enc'), null);
assert.equal(restoreTargetFor('crm.sqlite.enc').endsWith(path.join('data', 'crm.sqlite')), true);

// 8. جلسة واتساب: نسخ مشفّرة داخل data/baileys-auth فقط، بلا مسارات خارجة
const authTarget = restoreTargetFor('auth__creds.json.enc');
assert.ok(authTarget && authTarget.endsWith(path.join('data', 'baileys-auth', 'creds.json')));
assert.equal(restoreTargetFor('auth__..__x.enc'), null);
assert.equal(restoreTargetFor('auth__../../etc/passwd.enc'), null);
const authGroups = groupSnapshots(['auth__creds.json.enc', 'daily__auth__creds.json-2026-12-10.enc']);
assert.equal(authGroups.size, 1);
assert.equal(authGroups.get('auth__creds.json.enc').length, 2);

fs.rmSync(dir, { recursive: true, force: true });
console.log('✅ الاستعادة لكل ملف على حدة: الغائب والفارغ والأقدم يُستعاد، والأحدث محلياً ما يُلمس.');
