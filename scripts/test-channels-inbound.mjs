/**
 * قنوات فيسبوك/ماسنجر/إنستجرام: الرسالة بتتسجل، القواعد بتشتغل، والرد بيرجع عربي.
 *   NODE_ENV=test ZAPFLOW_TEST_MEMORY=1 node scripts/test-channels-inbound.mjs
 */
import assert from 'node:assert/strict';

if (process.env.NODE_ENV !== 'test' || process.env.ZAPFLOW_TEST_MEMORY !== '1') {
  throw new Error('Execute com NODE_ENV=test ZAPFLOW_TEST_MEMORY=1 para usar o banco isolado em memória.');
}

const { db, setSetting } = await import('../server/db.mjs');
const { handleChannelInbound } = await import('../server/channels.mjs');
const { saveAutoReplyConfig } = await import('../server/inbound.mjs');
const { looksPortuguese, isArabicText } = await import('../server/lang-guard.mjs');

// IA بدون مفتاح: بترد بالرد المحايد العربي، ما بتتصل بأي مزوّد.
setSetting('ai_config', { provider: 'gemini', apiKey: '', autoReply: true });
saveAutoReplyConfig({ welcome: { enabled: false }, keywords: [], aiFallback: true });

// ١) قناة غير معروفة تترفض
await assert.rejects(() => handleChannelInbound({ channel: 'tiktok', externalId: '1', text: 'هاي' }), /قناة غير معروفة/);

// ٢) رسالة من ماسنجر: عميل جديد، رسالة محفوظة، رد عربي
const res = await handleChannelInbound({
  channel: 'messenger',
  externalId: 'psid_555',
  name: 'محمد',
  text: 'السلام عليكم، عايز أعرف سعر الخدمة',
  messageId: 'msg-1',
});
assert.equal(res.ok, true);
assert.ok(res.replies.length >= 1, 'لازم يكون في رد');
assert.ok(isArabicText(res.replies[0]), `الرد لازم عربي: ${res.replies[0]}`);
assert.ok(!looksPortuguese(res.replies[0]), 'الرد ما يكون برتغالي');

const contact = db.prepare('SELECT * FROM contacts WHERE phone = ?').get('fb:psid_555');
assert.ok(contact, 'المحادثة اتسجلت كجهة اتصال ببادئة fb:');
const saved = db.prepare('SELECT sender, body, meta_json FROM messages WHERE contact_id = ? ORDER BY created_at').all(contact.id);
assert.equal(saved[0].sender, 'client');
assert.match(saved[0].meta_json, /"channel":"messenger"/);

// ٣) نفس الرسالة مرتين: ما تتكررش
const dup = await handleChannelInbound({ channel: 'messenger', externalId: 'psid_555', text: 'نفس الرسالة', messageId: 'msg-1' });
assert.equal(dup.duplicate, true);
assert.equal(dup.replies.length, 0);

// ٤) إنستجرام لها بادئة مختلفة، وما تختلط بماسنجر
await handleChannelInbound({ channel: 'instagram', externalId: 'psid_555', text: 'مرحبا', messageId: 'ig-1' });
const ig = db.prepare('SELECT * FROM contacts WHERE phone = ?').get('ig:psid_555');
assert.ok(ig, 'إنستجرام عندها جهة اتصال مستقلة');

// ٥) الرد التلقائي الموقوف في المحادثة: ما في رد
db.prepare('UPDATE contacts SET ai_paused_until = ? WHERE id = ?').run(new Date(Date.now() + 3600_000).toISOString(), contact.id);
const paused = await handleChannelInbound({ channel: 'messenger', externalId: 'psid_555', text: 'في حد؟', messageId: 'msg-2' });
assert.equal(paused.paused, true);
assert.equal(paused.replies.length, 0);

console.log('test-channels-inbound: OK');
