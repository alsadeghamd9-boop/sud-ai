/**
 * رد واتساب يُولَّد من النموذج فعلياً، لا من قالب ثابت:
 * - رسالتان مختلفتان تُنتجان ردين مختلفين، وردٌّ يخص السؤال.
 * - تعليمات الرد (السوداني، الكتالوج، منع التكرار) توصل للنموذج.
 * - إذا كرر النموذج نفس الرد، لا يُبعث نفس النص حرفياً.
 * - إذا فشل النموذج/ما في مفتاح: رسالة محايدة مرة واحدة، بلا تكرار.
 * - زر «إيقاف الذكاء الاصطناعي مؤقتاً» يمنع الرد فعلاً.
 *   NODE_ENV=test ZAPFLOW_TEST_MEMORY=1 node scripts/test-whatsapp-reply-dynamic.mjs
 */
import assert from 'node:assert/strict';

if (process.env.NODE_ENV !== 'test' || process.env.ZAPFLOW_TEST_MEMORY !== '1') {
  throw new Error('Execute com NODE_ENV=test ZAPFLOW_TEST_MEMORY=1 para usar o banco isolado em memória.');
}

const { db, setSetting, uid } = await import('../server/db.mjs');
const { processIncomingMessage } = await import('../server/ai.mjs');
const { handleInboundMessage } = await import('../server/inbound.mjs');

const OLD_TEMPLATE = 'سجّلت كل شيء في ملفك';

function newContact(name = 'Engineer') {
  const id = uid('cnt');
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO contacts (id, name, phone, stage, niche, deal_value, dossier_json, last_message_at, created_at) VALUES (?, ?, ?, 'qualificacao', 'geral', 0, ?, ?, ?)"
  ).run(id, name, `249${Math.floor(Math.random() * 1e9)}`, JSON.stringify({ pain: 'عايز استشارة' }), now, now);
  return id;
}

function addClientMessage(contactId, text) {
  db.prepare(
    "INSERT INTO messages (id, contact_id, sender, agent_name, body, meta_json, created_at) VALUES (?, ?, 'client', NULL, ?, '{}', ?)"
  ).run(uid('msg'), contactId, text, new Date().toISOString());
}

// نموذج وهمي: يسجّل كل طلب ويرد حسب آخر رسالة للعميل.
function makeModel(replyFor) {
  const calls = [];
  const fetchImpl = async (_url, init = {}) => {
    const body = JSON.parse(init.body || '{}');
    calls.push(body);
    const userText = [...(body.messages || [])].reverse().find((m) => m.role === 'user')?.content || '';
    const text = replyFor(userText);
    return {
      ok: true,
      status: 200,
      async json() {
        return { choices: [{ message: { content: text } }], usage: { prompt_tokens: 30, completion_tokens: 20, total_tokens: 50 } };
      },
    };
  };
  return { calls, fetchImpl };
}

const modelOpts = (fetchImpl) => ({ fetchImpl, providerOverride: 'openai', apiKeyOverride: 'test-key' });
const aiMessageCount = (contactId) =>
  db.prepare("SELECT count(*) AS n FROM messages WHERE contact_id = ? AND sender = 'ai'").get(contactId).n;

// 1) رسالتان مختلفتان: الرد يتبع السؤال، والنص ليس نفس القالب القديم.
setSetting('ai_config', { provider: 'openai', apiKey: '', model: 'gpt-5-mini', autoReply: true });
const contact = newContact('Engineer');
addClientMessage(contact, 'كم سعر الاستشارة؟');
const model = makeModel((q) => (/سعر|بكم/.test(q)
  ? 'سعر الاستشارة حسب الكتالوج، وبتحقق من أي خصم وأرد عليك.'
  : 'الاستشارة تبدأ بجلسة قصيرة نحدد فيها احتياجك، وأقدر أحجز لك وقت.'));
const first = await processIncomingMessage(contact, 'كم سعر الاستشارة؟', modelOpts(model.fetchImpl));
assert.ok(first.replyText, 'الرد الأول لازم يكون نصاً من النموذج');
assert.ok(/سعر/.test(first.replyText), 'رد سؤال السعر لازم يتكلم عن السعر');
assert.ok(!first.replyText.startsWith('وصل،'), 'ما في افتتاحية ثابتة');
assert.ok(!first.replyText.includes(OLD_TEMPLATE), 'القالب القديم ما رجع');

addClientMessage(contact, 'عايز استشارة');
const second = await processIncomingMessage(contact, 'عايز استشارة', modelOpts(model.fetchImpl));
assert.ok(second.replyText, 'الرد الثاني لازم يكون نصاً من النموذج');
assert.notEqual(second.replyText, first.replyText, 'رسالتان مختلفتان ما ياخدوش نفس الرد حرفياً');
assert.ok(/استشارة/.test(second.replyText), 'رد سؤال الاستشارة لازم يتكلم عن الاستشارة');

// 2) النموذج بيتنادى فعلاً، والنظام والتعليمات والتاريخ بيوصلوا له.
assert.ok(model.calls.length >= 2, 'النموذج اتنادى لكل رسالة');
const prompt = model.calls[0].messages[0];
assert.equal(prompt.role, 'system');
assert.ok(/السوداني/.test(prompt.content), 'تعليمات العربي السوداني موجودة');
assert.ok(/الكتالوج/.test(prompt.content), 'قاعدة الكتالوج (لا اختراع أسعار) موجودة');
assert.ok(/بسأل المسؤول/.test(prompt.content), 'قاعدة خارج النطاق موجودة');
assert.ok(model.calls[0].messages.some((m) => m.role === 'user' && m.content.includes('كم سعر الاستشارة')), 'سؤال العميل وصل للنموذج');
assert.ok(model.calls[1].messages[0].content.includes(first.replyText), 'الرد السابق يوصل كقائمة ممنوعة عشان ما يتكرر');
assert.ok(second.replyText.split('\n').length <= 3, 'الرد بحد أقصى 3 أسطر');

// 3) نموذج يكرر نفس الجملة: ما تنبعث نفس الجملة مرتين.
const repeatContact = newContact('Sara');
addClientMessage(repeatContact, 'كم سعر الخدمة؟');
const repeater = makeModel(() => 'تمام، بنتواصل معاك قريب.');
const r1 = await processIncomingMessage(repeatContact, 'كم سعر الخدمة؟', modelOpts(repeater.fetchImpl));
addClientMessage(repeatContact, 'وعندكم خصم؟');
const r2 = await processIncomingMessage(repeatContact, 'وعندكم خصم؟', modelOpts(repeater.fetchImpl));
assert.ok(r1.replyText);
assert.ok(r2.replyText, 'لازم يكون في رد بديل لما النموذج يكرر');
assert.notEqual(r2.replyText, r1.replyText, 'ما نبعث نفس نص الرد السابق حرفياً');

// 4) بلا مفتاح: رسالة محايدة مرة واحدة، وبعدها ما نكررش.
setSetting('ai_config', { provider: 'openai', apiKey: '', model: 'gpt-5-mini', autoReply: true });
const noKeyContact = newContact('Ali');
addClientMessage(noKeyContact, 'كم السعر؟');
const f1 = await processIncomingMessage(noKeyContact, 'كم السعر؟');
assert.ok(/السعر/.test(f1.replyText), 'الرد المحايد يتكلم عن نفس الموضوع');
assert.ok(f1.aiError, 'سبب الفشل يتسجل مع الرد');
const before = aiMessageCount(noKeyContact);
const f2 = await processIncomingMessage(noKeyContact, 'كم السعر؟');
assert.equal(f2.replyText, '', 'ما نكررش الرد المحايد');
assert.equal(f2.skippedRepeat, true);
assert.equal(aiMessageCount(noKeyContact), before, 'ما تنكتب رسالة جديدة مكررة');

// 5) زر «إيقاف الذكاء الاصطناعي مؤقتاً» يوقف الرد فعلاً.
const pausedContact = newContact('Mona');
db.prepare("UPDATE contacts SET ai_paused_until = ? WHERE id = ?").run(
  new Date(Date.now() + 3600_000).toISOString(),
  pausedContact
);
const phone = db.prepare('SELECT phone FROM contacts WHERE id = ?').get(pausedContact).phone;
const pausedResult = await handleInboundMessage({
  phone,
  name: 'Mona',
  text: 'عايز استشارة',
  send: async () => ({ sent: true }),
});
assert.equal(pausedResult.paused, true, 'المحادثة الموقوفة ما يرد عليها الذكاء الاصطناعي');
assert.equal(aiMessageCount(pausedContact), 0, 'ما تنكتب رسالة من الذكاء الاصطناعي وقت الإيقاف');

console.log('✅ الرد يُولَّد من النموذج: ردود مختلفة حسب السؤال، بلا قالب ثابت، بلا تكرار، والإيقاف المؤقت شغال.');
