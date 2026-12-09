import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Layers, Radar, Sparkles } from 'lucide-react';
import type { ApiCatalogItem, NichePlaybook } from '../types';

type Props = {
  playbooks: NichePlaybook[];
  catalog: ApiCatalogItem[];
  onOpenModule: (moduleId: string) => void;
  onFocusNicheApis: (nicheId: string) => void;
};

const MODULE_TAB: Record<string, string> = {
  tracking: 'tracking',
  customers: 'customers',
  kanban: 'kanban',
  inbox: 'inbox',
  catalog: 'catalog',
  meetings: 'meetings',
  cash: 'cash',
  workflow: 'workflow',
  agents: 'agents',
};

export function NicheCrmHub({ playbooks, catalog, onOpenModule, onFocusNicheApis }: Props) {
  const [activeId, setActiveId] = useState(playbooks[0]?.id || 'loja');
  const active = useMemo(
    () => playbooks.find((p) => p.id === activeId) || playbooks[0],
    [playbooks, activeId]
  );

  const nicheApis = useMemo(() => {
    if (!active) return [];
    const set = new Set(active.apis);
    return catalog.filter((c) => set.has(c.id) || (c.niches || []).includes(active.id));
  }, [active, catalog]);

  if (!active) {
    return (
      <section className="folha">
        <p style={{ color: 'var(--tinta-2)' }}>لا يوجد دليل مجال محمّل.</p>
      </section>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <section className="folha" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="folha-titulo">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} /> خريطة CRM حسب المجال
          </span>
          <span className="selo selo-ok">{playbooks.length} مجالات</span>
        </div>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--tinta-2)', maxWidth: 720 }}>
          هنا يبيّن كل مجال التناسب الكامل: من أين يأتي العميل، وأي وحدات CRM تلزم، وأي API تُثري الملف، وأي مؤشرات تهم. WhatsApp قناة — وCRM هو النظام.
        </p>
        <div className="chip-bar" role="tablist" aria-label="اختيار المجال">
          {playbooks.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`chip ${p.id === active.id ? 'active' : ''}`}
              onClick={() => setActiveId(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </section>

      <section
        className="folha"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div className="bento-sub">الدليل</div>
            <h2 style={{ margin: '4px 0 6px', fontSize: 22, letterSpacing: '-0.03em' }}>{active.name}</h2>
            <p style={{ margin: 0, color: 'var(--tinta-2)', fontSize: 14, maxWidth: 640 }}>{active.promise}</p>
          </div>
          <button className="btn btn-acao" type="button" onClick={() => onFocusNicheApis(active.id)}>
            <Layers size={15} /> عرض API هذا المجال
          </button>
        </div>

        <div className="grade-2" style={{ gap: 12 }}>
          <div className="folha" style={{ margin: 0, background: 'var(--superficie-2, transparent)' }}>
            <div className="folha-titulo">
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Radar size={15} /> التتبع (الاكتساب)
              </span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {active.tracking.map((t) => (
                <li key={t} style={{ fontSize: 13.5, color: 'var(--tinta-2)' }}>
                  {t}
                </li>
              ))}
            </ul>
            <button
              className="btn"
              type="button"
              style={{ marginTop: 12 }}
              onClick={() => onOpenModule('tracking')}
            >
              فتح التتبع <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="folha" style={{ margin: 0, background: 'var(--superficie-2, transparent)' }}>
            <div className="folha-titulo">مسار هذا المجال</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {active.stages.map((s, i) => (
                <span key={s} className="selo" style={{ fontSize: 12 }}>
                  {i + 1}. {s}
                </span>
              ))}
            </div>
            <button className="btn" type="button" style={{ marginTop: 12 }} onClick={() => onOpenModule('kanban')}>
              فتح المسار <ArrowUpRight size={14} />
            </button>
          </div>
        </div>

        <div>
          <div className="folha-titulo" style={{ marginBottom: 8 }}>
            الوحدات التي تدخل في هذا المجال
          </div>
          <div className="chip-bar">
            {(active.moduleDetails || []).map((m) => (
              <button
                key={m.id}
                type="button"
                className="chip"
                onClick={() => onOpenModule(MODULE_TAB[m.id] || 'dashboard')}
                title={m.blurb}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="folha-titulo" style={{ marginBottom: 8 }}>
            المؤشرات المهمة
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {active.kpis.map((k) => (
              <span key={k} className="selo selo-info">
                {k}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="folha-titulo" style={{ marginBottom: 8 }}>
            ما يضيفه ملف العميل (الإثراء)
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {active.enrichment.map((e) => (
              <li key={e} style={{ fontSize: 13.5, color: 'var(--tinta-2)' }}>
                {e}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="folha-titulo" style={{ marginBottom: 10 }}>
            API هذا المجال ({nicheApis.length})
          </div>
          <div className="api-grade">
            {nicheApis.map((api) => (
              <article key={api.id} className="api-card" style={{ minHeight: 0 }}>
                <strong style={{ fontSize: 14 }}>{api.name}</strong>
                <p style={{ fontSize: 13, color: 'var(--tinta-2)', margin: '6px 0' }}>
                  {api.crmUse || api.description}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {(api.moduleLabels || []).map((m) => (
                    <span key={m} className="selo mono" style={{ fontSize: 10 }}>
                      {m}
                    </span>
                  ))}
                  {api.stable === false && <span className="selo selo-alerta">غير مستقر</span>}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
