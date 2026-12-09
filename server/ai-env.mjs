// Chaves de IA vindas de variáveis de ambiente (ex.: Render). São só lidas,
// nunca gravadas no banco. O banco sempre tem prioridade quando já tem chave.

const ENV_KEYS = {
  gemini: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'],
  openai: ['OPENAI_API_KEY'],
  anthropic: ['ANTHROPIC_API_KEY'],
  grok: ['XAI_API_KEY'],
  deepseek: ['DEEPSEEK_API_KEY'],
  openrouter: ['OPENROUTER_API_KEY'],
};

// Ordem de escolha quando AI_PROVIDER não está definido.
const PROVIDER_ORDER = ['gemini', 'openai', 'anthropic', 'grok', 'deepseek', 'openrouter'];

const clean = (value) => String(value ?? '').trim();

export function getEnvAiKey(providerId) {
  const id = clean(providerId).toLowerCase();
  for (const name of ENV_KEYS[id] || []) {
    const value = clean(process.env[name]);
    if (value) return value;
  }
  return '';
}

export function getEnvAiProvider() {
  const forced = clean(process.env.AI_PROVIDER).toLowerCase();
  if (forced) return forced;
  return PROVIDER_ORDER.find((id) => Boolean(getEnvAiKey(id))) || '';
}

export function getEnvAiConfig() {
  const provider = getEnvAiProvider();
  if (!provider) return null;
  const apiKey = getEnvAiKey(provider);
  if (!apiKey) return null;
  return { provider, apiKey, model: clean(process.env.AI_MODEL), source: 'env' };
}

export function maskAiKey(apiKey) {
  const s = clean(apiKey);
  if (!s) return '';
  if (s.length <= 4) return '••••';
  return `••••${s.slice(-4)}`;
}
