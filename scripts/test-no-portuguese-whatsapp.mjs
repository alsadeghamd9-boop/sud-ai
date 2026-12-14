/**
 * العميل اللي بيكتب بالعربي ما يستقبل رد برتغالي على الواتس،
 * حتى لو النص المحفوظ في الإعدادات برتغالي من إصدار قديم.
 *   NODE_ENV=test ZAPFLOW_TEST_MEMORY=1 node scripts/test-no-portuguese-whatsapp.mjs
 */
import assert from 'node:assert/strict';

if (process.env.NODE_ENV !== 'test' || process.env.ZAPFLOW_TEST_MEMORY !== '1') {
  throw new Error('Execute com NODE_ENV=test ZAPFLOW_TEST_MEMORY=1 para usar o banco isolado em memória.');
}

const { db, setSetting } = await import('../server/db.mjs');
const { handleInboundMessage, saveAutoReplyConfig, getAutoReplyConfig } = await import('../server/inbound.mjs');
const { guardReplyLanguage, looksPortuguese, isArabicText } = await import('../server/lang-guard.mjs');

const ARABIC = /[\u0600-\u06FF]/;

// ١) الحماية نفسها
assert.equal(looksPortuguese('Olá! Temos o produto disponível para você.'), true);
assert.equal(looksPortuguese('السلام عليكم، كيف أقدر أساعدك؟'), false);
assert.equal(looksPortuguese('Hello, how can I help you?'), false);
const g = guardReplyLanguage('Bom dia! Você quer saber o preço?', 'كم سعر المنتج؟');
assert.equal(g.replaced, true);
assert.match(g.text, ARABIC);
// رد عربي ما يتغيرش
const same = guardReplyLanguage('بتحقق من السعر وأرد عليك.', 'كم السعر؟');
assert.equal(same.replaced, false);
// عميل بيكتب بلغة تانية: نسيب الرد زي ما هو
const other = guardReplyLanguage('Hello, how can I help?', 'hello');
assert.equal(other.replaced, false);

// ٢) إعدادات محفوظة برتغالية ما تتبعتش: نرجع النص العربي الافتراضي
saveAutoReplyConfig({
  welcome: { enabled: true, text: 'Olá {nome}! Seja bem-vindo, como podemos ajudar?' },
  keywords: [{ id: 'kw_preco', words: 'سعر, بكم', reply: 'Claro! Qual produto você quer?', enabled: true }],
  aiFallback: false,
});
const cfg = getAutoReplyConfig();
assert.equal(looksPortuguese(cfg.welcome.text), false, 'welcome ما يكون برتغالي');
assert.match(cfg.welcome.text, ARABIC);
assert.equal(looksPortuguese(cfg.keywords[0].reply), false, 'رد الكلمة المفتاحية ما يكون برتغالي');

// ٣) رسالة فعلية من عميل بالعربي: الرد اللي بيطلع للواتس عربي
const sent = [];
const send = async (t) => (sent.push(t), { sent: true });
const phone = '249900000077';
await handleInboundMessage({ phone, name: 'تجربة', text: 'السلام عليكم، كم سعر الخدمة؟', send });

assert.ok(sent.length >= 1, 'لازم يطلع رد واحد على الأقل');
for (const t of sent) {
  assert.ok(!looksPortuguese(t), `رد برتغالي اتغع لعميل عربي: ${t}`);
  assert.ok(isArabicText(t), `الرد لازم يكون عربي: ${t}`);
}

const saved = db.prepare("SELECT body FROM messages WHERE sender = 'ai'").all();
for (const m of saved) assert.ok(!looksPortuguese(m.body), `رسالة محفوظة برتغالية: ${m.body}`);

console.log('test-no-portuguese-whatsapp: OK');
