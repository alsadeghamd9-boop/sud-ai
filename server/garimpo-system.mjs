import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, getSetting, setSetting, uid } from './db.mjs';
import { getEnvAiConfig, getEnvAiKey, maskAiKey } from './ai-env.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const KEY_FILE = path.join(DATA_DIR, '.secret.key');

db.exec(`
  CREATE TABLE IF NOT EXISTS api_keys (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    active INTEGER NOT NULL DEFAULT 1,
    last_used_at TEXT,
    created_at TEXT NOT NULL
  );
`);

function getMasterKey() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(KEY_FILE)) {
    const raw = fs.readFileSync(KEY_FILE, 'utf8').trim();
    if (raw.length === 64) return Buffer.from(raw, 'hex');
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, key.toString('hex'), { mode: 0o600 });
  return key;
}

function encryptSecret(plain) {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

function decryptSecret(value) {
  if (!value || typeof value !== 'string') return '';
  if (!value.startsWith('enc:v1:')) return value;
  const parts = value.split(':');
  if (parts.length !== 5) return '';
  try {
    const key = getMasterKey();
    const iv = Buffer.from(parts[2], 'base64');
    const tag = Buffer.from(parts[3], 'base64');
    const enc = Buffer.from(parts[4], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

function maskSecret(plain) {
  const s = String(plain || '');
  if (!s) return '';
  if (s.length <= 4) return '••••';
  return `••••${s.slice(-4)}`;
}

export const CONNECTION_GROUPS = [
  {
    id: 'whatsapp',
    nome: 'WhatsApp',
    pergunta: 'من أين يتحدث ZapFlow على WhatsApp؟',
    multiplo: true,
    provedores: [
      {
        id: 'meta',
        nome: 'API الرسمية من Meta (Cloud API)',
        resumo: 'اتصال رسمي بـ WhatsApp Business (Meta). موصى به لـ CRM في الإنتاج — بلا خطر حظر.',
        oficial: true,
        recomendado: true,
        badge: 'رسمي Meta · بلا خطر حظر',
        ondePegar: { texto: 'Meta for Developers → WhatsApp → إعدادات API', link: 'https://developers.facebook.com/apps' },
        campos: [
          { id: 'phoneNumberId', rotulo: 'Phone Number ID', exemplo: '123456789012345' },
          { id: 'wabaId', rotulo: 'WhatsApp Business Account ID (WABA)', opcional: true, exemplo: '987654321098765' },
          { id: 'token', rotulo: 'رمز وصول دائم (System User)', secreto: true },
          { id: 'verifyToken', rotulo: 'Verify Token للويب هوك', dica: 'أي نص أو كلمة سر؛ سجّل نفسها في Webhook الخاص بـ Meta على /api/whatsapp/webhook.' },
          { id: 'appSecret', rotulo: 'App Secret (تحقق HMAC)', secreto: true, opcional: true },
          { id: 'template', rotulo: 'القالب الافتراضي للرسالة الأولى', opcional: true, exemplo: 'hello_world' },
        ],
      },
      {
        id: 'baileys',
        nome: 'Baileys (QR محلي)',
        resumo: 'اتصال غير رسمي عبر رمز QR داخل السيرفر المحلي. خطر حظر الرقم من Meta — استخدمه للاختبار أو برقم ثانوي فقط.',
        nativo: true,
        naoOficial: true,
        riscoBan: true,
        badge: 'غير رسمي · خطر حظر',
        campos: [],
      },
      {
        id: 'evolution',
        nome: 'Evolution API',
        resumo: 'بوابة غير رسمية (استضافة ذاتية أو مشتراة) مبنية على WhatsApp Web. خطر حظر الرقم.',
        naoOficial: true,
        riscoBan: true,
        badge: 'غير رسمي · خطر حظر',
        ondePegar: { texto: 'توثيق Evolution API', link: 'https://doc.evolution-api.com' },
        campos: [
          { id: 'url', rotulo: 'URL الخاصة بـ Evolution', tipo: 'url', exemplo: 'https://evolution.seudominio.com' },
          { id: 'apiKey', rotulo: 'API key', secreto: true },
          { id: 'instancia', rotulo: 'اسم النسخة', exemplo: 'zapflow' },
        ],
      },
      {
        id: 'zapi',
        nome: 'Z-API',
        resumo: 'بوابة غير رسمية عبر QR في سحابة برازيلية. خطر حظر الرقم من Meta.',
        naoOficial: true,
        riscoBan: true,
        badge: 'غير رسمي · خطر حظر',
        ondePegar: { texto: 'لوحة Z-API → النسخ', link: 'https://app.z-api.io' },
        campos: [
          { id: 'instancia', rotulo: 'معرّف النسخة' },
          { id: 'token', rotulo: 'رمز النسخة', secreto: true },
          { id: 'clientToken', rotulo: 'Client-Token (أمان)', secreto: true, opcional: true },
        ],
      },
      {
        id: 'uazapi',
        nome: 'UAZAPI',
        resumo: 'API غير رسمية لـ WhatsApp لكل نسخة. معرّضة للحظر من Meta.',
        naoOficial: true,
        riscoBan: true,
        badge: 'غير رسمي · خطر حظر',
        ondePegar: { texto: 'توثيق UAZAPI', link: 'https://uazapi.dev' },
        campos: [
          { id: 'url', rotulo: 'URL الأساسي لـ UAZAPI', tipo: 'url', exemplo: 'https://free.uazapi.com' },
          { id: 'token', rotulo: 'رمز النسخة', secreto: true },
        ],
      },
      {
        id: 'waha',
        nome: 'WAHA / WPPConnect',
        resumo: 'سيرفر HTTP غير رسمي (Docker/استضافة ذاتية) متصل عبر WhatsApp Web. خطر حظر.',
        naoOficial: true,
        riscoBan: true,
        badge: 'غير رسمي · خطر حظر',
        ondePegar: { texto: 'توثيق WAHA', link: 'https://waha.devlike.pro' },
        campos: [
          { id: 'url', rotulo: 'URL سيرفر WAHA', tipo: 'url', exemplo: 'http://127.0.0.1:3000' },
          { id: 'session', rotulo: 'اسم الجلسة', exemplo: 'default' },
          { id: 'apiKey', rotulo: 'X-Api-Key', secreto: true, opcional: true },
        ],
      },
    ],
  },
  {
    id: 'ia',
    nome: 'الذكاء الاصطناعي',
    pergunta: 'أي ذكاء اصطناعي يكتب الردود والعروض والتحليلات؟',
    multiplo: true,
    provedores: [
      {
        id: 'anthropic',
        nome: 'Claude (Anthropic)',
        resumo: 'يكتب بأسلوب بشري، ويتّبع تعليمات الوكلاء والمسار التجاري جيداً.',
        ondePegar: { texto: 'لوحة Anthropic → API keys', link: 'https://console.anthropic.com/settings/keys' },
        campos: [
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, exemplo: 'sk-ant-…' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'claude-sonnet-5-5', sugestoes: ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5'] },
        ],
      },
      {
        id: 'openai',
        nome: 'ChatGPT (OpenAI)',
        resumo: 'موديلات GPT عبر API الخاصة بـ OpenAI (تُستخدم في الردود والعروض والاستعلام).',
        ondePegar: { texto: 'OpenAI → API keys', link: 'https://platform.openai.com/api-keys' },
        campos: [
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, exemplo: 'sk-…' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'gpt-5-mini', sugestoes: ['gpt-5-mini', 'gpt-5', 'gpt-5-nano'] },
        ],
      },
      {
        id: 'gemini',
        nome: 'Gemini (Google)',
        resumo: 'Gemini عبر Google AI Studio. فيه حصة مجانية للبدء.',
        ondePegar: { texto: 'Google AI Studio → Get API key', link: 'https://aistudio.google.com/apikey' },
        campos: [
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, exemplo: 'AIza…' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'gemini-flash-latest', sugestoes: ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-pro-latest'] },
        ],
      },
      {
        id: 'grok',
        nome: 'Grok (xAI)',
        resumo: 'موديلات Grok عبر API الخاصة بـ xAI.',
        ondePegar: { texto: 'console.x.ai → API keys', link: 'https://console.x.ai' },
        campos: [
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, exemplo: 'xai-…' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'grok-4.3', sugestoes: ['grok-4.3', 'grok-4.7'] },
        ],
      },
      {
        id: 'deepseek',
        nome: 'DeepSeek',
        resumo: 'رخيص وجيد للفرز والردود السريعة.',
        ondePegar: { texto: 'DeepSeek → API keys', link: 'https://platform.deepseek.com/api_keys' },
        campos: [
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, exemplo: 'sk-…' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'deepseek-chat', sugestoes: ['deepseek-chat', 'deepseek-reasoner'] },
        ],
      },
      {
        id: 'openrouter',
        nome: 'OpenRouter',
        resumo: 'مفتاح واحد لـ Claude وGPT وGemini وLlama ومئات الموديلات.',
        ondePegar: { texto: 'OpenRouter → Keys', link: 'https://openrouter.ai/settings/keys' },
        campos: [
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, exemplo: 'sk-or-…' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'openai/gpt-5-mini', sugestoes: ['openai/gpt-5-mini', 'anthropic/claude-sonnet-5.5', 'google/gemini-flash-latest'] },
        ],
      },
      {
        id: 'ollama',
        nome: 'Ollama / متوافق مع OpenAI',
        resumo: 'أي نقطة نهاية /chat/completions محلية أو خاصة (Ollama، LM Studio، Groq، Together).',
        campos: [
          { id: 'url', rotulo: 'العنوان الأساسي', tipo: 'url', exemplo: 'http://127.0.0.1:11434/v1', opcional: true },
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, opcional: true, dica: 'Ollama و LM Studio لا يطلبان مفتاحاً.' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'llama3.2' },
        ],
      },
    ],
  },
  {
    id: 'voz',
    nome: 'الصوت',
    pergunta: 'من يتحدث عندما يرسل ZapFlow صوتاً على WhatsApp؟',
    multiplo: true,
    provedores: [
      {
        id: 'builtin',
        nome: 'صوت مجاني PT-BR (مدمج)',
        resumo: 'أصوات عصبية بالبرتغالية جاهزة، بلا مفتاح وبلا تكلفة.',
        campos: [
          { id: 'voz', rotulo: 'الصوت الافتراضي', exemplo: 'pt-BR-FranciscaNeural', sugestoes: ['pt-BR-FranciscaNeural', 'pt-BR-AntonioNeural', 'pt-BR-ThalitaNeural'] },
        ],
      },
      {
        id: 'elevenlabs',
        nome: 'ElevenLabs',
        resumo: 'أكثر صوت طبيعية. استخدم صوتاً من المكتبة أو استنسخ صوتك.',
        ondePegar: { texto: 'ElevenLabs → Developers → API Keys', link: 'https://elevenlabs.io/app/developers/api-keys' },
        campos: [
          { id: 'chave', rotulo: 'Chave de API', secreto: true, exemplo: 'sk_…' },
          { id: 'voz', rotulo: 'معرّف الصوت', exemplo: 'JBFqnCBsd6RMkjVDRZzb' },
          { id: 'modelo', rotulo: 'الموديل', exemplo: 'eleven_multilingual_v2', sugestoes: ['eleven_multilingual_v2', 'eleven_flash_v2_5'], opcional: true },
        ],
      },
      {
        id: 'openai',
        nome: 'OpenAI TTS',
        resumo: 'أصوات جاهزة من OpenAI بمفتاحك الخاص.',
        ondePegar: { texto: 'OpenAI → API keys', link: 'https://platform.openai.com/api-keys' },
        campos: [
          { id: 'chave', rotulo: 'مفتاح API', secreto: true, opcional: true, dica: 'إن كان فارغاً، يُستخدم مفتاح OpenAI المضبوط في الذكاء الاصطناعي.' },
          { id: 'voz', rotulo: 'الصوت', exemplo: 'coral', sugestoes: ['coral', 'nova', 'shimmer', 'alloy', 'onyx'] },
        ],
      },
      {
        id: 'voicestudio',
        nome: 'VoiceStudio Local',
        resumo: 'خدمة محلية لصوت مستنسخ على المنفذ 3900.',
        campos: [
          { id: 'url', rotulo: 'عنوان الخدمة', tipo: 'url', exemplo: 'http://127.0.0.1:3900' },
        ],
      },
    ],
  },
  {
    id: 'transcricao',
    nome: 'التفريغ النصي',
    pergunta: 'من يحوّل الرسائل الصوتية الواردة إلى نص؟',
    multiplo: true,
    provedores: [
      {
        id: 'groq',
        nome: 'Groq (Whisper)',
        resumo: 'Whisper large v3 turbo: يفرّغ الصوت في أقل من ثانية، بتكلفة ضئيلة.',
        ondePegar: { texto: 'Groq Console → API Keys', link: 'https://console.groq.com/keys' },
        campos: [
          { id: 'chave', rotulo: 'Chave de API', secreto: true, exemplo: 'gsk_…' },
          { id: 'modelo', rotulo: 'Modelo', exemplo: 'whisper-large-v3-turbo', sugestoes: ['whisper-large-v3-turbo', 'whisper-large-v3'], opcional: true },
        ],
      },
      {
        id: 'elevenlabs',
        nome: 'ElevenLabs (Scribe)',
        resumo: 'Scribe v2: دقة عالية مع اللهجات والضجيج في الخلفية.',
        ondePegar: { texto: 'ElevenLabs → Developers → API Keys', link: 'https://elevenlabs.io/app/developers/api-keys' },
        campos: [
          { id: 'chave', rotulo: 'Chave de API', secreto: true, exemplo: 'sk_…' },
          { id: 'modelo', rotulo: 'Modelo', exemplo: 'scribe_v2', sugestoes: ['scribe_v2', 'scribe_v1'], opcional: true },
        ],
      },
      {
        id: 'openai',
        nome: 'OpenAI Whisper',
        resumo: 'تفريغ مباشر عبر API الخاصة بـ OpenAI.',
        ondePegar: { texto: 'OpenAI → API keys', link: 'https://platform.openai.com/api-keys' },
        campos: [
          { id: 'chave', rotulo: 'Chave de API', secreto: true, exemplo: 'sk-…' },
          { id: 'modelo', rotulo: 'Modelo', exemplo: 'gpt-4o-mini-transcribe', sugestoes: ['gpt-4o-mini-transcribe', 'whisper-1'], opcional: true },
        ],
      },
      {
        id: 'deepgram',
        nome: 'Deepgram',
        resumo: 'Nova-3 سريع مع رصيد مجاني أولي.',
        ondePegar: { texto: 'Deepgram Console → API Keys', link: 'https://console.deepgram.com' },
        campos: [
          { id: 'chave', rotulo: 'Chave de API', secreto: true },
          { id: 'modelo', rotulo: 'Modelo', exemplo: 'nova-3', opcional: true },
        ],
      },
    ],
  },
  {
    id: 'checkout',
    nome: 'الدفع',
    pergunta: 'أين تستلم مدفوعات العروض والطلبات؟',
    multiplo: true,
    provedores: [
      {
        id: 'pix_manual',
        nome: 'Pix مباشر (EMVCo)',
        resumo: 'بلا وسيط: يولّد QR ونسخاً ولصقاً بمفتاح Pix الخاص بك داخل CRM.',
        campos: [
          { id: 'chave', rotulo: 'مفتاح Pix', exemplo: 'بريد، جوال، CPF/CNPJ أو عشوائي' },
          { id: 'nome', rotulo: 'اسم المستلِم', exemplo: 'ZAPFLOW' },
          { id: 'cidade', rotulo: 'المدينة', exemplo: 'SAO PAULO' },
        ],
      },
      {
        id: 'mercadopago',
        nome: 'Mercado Pago',
        resumo: 'Pix فوري وبطاقة حتى 12 قسطاً مع تأكيد تلقائي عبر الويب هوك.',
        ondePegar: { texto: 'تكاملاتك → بيانات الإنتاج', link: 'https://www.mercadopago.com.br/developers/panel/app' },
        campos: [
          { id: 'accessToken', rotulo: 'Access token', secreto: true, exemplo: 'APP_USR-…' },
          { id: 'webhookSecret', rotulo: 'التوقيع السري للويب هوك', secreto: true, opcional: true },
        ],
      },
      {
        id: 'stripe',
        nome: 'Stripe',
        resumo: 'بطاقة دولية وApple Pay وGoogle Pay عبر Stripe Checkout.',
        ondePegar: { texto: 'Developers → API keys', link: 'https://dashboard.stripe.com/apikeys' },
        campos: [
          { id: 'secretKey', rotulo: 'Secret key', secreto: true, exemplo: 'sk_live_…' },
          { id: 'webhookSecret', rotulo: 'التوقيع السري للويب هوك', secreto: true, opcional: true, exemplo: 'whsec_…' },
          { id: 'moeda', rotulo: 'العملة', exemplo: 'brl', opcional: true },
        ],
      },
      {
        id: 'asaas',
        nome: 'Asaas',
        resumo: 'Pix وبوليتو وبطاقة مع إصدار فاتورة مدمج.',
        ondePegar: { texto: 'التكاملات → مفتاح API', link: 'https://www.asaas.com/customerApiAccessToken/index' },
        campos: [
          { id: 'apiKey', rotulo: 'مفتاح API', secreto: true, exemplo: '$aact_…' },
          { id: 'sandbox', rotulo: 'استخدام sandbox (اختبار)', tipo: 'booleano', opcional: true },
          { id: 'webhookToken', rotulo: 'رمز الويب هوك', secreto: true, opcional: true },
        ],
      },
    ],
  },
  {
    id: 'email',
    nome: 'البريد الإلكتروني',
    pergunta: 'من أين تُرسل الإشعارات ونسخ العروض بالبريد؟',
    multiplo: false,
    provedores: [
      {
        id: 'resend',
        nome: 'Resend',
        resumo: 'يرسل الإشعارات وملخصات اليوم ونسخ العروض بتسليم نظيف.',
        ondePegar: { texto: 'Resend → API Keys', link: 'https://resend.com/api-keys' },
        campos: [
          { id: 'apiKey', rotulo: 'API key', secreto: true, exemplo: 're_…' },
          { id: 'remetente', rotulo: 'المرسِل', tipo: 'email', exemplo: 'ZapFlow <avisos@seudominio.com>' },
        ],
      },
    ],
  },
  {
    id: 'agenda',
    nome: 'التقويم وMeet',
    pergunta: 'أي تقويم يزامن الاجتماعات ويولّد روابط Google Meet الرسمية؟',
    multiplo: false,
    provedores: [
      {
        id: 'google_calendar',
        nome: 'Google Calendar & Meet (OAuth2)',
        resumo: 'اتصال رسمي بحساب Google: ينشئ الأحداث، ويولّد رابط Google Meet حقيقياً، ويتحقق من التوفّر، ويزامن في الاتجاهين.',
        ondePegar: { texto: 'Google Cloud Console → APIs & Services → Credentials (OAuth 2.0)', link: 'https://console.cloud.google.com/apis/credentials' },
        nativo: true,
        campos: [],
      },
    ],
  },
  {
    id: 'mcp',
    nome: 'MCP محلي',
    pergunta: 'اربط Claude Code أو Codex أو Cursor أو OpenBot بـ ZapFlow',
    multiplo: false,
    provedores: [
      {
        id: 'mcp_local',
        nome: 'سيرفر MCP الخاص بـ ZapFlow',
        resumo: 'يفتح جهات الاتصال والمسار والعروض والتقويم والطلبات والاستعلام للوكلاء الخارجيين مباشرة.',
        nativo: true,
        campos: [],
      },
    ],
  },
  {
    id: 'midia',
    nome: 'الإعلانات المدفوعة والتحليلات',
    pergunta: 'من أي منصات إعلانية تريد استيراد الحملات وإرجاع التحويلات؟',
    multiplo: true,
    provedores: [
      {
        id: 'google_ads',
        nome: 'Google Ads',
        resumo: 'الحملات والأداء اليومي عبر Google Ads. التحويلات دون اتصال تحتاج إجراءً مضبوطاً وحساباً مؤهلاً.',
        ondePegar: { texto: 'Google Ads API Center (OAuth + Developer Token)', link: 'https://ads.google.com/aw/apicenter' },
        campos: [
          { id: 'customerId', rotulo: 'Customer ID (sem hífens)', exemplo: '1234567890' },
          { id: 'conversionActionId', rotulo: 'معرّف إجراء التحويل دون اتصال', opcional: true },
          { id: 'loginCustomerId', rotulo: 'MCC / Manager ID', opcional: true },
          { id: 'developerToken', rotulo: 'Developer Token', secreto: true },
          { id: 'clientId', rotulo: 'OAuth Client ID' },
          { id: 'clientSecret', rotulo: 'OAuth Client Secret', secreto: true },
          { id: 'refreshToken', rotulo: 'OAuth Refresh Token', secreto: true },
        ],
      },
      {
        id: 'meta_ads',
        nome: 'Meta Ads (Facebook / Instagram)',
        resumo: 'قراءة حملات حساب Meta. استورد التقرير لإضافة التكاليف.',
        ondePegar: { texto: 'Meta Business Suite → مستخدمو النظام', link: 'https://business.facebook.com/settings/system-users' },
        campos: [
          { id: 'adAccountId', rotulo: 'Ad Account ID (act_...)', exemplo: 'act_123456789' },
          { id: 'accessToken', rotulo: 'System User Access Token', secreto: true },
          { id: 'pixelId', rotulo: 'Pixel / Dataset ID (CAPI)', opcional: true },
        ],
      },
      {
        id: 'tiktok_ads',
        nome: 'TikTok Ads',
        resumo: 'الحملات والإعلانات وEvents API من TikTok for Business.',
        ondePegar: { texto: 'TikTok for Business Developer Portal', link: 'https://business-api.tiktok.com/' },
        campos: [
          { id: 'advertiserId', rotulo: 'Advertiser ID' },
          { id: 'accessToken', rotulo: 'Access Token', secreto: true },
        ],
      },
      {
        id: 'microsoft_ads',
        nome: 'Microsoft Advertising (Bing)',
        resumo: 'الحملات والكلمات المفتاحية والتحويلات دون اتصال (msclkid).',
        ondePegar: { texto: 'Microsoft Advertising Developer Portal', link: 'https://developers.ads.microsoft.com/' },
        campos: [
          { id: 'accountId', rotulo: 'Account ID' },
          { id: 'developerToken', rotulo: 'Developer Token', secreto: true },
          { id: 'refreshToken', rotulo: 'OAuth Refresh Token', secreto: true },
        ],
      },
      {
        id: 'ga4',
        nome: 'Google Analytics 4',
        resumo: 'إرسال أحداث تجارية من السيرفر (Measurement Protocol).',
        ondePegar: { texto: 'GA4 → تدفقات البيانات → Measurement Protocol', link: 'https://analytics.google.com/' },
        campos: [
          { id: 'measurementId', rotulo: 'Measurement ID', exemplo: 'G-XXXXXXXXXX' },
          { id: 'apiSecret', rotulo: 'API Secret', secreto: true },
        ],
      },
      {
        id: 'webhooks_events',
        nome: 'الويب هوك وAPI الأحداث',
        resumo: 'يرسل أحداثاً تجارية موقّعة إلى مستودع بياناتك أو n8n أو Make.',
        campos: [
          { id: 'endpointUrl', rotulo: 'URL HTTPS للهدف', tipo: 'url', exemplo: 'https://hooks.seudominio.com/zapflow' },
          { id: 'signingSecret', rotulo: 'سرّ HMAC (اختياري)', secreto: true, opcional: true },
        ],
      },
    ],
  },
  {
    id: 'apis_externas',
    nome: 'واجهات API والبيانات العامة',
    pergunta: 'بيانات اعتماد اختيارية لرفع حدود واجهات API الخارجية والويب هوك',
    multiplo: true,
    provedores: [
      {
        id: 'datajud_cnj',
        nome: 'CNJ DataJud (مفتاحك الخاص)',
        resumo: 'اختياري: يستبدل مفتاح CNJ العام (المعرّض لـ HTTP 429) ببياناتك المؤسسية.',
        ondePegar: { texto: 'بوابة CNJ DataJud → API العامة', link: 'https://datajud-wiki.cnj.jus.br/api-publica/acesso/' },
        campos: [
          { id: 'apiKey', rotulo: 'APIKey DataJud', secreto: true, exemplo: 'cDZHYzl…' },
        ],
      },
      {
        id: 'webhook_padrao',
        nome: 'ويب هوك الأتمتة (n8n / Make / ERP)',
        resumo: 'عنوان URL افتراضي للإرسال الخارجي من الاستعلام والوكلاء والمخطط.',
        campos: [
          { id: 'url', rotulo: 'URL الويب هوك', tipo: 'url', exemplo: 'https://n8n.seudominio.com/webhook/zapflow' },
          { id: 'token', rotulo: 'Bearer / Header Secret (اختياري)', secreto: true, opcional: true },
        ],
      },
    ],
  },
];

export const API_V1_ROUTES = [
  { area: 'contatos', method: 'GET', path: '/api/v1/contacts', summary: 'عرض جهات الاتصال والعملاء المحتملين في CRM' },
  { area: 'contatos', method: 'POST', path: '/api/v1/contacts', summary: 'إنشاء جهة اتصال أو تحديثها' },
  { area: 'propostas', method: 'GET', path: '/api/v1/proposals', summary: 'عرض العروض التجارية' },
  { area: 'propostas', method: 'POST', path: '/api/v1/proposals', summary: 'إنشاء مسودة عرض' },
  { area: 'propostas', method: 'PATCH', path: '/api/v1/proposals/:id', summary: 'تعديل حالة العرض أو تحديثها' },
  { area: 'propostas', method: 'POST', path: '/api/v1/proposals/:id/send', summary: 'إرسال العرض عبر WhatsApp' },
  { area: 'catalogo', method: 'GET', path: '/api/v1/products', summary: 'عرض المنتجات والخدمات' },
  { area: 'agenda', method: 'GET', path: '/api/v1/meetings', summary: 'عرض الاجتماعات المجدولة' },
  { area: 'pedidos', method: 'GET', path: '/api/v1/orders', summary: 'عرض الطلبات التشغيلية' },
  { area: 'consulta', method: 'POST', path: '/api/v1/consult', summary: 'تشغيل سؤال في الاستعلام الذكي' },
  { area: 'agentes', method: 'GET', path: '/api/v1/agents', summary: 'عرض الوكلاء المضبوطين' },
  { area: 'sistema', method: 'GET', path: '/api/v1', summary: 'خريطة API والقدرات الحية' },
];

const DEFAULT_SYSTEM_CONFIG = {
  operatorName: 'مشغّل ZapFlow',
  operatorEmail: 'operacao@zapflow.local',
  operatorRole: 'مسؤول التشغيل',
  operatorPhone: '',
  operatorBio: '',
  operatorAvatar: '',
  systemName: 'ZapFlow OS',
  appUrl: '',
  proposalValidityDays: 7,
  defaultNiche: 'geral',
  operators: [
    { id: 'op_owner', name: 'مشغّل ZapFlow', email: 'operacao@zapflow.local', role: 'owner', createdAt: new Date().toISOString() },
  ],
};

const AVATARS_DIR = path.join(DATA_DIR, 'uploads', 'avatars');
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

function detectImageTypeFromMagic(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function saveProfileAvatarFromDataUrl(dataUrl) {
  const raw = String(dataUrl || '').trim();
  const match = raw.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return { ok: false, status: 400, error: 'صيغة غير صالحة. أرسل صورة PNG أو JPEG أو WebP.' };
  }
  const b64 = match[2].replace(/\s+/g, '');
  const buf = Buffer.from(b64, 'base64');
  if (!buf.length) {
    return { ok: false, status: 400, error: 'ملف الصورة فارغ.' };
  }
  if (buf.length > MAX_AVATAR_BYTES) {
    return { ok: false, status: 413, error: 'الصورة كبيرة جداً. الحد الأقصى 2 ميغابايت.' };
  }
  const detected = detectImageTypeFromMagic(buf);
  if (!detected) {
    return { ok: false, status: 400, error: 'محتوى الملف ليس صورة PNG أو JPEG أو WebP صالحة.' };
  }

  fs.mkdirSync(AVATARS_DIR, { recursive: true });
  const filename = `profile_${crypto.randomBytes(10).toString('hex')}.${detected.ext}`;
  const dest = path.join(AVATARS_DIR, filename);
  fs.writeFileSync(dest, buf, { mode: 0o600 });

  const current = readSystemConfig();
  if (current.operatorAvatar && current.operatorAvatar.startsWith('/api/uploads/avatars/')) {
    const prevName = path.basename(current.operatorAvatar);
    if (/^profile_[a-f0-9]+\.(png|jpg|webp)$/i.test(prevName)) {
      try {
        fs.unlinkSync(path.join(AVATARS_DIR, prevName));
      } catch {
        /* ignore */
      }
    }
  }

  const avatarUrl = `/api/uploads/avatars/${filename}`;
  const next = { ...current, operatorAvatar: avatarUrl };
  if (next.operators[0] && next.operators[0].id === 'op_owner') {
    next.operators[0] = { ...next.operators[0], avatar: avatarUrl };
  }
  setSetting('system_config', next);
  return { ok: true, avatarUrl, config: next, bytes: buf.length, mime: detected.mime };
}

export function removeProfileAvatar() {
  const current = readSystemConfig();
  if (current.operatorAvatar && current.operatorAvatar.startsWith('/api/uploads/avatars/')) {
    const prevName = path.basename(current.operatorAvatar);
    if (/^profile_[a-f0-9]+\.(png|jpg|webp)$/i.test(prevName)) {
      try {
        fs.unlinkSync(path.join(AVATARS_DIR, prevName));
      } catch {
        /* ignore */
      }
    }
  }
  const next = { ...current, operatorAvatar: '' };
  if (next.operators[0] && next.operators[0].id === 'op_owner') {
    next.operators[0] = { ...next.operators[0], avatar: '' };
  }
  setSetting('system_config', next);
  return { ok: true, config: next };
}

const DEFAULT_GUARDRAILS = {
  pausa: { ligado: false },
  modoTeste: { ligado: false, numeros: [] },
  limiteDia: { ligado: true, valor: 120 },
  espacamento: { ligado: true, minSeg: 45, maxSeg: 180 },
  horario: { ligado: true, inicio: '08:00', fim: '20:00', dias: [1, 2, 3, 4, 5] },
  iaPorConversa: { ligado: true, valor: 15 },
  iaPorDia: { ligado: true, valor: 300 },
  iaAtraso: { ligado: true, minSeg: 6, maxSeg: 18 },
  teto: { ligado: false, valorReais: 25 },
};

function readConnectionsStore() {
  return getSetting('garimpo_connections', { active: {}, providers: {} });
}

function writeConnectionsStore(store) {
  setSetting('garimpo_connections', store);
}

/** Backend-only: lê configuração descriptografada de um provedor de conexão. Jamais enviar ao frontend. */
export function getDecryptedConnectionConfig(groupId, providerId) {
  const store = readConnectionsStore();
  const saved = store.providers?.[groupId]?.[providerId];
  if (!saved || typeof saved !== 'object') return {};
  const g = CONNECTION_GROUPS.find((x) => x.id === groupId);
  const p = g?.provedores?.find((x) => x.id === providerId);
  const out = {};
  for (const [k, raw] of Object.entries(saved)) {
    const field = p?.campos?.find((c) => c.id === k);
    out[k] = field?.secreto ? decryptSecret(raw) : String(raw ?? '');
  }
  return out;
}

export function readSystemConfig() {
  const saved = getSetting('system_config', null);
  if (!saved) return { ...DEFAULT_SYSTEM_CONFIG };
  return {
    ...DEFAULT_SYSTEM_CONFIG,
    ...saved,
    operators: Array.isArray(saved.operators) && saved.operators.length ? saved.operators : DEFAULT_SYSTEM_CONFIG.operators,
  };
}

function readGuardrails() {
  const saved = getSetting('guardrails_config', null);
  if (!saved) return structuredClone(DEFAULT_GUARDRAILS);
  const merged = structuredClone(DEFAULT_GUARDRAILS);
  for (const k of Object.keys(merged)) {
    if (saved[k] && typeof saved[k] === 'object') {
      merged[k] = { ...merged[k], ...saved[k] };
    }
  }
  return merged;
}

function getBaseUrl(req) {
  const cfg = readSystemConfig();
  if (cfg.appUrl && cfg.appUrl.trim()) return cfg.appUrl.trim().replace(/\/+$/, '');
  const host = req?.get?.('host') || `127.0.0.1:${process.env.PORT || 4180}`;
  const proto = req?.protocol || 'http';
  return `${proto}://${host}`;
}

function buildConnectionsSummary(deps, req) {
  const store = readConnectionsStore();
  const aiCfg = getSetting('ai_config', {});
  const pixCfg = getSetting('pix_config', {});
  const voiceCfg = deps.getVoiceConfig();
  const waStatus = deps.getWhatsAppStatus();
  const base = getBaseUrl(req);

  const resumo = {};
  const envAi = getEnvAiConfig();
  let envAiProvider = null;
  for (const g of CONNECTION_GROUPS) {
    let ativo = store.active?.[g.id] || null;
    const provedores = {};

    for (const p of g.provedores) {
      const savedFields = store.providers?.[g.id]?.[p.id];
      if (savedFields && Object.keys(savedFields).length > 0) {
        const masked = {};
        for (const c of p.campos) {
          const raw = savedFields[c.id];
          if (raw === undefined || raw === null || raw === '') continue;
          const plain = c.secreto ? decryptSecret(raw) : String(raw);
          masked[c.id] = {
            preenchido: Boolean(plain),
            mostra: c.secreto ? maskSecret(plain) : plain,
          };
        }
        if (Object.keys(masked).length > 0) provedores[p.id] = masked;
      }
    }

    // Sync native ZapFlow configs so existing setups appear connected immediately
    if (g.id === 'whatsapp') {
      if (!ativo && waStatus?.status === 'connected') ativo = 'baileys';
      if (waStatus?.status === 'connected') {
        provedores.baileys = { status: { preenchido: true, mostra: waStatus.connectedUser?.name || 'Conectado' } };
      }
    }
    if (g.id === 'ia' && aiCfg?.provider && aiCfg?.apiKey) {
      const mapped = aiCfg.provider;
      if (!provedores[mapped]) {
        provedores[mapped] = {
          chave: { preenchido: true, mostra: maskSecret(aiCfg.apiKey) },
          ...(aiCfg.model ? { modelo: { preenchido: true, mostra: aiCfg.model } } : {}),
        };
      }
      if (!ativo) ativo = mapped;
    } else if (g.id === 'ia' && envAi) {
      // Sem chave no banco: mostra a chave das variáveis de ambiente (só mascarada).
      envAiProvider = envAi.provider;
      if (!provedores[envAi.provider]) {
        provedores[envAi.provider] = {
          chave: { preenchido: true, mostra: maskAiKey(getEnvAiKey(envAi.provider)) },
          ...(envAi.model ? { modelo: { preenchido: true, mostra: envAi.model } } : {}),
        };
      }
      if (!ativo) ativo = envAi.provider;
    }
    if (g.id === 'voz') {
      const eng = voiceCfg?.engine || 'builtin';
      if (!ativo) ativo = eng;
      if (eng === 'builtin' && !provedores.builtin) {
        provedores.builtin = {
          voz: { preenchido: true, mostra: voiceCfg?.defaultVoice || 'pt-BR-FranciscaNeural' },
        };
      } else if (eng === 'elevenlabs' && voiceCfg?.elevenLabsKey && !provedores.elevenlabs) {
        provedores.elevenlabs = {
          chave: { preenchido: true, mostra: maskSecret(voiceCfg.elevenLabsKey) },
          ...(voiceCfg.elevenLabsVoiceId ? { voz: { preenchido: true, mostra: voiceCfg.elevenLabsVoiceId } } : {}),
        };
      }
    }
    if (g.id === 'checkout' && pixCfg?.key) {
      if (!provedores.pix_manual) {
        provedores.pix_manual = {
          chave: { preenchido: true, mostra: pixCfg.key },
          nome: { preenchido: true, mostra: pixCfg.merchantName || 'ZAPFLOW' },
          cidade: { preenchido: true, mostra: pixCfg.city || 'SAO PAULO' },
        };
      }
      if (!ativo) ativo = 'pix_manual';
    }
    if (g.id === 'mcp') {
      ativo = 'mcp_local';
      provedores.mcp_local = {
        endpoint: { preenchido: true, mostra: `${base}/mcp` },
      };
    }

    resumo[g.id] = g.id === 'ia' ? { ativo, provedores, envProvider: envAiProvider } : { ativo, provedores };
  }

  const webhooks = {
    mercadopago: [`${base}/api/webhooks/mercadopago`],
    stripe: [`${base}/api/webhooks/stripe`],
    asaas: [`${base}/api/webhooks/asaas`],
    evolution: [`${base}/api/webhooks/evolution`],
    meta: [`${base}/api/webhooks/meta`],
    zapi: [`${base}/api/webhooks/zapi`],
  };

  return { groups: CONNECTION_GROUPS, resumo, webhooks, base };
}

function syncToNativeConfig(groupId, providerId, plainValues) {
  if (groupId === 'ia') {
    const prev = getSetting('ai_config', { provider: 'openai', model: 'gpt-5-mini', apiKey: '', autoReply: false });
    setSetting('ai_config', {
      ...prev,
      provider: providerId,
      model: plainValues.modelo || prev.model || 'gpt-5-mini',
      apiKey: plainValues.chave !== undefined ? plainValues.chave : prev.apiKey,
      baseUrl: plainValues.url || prev.baseUrl || '',
    });
  } else if (groupId === 'checkout' && providerId === 'pix_manual') {
    const prev = getSetting('pix_config', { key: '', merchantName: 'ZAPFLOW', city: 'SAO PAULO' });
    setSetting('pix_config', {
      key: plainValues.chave ?? prev.key,
      merchantName: plainValues.nome || prev.merchantName || 'ZAPFLOW',
      city: plainValues.cidade || prev.city || 'SAO PAULO',
    });
  } else if (groupId === 'voz') {
    const prev = getSetting('voice_config', { engine: 'builtin', defaultVoice: 'pt-BR-FranciscaNeural' });
    setSetting('voice_config', {
      ...prev,
      engine: providerId,
      ...(plainValues.voz && providerId === 'builtin' ? { defaultVoice: plainValues.voz } : {}),
      ...(providerId === 'elevenlabs' ? { elevenLabsKey: plainValues.chave || prev.elevenLabsKey || '', elevenLabsVoiceId: plainValues.voz || prev.elevenLabsVoiceId || '' } : {}),
      ...(providerId === 'voicestudio' ? { voiceStudioUrl: plainValues.url || prev.voiceStudioUrl || 'http://127.0.0.1:3900' } : {}),
    });
  }
}

function hashApiKey(rawKey) {
  return crypto.createHash('sha256').update(String(rawKey)).digest('hex');
}

export function authenticateApiKey(req, res, next) {
  const header = String(req.headers.authorization || '');
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return res.status(401).json({ ok: false, error: 'أرسل Authorization: Bearer <مفتاحك>.' });
  const hash = hashApiKey(token);
  const row = db.prepare('SELECT id, name, active FROM api_keys WHERE key_hash = ?').get(hash);
  if (!row || !row.active) return res.status(401).json({ ok: false, error: 'المفتاح غير صالح أو ملغى.' });
  db.prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?').run(new Date().toISOString(), row.id);
  req.apiKeyActor = row.name;
  next();
}

export function registerSystemRoutes(app, deps) {
  // --- Conexões (Garimpo pattern adapted to ZapFlow) ---
  app.get('/api/system/connections', (req, res) => {
    res.json({ ok: true, ...buildConnectionsSummary(deps, req) });
  });

  app.post('/api/system/connections/:group/:provider', (req, res) => {
    const { group: groupId, provider: providerId } = req.params;
    const g = CONNECTION_GROUPS.find((x) => x.id === groupId);
    const p = g?.provedores.find((x) => x.id === providerId);
    if (!g || !p) return res.status(404).json({ ok: false, error: 'المزود غير موجود.' });

    const body = req.body || {};
    const fields = body.fields && typeof body.fields === 'object' ? body.fields : body;
    const store = readConnectionsStore();
    if (!store.providers[groupId]) store.providers[groupId] = {};
    const existing = store.providers[groupId][providerId] || {};
    const nextStored = { ...existing };
    const plainValues = {};

    for (const c of p.campos) {
      const incoming = fields[c.id];
      if (c.tipo === 'booleano') {
        const val = incoming === true || incoming === 'true' || incoming === 'on' ? 'true' : 'false';
        nextStored[c.id] = val;
        plainValues[c.id] = val;
        continue;
      }
      if (incoming === undefined || incoming === null || String(incoming).trim() === '') {
        if (c.secreto && existing[c.id]) {
          plainValues[c.id] = decryptSecret(existing[c.id]);
        } else if (!c.secreto && existing[c.id]) {
          plainValues[c.id] = String(existing[c.id]);
        }
        continue;
      }
      const clean = String(incoming).trim();
      plainValues[c.id] = clean;
      nextStored[c.id] = c.secreto ? encryptSecret(clean) : clean;
    }

    const missing = p.campos.filter((c) => !c.opcional && c.tipo !== 'booleano' && !plainValues[c.id]);
    if (missing.length > 0 && p.campos.length > 0) {
      return res.status(400).json({ ok: false, error: `Preencha: ${missing.map((m) => m.rotulo).join(', ')}.` });
    }

    store.providers[groupId][providerId] = nextStored;
    if (body.activate !== false) {
      store.active[groupId] = providerId;
      syncToNativeConfig(groupId, providerId, plainValues);
    }
    writeConnectionsStore(store);
    res.json({ ok: true, ...buildConnectionsSummary(deps, req) });
  });

  app.post('/api/system/connections/:group/:provider/activate', (req, res) => {
    const { group: groupId, provider: providerId } = req.params;
    const g = CONNECTION_GROUPS.find((x) => x.id === groupId);
    const p = g?.provedores.find((x) => x.id === providerId);
    if (!g || !p) return res.status(404).json({ ok: false, error: 'المزود غير موجود.' });

    const store = readConnectionsStore();
    store.active[groupId] = providerId;
    const saved = store.providers?.[groupId]?.[providerId] || {};
    const plainValues = {};
    for (const c of p.campos) {
      if (saved[c.id]) plainValues[c.id] = c.secreto ? decryptSecret(saved[c.id]) : String(saved[c.id]);
    }
    syncToNativeConfig(groupId, providerId, plainValues);
    writeConnectionsStore(store);
    res.json({ ok: true, ...buildConnectionsSummary(deps, req) });
  });

  app.delete('/api/system/connections/:group/:provider', (req, res) => {
    const { group: groupId, provider: providerId } = req.params;
    const store = readConnectionsStore();
    if (store.providers?.[groupId]) delete store.providers[groupId][providerId];
    if (store.active?.[groupId] === providerId) delete store.active[groupId];
    writeConnectionsStore(store);
    res.json({ ok: true, ...buildConnectionsSummary(deps, req) });
  });

  app.post('/api/system/connections/:group/:provider/test', async (req, res) => {
    const { group: groupId, provider: providerId } = req.params;
    try {
      if (groupId === 'midia') {
        const {runProviderTest} = await import('./tracking-adapters.mjs');
        const result = await runProviderTest(providerId);
        return res.json({...result,error:result.ok ? undefined : result.message});
      }
      if (groupId === 'whatsapp' && providerId === 'baileys') {
        const wa = deps.getWhatsAppStatus();
        if (wa.status === 'connected') return res.json({ ok: true, message: `Conectado como ${wa.connectedUser?.name || 'WhatsApp'}.` });
        return res.json({ ok: false, error: 'WhatsApp Baileys غير متصل. أنشئ رمز QR للربط.' });
      }
      if (groupId === 'ia') {
        const { testConsultAiConnection } = await import('./ai.mjs');
        const out = await testConsultAiConnection({ provider: providerId });
        return res.json(out);
      }
      if (groupId === 'voz') {
        const st = await deps.getVoiceStudioStatus();
        return res.json({ ok: Boolean(st?.online), message: st?.online ? `Motor pronto (${st.voices?.length || 0} vozes disponíveis).` : 'Motor de voz indisponível.' });
      }
      if (groupId === 'checkout' && providerId === 'pix_manual') {
        const pix = getSetting('pix_config', {});
        if (!pix?.key) return res.json({ ok: false, error: 'أدخل مفتاح Pix قبل الاختبار.' });
        return res.json({ ok: true, message: `Pix مباشر صالح لـ ${pix.merchantName || 'sud-ai'} (${pix.key}).` });
      }
      if (groupId === 'mcp') {
        return res.json({ ok: true, message: `Servidor MCP local ativo com ${deps.mcpToolsCount} ferramentas.` });
      }
      const store = readConnectionsStore();
      const saved = store.providers?.[groupId]?.[providerId];
      if (!saved || Object.keys(saved).length === 0) {
        return res.json({ ok: false, error: 'احفظ بيانات الدخول قبل الاختبار.' });
      }
      return res.json({ ok: true, message: 'بيانات الدخول محفوظة ومشفّرة (AES-256) وجاهزة للاستخدام.' });
    } catch (err) {
      return res.json({ ok: false, error: err instanceof Error ? err.message : 'فشل اختبار الاتصال.' });
    }
  });

  // --- API e Chaves (Garimpo /chaves + /api/v1) ---
  app.get('/api/system/keys', (req, res) => {
    const keys = db.prepare('SELECT id, name, prefix, active, last_used_at, created_at FROM api_keys ORDER BY created_at DESC').all().map((k) => ({ ...k }));
    const base = getBaseUrl(req);
    const prompt = [
      `Você opera o CRM ZapFlow em ${base}.`,
      `1. Leia GET ${base}/api/v1 para descobrir todas as rotas disponíveis.`,
      `2. Consulte contatos, propostas, agenda e pedidos antes de agir.`,
      `3. Use sempre o header Authorization: Bearer <CHAVE>.`,
    ].join('\n');
    res.json({ ok: true, keys, base, routes: API_V1_ROUTES, prompt });
  });

  app.post('/api/system/keys', (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    if (!name) return res.status(400).json({ ok: false, error: 'أعطِ المفتاح اسماً (مثال: Claude Code، n8n).' });
    const rawKey = `zf_${crypto.randomBytes(24).toString('hex')}`;
    const prefix = rawKey.slice(0, 10);
    const id = uid('key');
    const now = new Date().toISOString();
    db.prepare('INSERT INTO api_keys (id, name, prefix, key_hash, active, created_at) VALUES (?, ?, ?, ?, 1, ?)')
      .run(id, name, prefix, hashApiKey(rawKey), now);
    res.status(201).json({
      ok: true,
      key: rawKey,
      record: { id, name, prefix, active: 1, last_used_at: null, created_at: now },
    });
  });

  app.post('/api/system/keys/:id/revoke', (req, res) => {
    const row = db.prepare('SELECT id FROM api_keys WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ ok: false, error: 'المفتاح غير موجود.' });
    db.prepare('UPDATE api_keys SET active = 0 WHERE id = ?').run(row.id);
    res.json({ ok: true });
  });

  app.get('/api/v1', (req, res) => {
    const base = getBaseUrl(req);
    res.json({
      name: readSystemConfig().systemName,
      version: '1.0.0',
      baseUrl: base,
      auth: 'Authorization: Bearer zf_...',
      openapi: `${base}/api/v1/openapi.json`,
      routes: API_V1_ROUTES,
    });
  });

  app.get('/api/v1/openapi.json', (req, res) => {
    const base = getBaseUrl(req);
    const paths = {};
    for (const r of API_V1_ROUTES) {
      if (!paths[r.path]) paths[r.path] = {};
      paths[r.path][r.method.toLowerCase()] = {
        summary: r.summary,
        tags: [r.area],
        responses: { '200': { description: 'Sucesso' } },
      };
    }
    res.json({
      openapi: '3.1.0',
      info: { title: `${readSystemConfig().systemName} API`, version: '1.0.0' },
      servers: [{ url: base }],
      components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } } },
      security: [{ bearerAuth: [] }],
      paths,
    });
  });

  // Protected v1 read endpoints for external agents
  app.get('/api/v1/contacts', authenticateApiKey, (_req, res) => {
    const rows = db.prepare('SELECT * FROM contacts ORDER BY COALESCE(last_message_at, created_at) DESC').all().map((c) => ({ ...c }));
    res.json({ ok: true, contacts: rows });
  });
  app.get('/api/v1/proposals', authenticateApiKey, (_req, res) => {
    const rows = db.prepare('SELECT p.*, c.name as contact_name FROM proposals p LEFT JOIN contacts c ON c.id = p.contact_id ORDER BY p.created_at DESC').all().map((p) => ({ ...p }));
    res.json({ ok: true, proposals: rows });
  });
  app.get('/api/v1/products', authenticateApiKey, (_req, res) => {
    const rows = db.prepare('SELECT * FROM products ORDER BY created_at DESC').all().map((p) => ({ ...p }));
    res.json({ ok: true, products: rows });
  });
  app.get('/api/v1/meetings', authenticateApiKey, (_req, res) => {
    const rows = db.prepare('SELECT * FROM meetings ORDER BY scheduled_at ASC').all().map((m) => ({ ...m }));
    res.json({ ok: true, meetings: rows });
  });
  app.get('/api/v1/orders', authenticateApiKey, (_req, res) => {
    const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all().map((o) => ({ ...o }));
    res.json({ ok: true, orders: rows });
  });
  app.get('/api/v1/agents', authenticateApiKey, (_req, res) => {
    const rows = db.prepare('SELECT id, name, role, niche, active, created_at FROM agents ORDER BY created_at ASC').all().map((a) => ({ ...a }));
    res.json({ ok: true, agents: rows });
  });

  // --- Conta e Sistema (Garimpo /conta) ---
  app.get('/api/system/config', (_req, res) => {
    res.json({
      ok: true,
      config: readSystemConfig(),
      database: { engine: 'SQLite local', path: 'data/crm.sqlite' },
    });
  });

  app.patch('/api/system/config', (req, res) => {
    const current = readSystemConfig();
    const b = req.body || {};
    const next = {
      ...current,
      ...(b.operatorName !== undefined ? { operatorName: String(b.operatorName).trim().slice(0, 80) || current.operatorName } : {}),
      ...(b.operatorEmail !== undefined ? { operatorEmail: String(b.operatorEmail).trim().slice(0, 120) || current.operatorEmail } : {}),
      ...(b.operatorRole !== undefined ? { operatorRole: String(b.operatorRole).trim().slice(0, 80) } : {}),
      ...(b.operatorPhone !== undefined ? { operatorPhone: String(b.operatorPhone).trim().slice(0, 40) } : {}),
      ...(b.operatorBio !== undefined ? { operatorBio: String(b.operatorBio).trim().slice(0, 240) } : {}),
      ...(b.systemName !== undefined ? { systemName: String(b.systemName).trim().slice(0, 60) || current.systemName } : {}),
      ...(b.appUrl !== undefined ? { appUrl: String(b.appUrl).trim().slice(0, 200) } : {}),
      ...(b.proposalValidityDays !== undefined ? { proposalValidityDays: Math.max(1, Math.min(365, Number(b.proposalValidityDays) || 7)) } : {}),
      ...(b.defaultNiche !== undefined ? { defaultNiche: String(b.defaultNiche).trim().slice(0, 40) || 'geral' } : {}),
    };
    if (next.operators[0] && next.operators[0].id === 'op_owner') {
      next.operators[0] = {
        ...next.operators[0],
        name: next.operatorName,
        email: next.operatorEmail,
        avatar: next.operatorAvatar || '',
      };
    }
    setSetting('system_config', next);
    res.json({ ok: true, config: next });
  });

  app.post('/api/system/profile/avatar', (req, res) => {
    const out = saveProfileAvatarFromDataUrl(req.body?.dataUrl);
    if (!out.ok) return res.status(out.status || 400).json({ ok: false, error: out.error });
    res.json(out);
  });

  app.delete('/api/system/profile/avatar', (_req, res) => {
    res.json(removeProfileAvatar());
  });

  app.get('/api/uploads/avatars/:filename', (req, res) => {
    const name = String(req.params.filename || '');
    if (!/^profile_[a-f0-9]+\.(png|jpg|webp)$/i.test(name)) {
      return res.status(400).json({ ok: false, error: 'اسم الملف غير صالح.' });
    }
    const fullPath = path.join(AVATARS_DIR, name);
    if (!fs.existsSync(fullPath)) return res.status(404).end();
    const ext = path.extname(name).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    fs.createReadStream(fullPath).pipe(res);
  });

  app.post('/api/system/operators', (req, res) => {
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 120);
    const role = String(req.body?.role || 'operador').trim().slice(0, 30);
    if (!name || !email) return res.status(400).json({ ok: false, error: 'أدخل الاسم والبريد الإلكتروني.' });
    const current = readSystemConfig();
    if (current.operators.some((o) => o.email.toLowerCase() === email)) {
      return res.status(409).json({ ok: false, error: 'هذا البريد موجود في الفريق بالفعل.' });
    }
    const next = {
      ...current,
      operators: [...current.operators, { id: uid('op'), name, email, role, createdAt: new Date().toISOString() }],
    };
    setSetting('system_config', next);
    res.status(201).json({ ok: true, config: next });
  });

  app.delete('/api/system/operators/:id', (req, res) => {
    const current = readSystemConfig();
    if (req.params.id === 'op_owner') return res.status(400).json({ ok: false, error: 'لا يمكن إزالة صاحب الحساب.' });
    const next = { ...current, operators: current.operators.filter((o) => o.id !== req.params.id) };
    setSetting('system_config', next);
    res.json({ ok: true, config: next });
  });

  // --- Travas Operacionais (Garimpo /travas) ---
  app.get('/api/system/guardrails', (_req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const sentToday = db.prepare("SELECT COUNT(*) as c FROM messages WHERE sender IN ('ai','human') AND created_at LIKE ?").get(`${today}%`)?.c || 0;
    const aiToday = db.prepare("SELECT COUNT(*) as c FROM messages WHERE sender = 'ai' AND created_at LIKE ?").get(`${today}%`)?.c || 0;
    res.json({
      ok: true,
      guardrails: readGuardrails(),
      metrics: { sentToday, aiToday },
    });
  });

  app.patch('/api/system/guardrails/:id', (req, res) => {
    const id = req.params.id;
    const current = readGuardrails();
    if (!current[id]) return res.status(404).json({ ok: false, error: 'القيد غير موجود.' });
    const patch = req.body || {};
    current[id] = { ...current[id], ...patch };
    setSetting('guardrails_config', current);
    res.json({ ok: true, guardrails: current });
  });

  // --- Onboarding (Garimpo /instalar) ---
  app.get('/api/system/onboarding', (req, res) => {
    const state = getSetting('onboarding_state', { completed: false, completedAt: null, skippedAt: null });
    const conn = buildConnectionsSummary(deps, req);
    const config = readSystemConfig();
    res.json({
      ok: true,
      state,
      config,
      checklist: {
        whatsapp: Boolean(conn.resumo.whatsapp?.ativo),
        ia: Boolean(conn.resumo.ia?.ativo),
        voz: Boolean(conn.resumo.voz?.ativo),
        checkout: Boolean(conn.resumo.checkout?.ativo),
      },
    });
  });

  app.post('/api/system/onboarding/complete', (req, res) => {
    const skipped = Boolean(req.body?.skipped);
    const now = new Date().toISOString();
    const state = {
      completed: !skipped,
      completedAt: skipped ? null : now,
      skippedAt: skipped ? now : null,
    };
    setSetting('onboarding_state', state);
    res.json({ ok: true, state });
  });
}
