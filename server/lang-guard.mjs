// حماية لغة الرد: العميل اللي بيكتب بالعربي ما يستقبل رد برتغالي.
// يستخدمها مسار الواتس (القواعد الجاهزة + رد الذكاء الاصطناعي) قبل إرسال أي نص للعميل.

const ARABIC_RE = /[\u0600-\u06FF]/;
// نشانات ما بتظهرش في الإنجليزي، وهي أساسية في البرتغالي.
const PT_STRONG = /[ãõçÃÕÇâêôÂÊÔ]/;
const PT_WORDS =
  /\b(não|nao|você|voce|vocês|obrigad[oa]|atenciosamente|prezad[oa]|produto|serviço|servico|mensagem|mensagens|cliente|clientes|disponível|disponivel|preço|preco|valores|qualquer|estamos|temos|podemos|poderia|gostaria|enviar|enviada|enviado|falar|horário|horario|semana|agora|equipe|pedido|orçamento|orcamento|bom dia|boa tarde|boa noite|olá|ola|seja|bem-vindo|bem vindo|como|ajudar|claro|saber|tudo|quer|queremos|qual|quais|tenho|confirmar|verificar|segue|abraço|abracos|agradec\w*|desculp\w*|infelizmente|novamente|também|tambem|muito|até|ate)(?![a-z0-9])/gi;

export function isArabicText(value) {
  return ARABIC_RE.test(String(value || ''));
}

export function looksPortuguese(value) {
  const text = String(value || '');
  if (!text.trim()) return false;
  if (PT_STRONG.test(text)) return true;
  const hits = (text.match(PT_WORDS) || []).length;
  // كلمة برتغالية واحدة ممكن تكون اسم منتج، فبنشترط كلمتين على الأقل.
  return hits >= 2;
}

/** رد عربي قصير مناسب لمحتوى سؤال العميل. */
export function arabicSafeReply(clientText) {
  const q = String(clientText || '');
  if (/سعر|بكم|تكلفة|قيمة|كم السعر|price|سعرك|بكام/i.test(q)) {
    return 'بتحقق من السعر الحالي عند المسؤول وأرد عليك بعد قليل.';
  }
  if (/استشارة|موعد|اجتماع|مكالمة|consult|agenda|meeting/i.test(q)) {
    return 'بسأل المسؤول عن أقرب وقت متاح وأرد عليك بعد قليل.';
  }
  if (/خدمة|منتج|عرض|توصيل|ضمان|service|produto|oferta/i.test(q)) {
    return 'بسأل المسؤول عن التفاصيل الدقيقة وأرد عليك بعد قليل.';
  }
  return 'وصلتني رسالتك. بسأل المسؤول وأرد عليك بعد قليل.';
}

/**
 * لو العميل كتب بالعربي والرد طلع برتغالي، بنرجع رد عربي محايد بدل ما نبعته.
 * @returns {{ text: string, replaced: boolean }}
 */
export function guardReplyLanguage(replyText, clientText) {
  const reply = String(replyText || '');
  const client = String(clientText || '');
  if (!reply.trim()) return { text: reply, replaced: false };
  if (!isArabicText(client)) return { text: reply, replaced: false };
  if (!looksPortuguese(reply)) return { text: reply, replaced: false };
  return { text: arabicSafeReply(client), replaced: true };
}
