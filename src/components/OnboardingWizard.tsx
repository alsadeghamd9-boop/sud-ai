import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, CreditCard, MessageSquare, QrCode, Rocket, Sparkles, User, X } from 'lucide-react';
import type { BootstrapData } from '../types';
import { RingGauge } from './BentoWidgets';
import { ZapFlowLogo } from './ZapFlowLogo';

type StepId = 'perfil' | 'whatsapp' | 'ia' | 'checkout' | 'pronto';

const STEPS: { id: StepId; label: string; sub: string; icon: React.ReactNode }[] = [
  { id: 'perfil', label: 'الحساب والشركة', sub: 'المدير وملف الشركة', icon: <User size={15} /> },
  { id: 'whatsapp', label: 'WhatsApp', sub: 'رسمي (Meta) أو QR', icon: <MessageSquare size={15} /> },
  { id: 'ia', label: 'الذكاء الاصطناعي (BYOK)', sub: 'المزود والنموذج', icon: <Sparkles size={15} /> },
  { id: 'checkout', label: 'Checkout / Pix', sub: 'الاستلام المباشر', icon: <CreditCard size={15} /> },
  { id: 'pronto', label: 'جاهز', sub: 'قائمة التحقق والخطوات القادمة', icon: <Rocket size={15} /> },
];

const AI_PROVIDERS = [
  { id: 'anthropic', code: 'Cl', name: 'Claude', model: 'claude-sonnet-5-5' },
  { id: 'openai', code: 'AI', name: 'ChatGPT', model: 'gpt-5-mini' },
  { id: 'gemini', code: 'Ge', name: 'Gemini', model: 'gemini-flash-latest' },
  { id: 'grok', code: 'xA', name: 'Grok', model: 'grok-4.3' },
  { id: 'deepseek', code: 'DS', name: 'DeepSeek', model: 'deepseek-chat' },
  { id: 'openrouter', code: 'OR', name: 'OpenRouter', model: 'openai/gpt-5-mini' },
  { id: 'ollama', code: '</>', name: 'Ollama', model: 'llama3.2' },
];

type Props = {
  data: BootstrapData;
  initialStep?: StepId;
  onClose: () => void;
  onFinishTo: (dest: 'dashboard' | 'proposals' | 'agents') => void;
  refreshBootstrap: () => Promise<void>;
  onToast: (msg: string) => void;
};

export function OnboardingWizard({ data, initialStep = 'perfil', onClose, onFinishTo, refreshBootstrap, onToast }: Props) {
  const [step, setStep] = useState<StepId>(initialStep);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [systemName, setSystemName] = useState('sud-ai');
  const [operatorName, setOperatorName] = useState('');
  const [operatorEmail, setOperatorEmail] = useState('');
  const [defaultNiche, setDefaultNiche] = useState('geral');

  const [aiProvider, setAiProvider] = useState('anthropic');
  const [aiModel, setAiModel] = useState('claude-sonnet-5-5');
  const [aiKey, setAiKey] = useState('');

  const [pixKey, setPixKey] = useState('');
  const [pixName, setPixName] = useState('sud-ai');
  const [pixCity, setPixCity] = useState('SAO PAULO');

  const [checklist, setChecklist] = useState({ whatsapp: false, ia: false, voz: true, checkout: false });

  const loadOnboarding = useCallback(async () => {
    const r = await fetch('/api/system/onboarding');
    const out = await r.json();
    if (out.ok) {
      if (out.config) {
        setSystemName(out.config.systemName || 'sud-ai');
        setOperatorName(out.config.operatorName || '');
        setOperatorEmail(out.config.operatorEmail || '');
        setDefaultNiche(out.config.defaultNiche || 'geral');
      }
      if (out.checklist) setChecklist(out.checklist);
    }
  }, []);

  useEffect(() => {
    loadOnboarding();
  }, [loadOnboarding]);

  const idx = STEPS.findIndex((s) => s.id === step);
  const goNext = () => {
    setError('');
    const next = STEPS[idx + 1];
    if (next) setStep(next.id);
  };

  const waReady = checklist.whatsapp || data.whatsapp.status === 'connected';
  const iaReady = checklist.ia || data.aiConfig.hasKey;
  const pixReady = checklist.checkout || Boolean(data.pixConfig?.key);
  const readyCount = [true, waReady, iaReady, pixReady].filter(Boolean).length;
  const readyPercent = Math.round((readyCount / 4) * 100);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/system/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ systemName, operatorName, operatorEmail, defaultNiche }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّر حفظ الملف.');
      await loadOnboarding();
      goNext();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الحفظ.');
    } finally {
      setBusy(false);
    }
  };

  const saveAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch(`/api/system/connections/ia/${aiProvider}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { chave: aiKey, modelo: aiModel }, activate: true }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'أدخل مفتاح API أو انقر على تخطي.');
      await refreshBootstrap();
      await loadOnboarding();
      onToast('تم ربط الذكاء الاصطناعي');
      goNext();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ الذكاء الاصطناعي.');
    } finally {
      setBusy(false);
    }
  };

  const savePix = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/system/connections/checkout/pix_manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { chave: pixKey, nome: pixName, cidade: pixCity }, activate: true }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'أدخل مفتاح Pix أو انقر على تخطي.');
      await refreshBootstrap();
      await loadOnboarding();
      onToast('تم ضبط Pix');
      goNext();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ Pix.');
    } finally {
      setBusy(false);
    }
  };

  const finish = async (dest: 'dashboard' | 'proposals' | 'agents') => {
    await fetch('/api/system/onboarding/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skipped: false }),
    });
    onFinishTo(dest);
  };

  const skipLater = async () => {
    await fetch('/api/system/onboarding/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skipped: true }),
    });
    onClose();
  };

  return (
    <div className="onb-overlay" role="dialog" aria-modal="true" aria-label="الخطوات الأولى في sud-ai">
      <div className="onb-shell">
        <aside className="onb-rail">
          <div className="onb-rail-top">
            <span className="onb-brand">
              <ZapFlowLogo size={28} />
              <strong>{systemName || 'sud-ai'}</strong>
            </span>
            <p className="onb-rail-desc">اضبط الأساسيات في خطوات قصيرة. يمكنك تخطي أي خطوة وتعديلها لاحقاً في التوصيلات.</p>
          </div>

          <div className="onb-rail-progress">
            <RingGauge percent={readyPercent} label={`${readyPercent}%`} color="var(--lima)" />
            <div>
              <strong>{readyCount} من 4 جاهزة</strong>
              <span>قاعدة SQLite المحلية نشطة</span>
            </div>
          </div>

          <ol className="onb-rail-steps" aria-label="المراحل">
            {STEPS.map((s, i) => {
              const isDone =
                (s.id === 'whatsapp' && waReady) ||
                (s.id === 'ia' && iaReady) ||
                (s.id === 'checkout' && pixReady) ||
                i < idx;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-current={i === idx ? 'step' : undefined}
                    className={`onb-rail-step ${i === idx ? 'active' : isDone ? 'done' : ''}`}
                    onClick={() => { setError(''); setStep(s.id); }}
                  >
                    <span className="onb-step-ico">{isDone && i !== idx ? <Check size={14} /> : s.icon}</span>
                    <span className="onb-step-txt">
                      <strong>{s.label}</strong>
                      <small>{s.sub}</small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <button type="button" className="onb-rail-close" onClick={skipLater}>
            الإكمال لاحقاً <X size={15} />
          </button>
        </aside>

        <main className="onb-main">
          {error && <p className="proposal-error" role="alert">{error}</p>}

          {step === 'perfil' && (
            <section className="onb-stage">
              <p className="onb-kicker mono">الخطوة 1 من 4 · الهوية</p>
              <h1>لنُجهّز مساحة عملك.</h1>
              <p className="onb-sub">
                يظهر هذا الاسم في اللوحة والتنبيهات وترويسة عروض السعر.
              </p>
              <form onSubmit={saveProfile} className="onb-card">
                <div className="sys-form-grid">
                  <label className="sys-field">
                    <span>اسم النظام</span>
                    <input required value={systemName} onChange={(e) => setSystemName(e.target.value)} placeholder="sud-ai" />
                  </label>
                  <label className="sys-field">
                    <span>اسمك</span>
                    <input required value={operatorName} onChange={(e) => setOperatorName(e.target.value)} placeholder="مثال: الصادق" />
                  </label>
                  <label className="sys-field">
                    <span>بريد المشغّل</span>
                    <input type="email" value={operatorEmail} onChange={(e) => setOperatorEmail(e.target.value)} placeholder="you@company.com" />
                  </label>
                  <label className="sys-field">
                    <span>المجال الرئيسي</span>
                    <input value={defaultNiche} onChange={(e) => setDefaultNiche(e.target.value)} placeholder="مثال: وكالة، عيادة، حلاقة، عام" />
                  </label>
                </div>
                <div className="onb-actions">
                  <button type="submit" className="btn btn-acao" disabled={busy}>
                    حفظ ومتابعة <ArrowRight size={15} />
                  </button>
                </div>
              </form>
            </section>
          )}

          {step === 'whatsapp' && (
            <section className="onb-stage">
              <p className="onb-kicker mono">الخطوة 2 من 4 · WhatsApp</p>
              <h1>اربط WhatsApp عملك.</h1>
              <p className="onb-sub">
                طريقتان: <strong>API Meta الرسمية</strong> (موصى بها لـ CRM) أو <strong>رمز QR (Baileys)</strong> للتجربة السريعة.
              </p>
              <div className="onb-wa-warn" role="note">
                <AlertTriangle size={18} />
                <div>
                  <strong>Baileys غير رسمي.</strong>
                  <p>
                    يحاكي WhatsApp Web دون موافقة Meta. الإرسال الجماعي أو التلقائي لمن لا يعرفك قد <strong>حظر الرقم</strong>. لتشغيل CRM حقيقي استخدم <strong>WhatsApp Cloud API (الرسمية)</strong> في التوصيلات → WhatsApp → Meta. إذا استخدمت QR، فاستخدم رقماً ثانوياً ولا ترسل إلى قوائم باردة.
                  </p>
                </div>
              </div>
              <div className="onb-card">
                <div className="sys-native-row">
                  <div>
                    <strong>Baileys (رمز QR محلي · غير رسمي)</strong>
                    <p>
                      {data.whatsapp.connectedUser
                        ? `متصل باسم ${data.whatsapp.connectedUser.name}`
                        : `الحالة الحالية: ${data.whatsapp.status}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-acao"
                    onClick={async () => {
                      await fetch('/api/whatsapp/connect', { method: 'POST' });
                      await refreshBootstrap();
                      onToast('جارٍ إنشاء رمز QR…');
                    }}
                  >
                    <QrCode size={15} /> إنشاء رمز QR
                  </button>
                </div>
                {data.whatsapp.qrDataUrl && (
                  <div className="sys-qr-wrap">
                    <img src={data.whatsapp.qrDataUrl} alt="رمز QR لـ WhatsApp" width={210} height={210} />
                    <span>افتح WhatsApp → الأجهزة المتصلة → ربط جهاز</span>
                  </div>
                )}
                <div className="onb-actions">
                  <button type="button" className="btn btn-acao" onClick={goNext}>
                    {waReady ? 'متابعة' : 'التخطي الآن'} <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </section>
          )}

          {step === 'ia' && (
            <section className="onb-stage">
              <p className="onb-kicker mono">الخطوة 3 من 4 · الذكاء</p>
              <h1>اختر ذكاءك الاصطناعي (BYOK).</h1>
              <p className="onb-sub">
                تُشفّر المفاتيح بـ AES-256 في القاعدة المحلية وتشغّل الدعم والعروض والاستعلام.
              </p>
              <form onSubmit={saveAi} className="onb-card">
                <div className="onb-provider-pills" role="radiogroup" aria-label="مزود الذكاء الاصطناعي">
                  {AI_PROVIDERS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`onb-provider-pill ${aiProvider === p.id ? 'active' : ''}`}
                      onClick={() => { setAiProvider(p.id); setAiModel(p.model); }}
                    >
                      <span className="sys-brand-tile">{p.code}</span>
                      <strong>{p.name}</strong>
                    </button>
                  ))}
                </div>
                <div className="sys-form-grid">
                  <label className="sys-field">
                    <span>النموذج</span>
                    <input className="mono" value={aiModel} onChange={(e) => setAiModel(e.target.value)} />
                  </label>
                  <label className="sys-field">
                    <span>مفتاح API</span>
                    <input type="password" className="mono" value={aiKey} onChange={(e) => setAiKey(e.target.value)} placeholder="sk-… / sk-ant-… / AIza…" />
                  </label>
                </div>
                <div className="onb-actions">
                  <button type="button" className="btn" onClick={goNext}>التخطي الآن →</button>
                  <button type="submit" className="btn btn-acao" disabled={busy}>
                    <Sparkles size={15} /> {busy ? 'جارٍ الحفظ…' : 'حفظ ومتابعة'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {step === 'checkout' && (
            <section className="onb-stage">
              <p className="onb-kicker mono">الخطوة 4 من 4 · الاستلام</p>
              <h1>كيف تستلم مبالغ العروض؟</h1>
              <p className="onb-sub">
                أدخل مفتاح Pix لإنشاء رموز QR بنظام EMVCo مباشرة في CRM. بوابة الدفع تُضبط في التوصيلات.
              </p>
              <form onSubmit={savePix} className="onb-card">
                <div className="sys-form-grid">
                  <label className="sys-field span-2">
                    <span>مفتاح Pix</span>
                    <input value={pixKey} onChange={(e) => setPixKey(e.target.value)} placeholder="السجل التجاري أو البريد أو الهاتف أو مفتاح عشوائي" />
                  </label>
                  <label className="sys-field">
                    <span>اسم المستلم</span>
                    <input value={pixName} onChange={(e) => setPixName(e.target.value)} />
                  </label>
                  <label className="sys-field">
                    <span>المدينة</span>
                    <input value={pixCity} onChange={(e) => setPixCity(e.target.value)} />
                  </label>
                </div>
                <div className="onb-actions">
                  <button type="button" className="btn" onClick={goNext}>التخطي الآن →</button>
                  <button type="submit" className="btn btn-acao" disabled={busy}>
                    {busy ? 'جارٍ الحفظ…' : 'حفظ وإنهاء'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {step === 'pronto' && (
            <section className="onb-stage">
              <p className="onb-kicker mono">كل شيء جاهز</p>
              <h1>جاهز للعمل.</h1>
              <p className="onb-sub">القاعدة المحلية نشطة في <code className="mono">data/crm.sqlite</code>. كل شيء قابل للتعديل في التوصيلات.</p>
              <ul className="onb-checklist">
                {[
                  { key: 'whatsapp' as const, label: 'WhatsApp', ok: waReady, missing: 'بدون WhatsApp تبقى العروض مسودات حتى الربط', jump: 'whatsapp' as StepId },
                  { key: 'ia' as const, label: 'الذكاء الاصطناعي (BYOK)', ok: iaReady, missing: 'بدون مفتاح BYOK، تستخدم الردود والعروض المحرك المحلي', jump: 'ia' as StepId },
                  { key: 'voz' as const, label: 'الصوت العربي', ok: true, missing: '', jump: 'pronto' as StepId },
                  { key: 'checkout' as const, label: 'Checkout / Pix', ok: pixReady, missing: 'بدون Pix/Checkout تتوقف الفواتير', jump: 'checkout' as StepId },
                ].map((item) => (
                  <li key={item.key}>
                    <span className="onb-check-left">
                      <span className={`selo ${item.ok ? 'selo-ok' : ''}`}>{item.ok ? <><Check size={12} /> مفعّل</> : 'لاحقاً'}</span>
                      <strong>{item.label}</strong>
                      {!item.ok && <small>{item.missing}</small>}
                    </span>
                    {!item.ok && (
                      <button type="button" className="sys-inline-btn" onClick={() => setStep(item.jump)}>
                        الاتصال الآن
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              <div className="onb-actions start">
                <button type="button" className="btn btn-acao" onClick={() => finish('proposals')}>
                  فتح العروض
                </button>
                <button type="button" className="btn" onClick={() => finish('agents')}>
                  فتح الاستعلام
                </button>
                <button type="button" className="btn" onClick={() => finish('dashboard')}>
                  الذهاب إلى اللوحة
                </button>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
