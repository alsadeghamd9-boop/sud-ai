import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  FileText,
  Flame,
  Globe,
  GripVertical,
  History,
  Inbox,
  Layers,
  MessageSquare,
  Package,
  PawPrint,
  Pencil,
  Plus,
  Scissors,
  Search,
  ShoppingBag,
  Stethoscope,
  Trash2,
  Truck,
  UtensilsCrossed,
  Wallet,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import type { BootstrapData, Contact, KanbanHistoryItem, OrderItem } from '../types';
import { EnergyBar, RingGauge, SegmentBlocks } from './BentoWidgets';
import { emitZapFlowSync } from '../lib/liveSync';

const KANBAN_MIME = 'application/x-zapflow-kanban';

const fmtMoney = (v: number) =>
  Number(v || 0).toLocaleString('ar', { style: 'currency', currency: 'SDG', minimumFractionDigits: 2 });

const fmtDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  return d.toLocaleString('ar', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};

interface Props {
  data: BootstrapData;
  setData: React.Dispatch<React.SetStateAction<BootstrapData | null>>;
  funnelMode: 'comercial' | 'operacional';
  setFunnelMode: (m: 'comercial' | 'operacional') => void;
  showNewOrder: boolean;
  setShowNewOrder: React.Dispatch<React.SetStateAction<boolean>>;
  ordCustomer: string;
  setOrdCustomer: (v: string) => void;
  ordProdId: string;
  setOrdProdId: (v: string) => void;
  ordQty: string;
  setOrdQty: (v: string) => void;
  ordNotes: string;
  setOrdNotes: (v: string) => void;
  reloadBootstrap: () => Promise<void>;
  toast: (msg: string) => void;
  openChat: (contactId: string) => void;
  openFinance: () => void;
  openInbox: () => void;
}

export function KanbanModule({
  data,
  setData,
  funnelMode,
  setFunnelMode,
  showNewOrder,
  setShowNewOrder,
  ordCustomer,
  setOrdCustomer,
  ordProdId,
  setOrdProdId,
  ordQty,
  setOrdQty,
  ordNotes,
  setOrdNotes,
  reloadBootstrap,
  toast,
  openChat,
  openFinance,
  openInbox,
}: Props) {
  const [editingStages, setEditingStages] = useState(false);
  const [newStageLabel, setNewStageLabel] = useState('');
  const [sortMode, setSortMode] = useState<'manual' | 'value_desc' | 'recent'>('manual');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCanceledOrders, setShowCanceledOrders] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState<KanbanHistoryItem[]>(data.kanbanHistory || []);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [ordContactId, setOrdContactId] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Estado + Ref de drag para confiabilidade total entre Safari/Chrome/WebKit
  const dragRef = useRef<{ board: 'commercial' | 'operational'; id: string } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ stageId: string; index: number | null } | null>(null);

  const commercialStages = useMemo(() => {
    const base = data.commercialStages?.length
      ? data.commercialStages
      : [
          { id: 'novo', label: 'جديد' },
          { id: 'qualificacao', label: 'قيد المراجعة' },
          { id: 'proposta', label: 'عرض سعر' },
          { id: 'reuniao', label: 'اجتماع' },
          { id: 'fechado', label: 'مغلق' },
        ];
    const known = new Set(base.map((s) => s.id));
    const extras: { id: string; label: string }[] = [];
    for (const c of data.contacts) {
      if (c.stage && !known.has(c.stage)) {
        known.add(c.stage);
        extras.push({ id: c.stage, label: `Outros (${c.stage})` });
      }
    }
    return [...base, ...extras];
  }, [data.commercialStages, data.contacts]);

  const operationalStages = useMemo(() => {
    const base = data.operationalStages?.length
      ? data.operationalStages
      : [
          { id: 'recebido', label: 'مُستلم' },
          { id: 'preparo', label: 'قيد التنفيذ' },
          { id: 'entrega', label: 'Pronto / Envio' },
          { id: 'concluido', label: 'مكتمل' },
        ];
    const known = new Set(base.map((s) => s.id));
    const extras: { id: string; label: string }[] = [];
    for (const o of data.orders) {
      if (o.op_stage && o.op_stage !== 'cancelado' && !known.has(o.op_stage)) {
        known.add(o.op_stage);
        extras.push({ id: o.op_stage, label: `Outros (${o.op_stage})` });
      }
    }
    if (showCanceledOrders) {
      extras.push({ id: 'cancelado', label: 'الملغاة' });
    }
    return [...base, ...extras];
  }, [data.operationalStages, data.orders, showCanceledOrders]);

  const um = data.unifiedMetrics;
  const byContactFin = um?.byContactFinancial || {};
  const byOrderFin = um?.byOrderFinancial || {};

  // Métricas 100% reais da fonte unificada (fallback calculado de forma idêntica ao backend)
  const closedIds = new Set(['fechado', 'ganho', 'won', 'concluido']);
  const lostIds = new Set(['perdido', 'lost', 'cancelado', 'descartado']);
  const activeNegotiationContacts = data.contacts.filter((c) => !closedIds.has(c.stage) && !lostIds.has(c.stage));
  const negotiationCount = um?.commercial.negotiationCount ?? activeNegotiationContacts.length;
  const negotiationValue =
    um?.commercial.negotiationValueBrl ??
    activeNegotiationContacts.reduce((s, c) => s + (Number(c.deal_value) || 0), 0);
  const closedCount = um?.commercial.closedDealsCount ?? data.contacts.filter((c) => closedIds.has(c.stage)).length;
  const conversionPct = um?.commercial.conversionRatePct ?? (data.contacts.length > 0 ? Math.round((closedCount / data.contacts.length) * 100) : null);

  const validOrders = data.orders.filter((o) => o.op_stage !== 'cancelado');
  const activeOrdersCount = um?.orders.activeCount ?? validOrders.filter((o) => o.op_stage !== 'concluido').length;
  const completedOrdersCount = um?.orders.completedCount ?? validOrders.filter((o) => o.op_stage === 'concluido').length;
  const completionPct = um?.orders.completionRatePct ?? (validOrders.length > 0 ? Math.round((completedOrdersCount / validOrders.length) * 100) : null);

  const finResult = um?.finance.operatingResultBrl ?? 0;
  const finBalance = um?.finance.accountsBalanceBrl ?? 0;
  const finMarginPct = um?.finance.operatingMarginPct ?? null;

  const totalBoardCommercialValue = data.contacts.reduce((sum, c) => sum + (Number(c.deal_value) || 0), 0);
  const totalBoardOperationalValue = validOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const boardParam = funnelMode === 'comercial' ? 'commercial' : 'operational';
      const r = await fetch(`/api/kanban/history?board=${boardParam}&limit=60`);
      const out = await r.json();
      if (out.ok) setHistoryItems(out.history || []);
    } catch {
      toast('تعذّر تحميل سجل كانبان.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const sortContacts = (list: Contact[]) => {
    const arr = [...list];
    if (sortMode === 'value_desc') return arr.sort((a, b) => (Number(b.deal_value) || 0) - (Number(a.deal_value) || 0));
    if (sortMode === 'recent') return arr.sort((a, b) => String(b.last_message_at || b.created_at).localeCompare(String(a.last_message_at || a.created_at)));
    return arr.sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(b.last_message_at || b.created_at).localeCompare(String(a.last_message_at || a.created_at)));
  };

  const sortOrders = (list: OrderItem[]) => {
    const arr = [...list];
    if (sortMode === 'value_desc') return arr.sort((a, b) => (Number(b.total_amount) || 0) - (Number(a.total_amount) || 0));
    if (sortMode === 'recent') return arr.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    return arr.sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0) || String(b.created_at).localeCompare(String(a.created_at)));
  };

  // Movimentação atômica com atualização otimista + rollback em erro
  const moveCard = async (
    board: 'commercial' | 'operational',
    entityId: string,
    toStage: string,
    toIndex: number | null = null
  ) => {
    const snapshotContacts = data.contacts;
    const snapshotOrders = data.orders;
    setBusyId(entityId);

    // Atualização otimista imediata (preserva fluidez visual)
    if (board === 'commercial') {
      setData((prev) => {
        if (!prev) return prev;
        const moving = prev.contacts.find((c) => c.id === entityId);
        if (!moving) return prev;
        const dest = sortContacts(prev.contacts.filter((c) => c.stage === toStage && c.id !== entityId));
        const pos = toIndex === null ? dest.length : Math.max(0, Math.min(dest.length, toIndex));
        dest.splice(pos, 0, { ...moving, stage: toStage });
        const orderMap = new Map(dest.map((item, idx) => [item.id, idx]));
        return {
          ...prev,
          contacts: prev.contacts.map((c) =>
            c.id === entityId
              ? { ...c, stage: toStage, sort_order: pos }
              : orderMap.has(c.id)
                ? { ...c, sort_order: orderMap.get(c.id) }
                : c
          ),
        };
      });
    } else {
      setData((prev) => {
        if (!prev) return prev;
        const moving = prev.orders.find((o) => o.id === entityId);
        if (!moving) return prev;
        const dest = sortOrders(prev.orders.filter((o) => o.op_stage === toStage && o.id !== entityId));
        const pos = toIndex === null ? dest.length : Math.max(0, Math.min(dest.length, toIndex));
        dest.splice(pos, 0, { ...moving, op_stage: toStage });
        const orderMap = new Map(dest.map((item, idx) => [item.id, idx]));
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === entityId
              ? { ...o, op_stage: toStage, sort_order: pos }
              : orderMap.has(o.id)
                ? { ...o, sort_order: orderMap.get(o.id) }
                : o
          ),
        };
      });
    }

    try {
      const res = await fetch('/api/kanban/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ board, entityId, toStage, toIndex }),
      });
      const out = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
      if (!res.ok || !out.ok) {
        throw new Error(out.error || 'تعذّر نقل السجل.');
      }
      await reloadBootstrap();
      emitZapFlowSync(['kanban', 'finance', 'customers', 'dashboard']);
      if (historyOpen) await loadHistory();

      if (out.paymentNotice) {
        toast(out.paymentNotice);
      } else {
        const stages = board === 'commercial' ? commercialStages : operationalStages;
        const label = stages.find((s) => s.id === toStage)?.label || (toStage === 'cancelado' ? 'الملغاة' : toStage);
        toast(board === 'commercial' ? `تم نقل العميل المحتمل إلى ${label}` : `تم نقل الطلب إلى ${label}`);
      }
    } catch (err: any) {
      // Reversão visual completa em erro!
      setData((prev) => (prev ? { ...prev, contacts: snapshotContacts, orders: snapshotOrders } : prev));
      toast(`تعذّر النقل: ${err?.message || 'فشل في الاتصال'} — أُعيد الموضع.`);
    } finally {
      setBusyId(null);
    }
  };

  const saveStagesList = async (kind: 'commercial' | 'operational', nextList: { id: string; label: string }[], msg: string) => {
    try {
      const r = await fetch('/api/settings/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, stages: nextList }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) {
        toast(out.error || 'تعذّر حفظ المراحل.');
        return;
      }
      await reloadBootstrap();
      emitZapFlowSync(['kanban']);
      toast(msg);
    } catch {
      toast('تعذّر حفظ المراحل.');
    }
  };

  const getStageIcon = (id: string) => {
    if (id === 'novo') return Inbox;
    if (id === 'qualificacao') return Search;
    if (id === 'proposta') return FileText;
    if (id === 'reuniao') return Calendar;
    if (id === 'fechado') return CheckCircle2;
    return Layers;
  };

  const getLeadVisual = (c: Contact) => {
    const text = `${(c.dossier?.tags || []).join(' ')} ${c.dossier?.pain || ''} ${c.niche || ''}`.toLowerCase();
    if (/restaurante|card[aá]pio|delivery/.test(text)) return { Icon: UtensilsCrossed, label: 'المطاعم', tone: 'warm' };
    if (/academia|suplemento|pilates|fitness/.test(text)) return { Icon: Dumbbell, label: 'اللياقة', tone: 'blue' };
    if (/im[oó]v|imobili/.test(text)) return { Icon: Building2, label: 'العقارات', tone: 'slate' };
    if (/cl[ií]nica|odonto|est[eé]tica/.test(text)) return { Icon: Stethoscope, label: 'الصحة', tone: 'teal' };
    if (/barbearia|sal[aã]o/.test(text)) return { Icon: Scissors, label: 'الحلاقة', tone: 'warm' };
    if (/pet|banho|tosa/.test(text)) return { Icon: PawPrint, label: 'رعاية الحيوانات', tone: 'violet' };
    if (/roupa|loja|e-commerce|cat[aá]logo/.test(text)) return { Icon: ShoppingBag, label: 'التجزئة', tone: 'blue' };
    if (/site|landing/.test(text)) return { Icon: Globe, label: 'الرقمي', tone: 'slate' };
    return { Icon: Briefcase, label: 'الخدمات', tone: 'slate' };
  };

  const finBadgeLabel = (status?: string) => {
    if (status === 'paid') return { text: 'مدفوع', tone: 'ok' };
    if (status === 'partial') return { text: 'جزئي', tone: 'warn' };
    if (status === 'overdue') return { text: 'متأخر', tone: 'alerta' };
    if (status === 'pending') return { text: 'مستحق للتحصيل', tone: 'warn' };
    if (status === 'canceled') return { text: 'ملغى', tone: 'muted' };
    return null;
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredContacts = useMemo(
    () =>
      data.contacts.filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.phone || '').includes(q) ||
          (c.dossier?.pain || '').toLowerCase().includes(q)
        );
      }),
    [data.contacts, q]
  );

  const filteredOrders = useMemo(
    () =>
      data.orders.filter((o) => {
        if (!showCanceledOrders && o.op_stage === 'cancelado') return false;
        if (!q) return true;
        return (
          o.customer_name.toLowerCase().includes(q) ||
          o.item_name.toLowerCase().includes(q) ||
          (o.notes || '').toLowerCase().includes(q)
        );
      }),
    [data.orders, q, showCanceledOrders]
  );

  const populatedCommercialStages = commercialStages.filter((s) => data.contacts.some((c) => c.stage === s.id)).length;

  return (
    <div className="miolo" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* KPIs 100% reais sincronizados com a fonte unificada e Financeiro 3.0 */}
      <div className="bento-grid-4">
        <article className="bento-card bento-dark-accent">
          <div className="bento-head">
            <div>
              <div className="bento-title">تفاوضات نشطة</div>
              <div className="bento-sub">
                {closedCount} مغلقة · {data.contacts.length} الإجمالي
              </div>
            </div>
            <button className="bento-arrow" type="button" onClick={openInbox} aria-label="فتح المحادثات">
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="bento-big">{negotiationCount}</div>
          <div className="bento-meta-row">
            <div>
              <span className="bento-meta-k">معدل الإغلاق</span>
              <span className="bento-meta-v mono">{conversionPct !== null ? `${conversionPct}%` : '—'}</span>
            </div>
            <div>
              <span className="bento-meta-k">بانتظار الرد</span>
              <span className="bento-meta-v mono">{um?.conversations.awaitingReplyCount ?? 0}</span>
            </div>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-head">
            <div>
              <div className="bento-title">مسار قيد التفاوض</div>
              <div className="bento-sub">مراحل مفتوحة (باستثناء المغلقة)</div>
            </div>
            <button className="bento-arrow" type="button" onClick={() => setFunnelMode('comercial')} aria-label="عرض مسار المبيعات">
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="bento-big mono">{fmtMoney(negotiationValue)}</div>
          <SegmentBlocks
            filled={Math.min(5, populatedCommercialStages)}
            total={5}
            color="var(--azul-eletrico)"
          />
        </article>

        <article className="bento-card">
          <div className="bento-head">
            <div>
              <div className="bento-title">طلبات قيد التنفيذ</div>
              <div className="bento-sub">التنفيذ التشغيلي</div>
            </div>
            <button className="bento-arrow" type="button" onClick={() => setFunnelMode('operacional')} aria-label="عرض الطلبات">
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="bento-main-row">
            <div className="bento-big">{validOrders.length}</div>
            <RingGauge
              percent={completionPct ?? 0}
              label={completionPct !== null ? `${completionPct}%` : '—'}
              color="var(--azul-eletrico)"
            />
          </div>
          <div className="bento-meta-row">
            <div><span className="bento-meta-k">نشطة</span><span className="bento-meta-v">{activeOrdersCount}</span></div>
            <div><span className="bento-meta-k">المكتملة</span><span className="bento-meta-v">{completedOrdersCount}</span></div>
          </div>
        </article>

        <article className="bento-card bento-dark-accent">
          <div className="bento-head">
            <div>
              <div className="bento-title">النتيجة الإدارية (30 يوماً)</div>
              <div className="bento-sub">رصيد الصندوق: {fmtMoney(finBalance)}</div>
            </div>
            <button className="bento-arrow" type="button" onClick={openFinance} aria-label="فتح المالية">
              <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="bento-big mono">{fmtMoney(finResult)}</div>
          <EnergyBar
            percent={finMarginPct !== null ? Math.max(0, Math.min(100, Math.round(finMarginPct))) : 0}
            color="var(--lima)"
          />
        </article>
      </div>

      {/* Barra de controle do Kanban */}
      <div className="kb-toolbar">
        <div className="segmentado" role="tablist" aria-label="نوع المسار">
          <button
            type="button"
            role="tab"
            aria-selected={funnelMode === 'comercial'}
            className={funnelMode === 'comercial' ? 'active' : ''}
            onClick={() => setFunnelMode('comercial')}
          >
            تجاري ({data.contacts.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={funnelMode === 'operacional'}
            className={funnelMode === 'operacional' ? 'active' : ''}
            onClick={() => setFunnelMode('operacional')}
          >
            تشغيلي · الطلبات ({validOrders.length})
          </button>
        </div>

        <div className="kb-toolbar-right">
          <label className="kb-search">
            <Search size={14} />
            <input
              type="search"
              placeholder={funnelMode === 'comercial' ? 'Buscar lead...' : 'ابحث عن طلب...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>
          <select
            className="trk-assign-select"
            aria-label="ترتيب الأعمدة"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as any)}
          >
            <option value="manual">ترتيب يدوي</option>
            <option value="value_desc">الأعلى قيمة</option>
            <option value="recent">الأحدث</option>
          </select>
          {funnelMode === 'operacional' && (
            <button
              type="button"
              className={`btn ${showCanceledOrders ? 'btn-acao' : ''}`}
              onClick={() => setShowCanceledOrders((v) => !v)}
            >
              الملغاة ({data.orders.filter((o) => o.op_stage === 'cancelado').length})
            </button>
          )}
          <button
            className="btn"
            type="button"
            onClick={() => {
              setHistoryOpen(true);
              loadHistory();
            }}
          >
            <History size={14} /> السجل
          </button>
          <button className="btn" type="button" onClick={() => setEditingStages((v) => !v)}>
            <Pencil size={14} /> المراحل
          </button>
          <button className="btn btn-acao" type="button" onClick={() => setShowNewOrder((v) => !v)}>
            <Plus size={15} /> تسجيل طلب
          </button>
        </div>
      </div>

      {/* Editor de etapas com reordenação e proteção contra órfãos */}
      {editingStages && (
        <section className="folha" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="folha-titulo">
            <span>تخصيص المراحل ({funnelMode === 'comercial' ? 'مسار الصفقات التجاري' : 'مسار الصفقات التشغيلي'})</span>
            <button className="btn btn-quieto" type="button" onClick={() => setEditingStages(false)}>إغلاق</button>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(funnelMode === 'comercial' ? data.commercialStages : data.operationalStages).map((st, idx, arr) => (
              <div key={st.id} className="kb-stage-chip">
                <input
                  className="input"
                  style={{ width: 150 }}
                  defaultValue={st.label}
                  onBlur={async (e) => {
                    const label = e.target.value.trim();
                    if (!label || label === st.label) return;
                    const list = [...arr];
                    list[idx] = { ...list[idx], label };
                    await saveStagesList(funnelMode === 'comercial' ? 'commercial' : 'operational', list, 'تم تحديث اسم المرحلة');
                  }}
                />
                {idx > 0 && (
                  <button
                    type="button"
                    className="lead-btn"
                    title="نقل المرحلة لليسار"
                    onClick={() => {
                      const list = [...arr];
                      [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
                      saveStagesList(funnelMode === 'comercial' ? 'commercial' : 'operational', list, 'تم تحديث ترتيب المراحل');
                    }}
                  >
                    <ChevronLeft size={13} />
                  </button>
                )}
                {idx < arr.length - 1 && (
                  <button
                    type="button"
                    className="lead-btn"
                    title="نقل المرحلة لليمين"
                    onClick={() => {
                      const list = [...arr];
                      [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
                      saveStagesList(funnelMode === 'comercial' ? 'commercial' : 'operational', list, 'تم تحديث ترتيب المراحل');
                    }}
                  >
                    <ChevronRight size={13} />
                  </button>
                )}
                {arr.length > 2 && (
                  <button
                    type="button"
                    className="lead-btn"
                    title="إزالة المرحلة (إذا كانت فارغة فقط)"
                    onClick={() => {
                      const list = arr.filter((_, i) => i !== idx);
                      saveStagesList(funnelMode === 'comercial' ? 'commercial' : 'operational', list, 'تم حذف المرحلة');
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, maxWidth: 420 }}>
            <input
              className="input"
              placeholder="مرحلة جديدة (مثال: بانتظار المستندات، في الطريق...)"
              value={newStageLabel}
              onChange={(e) => setNewStageLabel(e.target.value)}
            />
            <button
              className="btn"
              type="button"
              onClick={async () => {
                if (!newStageLabel.trim()) return;
                const base = funnelMode === 'comercial' ? data.commercialStages : data.operationalStages;
                const id = newStageLabel.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_');
                const list = [...base, { id: id || `etapa_${base.length + 1}`, label: newStageLabel.trim() }];
                setNewStageLabel('');
                await saveStagesList(funnelMode === 'comercial' ? 'commercial' : 'operational', list, 'Etapa adicionada');
              }}
            >
              <Plus size={15} /> إضافة
            </button>
          </div>
        </section>
      )}

      {/* Formulário de Novo Pedido com vínculo opcional de cliente */}
      {showNewOrder && (
        <section className="folha kb-new-order">
          <div>
            <label className="rotulo">عميل مسجّل (اختياري)</label>
            <select
              className="select"
              value={ordContactId}
              onChange={(e) => {
                const cid = e.target.value;
                setOrdContactId(cid);
                const found = data.contacts.find((c) => c.id === cid);
                if (found) setOrdCustomer(found.name);
              }}
            >
              <option value="">عميل غير مسجّل</option>
              {data.contacts.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="rotulo">الاسم في الطلب</label>
            <input className="input" placeholder="اسم العميل" value={ordCustomer} onChange={(e) => setOrdCustomer(e.target.value)} />
          </div>
          <div>
            <label className="rotulo">المنتج / العنصر</label>
            <select className="select" value={ordProdId} onChange={(e) => setOrdProdId(e.target.value)}>
              <option value="">اختر عنصراً...</option>
              {data.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({fmtMoney(p.price)} · {p.stock < 0 ? 'Ilimitado' : `Est: ${p.stock}`})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="rotulo">الكمية</label>
            <input className="input mono" type="number" min={1} value={ordQty} onChange={(e) => setOrdQty(e.target.value)} />
          </div>
          <div>
            <label className="rotulo">ملاحظة</label>
            <input className="input" placeholder="المدة أو التسليم أو التفاصيل" value={ordNotes} onChange={(e) => setOrdNotes(e.target.value)} />
          </div>
          <button
            className="btn btn-acao"
            type="button"
            onClick={async () => {
              const r = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  contact_id: ordContactId || null,
                  customer_name: ordCustomer || 'عميل مباشر',
                  product_id: ordProdId || null,
                  quantity: Number(ordQty) || 1,
                  notes: ordNotes,
                }),
              });
              const out = await r.json();
              if (out.ok) {
                setOrdContactId('');
                setOrdCustomer('');
                setOrdNotes('');
                setOrdQty('1');
                setShowNewOrder(false);
                setFunnelMode('operacional');
                await reloadBootstrap();
                emitZapFlowSync(['kanban', 'finance', 'catalog', 'dashboard']);
                if (out.lowStockAlert) {
                  toast(`Estoque baixo: ${out.lowStockAlert.name} (${out.lowStockAlert.stock} وحدة) — سُجّل مستحق في المالية.`);
                } else {
                  toast('أُنشئ الطلب في المسار وسُجّل مستحق في المالية (معلق).');
                }
              } else {
                toast(out.error || 'فشل إنشاء الطلب.');
              }
            }}
          >
            تسجيل الطلب
          </button>
        </section>
      )}

      {/* QUADRO COMERCIAL */}
      {funnelMode === 'comercial' ? (
        <div className="funil-grade">
          {commercialStages.map((st, stageIdx) => {
            const list = sortContacts(filteredContacts.filter((c) => c.stage === st.id));
            const total = list.reduce((sum, c) => sum + (Number(c.deal_value) || 0), 0);
            const share = totalBoardCommercialValue > 0 ? Math.round((total / totalBoardCommercialValue) * 100) : 0;
            const prevStage = commercialStages[stageIdx - 1];
            const nextStage = commercialStages[stageIdx + 1];
            const StageIcon = getStageIcon(st.id);
            const isDropTarget = dragRef.current?.board === 'commercial' && dropTarget?.stageId === st.id;

            return (
              <section
                key={st.id}
                className={`raia raia-editorial cor-${stageIdx % 5} ${isDropTarget ? 'is-drop-target' : ''}`}
                data-stage-id={st.id}
                onDragOver={(e) => {
                  if (dragRef.current?.board !== 'commercial') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropTarget?.stageId !== st.id) {
                    setDropTarget({ stageId: st.id, index: list.length });
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDropTarget((cur) => (cur?.stageId === st.id ? null : cur));
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const payloadRaw = e.dataTransfer.getData(KANBAN_MIME) || e.dataTransfer.getData('text/plain');
                  let id = dragRef.current?.id || '';
                  if (!id && payloadRaw) {
                    try { id = JSON.parse(payloadRaw).id; } catch { id = payloadRaw; }
                  }
                  const targetIdx = dropTarget?.stageId === st.id ? dropTarget.index : list.length;
                  dragRef.current = null;
                  setDraggingId(null);
                  setDropTarget(null);
                  if (id) {
                    moveCard('commercial', id, st.id, targetIdx);
                  }
                }}
              >
                <header className="raia-ed-topo">
                  <div className="raia-ed-linha">
                    <div className="raia-ed-id">
                      <span className="raia-ed-ico" aria-hidden="true">
                        <StageIcon size={14} strokeWidth={2.1} />
                      </span>
                      <span className="raia-ed-nome">{st.label}</span>
                      <span className="raia-ed-qtd">{list.length}</span>
                    </div>
                    <span className="raia-ed-pct">{share}%</span>
                  </div>
                  <div className="raia-ed-total">{fmtMoney(total)}</div>
                  <div className="raia-ed-trilho" aria-hidden="true">
                    <span style={{ width: `${list.length ? Math.max(share, 4) : 0}%` }} />
                  </div>
                </header>

                <div className="raia-itens">
                  {list.length === 0 ? (
                    <div className="raia-vazia">أفلت عميلاً محتملاً هنا</div>
                  ) : (
                    list.map((c, cardIdx) => {
                      const displayName = c.name.replace(/\s*\(Exemplo\)\s*$/i, '');
                      const { Icon: NicheIcon, label: nicheLabel, tone } = getLeadVisual(c);
                      const isHot = (c.dossier?.urgency || '').toLowerCase().includes('alta') || (c.dossier?.tags || []).includes('quente');
                      const fin = byContactFin[c.id];
                      const finTag = finBadgeLabel(fin?.paymentStatus);
                      const isDragging = draggingId === c.id;
                      const showInsertBefore =
                        isDropTarget && dropTarget?.index === cardIdx && draggingId !== c.id;

                      return (
                        <React.Fragment key={c.id}>
                          {showInsertBefore && <div className="kb-drop-line" />}
                          <article
                            draggable={busyId !== c.id}
                            data-entity-id={c.id}
                            onDragStart={(e) => {
                              dragRef.current = { board: 'commercial', id: c.id };
                              setDraggingId(c.id);
                              e.dataTransfer.setData(KANBAN_MIME, JSON.stringify({ board: 'commercial', id: c.id }));
                              e.dataTransfer.setData('text/plain', c.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragOver={(e) => {
                              if (dragRef.current?.board !== 'commercial' || dragRef.current.id === c.id) return;
                              e.preventDefault();
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const before = e.clientY < rect.top + rect.height / 2;
                              const nextIdx = before ? cardIdx : cardIdx + 1;
                              if (dropTarget?.stageId !== st.id || dropTarget.index !== nextIdx) {
                                setDropTarget({ stageId: st.id, index: nextIdx });
                              }
                            }}
                            onDragEnd={() => {
                              dragRef.current = null;
                              setDraggingId(null);
                              setDropTarget(null);
                            }}
                            className={`lead-card ${isDragging ? 'is-dragging' : ''} ${busyId === c.id ? 'is-busy' : ''}`}
                          >
                            <div className="lead-card-head">
                              <span className={`lead-tile tone-${tone}`} aria-hidden="true">
                                <NicheIcon size={16} strokeWidth={1.9} />
                              </span>
                              <div className="lead-ident">
                                <strong title={displayName}>{displayName}</strong>
                                <span>{nicheLabel}</span>
                              </div>
                              <span className="lead-grip" title="اسحب للتحريك أو إعادة الترتيب" aria-hidden="true">
                                <GripVertical size={14} />
                              </span>
                            </div>

                            <p className="lead-desc">{c.dossier?.pain || 'لا احتياج مسجّل بعد.'}</p>

                            <div className="kb-card-meta">
                              {finTag ? (
                                <button type="button" className={`fin-status-dot tone-${finTag.tone} kb-fin-pill`} onClick={openFinance}>
                                  {finTag.text}
                                </button>
                              ) : st.id === 'fechado' ? (
                                <button
                                  type="button"
                                  className="kb-fin-pill-link"
                                  onClick={() => {
                                    setOrdContactId(c.id);
                                    setOrdCustomer(c.name);
                                    setShowNewOrder(true);
                                  }}
                                >
                                  <Wallet size={11} /> بدون طلب · إنشاء
                                </button>
                              ) : null}
                            </div>

                            <div className="lead-foot">
                              <div className="lead-metrica">
                                <span className="lead-valor">{fmtMoney(c.deal_value || 0)}</span>
                                {isHot && (
                                  <span className="lead-prio" title="أولوية عالية">
                                    <Flame size={11} /> عالية
                                  </span>
                                )}
                              </div>
                              <div className="lead-acoes">
                                {sortMode === 'manual' && cardIdx > 0 && (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title="أعلى في العمود"
                                    aria-label={`Subir ${displayName}`}
                                    onClick={() => moveCard('commercial', c.id, st.id, cardIdx - 1)}
                                  >
                                    <ArrowUp size={12} />
                                  </button>
                                )}
                                {sortMode === 'manual' && cardIdx < list.length - 1 && (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title="أسفل في العمود"
                                    aria-label={`Descer ${displayName}`}
                                    onClick={() => moveCard('commercial', c.id, st.id, cardIdx + 1)}
                                  >
                                    <ArrowDown size={12} />
                                  </button>
                                )}
                                {prevStage && (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title={`رجوع إلى ${prevStage.label}`}
                                    aria-label={`Voltar ${displayName} إلى ${prevStage.label}`}
                                    onClick={() => moveCard('commercial', c.id, prevStage.id)}
                                  >
                                    <ChevronLeft size={14} />
                                  </button>
                                )}
                                <button
                                  className="lead-btn"
                                  type="button"
                                  title="فتح المحادثة"
                                  aria-label={`فتح محادثة مع ${displayName}`}
                                  onClick={() => openChat(c.id)}
                                >
                                  <MessageSquare size={13} />
                                </button>
                                {nextStage && (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title={`الانتقال إلى ${nextStage.label}`}
                                    aria-label={`الانتقال ${displayName} إلى ${nextStage.label}`}
                                    onClick={() => moveCard('commercial', c.id, nextStage.id)}
                                  >
                                    <ChevronRight size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        </React.Fragment>
                      );
                    })
                  )}
                  {isDropTarget && <div className="raia-drop-hint">أفلت في {st.label}</div>}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        /* QUADRO OPERACIONAL (PEDIDOS) */
        <div className="funil-op-grade">
          {operationalStages.map((st, stageIdx) => {
            const list = sortOrders(filteredOrders.filter((o) => o.op_stage === st.id));
            const total = list.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
            const share = totalBoardOperationalValue > 0 && st.id !== 'cancelado' ? Math.round((total / totalBoardOperationalValue) * 100) : 0;
            const prevOpStage = stageIdx > 0 && operationalStages[stageIdx - 1]?.id !== 'cancelado' ? operationalStages[stageIdx - 1] : null;
            const nextOpStage = operationalStages[stageIdx + 1]?.id !== 'cancelado' ? operationalStages[stageIdx + 1] : null;
            const OpIcon = st.id === 'cancelado' ? XCircle : stageIdx === 0 ? Clock : stageIdx === 1 ? Wrench : stageIdx === 2 ? Truck : CheckCircle2;
            const isDropTarget = dragRef.current?.board === 'operational' && dropTarget?.stageId === st.id;

            return (
              <section
                key={st.id}
                className={`raia raia-editorial cor-${stageIdx % 5} ${isDropTarget ? 'is-drop-target' : ''}`}
                data-stage-id={st.id}
                onDragOver={(e) => {
                  if (dragRef.current?.board !== 'operational') return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropTarget?.stageId !== st.id) {
                    setDropTarget({ stageId: st.id, index: list.length });
                  }
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDropTarget((cur) => (cur?.stageId === st.id ? null : cur));
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const payloadRaw = e.dataTransfer.getData(KANBAN_MIME) || e.dataTransfer.getData('text/plain');
                  let id = dragRef.current?.id || '';
                  if (!id && payloadRaw) {
                    try { id = JSON.parse(payloadRaw).id; } catch { id = payloadRaw; }
                  }
                  const targetIdx = dropTarget?.stageId === st.id ? dropTarget.index : list.length;
                  dragRef.current = null;
                  setDraggingId(null);
                  setDropTarget(null);
                  if (id) {
                    moveCard('operational', id, st.id, targetIdx);
                  }
                }}
              >
                <header className="raia-ed-topo">
                  <div className="raia-ed-linha">
                    <div className="raia-ed-id">
                      <span className="raia-ed-ico" aria-hidden="true">
                        <OpIcon size={14} strokeWidth={2.1} />
                      </span>
                      <span className="raia-ed-nome">{st.label}</span>
                      <span className="raia-ed-qtd">{list.length}</span>
                    </div>
                    <span className="raia-ed-pct">{share}%</span>
                  </div>
                  <div className="raia-ed-total">{fmtMoney(total)}</div>
                  <div className="raia-ed-trilho" aria-hidden="true">
                    <span style={{ width: `${list.length ? Math.max(share, 4) : 0}%` }} />
                  </div>
                </header>

                <div className="raia-itens">
                  {list.length === 0 ? (
                    <div className="raia-vazia">أفلت طلباً هنا</div>
                  ) : (
                    list.map((o, cardIdx) => {
                      const fin = byOrderFin[o.id];
                      const finTag = finBadgeLabel(fin?.status);
                      const isDragging = draggingId === o.id;
                      const showInsertBefore = isDropTarget && dropTarget?.index === cardIdx && draggingId !== o.id;

                      return (
                        <React.Fragment key={o.id}>
                          {showInsertBefore && <div className="kb-drop-line" />}
                          <article
                            draggable={busyId !== o.id}
                            data-entity-id={o.id}
                            onDragStart={(e) => {
                              dragRef.current = { board: 'operational', id: o.id };
                              setDraggingId(o.id);
                              e.dataTransfer.setData(KANBAN_MIME, JSON.stringify({ board: 'operational', id: o.id }));
                              e.dataTransfer.setData('text/plain', o.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragOver={(e) => {
                              if (dragRef.current?.board !== 'operational' || dragRef.current.id === o.id) return;
                              e.preventDefault();
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              const before = e.clientY < rect.top + rect.height / 2;
                              const nextIdx = before ? cardIdx : cardIdx + 1;
                              if (dropTarget?.stageId !== st.id || dropTarget.index !== nextIdx) {
                                setDropTarget({ stageId: st.id, index: nextIdx });
                              }
                            }}
                            onDragEnd={() => {
                              dragRef.current = null;
                              setDraggingId(null);
                              setDropTarget(null);
                            }}
                            className={`lead-card ${isDragging ? 'is-dragging' : ''} ${busyId === o.id ? 'is-busy' : ''}`}
                          >
                            <div className="lead-card-head">
                              <span className="lead-tile tone-slate" aria-hidden="true">
                                <Package size={16} strokeWidth={1.9} />
                              </span>
                              <div className="lead-ident">
                                <strong title={o.customer_name}>{o.customer_name}</strong>
                                <span>{o.quantity}× {o.item_name}</span>
                              </div>
                              <span className="lead-grip" aria-hidden="true">
                                <GripVertical size={14} />
                              </span>
                            </div>

                            {o.notes && <p className="lead-desc">{o.notes}</p>}

                            {finTag && (
                              <div className="kb-card-meta">
                                <button type="button" className={`fin-status-dot tone-${finTag.tone} kb-fin-pill`} onClick={openFinance}>
                                  المالية: {finTag.text}
                                </button>
                              </div>
                            )}

                            <div className="lead-foot">
                              <span className="lead-valor">{fmtMoney(o.total_amount || 0)}</span>
                              <div className="lead-acoes">
                                {prevOpStage && st.id !== 'cancelado' && (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title={`رجوع إلى ${prevOpStage.label}`}
                                    onClick={() => moveCard('operational', o.id, prevOpStage.id)}
                                  >
                                    <ChevronLeft size={14} />
                                  </button>
                                )}
                                {nextOpStage && st.id !== 'cancelado' && (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title={`الانتقال إلى ${nextOpStage.label}`}
                                    onClick={() => moveCard('operational', o.id, nextOpStage.id)}
                                  >
                                    <ChevronRight size={14} />
                                  </button>
                                )}
                                {st.id !== 'cancelado' ? (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title="إلغاء الطلب (يلغي المستحق المفتوح ويعيد المخزون)"
                                    onClick={() => moveCard('operational', o.id, 'cancelado')}
                                  >
                                    <XCircle size={13} />
                                  </button>
                                ) : (
                                  <button
                                    className="lead-btn"
                                    type="button"
                                    title="إعادة فتح الطلب كمستلم"
                                    onClick={() => moveCard('operational', o.id, 'recebido')}
                                  >
                                    <ChevronLeft size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        </React.Fragment>
                      );
                    })
                  )}
                  {isDropTarget && <div className="raia-drop-hint">أفلت في {st.label}</div>}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Drawer de Histórico de Movimentações do Kanban */}
      {historyOpen && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="سجل كانبان" onClick={() => setHistoryOpen(false)}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">تدقيق المسار</span>
                <h3>سجل الحركات</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setHistoryOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <div className="proposal-fields">
              {historyLoading ? (
                <p className="cli-d-muted">جارٍ تحميل السجل...</p>
              ) : historyItems.length === 0 ? (
                <p className="cli-d-muted">لا حركات مسجّلة في هذه اللوحة بعد.</p>
              ) : (
                <div className="trk-flat-list">
                  {historyItems.map((h) => (
                    <div key={h.id} className="trk-flat-item" style={{ alignItems: 'flex-start' }}>
                      <div className="trk-flat-main">
                        <strong>{h.entity_name}</strong>
                        <span>
                          {h.from_stage ? `${h.from_stage} → ${h.to_stage}` : `أُنشئ في ${h.to_stage}`} · {h.actor}
                        </span>
                        {h.note && <span style={{ color: 'var(--tinta-2)' }}>{h.note}</span>}
                      </div>
                      <span className="mono" style={{ fontSize: 11.5, color: 'var(--tinta-3)', whiteSpace: 'nowrap' }}>
                        {fmtDateTime(h.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </aside>
      )}
    </div>
  );
}
