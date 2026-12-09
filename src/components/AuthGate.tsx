import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  MessageSquare,
  Sparkles,
  CreditCard,
} from 'lucide-react';
import { ZapFlowLogo } from './ZapFlowLogo';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthGateProps {
  initialized: boolean;
  onAuthenticated: (user: AuthUser, opts?: { firstSetup?: boolean }) => void;
  /** Só mostra a tela (?preview=instalacao): não envia nada ao servidor. */
  preview?: boolean;
}

function getPasswordStrength(pwd: string): { score: number; label: string; tone: 'weak' | 'mid' | 'strong' } {
  if (!pwd) return { score: 0, label: '', tone: 'weak' };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (pwd.length >= 12) score += 1;
  if (/[A-Za-zÀ-ÿ]/.test(pwd) && /\d/.test(pwd)) score += 1;
  if (/[^A-Za-zÀ-ÿ0-9]/.test(pwd)) score += 1;
  if (score <= 1) return { score: 1, label: 'ضعيفة', tone: 'weak' };
  if (score <= 2) return { score: 2, label: 'متوسطة', tone: 'mid' };
  return { score: 3, label: 'قوية', tone: 'strong' };
}

export const AuthGate: React.FC<AuthGateProps> = ({ initialized, onAuthenticated, preview = false }) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [step, setStep] = useState<1 | 2>(1);
  const [previewDone, setPreviewDone] = useState(false);
  const [aceitouTermos, setAceitouTermos] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  // Step 2: Company Profile right during account creation!
  const [companyName, setCompanyName] = useState('');
  const [segment, setSegment] = useState('');
  const [whatWeDo, setWhatWeDo] = useState('');
  const [whoWeServe, setWhoWeServe] = useState('');
  const [toneOfVoice, setToneOfVoice] = useState('');
  const [blacklist, setBlacklist] = useState('');
  const [forbiddenJargon, setForbiddenJargon] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const strength = getPasswordStrength(password);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `خطأ في الخادم: ${res.status}`);
      onAuthenticated(json.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تسجيل الدخول.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const normalizedEmail = email.trim().toLowerCase();
    if (name.trim().length < 2) return setError('يرجى إدخال الاسم الكامل.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return setError('يرجى إدخال بريد إلكتروني صحيح.');
    if (password.length < 8 || !/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) {
      return setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتحتوي على أحرف وأرقام.');
    }
    if (password !== confirmPassword) return setError('كلمتا المرور غير متطابقتين.');

    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: normalizedEmail, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `خطأ في الخادم: ${res.status}`);
      onAuthenticated(json.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إنشاء الحساب.');
    } finally {
      setBusy(false);
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) return setError('يرجى إدخال الاسم الكامل.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('يرجى إدخال بريد إلكتروني صحيح.');
    if (password.length < 8 || !/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password)) {
      return setError('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتحتوي على أحرف وأرقام.');
    }
    if (password !== confirmPassword) return setError('كلمتا المرور غير متطابقتين.');
    setStep(2);
  };

  const handleCompleteSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (preview) {
      setPreviewDone(true);
      return;
    }
    setBusy(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: normalizedEmail,
          password,
          companyProfile: {
            companyName: companyName.trim(),
            segment: segment.trim(),
            whatWeDo: whatWeDo.trim(),
            whoWeServe: whoWeServe.trim(),
            toneOfVoice: toneOfVoice.trim(),
            blacklist,
            forbiddenJargon,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `خطأ في الخادم: ${res.status}`);
      onAuthenticated(json.user, { firstSetup: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إنشاء الحساب.');
    } finally {
      setBusy(false);
    }
  };

  if (!initialized) {
    const railSteps = [
      { id: 'conta', label: 'حساب المسؤول', sub: 'دخول محمي للنظام', icon: <Lock size={15} />, state: step === 1 ? 'active' : 'done' },
      { id: 'empresa', label: 'ملف الشركة', sub: 'بيانات تساعد الوكلاء', icon: <Building2 size={15} />, state: step === 2 ? 'active' : '' },
      { id: 'whatsapp', label: 'واتساب', sub: 'ميتا الرسمي أو رمز QR', icon: <MessageSquare size={15} />, state: '' },
      { id: 'ia', label: 'الذكاء الاصطناعي', sub: 'مزود ونموذج', icon: <Sparkles size={15} />, state: '' },
      { id: 'pix', label: 'الدفع', sub: 'استلام مباشر', icon: <CreditCard size={15} />, state: '' },
    ];
    return (
      <div className="onb-overlay is-setup" role="main" aria-label="تهيئة التطبيق">
        <div className="onb-shell">
          <aside className="onb-rail">
            <div className="onb-rail-top">
              <span className="onb-brand">
                <ZapFlowLogo size={28} />
                <strong>sud-ai</strong>
              </span>
              <p className="onb-rail-desc">ابدأ بالحساب وملف الشركة، ثم قم بتكوين واتساب والذكاء الاصطناعي والدفع، ويمكن تعديلها لاحقاً من الإعدادات.</p>
            </div>
            <ol className="onb-rail-steps" aria-label="خطوات التهيئة">
              {railSteps.map((r) => (
                <li key={r.id}>
                  <div aria-current={r.state === 'active' ? 'step' : undefined} className={`onb-rail-step ${r.state}`}>
                    <span className="onb-step-ico">{r.state === 'done' ? <Check size={14} /> : r.icon}</span>
                    <span className="onb-step-txt">
                      <strong>{r.label}</strong>
                      <small>{r.sub}</small>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
            <span className="auth-sec-pill onb-sec-pill" title="جلسة HttpOnly وتشفير scrypt وحماية CSRF ومقاومة التخمين">
              <ShieldCheck size={13} /> محمي · scrypt · CSRF · حماية التخمين
            </span>
          </aside>
          <main className="onb-main">
            <section className="onb-stage">
              {preview && (
                <div className="onb-preview-note" role="الحالة">
                  <strong>وضع المعاينة.</strong>{' '}
                  {previewDone
                    ? 'تمت المعاينة: في التثبيت الجديد يُنشأ الحساب ويتبع ذلك إعداد واتساب. لم يتم حفظ أي بيانات.'
                    : 'هذه هي شاشة التهيئة التي تظهر عند فتح التطبيق لأول مرة. لن يتم حفظ أي بيانات تدخّلها هنا.'}{' '}
                  <a href="/">العودة إلى لوحة التحكم</a>
                </div>
              )}
              <p className="onb-kicker mono">{step === 1 ? 'الخطوة 1 من 5 · حساب المسؤول' : 'الخطوة 2 من 5 · ملف الشركة'}</p>
              <div className="onb-card auth-in-onb">
                {step === 1 ? (
          <form className="auth-form" onSubmit={handleNextStep}>

            <div className="auth-head">
              <h1>احمِ حسابك وتثبيت التطبيق</h1>
              <p>أنشئ حساب المسؤول. بعد إنشاءه لن يمكن إنشاء حساب مسؤول آخر.</p>
            </div>

            {error && <div className="auth-error" role="alert">{error}</div>}

            <label className="auth-field">
              <span>اسمك الكامل</span>
              <input
                className="input"
                placeholder="مثال: الصادق حمد"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </label>

            <label className="auth-field">
              <span>البريد الإلكتروني للدخول</span>
              <input
                className="input"
                type="email"
                autoComplete="username"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="auth-field">
              <span>كلمة مرور قوية (8 أحرف على الأقل، حرف ورقم)</span>
              <div className="auth-pwd-wrap">
                <input
                  className="input"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="أنشئ كلمة مرور قوية"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="auth-pwd-eye"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              {password && (
                <div className={`auth-strength is-${strength.tone}`}>
                  <div className="auth-strength-bars">
                    <i className={strength.score >= 1 ? 'on' : ''} />
                    <i className={strength.score >= 2 ? 'on' : ''} />
                    <i className={strength.score >= 3 ? 'on' : ''} />
                  </div>
                  <span>قوة كلمة المرور: {strength.label}</span>
                </div>
              )}
            </label>

            <label className="auth-field">
              <span>تأكيد كلمة المرور</span>
              <input
                className="input"
                type={showPwd ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="أعد كتابة كلمة المرور"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </label>

            <button type="submit" className="btn btn-acao auth-submit">
              المتابعة إلى ملف الشركة <ArrowRight size={15} />
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleCompleteSetup}>

            <div className="auth-head">
              <h1>عرّفنا بشركتك</h1>
              <p>يستخدم النظام اسم الشركة وتفاصيلها لتخصيص الوكلاء والعمليات. يمكنك تعديلها لاحقاً.</p>
            </div>

            {error && <div className="auth-error" role="alert">{error}</div>}

            <div className="auth-grid-2">
              <label className="auth-field">
                <span>اسم الشركة</span>
                <input
                  className="input"
                  placeholder="مثال: شركة النور، صيدلية الأمل…"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  autoFocus
                />
              </label>
              <label className="auth-field">
                <span>المجال أو القطاع</span>
                <input
                  className="input"
                  placeholder="مثال: الصحة، التجارة الإلكترونية، القانون…"
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                />
              </label>
            </div>

            <label className="auth-field">
              <span>ماذا تقدم الشركة؟</span>
              <textarea
                className="textarea"
                rows={2}
                placeholder="ملخص المنتجات أو الخدمات التي تقدمها…"
                value={whatWeDo}
                onChange={(e) => setWhatWeDo(e.target.value)}
              />
            </label>

            <div className="auth-grid-2">
              <label className="auth-field">
                <span>الفئة المستهدفة</span>
                <input
                  className="input"
                  placeholder="من هو العميل المثالي وما المشكلة التي تُحلها؟"
                  value={whoWeServe}
                  onChange={(e) => setWhoWeServe(e.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>أسلوب التواصل</span>
                <input
                  className="input"
                  placeholder="مثال: استشاري، مباشر وودود"
                  value={toneOfVoice}
                  onChange={(e) => setToneOfVoice(e.target.value)}
                />
              </label>
            </div>

            <div className="auth-grid-2">
              <label className="auth-field">
                <span>مواضيع أو كلمات محظورة (افصل بفواصل)</span>
                <input
                  className="input"
                  placeholder="مثال: السياسة، الخصم دون موافقة"
                  value={blacklist}
                  onChange={(e) => setBlacklist(e.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>عبارات لا تفضل استخدامها</span>
                <input
                  className="input"
                  placeholder="مثال: تعال اشتري، عرض خاص"
                  value={forbiddenJargon}
                  onChange={(e) => setForbiddenJargon(e.target.value)}
                />
              </label>
            </div>

            <label className="auth-terms">
              <input type="checkbox" checked={aceitouTermos} onChange={(e) => setAceitouTermos(e.target.checked)} required />
              <span>
                قرأت وأوافق على{' '}
                <a href="/termos-de-uso.html" target="_blank" rel="noreferrer">
                  شروط الاستخدام
                </a>
                . وأعلم أن الربط عبر رمز QR قد لا يكون رسمياً وأنني مسؤول عن بيانات عملائي.
              </span>
            </label>

            <div className="auth-actions-row">
              <button type="button" className="btn" onClick={() => setStep(1)} disabled={busy}>
                <ArrowLeft size={14} /> رجوع
              </button>
              <button type="submit" className="btn btn-acao auth-submit" disabled={busy}>
                <Check size={15} /> {busy ? 'جاري إنشاء الحساب…' : 'إنشاء الحساب والدخول'}
              </button>
            </div>
          </form>
                )}
              </div>
            </section>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-gate">
      <div className="auth-dots" aria-hidden="true" />
      <div className={`auth-card ${!initialized && step === 2 ? 'is-wide' : ''}`}>
        <div className="auth-brand">
          <div className="auth-logo-box">
            <ZapFlowLogo size={34} />
          </div>
          <div>
            <strong>sud-ai</strong>
            <span>{initialized ? 'دخول آمن للحسابات' : 'تهيئة آمنة للتطبيق'}</span>
          </div>
          <span className="auth-sec-pill" title="جلسة HttpOnly وتشفير scrypt وحماية CSRF ومقاومة التخمين">
            <ShieldCheck size={13} /> محمي
          </span>
        </div>

        {initialized ? (
          <>
            <div className="auth-actions-row" style={{ marginBottom: '8px' }}>
              <button
                type="button"
                className={`btn ${authMode === 'login' ? 'btn-acao' : ''}`}
                onClick={() => {
                  setAuthMode('login');
                  setError('');
                  setEmail('');
                  setPassword('');
                  setConfirmPassword('');
                }}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                className={`btn ${authMode === 'register' ? 'btn-acao' : ''}`}
                onClick={() => {
                  setAuthMode('register');
                  setError('');
                  setName('');
                  setEmail('');
                  setPassword('');
                  setConfirmPassword('');
                }}
              >
                إنشاء حساب جديد
              </button>
            </div>

            {authMode === 'login' ? (
              <form className="auth-form" onSubmit={handleLogin} autoComplete="off">
                <div className="auth-head">
                  <h1>تسجيل الدخول</h1>
                  <p>أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى النظام.</p>
                </div>
                {error && <div className="auth-error" role="alert">{error}</div>}
                <label className="auth-field">
                  <span>البريد الإلكتروني</span>
                  <input
                    className="input"
                    type="email"
                    autoComplete="off"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoFocus
                  />
                </label>
                <label className="auth-field">
                  <span>كلمة المرور</span>
                  <div className="auth-pwd-wrap">
                    <input
                      className="input"
                      type={showPwd ? 'text' : 'password'}
                      autoComplete="off"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="auth-pwd-eye"
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    >
                      {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </label>
                <button type="submit" className="btn btn-acao auth-submit" disabled={busy}>
                  <Lock size={14} /> {busy ? 'جاري التحقق…' : 'تسجيل الدخول'}
                </button>
              </form>
            ) : (
              <form className="auth-form" onSubmit={handleRegister}>
                <div className="auth-head">
                  <h1>إنشاء حساب جديد</h1>
                  <p>أنشئ حساباً جديداً للوصول إلى العمليات المحفوظة في هذا النظام.</p>
                </div>
                {error && <div className="auth-error" role="alert">{error}</div>}
                <label className="auth-field">
                  <span>الاسم الكامل</span>
                  <input className="input" autoComplete="name" placeholder="اسمك الكامل" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
                </label>
                <label className="auth-field">
                  <span>البريد الإلكتروني</span>
                  <input className="input" type="email" autoComplete="username" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </label>
                <label className="auth-field">
                  <span>كلمة المرور</span>
                  <div className="auth-pwd-wrap">
                    <input className="input" type={showPwd ? 'text' : 'password'} autoComplete="new-password" placeholder="8 أحرف على الأقل" value={password} onChange={(e) => setPassword(e.target.value)} required />
                    <button type="button" className="auth-pwd-eye" onClick={() => setShowPwd((v) => !v)} aria-label={showPwd ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}>
                      {showPwd ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {password && (
                    <div className={`auth-strength is-${strength.tone}`}>
                      <div className="auth-strength-bars">
                        <i className={strength.score >= 1 ? 'on' : ''} />
                        <i className={strength.score >= 2 ? 'on' : ''} />
                        <i className={strength.score >= 3 ? 'on' : ''} />
                      </div>
                      <span>قوة كلمة المرور: {strength.label}</span>
                    </div>
                  )}
                </label>
                <label className="auth-field">
                  <span>تأكيد كلمة المرور</span>
                  <input className="input" type={showPwd ? 'text' : 'password'} autoComplete="new-password" placeholder="أعد كتابة كلمة المرور" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                </label>
                <button type="submit" className="btn btn-acao auth-submit" disabled={busy}>
                  <Check size={15} /> {busy ? 'جاري إنشاء الحساب…' : 'إنشاء الحساب والدخول'}
                </button>
              </form>
            )}
          </>
        ) : null}

        <footer className="auth-footer">
          <span>مطوّر التطبيق: Alsadeg Hamd · جلسة آمنة · كلمة مرور مشفرة · حماية ضد التخمين</span>
        </footer>
      </div>
    </div>
  );
};
