import React, { useEffect, useState } from 'react';
import { Bot, Clock, MessageSquareText, Plus, Send, Sparkles, Trash2, X } from 'lucide-react';

interface Keyword {
  id: string;
  words: string;
  reply: string;
  enabled: boolean;
}

interface AutoReplyConfig {
  enabled: boolean;
  aiFallback: boolean;
  cooldownMin: number;
  humanPauseHours: number;
  aiDebounceSec: number;
  welcome: { enabled: boolean; text: string };
  away: { enabled: boolean; start: string; end: string; days: number[]; text: string };
  followup?: { text: string };
  keywords: Keyword[];
}

const DIAS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/** Painel de respostas automáticas do WhatsApp: palavra-chave, boas-vindas, fora do horário e IA. */
export const AutoReplyPanel: React.FC<{ onClose: () => void; onToast?: (msg: string) => void }> = ({ onClose, onToast }) => {
  const [cfg, setCfg] = useState<AutoReplyConfig | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [teste, setTeste] = useState('');
  const [resultado, setResultado] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/settings/auto-reply')
      .then((r) => r.json())
      .then(setCfg)
      .catch(() => onToast?.('تعذّر تحميل الردود التلقائية.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  if (!cfg) {
    return (
      <div className="ar-overlay" onClick={onClose}>
        <aside className="ar-panel" onClick={(e) => e.stopPropagation()}>
          <p style={{ padding: 24, color: 'var(--tinta-3)' }}>جارٍ التحميل…</p>
        </aside>
      </div>
    );
  }

  const set = (patch: Partial<AutoReplyConfig>) => setCfg({ ...cfg, ...patch });
  const setKw = (id: string, patch: Partial<Keyword>) =>
    set({ keywords: cfg.keywords.map((k) => (k.id === id ? { ...k, ...patch } : k)) });

  async function salvar() {
    setSalvando(true);
    try {
      const r = await fetch('/api/settings/auto-reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      const j = await r.json();
      if (j.config) setCfg(j.config);
      onToast?.('تم حفظ الردود التلقائية.');
    } catch {
      onToast?.('Falhou ao salvar.');
    } finally {
      setSalvando(false);
    }
  }

  async function testar() {
    await salvar();
    const r = await fetch('/api/settings/auto-reply/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: teste, name: 'Maria', isNew: true }),
    });
    const j = await r.json();
    setResultado(j.reply ? `[${j.reply.kind}] ${j.reply.text}` : cfg?.aiFallback ? 'لم تتطابق أي قاعدة → يرد الذكاء الاصطناعي.' : 'لم تتطابق أي قاعدة → لا رد.');
  }

  return (
    <div className="ar-overlay" onClick={onClose}>
      <aside className="ar-panel" role="dialog" aria-label="الردود التلقائية" onClick={(e) => e.stopPropagation()}>
        <header className="ar-head">
          <div>
            <span className="ar-kicker">
              <Bot size={13} /> WhatsApp
            </span>
            <h2>الردود التلقائية</h2>
            <p>يرسل العميل رسالة فيرد sud-ai فوراً. استخدم {'{nome}'} لاسم العميل الأول.</p>
          </div>
          <button className="bento-arrow" type="button" onClick={onClose} aria-label="إغلاق">
            <X size={15} />
          </button>
        </header>

        <div className="ar-body">
          <label className="ar-switch-row is-main">
            <span>
              <strong>تفعيل الردود التلقائية</strong>
              <small>معطّل: لا يُرسل شيء تلقائياً (لا قاعدة ولا ذكاء اصطناعي).</small>
            </span>
            <input type="checkbox" checked={cfg.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          </label>

          <section className="ar-card">
            <label className="ar-switch-row">
              <span>
                <strong>
                  <MessageSquareText size={14} /> الترحيب
                </strong>
                <small>أول رسالة لجهة اتصال جديدة.</small>
              </span>
              <input type="checkbox" checked={cfg.welcome.enabled} onChange={(e) => set({ welcome: { ...cfg.welcome, enabled: e.target.checked } })} />
            </label>
            <textarea className="input" rows={3} value={cfg.welcome.text} onChange={(e) => set({ welcome: { ...cfg.welcome, text: e.target.value } })} />
          </section>

          <section className="ar-card">
            <label className="ar-switch-row">
              <span>
                <strong>
                  <Clock size={14} /> خارج ساعات العمل
                </strong>
                <small>يُنبّه عند وصول رسالة خارج ساعات العمل.</small>
              </span>
              <input type="checkbox" checked={cfg.away.enabled} onChange={(e) => set({ away: { ...cfg.away, enabled: e.target.checked } })} />
            </label>
            <div className="ar-hours">
              <input className="input mono" type="time" value={cfg.away.start} onChange={(e) => set({ away: { ...cfg.away, start: e.target.value } })} />
              <span>الساعة</span>
              <input className="input mono" type="time" value={cfg.away.end} onChange={(e) => set({ away: { ...cfg.away, end: e.target.value } })} />
            </div>
            <div className="ar-days">
              {DIAS.map((d, i) => {
                const on = cfg.away.days.includes(i);
                return (
                  <button
                    key={d}
                    type="button"
                    className={`ar-day ${on ? 'is-on' : ''}`}
                    aria-pressed={on}
                    onClick={() => set({ away: { ...cfg.away, days: on ? cfg.away.days.filter((x) => x !== i) : [...cfg.away.days, i].sort() } })}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            <textarea className="input" rows={3} value={cfg.away.text} onChange={(e) => set({ away: { ...cfg.away, text: e.target.value } })} />
            <label className="ar-inline">
              تكرار التنبيه كل
              <input className="input mono" type="number" min={0} value={cfg.cooldownMin} onChange={(e) => set({ cooldownMin: Number(e.target.value) })} />
              دقيقة كحد أقصى لكل جهة اتصال
            </label>
          </section>

          <section className="ar-card">
            <label className="ar-inline">
              عند رد موظف، إيقاف الذكاء الاصطناعي والردود التلقائية مؤقتاً لتلك الجهة لمدة
              <input className="input mono" type="number" min={0} max={720} value={cfg.humanPauseHours ?? 12} onChange={(e) => set({ humanPauseHours: Number(e.target.value) })} />
              ساعة (0 = بدون إيقاف)
            </label>
          </section>

          <section className="ar-card">
            <label className="ar-inline">
              ينتظر الذكاء الاصطناعي
              <input className="input mono" type="number" min={0} max={60} value={cfg.aiDebounceSec ?? 8} onChange={(e) => set({ aiDebounceSec: Number(e.target.value) })} />
              ثانية بدون رسائل ثم يرد على الكل معاً (0 = يرد على كل رسالة)
            </label>
          </section>

          <section className="ar-card">
            <div className="ar-switch-row">
              <span>
                <strong>الكلمات المفتاحية</strong>
                <small>إذا احتوت الرسالة على إحدى الكلمات (مفصولة بفاصلة)، يُرسل النص المحدد.</small>
              </span>
              <button
                className="btn"
                type="button"
                onClick={() => set({ keywords: [...cfg.keywords, { id: `kw_${Date.now()}`, words: '', reply: '', enabled: true }] })}
              >
                <Plus size={14} /> القاعدة
              </button>
            </div>
            {cfg.keywords.length === 0 && <p className="ar-empty">لا توجد قواعد بعد.</p>}
            {cfg.keywords.map((k) => (
              <div key={k.id} className="ar-kw">
                <div className="ar-kw-top">
                  <input type="checkbox" checked={k.enabled} onChange={(e) => setKw(k.id, { enabled: e.target.checked })} aria-label="قاعدة مفعّلة" />
                  <input className="input" placeholder="السعر، التكلفة، كم السعر" value={k.words} onChange={(e) => setKw(k.id, { words: e.target.value })} />
                  <button className="bento-arrow" type="button" aria-label="حذف القاعدة" onClick={() => set({ keywords: cfg.keywords.filter((x) => x.id !== k.id) })}>
                    <Trash2 size={14} />
                  </button>
                </div>
                <textarea className="input" rows={2} placeholder="الرد" value={k.reply} onChange={(e) => setKw(k.id, { reply: e.target.value })} />
              </div>
            ))}
          </section>

          <section className="ar-card">
            <span className="ar-switch-row" style={{ padding: 0 }}>
              <span>
                <strong>
                  <Send size={14} /> متابعة
                </strong>
                <small>
                  نص زر المتابعة في المحادثة. يظهر في حقل الرسالة، فتعدّله وترسله. مع مفتاح الذكاء الاصطناعي في التوصيلات، يعيد الكتابة من هذا القالب وسجل العميل. استخدم {'{nome}'} e {'{assunto}'} (الموضوع الذي ذكره العميل).
                </small>
              </span>
            </span>
            <textarea className="input" rows={3} value={cfg.followup?.text ?? ''} onChange={(e) => set({ followup: { text: e.target.value } })} />
          </section>

          <label className="ar-switch-row ar-card">
            <span>
              <strong>
                <Sparkles size={14} /> يرد الذكاء الاصطناعي على الباقي
              </strong>
              <small>إذا لم تتطابق أي كلمة مفتاحية، يرد وكيل الذكاء الاصطناعي (يلزم المفتاح في التوصيلات).</small>
            </span>
            <input type="checkbox" checked={cfg.aiFallback} onChange={(e) => set({ aiFallback: e.target.checked })} />
          </label>

          <section className="ar-card">
            <strong style={{ fontSize: 13 }}>اختبار</strong>
            <div className="ar-kw-top">
              <input className="input" placeholder="اكتب كما لو كنت العميل…" value={teste} onChange={(e) => setTeste(e.target.value)} />
              <button className="btn" type="button" onClick={testar} disabled={!teste.trim()}>
                اختبار
              </button>
            </div>
            {resultado && <p className="ar-result">{resultado}</p>}
          </section>
        </div>

        <footer className="ar-foot">
          <button className="btn" type="button" onClick={onClose}>
            إغلاق
          </button>
          <button className="btn btn-acao" type="button" onClick={salvar} disabled={salvando}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </footer>
      </aside>
    </div>
  );
};
