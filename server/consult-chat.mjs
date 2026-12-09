/**
 * المحادثة في الاستعلام — تحية، دردشة قصيرة، وجواب حر عبر LLM.
 *
 * قاعدة اللغة: الجواب بلغة رسالة الشخص. إن كانت قصيرة أو غامضة → العربية.
 * لا برتغالية إلا إذا كتب الشخص بالبرتغالية.
 */
import { callBYOK, resolveConsultAiConfig } from './ai.mjs';

function fold(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

const GREETING_RE = new RegExp(
  '^(?:' +
    [
      '(?:ال)?سلام\\s*عليكم(?:\\s*ورحمه\\s*الله(?:\\s*وبركاته)?)?',
      'وعليكم\\s*السلام(?:\\s*ورحمه\\s*الله(?:\\s*وبركاته)?)?',
      'سلام(?:ات)?',
      'اهلا(?:\\s*وسهلا)?',
      'اهلين',
      'مرحبا(?:\\s*بك)?',
      'هلا(?:\\s*وغلا)?',
      'يا\\s*هلا',
      'صباح\\s*(?:الخير|النور)',
      'مساء\\s*(?:الخير|النور)',
      'تحيه\\s*طيبه',
      'كيف\\s*(?:حالك|حالكم|الحال|حالك\\s*يا)',
      'شلونك',
      'شخبارك',
      'هاي',
      'هالو',
      // PT / EN
      'oi+',
      'ola',
      'olá',
      'bom\\s*dia',
      'boa\\s*tarde',
      'boa\\s*noite',
      'e\\s*a[ií]',
      'tudo\\s*bem',
      'tudo\\s*bom',
      'como\\s*vai',
      'hi+',
      'hello',
      'hey',
      'howdy',
      'yo',
      'good\\s*(?:morning|afternoon|evening)',
      'how\\s*are\\s*you',
      'how\\s*is\\s*it\\s*going',
    ].join('|') +
    ')$'
);

const SMALL_TALK_RE = /^(?:شكرا|شكراً|مشكور|تسلم|يعطيك\s*العافيه|تمام|اوكي|ok|okay|thanks|thank\s*you|obrigad[oa]|valeu|bye|باي|الي\s*اللقاء|good\s*bye)$/;

/** تحية أو دردشة قصيرة؟ */
export function isSmallTalk(question) {
  const q = fold(question)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!q || q.length > 60) return false;
  if (GREETING_RE.test(q) || SMALL_TALK_RE.test(q)) return true;
  // «سلام كيف حالك» / «hi, tudo bem» — تحية في البداية مع كلمتين أو ثلاث
  const words = q.split(' ');
  const lead = new Set([
    'سلام', 'السلام', 'وعليكم', 'اهلا', 'اهلين', 'مرحبا', 'هلا', 'صباح', 'مساء',
    'هاي', 'هالو', 'شلونك', 'شخبارك', 'oi', 'ola', 'hi', 'hello', 'hey', 'yo', 'bom', 'boa',
  ]);
  return words.length <= 5 && lead.has(words[0]);
}

/** جواب تحية ثابت: ترحيب + سطر واحد عن القدرات. لا يطلب مرجعاً. */
export function greetingAnswer() {
  return {
    ok: true,
    title: 'sud-ai',
    answer: [
      'أهلاً بك في sud-ai 👋',
      'معك للاستعلام عن الشركات (CNPJ)، والنطاقات والمواقع، والقضايا، وأسعار الصرف، وربط كل ذلك بعملاء CRM — اسأل بأي لغة.',
    ].join('\n'),
    intent: 'chat_react',
    sources: [],
    suggestions: ['من هي Korely', 'CNPJ 19131243000197', 'نطاق google.com'],
    followUps: ['مساعدة'],
  };
}

/** خطأ المزود بالعربية مع السبب التقني. */
function arabicAiError(raw, provider = '', model = '') {
  const msg = String(raw || '').trim();
  const l = msg.toLowerCase();
  const p = provider || 'مزود الذكاء الاصطناعي';
  if (/incorrect api key|invalid x-api-key|invalid api key|api_key_invalid|401|unauthorized/.test(l)) {
    return `مفتاح ${p} غير صالح أو ملغى. تحقق منه في الإعدادات ← التوصيلات ← الذكاء الاصطناعي.`;
  }
  if (/insufficient_quota|credit balance|billing|402|payment required/.test(l)) {
    return `الرصيد أو الحصة انتهت عند ${p}. راجع الفاتورة في حساب المزود.`;
  }
  if (/rate limit|429|too many requests|quota exceeded/.test(l)) {
    return `تجاوزت حد الطلبات عند ${p} (HTTP 429). أعد المحاولة بعد قليل.`;
  }
  if (/model.*not found|does not exist|404|unsupported model/.test(l)) {
    return `الموديل «${model || 'المحدد'}» غير متاح لهذا المفتاح عند ${p}.`;
  }
  if (/econnrefused|fetch failed|enotfound|network|socket/.test(l)) {
    return `فشل الاتصال بالشبكة مع ${p}. تحقق من الإنترنت ومن عنوان URL.`;
  }
  if (/timeout|aborted|timed out/.test(l)) {
    return `انتهت المهلة قبل رد ${p}.`;
  }
  return `تعذّر الحصول على رد من ${p}.`;
}

const FREEFORM_SYSTEM = [
  'أنت مساعد sud-ai: مساعد تشغيلي للأعمال، متصل بـ CRM والمالية والتتبع والكتالوج والمواعيد وواجهات API العامة.',
  'قواعد ثابتة:',
  '1. اكتب الجواب بلغة رسالة الشخص نفسه. إذا كانت الرسالة قصيرة أو غامضة أو لغتها غير واضحة، استخدم العربية. لا تستخدم البرتغالية إلا إذا كتب الشخص بالبرتغالية.',
  '2. التحية والدردشة القصيرة: رحّب بكلمة واحدة أو سطر، ثم اذكر في سطر واحد ما يمكنك فعله. لا تطلب نطاقاً أو CNPJ أو رقم قضية في التحية.',
  '3. اطلب مرجعاً (موقع، CNPJ، رقم قضية) فقط عندما يحتاج السؤال إلى بيانات شركة أو موقع أو محكمة فعلاً.',
  '4. لا تخترع أرقاماً أو أسماء أو روابط. إذا لم تعرف، قل ذلك باختصار واقترح خطوة واحدة.',
  '5. أجب في 3 إلى 6 أسطر قصيرة، بلا مقدمات طويلة.',
  '6. احتفظ باسم sud-ai والكلمات التقنية (WhatsApp, API, CRM, PDF) كما هي.',
].join('\n');

/**
 * جواب حر من LLM لمّا لا تغطي أدوات CRM السؤال.
 * إن فشل الاتصال، يرجع رسالة عربية بالسبب الحقيقي — لا رسالة فشل عامة.
 */
export async function freeformAnswer(question, { context = null, fetchImpl = fetch } = {}) {
  const q = String(question || '').trim();
  const aiConfig = resolveConsultAiConfig();
  const providerLabel = aiConfig.providerName || aiConfig.provider || 'مزود الذكاء الاصطناعي';

  if (!q) {
    return {
      ok: false,
      title: 'الاستعلام',
      answer: 'أرسل سؤالك.',
      intent: 'soft_refuse',
      sources: [],
    };
  }

  if (!aiConfig.configured || aiConfig.effectiveMode !== 'llm') {
    return {
      ok: false,
      title: 'الذكاء الاصطناعي غير مضبوط',
      answer: [
        'لا يوجد مزود ذكاء اصطناعي مضبوط، لذلك لا أستطيع الإجابة على سؤال حر.',
        'أضف مفتاحاً في الإعدادات ← التوصيلات ← الذكاء الاصطناعي — أو أعطني مرجعاً: موقع، CNPJ، رقم قضية.',
      ].join('\n'),
      intent: 'soft_refuse',
      aiEngine: { mode: 'local', configured: false },
      sources: [],
    };
  }

  const focus = context?.entities?.fantasy || context?.entities?.name || '';
  const userPrompt = [
    `رسالة الشخص: ${q}`,
    focus ? `الكيان المفتوح الآن: ${focus}` : null,
    'أجب مباشرة بلا عناوين.',
  ]
    .filter(Boolean)
    .join('\n');

  let res;
  try {
    res = await callBYOK({
      system: FREEFORM_SYSTEM,
      messages: [{ role: 'user', content: userPrompt }],
      maxTokens: 600,
      temperature: 0.4,
      signal: AbortSignal.timeout(20000),
      fetchImpl,
      providerOverride: aiConfig.provider,
      modelOverride: aiConfig.model,
      apiKeyOverride: aiConfig.apiKey,
      baseUrlOverride: aiConfig.baseUrl,
      telemetry: {
        module: 'consult',
        feature: 'freeform_chat',
        contextParts: { system: FREEFORM_SYSTEM, user: userPrompt },
      },
    });
  } catch (err) {
    res = { ok: false, error: err?.message || String(err), text: '' };
  }

  if (!res?.ok || !String(res.text || '').trim()) {
    const raw = res?.noKey ? 'المفتاح غير محفوظ' : res?.error || 'رد فارغ من المزود';
    const reason = arabicAiError(raw, providerLabel, aiConfig.model);
    return {
      ok: false,
      title: 'تعذّر الوصول إلى الذكاء الاصطناعي',
      answer: [
        reason,
        `السبب التقني: ${String(raw).slice(0, 200)}`,
        'تحقق من المفتاح والحصة في الإعدادات ← التوصيلات ← الذكاء الاصطناعي.',
      ].join('\n'),
      intent: 'soft_refuse',
      aiEngine: {
        mode: 'llm',
        provider: aiConfig.provider,
        providerName: providerLabel,
        model: aiConfig.model,
        usedLlm: false,
        fallbackReason: reason,
      },
      sources: [],
    };
  }

  return {
    ok: true,
    title: 'sud-ai',
    answer: String(res.text).trim(),
    intent: 'chat_react',
    aiEngine: {
      mode: 'llm',
      provider: aiConfig.provider,
      providerName: providerLabel,
      model: aiConfig.model,
      usedLlm: true,
      usage: res.usage || null,
    },
    sources: [{ name: `${providerLabel} · ${aiConfig.model}`, note: 'رد مباشر' }],
  };
}
