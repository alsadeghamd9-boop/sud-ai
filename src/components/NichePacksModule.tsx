import React, { useEffect, useState } from 'react';
import { Check, Power, Sparkles } from 'lucide-react';
import type { NichePack } from '../types';

type Props = {
  packs: NichePack[];
  activePacks: string[];
  refresh: () => Promise<void> | void;
  toast: (msg: string) => void;
};

// شاشة «المجالات»: تعرض باكات المجالات الستة اللي جاية من السيرفر، وتفعّل أو تلغي تفعيل كل واحد.
// التفعيل بيتحفظ في /api/settings/packs بالـ id بس، وكل الواجهة عربية.
export function NichePacksModule({ packs, activePacks, refresh, toast }: Props) {
  const [active, setActive] = useState<string[]>(activePacks || []);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setActive(activePacks || []);
  }, [activePacks]);

  const toggle = async (pack: NichePack) => {
    if (savingId) return;
    const before = active;
    const isOn = before.includes(pack.id);
    const next = isOn ? before.filter((id) => id !== pack.id) : [...before, pack.id];
    setActive(next);
    setSavingId(pack.id);
    setError('');
    try {
      const res = await fetch('/api/settings/packs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activePacks: next }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out.error || `استجاب الخادم ${res.status}`);
      if (Array.isArray(out.activePacks)) setActive(out.activePacks);
      toast(isOn ? `تم إلغاء تفعيل ${pack.name}` : `تم تفعيل ${pack.name}`);
      await refresh();
    } catch (err) {
      setActive(before);
      const message = err instanceof Error ? err.message : 'خطأ في الشبكة';
      setError(message);
      toast(`تعذّر الحفظ: ${message}`);
    } finally {
      setSavingId(null);
    }
  };

  const activeCount = packs.filter((pack) => active.includes(pack.id)).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <section className="folha" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="folha-titulo">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} /> المجالات
          </span>
          <span className="selo selo-ok">
            {activeCount} من {packs.length} مفعّلة
          </span>
        </div>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--tinta-2)', maxWidth: 720 }}>
          اختار مجالك وفعّله. كل مجال بيفتح أدوات جاهزة تناسب شغلك. تقدر تفعّل أكثر من مجال، وتلغي اللي ما
          تحتاجه في أي وقت.
        </p>
        {error && (
          <p role="alert" style={{ margin: 0, fontSize: 13, color: '#dc2626' }}>
            تعذّر حفظ التفعيل: {error}
          </p>
        )}
      </section>

      {!packs.length && (
        <section className="folha">
          <p style={{ margin: 0, color: 'var(--tinta-2)' }}>ما في مجالات محمّلة من الخادم.</p>
        </section>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 270px), 1fr))',
          gap: 14,
        }}
      >
        {packs.map((pack) => {
          const isOn = active.includes(pack.id);
          const busy = savingId === pack.id;
          return (
            <article
              key={pack.id}
              className="bento-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                borderTop: `4px solid ${pack.color || 'var(--linha-forte)'}`,
                padding: 18,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 12,
                    background: pack.color || '#6366f1',
                    opacity: 0.18,
                    flexShrink: 0,
                  }}
                />
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ margin: 0, fontSize: 16, letterSpacing: '-0.02em' }}>{pack.name}</h3>
                  <span
                    className={`selo ${isOn ? 'selo-ok' : ''}`}
                    style={{ marginTop: 6, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    {isOn ? <Check size={12} /> : null}
                    {isOn ? 'مفعّل' : 'غير مفعّل'}
                  </span>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--tinta-2)', lineHeight: 1.6 }}>
                {pack.tagline}
              </p>

              <div
                style={{
                  marginTop: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  paddingTop: 10,
                  borderTop: '1px solid var(--linha)',
                }}
              >
                <span style={{ fontSize: 12.5, color: 'var(--tinta-3)' }}>
                  مثال: {pack.sampleTrigger}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--tinta-3)' }}>
                    {(pack.tools || []).length} أدوات جاهزة
                  </span>
                  <button
                    type="button"
                    className={`btn ${isOn ? '' : 'btn-acao'}`}
                    disabled={Boolean(savingId)}
                    onClick={() => toggle(pack)}
                    aria-pressed={isOn}
                    style={{ minHeight: 34, padding: '6px 12px', fontSize: 13 }}
                  >
                    <Power size={14} />
                    {busy ? 'جارٍ الحفظ...' : isOn ? 'إلغاء التفعيل' : 'تفعيل'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
