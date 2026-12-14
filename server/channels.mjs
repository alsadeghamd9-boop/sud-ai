// قنوات المحادثة الجديدة (فيسبوك، ماسنجر، إنستجرام) — مسار للوكيل المحلي.
// نفس منطق الواتس: العميل يتسجل، القواعد بتشتغل، والـ AI بيرد بنفس الردود.
// الفرق الوحيد: الإرسال بيتعمل من وكيل على جهاز صاحب التطبيق، فالسيرفر بيرجّع النص بس.
import { db, getSetting, uid } from './db.mjs';
import { processIncomingMessage } from './ai.mjs';
import { getAutoReplyConfig, pickRuleReply, isAutomationPaused } from './inbound.mjs';
import { guardReplyLanguage } from './lang-guard.mjs';

// بادئة ثابتة لكل قناة، عشان ما تتعارض مع أرقام الواتس في نفس جدول جهات الاتصال.
export const CHANNEL_PREFIX = {
  facebook: 'fb:',
  messenger: 'fb:',
  instagram: 'ig:',
};

const lastAuto = new Map(); // contactId -> timestamp آخر رد "خارج ساعات العمل"

function contactKey(channel, externalId) {
  const prefix = CHANNEL_PREFIX[channel];
  if (!prefix) throw new Error('قناة غير معروفة');
  const id = String(externalId || '').trim();
  if (!id) throw new Error('معرّف العميل في القناة مطلوب');
  return prefix + id;
}

function saveMessage(contactId, sender, body, meta) {
  const id = uid('msg');
  db.prepare(
    "INSERT INTO messages (id, contact_id, sender, agent_name, body, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(id, contactId, sender, sender === 'ai' ? 'الرد التلقائي' : null, body, JSON.stringify(meta || {}), new Date().toISOString());
  return id;
}

/**
 * يستقبل رسالة من قناة (فيسبوك/ماسنجر/إنستجرام) ويرجّع الردود اللي لازم تتبعت.
 * ما بيرسل شي بنفسه: الوكيل هو اللي بيكتب في المحادثة.
 */
export async function handleChannelInbound({ channel, externalId, name, text, messageId }) {
  const key = contactKey(channel, externalId);
  const body = String(text || '').trim();
  if (!body) return { ok: false, reason: 'رسالة فاضية', replies: [] };

  // نفس الرسالة ما تتعالج مرتين (الوكيل ممكن يعيد المحاولة، أو الصفحة تتحمل تاني).
  if (messageId) {
    const dup = db
      .prepare("SELECT 1 FROM messages WHERE json_extract(meta_json, '$.externalMessageId') = ? LIMIT 1")
      .get(String(messageId));
    if (dup) return { ok: true, duplicate: true, replies: [] };
  }

  const now = new Date().toISOString();
  let contact = db.prepare('SELECT * FROM contacts WHERE phone = ?').get(key);
  const isNew = !contact;
  if (!contact) {
    const cid = uid('cnt');
    db.prepare(
      "INSERT INTO contacts (id, name, phone, stage, niche, deal_value, dossier_json, last_message_at, created_at) VALUES (?, ?, ?, 'novo', 'geral', 0, '{}', ?, ?)"
    ).run(cid, String(name || '').trim() || `عميل ${channel}`, key, now, now);
    contact = db.prepare('SELECT * FROM contacts WHERE id = ?').get(cid);
  } else {
    db.prepare('UPDATE contacts SET last_message_at = ? WHERE id = ?').run(now, contact.id);
  }

  saveMessage(contact.id, 'client', body, {
    channel,
    externalId: String(externalId),
    ...(messageId ? { externalMessageId: String(messageId) } : {}),
  });

  const fresh = db.prepare('SELECT ai_paused_until FROM contacts WHERE id = ?').get(contact.id);
  if (isAutomationPaused(fresh)) return { ok: true, contactId: contact.id, paused: true, replies: [] };

  const replies = [];
  const rule = pickRuleReply({ text: body, name: contact.name, isNew, lastAutoAt: lastAuto.get(contact.id) });
  if (rule) {
    if (rule.kind === 'fora-do-horario') lastAuto.set(contact.id, Date.now());
    const guarded = guardReplyLanguage(rule.text, body);
    rule.text = guarded.text;
    saveMessage(contact.id, 'ai', rule.text, { automatica: true, regra: rule.kind, channel });
    replies.push(rule.text);
    // رسالة الترحيب ما بتوقف الـ AI؛ الكلمة المفتاحية وخارج الساعات بيوقفوا.
    if (rule.kind !== 'boas-vindas') return { ok: true, contactId: contact.id, rule: rule.kind, replies };
  }

  const cfg = getAutoReplyConfig();
  const aiCfg = getSetting('ai_config', {});
  if (!cfg.aiFallback || aiCfg.autoReply === false) {
    return { ok: true, contactId: contact.id, rule: rule?.kind || null, replies };
  }

  const reply = await processIncomingMessage(contact.id, body, { live: true });
  if (reply?.replyText) {
    const guarded = guardReplyLanguage(reply.replyText, body);
    replies.push(guarded.text);
    return {
      ok: true,
      contactId: contact.id,
      rule: rule?.kind || null,
      replies,
      aiError: reply.aiError || null,
    };
  }
  return { ok: true, contactId: contact.id, rule: rule?.kind || null, replies, aiError: reply?.aiError || null };
}
