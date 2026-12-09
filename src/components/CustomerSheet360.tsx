import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Brain,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  ExternalLink,
  FileText,
  Flame,
  Globe,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Printer,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  UserRound,
  Wallet,
} from 'lucide-react';
import type { BootstrapData, Contact, MeetingItem, OrderItem, ProposalItem } from '../types';
import { A4_LAYOUT_THEMES, type A4ThemeId } from '../lib/a4-layout-themes';
import {
  cleanClientText,
  openClient360PrintWindow,
  type Client360Message,
  type Client360Payload,
} from '../lib/client-dossier-pdf';
import { CHANNELS, ChannelId, ChannelMark, brl, cleanName, fmtPhone, initials, relTime } from './origin';

type SheetTab = 'mapa' | 'dados' | 'negocios' | 'interacoes';

type Props = {
  contact: Contact;
  orders: OrderItem[];
  revenue: number;
  ticket: number;
  status: 'lead' | 'cliente' | 'recorrente' | 'risco';
  statusLabel: string;
  statusTone: string;
  channel: ChannelId;
  data: BootstrapData;
  onBack: () => void;
  reload: () => Promise<void> | void;
  toast: (m: string) => void;
  openChat: (id: string) => void;
  newOrderFor: (name: string) => void;
  openProposals?: () => void;
};

const STAGE_OPTIONS = [
  { id: 'novo', label: 'جديد' },
  { id: 'qualificacao', label: 'قيد المراجعة' },
  { id: 'proposta', label: 'عرض سعر' },
  { id: 'reuniao', label: 'اجتماع' },
  { id: 'fechado', label: 'مغلق' },
  { id: 'perdido', label: 'مفقود' },
];

const TEMP_OPTIONS = [
  { id: 'frio', label: 'بارد' },
  { id: 'morno', label: 'دافئ' },
  { id: 'quente', label: 'ساخن' },
  { id: 'vip', label: 'VIP' },
];

const MANUAL_ORIGINS = [
  { label: 'ترشيح', source: 'indicacao', medium: 'referral' },
  { label: 'Instagram', source: 'instagram', medium: 'social' },
  { label: 'Google', source: 'google', medium: 'organic' },
  { label: 'الموقع', source: 'site', medium: 'site' },
  { label: 'متجر فعلي', source: 'loja-fisica', medium: 'offline' },
];

const DOC_TYPE_LABEL: Record<string, string> = {
  proposta: 'عرض سعر',
  contrato: 'العقد',
  aviso: 'تنبيه',
};

const PROP_STATUS_LABEL: Record<string, string> = {
  draft: 'مسودة',
  sent: 'Enviado',
  accepted: 'مقبول',
  rejected: 'مرفوض',
};

export function CustomerSheet360({
  contact,
  orders: propOrders,
  revenue,
  ticket,
  status,
  statusLabel,
  statusTone,
  channel,
  data,
  onBack,
  reload,
  toast,
  openChat,
  newOrderFor,
  openProposals,
}: Props) {
  const [tab, setTab] = useState<SheetTab>('mapa');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [newTask, setNewTask] = useState('');

  // Live 360° detail fetched from SQLite
  const [liveContact, setLiveContact] = useState<Contact>(contact);
  const [liveOrders, setLiveOrders] = useState<OrderItem[]>(propOrders);
  const [proposals, setProposals] = useState<ProposalItem[]>(() =>
    (data.proposals || []).filter((p) => p.contact_id === contact.id)
  );
  const [meetings, setMeetings] = useState<MeetingItem[]>(() =>
    (data.meetings || []).filter((m) => m.contact_id === contact.id)
  );
  const [messages, setMessages] = useState<Client360Message[]>([]);
  const [recommendedProduct, setRecommendedProduct] = useState<Client360Payload['recommendedProduct']>(null);
  const [systemConfig, setSystemConfig] = useState<Client360Payload['systemConfig']>({});

  const load360 = useCallback(async () => {
    try {
      const r = await fetch(`/api/customers/${contact.id}/360`);
      const out = await r.json();
      if (out.ok && out.contact) {
        setLiveContact(out.contact);
        setLiveOrders(out.orders || []);
        setProposals(out.proposals || []);
        setMeetings(out.meetings || []);
        setMessages(out.messages || []);
        setRecommendedProduct(out.recommendedProduct || null);
        setSystemConfig(out.systemConfig || {});
      }
    } catch {
      // keep bootstrap fallback
    }
  }, [contact.id]);

  useEffect(() => {
    setLiveContact(contact);
    setLiveOrders(propOrders);
    load360();
  }, [contact.id, load360]);

  const c = liveContact;
  const d = (c.dossier || {}) as Record<string, any>;
  const checklist: { text: string; done?: boolean }[] = Array.isArray(d.checklist) ? d.checklist : [];
  const tags: string[] = Array.isArray(d.tags) ? d.tags : [];

  const [form, setForm] = useState({
    name: c.name || '',
    company: d.company || '',
    phone: c.phone || '',
    email: c.email || '',
    doc: c.doc || '',
    role: d.role || '',
    decisionMaker: d.decisionMaker || '',
    city: c.city || '',
    state: d.state || '',
    address: d.address || '',
    cep: d.cep || '',
    niche: c.niche || '',
    segment: d.segment || '',
    cnae: d.cnae || '',
    website: d.website || '',
    instagram: d.instagram || '',
    stage: c.stage || 'novo',
    deal_value: String(c.deal_value || 0),
    temperature: d.temperature || 'morno',
    budget: d.budget || '',
    paymentPref: d.paymentPref || '',
    origin_source: c.origin_source || '',
    origin_medium: c.origin_medium || '',
    origin_campaign: c.origin_campaign || '',
    pain: d.pain || '',
    summary: d.summary || '',
    objections: d.objections || '',
    nextStep: d.nextStep || '',
    tags: tags.join(', '),
    notes: cleanClientText(c.notes),
  });

  useEffect(() => {
    const curD = (c.dossier || {}) as Record<string, any>;
    setForm({
      name: c.name || '',
      company: curD.company || '',
      phone: c.phone || '',
      email: c.email || '',
      doc: c.doc || '',
      role: curD.role || '',
      decisionMaker: curD.decisionMaker || '',
      city: c.city || '',
      state: curD.state || '',
      address: curD.address || '',
      cep: curD.cep || '',
      niche: c.niche || '',
      segment: curD.segment || '',
      cnae: curD.cnae || '',
      website: curD.website || '',
      instagram: curD.instagram || '',
      stage: c.stage || 'novo',
      deal_value: String(c.deal_value || 0),
      temperature: curD.temperature || 'morno',
      budget: curD.budget || '',
      paymentPref: curD.paymentPref || '',
      origin_source: c.origin_source || '',
      origin_medium: c.origin_medium || '',
      origin_campaign: c.origin_campaign || '',
      pain: curD.pain || '',
      summary: curD.summary || '',
      objections: curD.objections || '',
      nextStep: curD.nextStep || '',
      tags: (Array.isArray(curD.tags) ? curD.tags : []).join(', '),
      notes: cleanClientText(c.notes),
    });
  }, [c]);

  const patchCustomer = async (body: Record<string, unknown>, msg: string) => {
    setSaving(true);
    try {
      const r = await fetch(`/api/customers/${c.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const out = await r.json();
      if (!r.ok) {
        toast(out.error || 'تعذّر الحفظ.');
        return false;
      }
      setLiveContact(out);
      toast(msg);
      await reload();
      return true;
    } finally {
      setSaving(false);
    }
  };

  const pipelineVal = useMemo(
    () => proposals.filter((p) => ['draft', 'sent'].includes(p.status)).reduce((s, p) => s + Number(p.amount || 0), 0),
    [proposals]
  );

  const timeline = useMemo(() => {
    const items: { at: string; label: string; sub?: string }[] = [];
    if (c.origin_at) {
      items.push({ at: c.origin_at, label: `Origem: ${CHANNELS[channel].label}`, sub: c.origin_campaign || c.origin_ref || '' });
    }
    items.push({ at: c.created_at, label: 'دخل قاعدة CRM', sub: c.niche ? `Nicho: ${c.niche}` : '' });
    for (const o of liveOrders) {
      items.push({ at: o.created_at, label: `الطلب · ${o.item_name}`, sub: `${o.quantity}× · ${brl(o.total_amount)}` });
    }
    for (const p of proposals) {
      items.push({
        at: p.created_at,
        label: `${DOC_TYPE_LABEL[p.doc_type || 'proposta'] || 'Documento'} · ${p.title}`,
        sub: `${PROP_STATUS_LABEL[p.status] || p.status}${p.amount ? ` · ${brl(p.amount)}` : ''}`,
      });
    }
    for (const m of meetings) {
      items.push({ at: m.scheduled_at, label: `الاجتماع · ${m.title}`, sub: m.status || 'agendada' });
    }
    if (c.last_message_at) {
      items.push({
        at: c.last_message_at,
        label: 'آخر محادثة في WhatsApp',
        sub: `Etapa atual: ${STAGE_OPTIONS.find((s) => s.id === c.stage)?.label || c.stage}`,
      });
    }
    return items.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }, [c, channel, liveOrders, proposals, meetings]);

  const handlePrintDossier = (themeId: A4ThemeId = 'executivo') => {
    setPrintMenuOpen(false);
    const payload: Client360Payload = {
      contact: c,
      orders: liveOrders,
      proposals,
      meetings,
      messages,
      recommendedProduct,
      systemConfig,
      revenue,
      ticket,
      statusLabel,
      channelLabel: CHANNELS[channel].label,
      timeline,
    };
    const ok = openClient360PrintWindow(payload, themeId);
    if (!ok) toast('اسمح بالنوافذ المنبثقة لفتح طباعة الملف A4.');
  };

  const addChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newTask.trim();
    if (!text) return;
    const next = [...checklist, { text, done: false }];
    setNewTask('');
    await patchCustomer({ checklist: next }, 'تمت إضافة إجراء إلى العميل.');
  };

  const toggleChecklistItem = async (idx: number) => {
    const next = checklist.map((it, i) => (i === idx ? { ...it, done: !it.done } : it));
    await patchCustomer({ checklist: next }, 'Checklist atualizado.');
  };

  const removeChecklistItem = async (idx: number) => {
    const next = checklist.filter((_, i) => i !== idx);
    await patchCustomer({ checklist: next }, 'Item removido.');
  };

  return (
    <div className="miolo cli360">
      {/* Cabeçalho organizado em 2 níveis (Desktop + Mobile) */}
      <header className="cli360-header">
        <div className="cli360-header-top">
          <button type="button" className="cli360-back-btn" onClick={onBack}>
            <ArrowLeft size={15} /> رجوع إلى العملاء
          </button>

          <div className="cli360-status-controls">
            <span className={`cli-status tom-${statusTone}`}><i />{statusLabel}</span>
            <select
              className="cli360-pill-select"
              aria-label="المرحلة في المسار"
              value={c.stage || 'novo'}
              disabled={saving}
              onChange={(e) => patchCustomer({ stage: e.target.value }, 'Etapa atualizada.')}
            >
              {STAGE_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>المرحلة: {s.label}</option>
              ))}
            </select>
            <select
              className="cli360-pill-select"
              aria-label="حرارة العميل المحتمل"
              value={d.temperature || 'morno'}
              disabled={saving}
              onChange={(e) => patchCustomer({ temperature: e.target.value }, 'Temperatura atualizada.')}
            >
              {TEMP_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>الحرارة: {t.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="cli360-header-main">
          <div className="cli360-identity">
            <span className={`trk-avatar xl st-${status}`}>{initials(c.name)}</span>
            <div className="cli360-title">
              <h2>{cleanName(c.name)}</h2>
              <p>
                <span className="mono">{fmtPhone(c.phone)}</span>
                {c.email && <span> · {c.email}</span>}
                {c.city && <span> · {c.city}{d.state ? `/${d.state}` : ''}</span>}
                {c.doc && <span className="mono"> · {c.doc}</span>}
              </p>
            </div>
          </div>

          <div className="cli360-actions">
            <div className="cli360-print-wrap">
              <button
                type="button"
                className="btn"
                aria-expanded={printMenuOpen}
                onClick={() => setPrintMenuOpen((v) => !v)}
              >
                <Printer size={14} /> طباعة PDF
              </button>
              {printMenuOpen && (
                <div className="cli360-print-menu" role="menu">
                  <div className="cli360-print-menu-head">اختر مظهر الملف A4</div>
                  {A4_LAYOUT_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="menuitem"
                      className="cli360-print-opt"
                      onClick={() => handlePrintDossier(t.id)}
                    >
                      <span
                        className="cli360-print-swatch"
                        style={{ background: t.swatchHeader, borderBottomColor: t.swatchAccent }}
                      />
                      <div>
                        <strong>{t.name}</strong>
                        <span>{t.tagline}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button type="button" className="btn" onClick={() => newOrderFor(c.name)}>
              <ShoppingBag size={14} /> طلب جديد
            </button>
            {openProposals && (
              <button type="button" className="btn" onClick={openProposals}>
                <FileText size={14} /> عرض A4
              </button>
            )}
            <button type="button" className="btn btn-acao" onClick={() => openChat(c.id)}>
              <MessageSquare size={14} /> المحادثة
            </button>
          </div>
        </div>
      </header>

      {/* Sub-abas limpas da folha 360° */}
      <div className="cli360-nav">
        <div className="segmentado" role="tablist" aria-label="عروض العميل">
          <button type="button" role="tab" aria-selected={tab === 'mapa'} className={tab === 'mapa' ? 'active' : ''} onClick={() => setTab('mapa')}>
            <Brain size={14} /> الخريطة الذهنية 360°
          </button>
          <button type="button" role="tab" aria-selected={tab === 'dados'} className={tab === 'dados' ? 'active' : ''} onClick={() => setTab('dados')}>
            <UserRound size={14} /> الملف الكامل
          </button>
          <button type="button" role="tab" aria-selected={tab === 'negocios'} className={tab === 'negocios' ? 'active' : ''} onClick={() => setTab('negocios')}>
            <FileText size={14} /> الطلبات والمستندات ({liveOrders.length + proposals.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === 'interacoes'} className={tab === 'interacoes' ? 'active' : ''} onClick={() => setTab('interacoes')}>
            <MessageSquare size={14} /> المحادثات والمواعيد ({messages.length + meetings.length})
          </button>
        </div>
        <div className="cli360-tags-inline">
          {tags.slice(0, 6).map((t) => (
            <span key={t} className="cli-tag">#{t}</span>
          ))}
          <a className="btn btn-quieto" href={`https://wa.me/${c.phone}`} target="_blank" rel="noreferrer">
            <Phone size={13} /> WhatsApp Web <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* === ABA 1: MAPA MENTAL & VISÃO 360° === */}
      {tab === 'mapa' && (
        <>
          <div className="bento-grid-4">
            <div className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">إجمالي الإنفاق (LTV)</div>
                  <div className="bento-sub">الإيرادات المحققة</div>
                </div>
                <span className="trk-kpi-ico"><Wallet size={16} /></span>
              </div>
              <div className="bento-big">{revenue > 0 ? brl(revenue) : 'ج.س 0,00'}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">متوسط قيمة الطلب</span>
                <span className="bento-meta-v mono">{ticket > 0 ? brl(ticket) : '—'}</span>
              </div>
            </div>

            <div className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">المسار / الصفقة</div>
                  <div className="bento-sub">العروض والقيمة المحتملة</div>
                </div>
                <span className="trk-kpi-ico"><Flame size={16} /></span>
              </div>
              <div className="bento-big">{brl(pipelineVal || Number(c.deal_value || 0))}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">العروض / العقود</span>
                <span className="bento-meta-v mono">{proposals.length} مستندات</span>
              </div>
            </div>

            <div className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">الطلبات والاجتماعات</div>
                  <div className="bento-sub">السجل التشغيلي</div>
                </div>
                <span className="trk-kpi-ico"><ShoppingBag size={16} /></span>
              </div>
              <div className="bento-big">{liveOrders.length} <span className="proposal-big-unit">طلبات</span></div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">الاجتماعات المجدولة</span>
                <span className="bento-meta-v mono">{meetings.length}</span>
              </div>
            </div>

            <div className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">العلاقة</div>
                  <div className="bento-sub">في القاعدة {relTime(c.created_at)}</div>
                </div>
                <span className="trk-kpi-ico"><MessageSquare size={16} /></span>
              </div>
              <div className="bento-big">{messages.length} <span className="proposal-big-unit">رسائل</span></div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">آخر تفاعل</span>
                <span className="bento-meta-v">{relTime(c.last_message_at || c.created_at)}</span>
              </div>
            </div>
          </div>

          {/* MAPA MENTAL VISUAL DO CLIENTE (HUB CENTRAL + 6 RAMOS) */}
          <section className="cli360-mindmap-card">
            <div className="cli360-section-head">
              <div>
                <h3>الخريطة الذهنية للعميل</h3>
                <p>رؤية كاملة لكل محاور العميل في صفحة واحدة. انقر على أي فرع للتعمق أو التعديل.</p>
              </div>
              <button type="button" className="btn" onClick={() => { setTab('dados'); setEditing(true); }}>
                <Pencil size={13} /> تعديل الملف
              </button>
            </div>

            <div className="cli360-mindmap">
              {/* Coluna esquerda: 3 ramos */}
              <div className="mm-col">
                <button type="button" className="mm-node" onClick={() => setTab('dados')}>
                  <div className="mm-node-head"><Building2 size={15} /> <strong>1. الملف والبيانات الرسمية</strong></div>
                  <ul>
                    <li><span>المستند:</span> <b className="mono">{c.doc || 'غير مذكور'}</b></li>
                    <li><span>الموقع:</span> <b>{c.city ? `${c.city}${d.state ? `/${d.state}` : ''}` : 'غير مذكور'}</b></li>
                    <li><span>البريد الإلكتروني:</span> <b>{c.email || 'غير مذكور'}</b></li>
                    <li><span>المجال / النشاط:</span> <b>{cleanClientText(d.cnae || d.segment || c.niche) || 'عام'}</b></li>
                  </ul>
                </button>

                <button type="button" className="mm-node" onClick={() => setTab('dados')}>
                  <div className="mm-node-head"><Compass size={15} /> <strong>2. المصدر والتتبع</strong></div>
                  <ul>
                    <li><span>القناة:</span> <b>{CHANNELS[channel].label}</b></li>
                    <li><span>المصدر:</span> <b className="mono">{c.origin_source || 'direto'}</b></li>
                    <li><span>الوسيط:</span> <b className="mono">{c.origin_medium || '—'}</b></li>
                    <li><span>الحملة:</span> <b>{c.origin_campaign || c.origin_ref || 'بدون حملة'}</b></li>
                  </ul>
                </button>

                <button type="button" className="mm-node" onClick={() => { setTab('dados'); setEditing(true); }}>
                  <div className="mm-node-head"><Sparkles size={15} /> <strong>3. ملف الذكاء الاصطناعي والاحتياجات</strong></div>
                  <ul>
                    <li><span>الاحتياج:</span> <b>{cleanClientText(d.pain) || 'Mapear dor principal'}</b></li>
                    <li><span>الاعتراض:</span> <b>{cleanClientText(d.objections) || 'Nenhuma registrada'}</b></li>
                    <li><span>الخطوة التالية:</span> <b>{cleanClientText(d.nextStep) || 'تحديد التواصل التالي'}</b></li>
                    <li><span>المنتج الأنسب:</span> <b>{recommendedProduct?.name || 'Sob medida'}</b></li>
                  </ul>
                </button>
              </div>

              {/* Hub Central */}
              <div className="mm-center">
                <div className="mm-hub">
                  <span className={`trk-avatar xl st-${status}`}>{initials(c.name)}</span>
                  <strong>{cleanName(c.name)}</strong>
                  <span className="mono mm-hub-phone">{fmtPhone(c.phone)}</span>
                  <div className="mm-hub-pills">
                    <span>{statusLabel}</span>
                    <span>{STAGE_OPTIONS.find((s) => s.id === c.stage)?.label || c.stage}</span>
                  </div>
                  <div className="mm-hub-ltv">
                    <small>{revenue > 0 ? 'المفوتر (الطلبات)' : 'قيد التفاوض'}</small>
                    <b className="mono">{revenue > 0 ? brl(revenue) : brl(Number(c.deal_value || 0))}</b>
                  </div>
                </div>
              </div>

              {/* Coluna direita: 3 ramos */}
              <div className="mm-col">
                <button type="button" className="mm-node" onClick={() => setTab('negocios')}>
                  <div className="mm-node-head"><Wallet size={15} /> <strong>4. المالية والطلبات</strong></div>
                  <ul>
                    <li><span>إجمالي الإنفاق:</span> <b className="mono">{brl(revenue)}</b></li>
                    <li><span>الطلبات:</span> <b className="mono">{liveOrders.length}</b></li>
                    <li><span>متوسط قيمة الطلب:</span> <b className="mono">{ticket > 0 ? brl(ticket) : '—'}</b></li>
                    <li><span>الدفع:</span> <b>{d.paymentPref || 'Pix / padrão'}</b></li>
                  </ul>
                </button>

                <button type="button" className="mm-node" onClick={() => setTab('negocios')}>
                  <div className="mm-node-head"><FileText size={15} /> <strong>5. العروض والعقود والتنبيهات</strong></div>
                  <ul>
                    <li><span>مستندات A4:</span> <b className="mono">{proposals.length}</b></li>
                    <li><span>المفتوح:</span> <b className="mono">{brl(pipelineVal)}</b></li>
                    <li><span>آخر مستند:</span> <b>{proposals[0]?.title || 'Nenhum gerado'}</b></li>
                    <li><span>الميزانية:</span> <b>{d.budget || (Number(c.deal_value) > 0 ? brl(Number(c.deal_value)) : '—')}</b></li>
                  </ul>
                </button>

                <button type="button" className="mm-node" onClick={() => setTab('interacoes')}>
                  <div className="mm-node-head"><Calendar size={15} /> <strong>6. المحادثات والمواعيد</strong></div>
                  <ul>
                    <li><span>الرسائل:</span> <b className="mono">{messages.length}</b></li>
                    <li><span>الاجتماعات:</span> <b className="mono">{meetings.length}</b></li>
                    <li><span>آخر رسالة:</span> <b>{relTime(c.last_message_at || c.created_at)}</b></li>
                    <li><span>الوسوم:</span> <b>{tags.length ? tags.slice(0, 3).map((t) => `#${t}`).join(' ') : 'بدون وسوم'}</b></li>
                  </ul>
                </button>
              </div>
            </div>
          </section>

          {/* Linha do tempo + Checklist + Anotações */}
          <div className="cli360-split-2">
            <section className="trk-panel">
              <div className="cli360-section-head">
                <div>
                  <h3>الخط الزمني الموحّد</h3>
                  <p>المصدر والطلبات والعروض والاجتماعات والتفاعلات بالترتيب الزمني.</p>
                </div>
              </div>
              <ol className="cli-d-timeline">
                {timeline.map((ev, i) => (
                  <li key={i}>
                    <i />
                    <div>
                      <strong>{ev.label}</strong>
                      {ev.sub && <span>{cleanClientText(ev.sub)}</span>}
                    </div>
                    <time className="mono">
                      <CalendarClock size={11} /> {new Date(ev.at).toLocaleDateString('ar', { day: '2-digit', month: 'short' }).replace('.', '')}
                    </time>
                  </li>
                ))}
              </ol>
            </section>

            <section className="trk-panel">
              <div className="cli360-section-head">
                <div>
                  <h3>قائمة المهام وملاحظات العميل</h3>
                  <p>الإجراءات المعلقة وملخص تجاري سريع.</p>
                </div>
              </div>

              {c.notes && (
                <div className="cli360-note-box">
                  <strong>ملخص / ملاحظات</strong>
                  <p>{cleanClientText(c.notes)}</p>
                </div>
              )}

              <form className="cli360-task-form" onSubmit={addChecklistItem}>
                <input
                  className="input"
                  value={newTask}
                  onChange={(e) => setNewTask(e.target.value)}
                  placeholder="إضافة الإجراء التالي (مثال: إرسال العقد، اتصال الخميس)…"
                />
                <button type="submit" className="btn" disabled={saving || !newTask.trim()}>
                  <Plus size={14} /> إضافة
                </button>
              </form>

              {checklist.length === 0 ? (
                <p className="cli-d-muted">لا توجد إجراءات معلقة مسجّلة لهذا العميل.</p>
              ) : (
                <ul className="cli360-checklist">
                  {checklist.map((it, idx) => (
                    <li key={idx} className={it.done ? 'done' : ''}>
                      <button type="button" className="cli360-check-btn" onClick={() => toggleChecklistItem(idx)}>
                        {it.done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                        <span>{it.text}</span>
                      </button>
                      <button type="button" className="trk-icon-btn danger" onClick={() => removeChecklistItem(idx)} title="إزالة">
                        <Trash2 size={13} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {/* === ABA 2: FICHA COMPLETA (TODOS OS DADOS DO CLIENTE) === */}
      {tab === 'dados' && (
        <section className="trk-panel">
          <div className="cli360-section-head">
            <div>
              <h3>الملف الكامل والتأهيل</h3>
              <p>كل البيانات الأساسية والرسمية والعنوان والحسابات وUTM وملف العمل التجاري.</p>
            </div>
            {!editing ? (
              <button type="button" className="btn btn-acao" onClick={() => setEditing(true)}>
                <Pencil size={14} /> تعديل الملف الكامل
              </button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn" onClick={() => setEditing(false)}>Cancelar</button>
                <button
                  type="button"
                  className="btn btn-acao"
                  disabled={saving}
                  onClick={async () => {
                    const ok = await patchCustomer(
                      {
                        ...form,
                        deal_value: Number(form.deal_value || 0),
                        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
                      },
                      'Ficha completa salva.'
                    );
                    if (ok) setEditing(false);
                  }}
                >
                  {saving ? 'Salvando…' : 'حفظ التغييرات'}
                </button>
              </div>
            )}
          </div>

          {!editing ? (
            <div className="cli360-info-grid">
              <div className="cli360-info-card">
                <h4><UserRound size={14} /> التعريف والبيانات الرسمية</h4>
                <dl>
                  <dt>الاسم / الاسم التجاري</dt><dd>{cleanName(c.name)}</dd>
                  <dt>الشركة / الاسم التجاري</dt><dd>{d.company || '—'}</dd>
                  <dt>CPF / CNPJ</dt><dd className="mono">{c.doc || '—'}</dd>
                  <dt>WhatsApp / الهاتف</dt><dd className="mono">{fmtPhone(c.phone)}</dd>
                  <dt>البريد الإلكتروني</dt><dd>{c.email || '—'}</dd>
                  <dt>المنصب / صاحب القرار</dt><dd>{d.decisionMaker || d.role || '—'}</dd>
                  <dt>المجال / القطاع</dt><dd>{d.segment || c.niche || '—'}</dd>
                  <dt>النشاط الاقتصادي</dt><dd>{cleanClientText(d.cnae) || '—'}</dd>
                </dl>
              </div>

              <div className="cli360-info-card">
                <h4><MapPin size={14} /> العنوان والحضور الرقمي</h4>
                <dl>
                  <dt>المدينة / الولاية</dt><dd>{[c.city, d.state].filter(Boolean).join(' / ') || '—'}</dd>
                  <dt>العنوان</dt><dd>{d.address || '—'}</dd>
                  <dt>الرمز البريدي</dt><dd className="mono">{d.cep || '—'}</dd>
                  <dt>الموقع الإلكتروني</dt><dd>{d.website || '—'}</dd>
                  <dt>Instagram / التواصل</dt><dd>{d.instagram || '—'}</dd>
                  <dt>Tags</dt><dd>{tags.length ? tags.map((t) => `#${t}`).join(' ') : '—'}</dd>
                </dl>
              </div>

              <div className="cli360-info-card">
                <h4><Sparkles size={14} /> التأهيل وملف الذكاء الاصطناعي</h4>
                <dl>
                  <dt>الاحتياج / الحاجة</dt><dd>{cleanClientText(d.pain) || '—'}</dd>
                  <dt>الملخص التجاري</dt><dd>{cleanClientText(d.summary) || '—'}</dd>
                  <dt>الاعتراضات</dt><dd>{cleanClientText(d.objections) || '—'}</dd>
                  <dt>الخطوة التالية</dt><dd>{cleanClientText(d.nextStep) || '—'}</dd>
                  <dt>الميزانية / الصفقة</dt><dd className="mono">{d.budget || brl(Number(c.deal_value || 0))}</dd>
                  <dt>طريقة الدفع المفضلة</dt><dd>{d.paymentPref || '—'}</dd>
                </dl>
              </div>

              <div className="cli360-info-card">
                <h4><Globe size={14} /> المصدر والتتبع</h4>
                {channel !== 'direct' ? (
                  <div className="cli-d-origin" style={{ marginBottom: 10 }}>
                    <ChannelMark channel={channel} size={36} />
                    <div>
                      <strong>{CHANNELS[channel].label}</strong>
                      <span>{c.origin_campaign || 'بدون حملة'}</span>
                    </div>
                  </div>
                ) : (
                  <div className="cli-chips" style={{ marginBottom: 10 }}>
                    {MANUAL_ORIGINS.map((o) => (
                      <button
                        key={o.source}
                        type="button"
                        className="cli-chip"
                        onClick={() => patchCustomer({ origin_source: o.source, origin_medium: o.medium }, 'Origem registrada.')}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                )}
                <dl>
                  <dt>utm_source</dt><dd className="mono">{c.origin_source || '—'}</dd>
                  <dt>utm_medium</dt><dd className="mono">{c.origin_medium || '—'}</dd>
                  <dt>utm_campaign</dt><dd className="mono">{c.origin_campaign || '—'}</dd>
                  <dt>ملاحظات</dt><dd>{cleanClientText(c.notes) || '—'}</dd>
                </dl>
              </div>
            </div>
          ) : (
            <div className="cli360-edit-grid">
              <label className="trk-field"><span>الاسم / الاسم التجاري</span><input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label className="trk-field"><span>الشركة / الاسم التجاري</span><input className="input" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></label>
              <label className="trk-field"><span>CPF / CNPJ</span><input className="input mono" value={form.doc} onChange={(e) => setForm({ ...form, doc: e.target.value })} /></label>
              <label className="trk-field"><span>WhatsApp / الهاتف</span><input className="input mono" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
              <label className="trk-field"><span>البريد الإلكتروني</span><input className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
              <label className="trk-field"><span>المنصب / صاحب القرار</span><input className="input" value={form.decisionMaker} onChange={(e) => setForm({ ...form, decisionMaker: e.target.value })} placeholder="مثال: شريك مدير" /></label>
              <label className="trk-field"><span>المدينة</span><input className="input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
              <label className="trk-field"><span>الولاية</span><input className="input" maxLength={2} value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value.toUpperCase() })} placeholder="SP" /></label>
              <label className="trk-field"><span>الرمز البريدي</span><input className="input mono" value={form.cep} onChange={(e) => setForm({ ...form, cep: e.target.value })} /></label>
              <label className="trk-field span-2"><span>العنوان الكامل</span><input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></label>
              <label className="trk-field"><span>المجال / القطاع</span><input className="input" value={form.segment || form.niche} onChange={(e) => setForm({ ...form, segment: e.target.value, niche: e.target.value })} /></label>
              <label className="trk-field"><span>النشاط الاقتصادي</span><input className="input" value={form.cnae} onChange={(e) => setForm({ ...form, cnae: e.target.value })} /></label>
              <label className="trk-field"><span>الموقع الإلكتروني</span><input className="input" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://…" /></label>
              <label className="trk-field"><span>Instagram / التواصل</span><input className="input" value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder="@الشركة" /></label>
              <label className="trk-field"><span>قيمة الصفقة (ج.س)</span><input className="input mono" type="number" min="0" step="0.01" value={form.deal_value} onChange={(e) => setForm({ ...form, deal_value: e.target.value })} /></label>
              <label className="trk-field"><span>الميزانية التقديرية</span><input className="input" value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} placeholder="مثال: 3.000 ج.س/شهر" /></label>
              <label className="trk-field"><span>تفضيل الدفع</span><input className="input" value={form.paymentPref} onChange={(e) => setForm({ ...form, paymentPref: e.target.value })} placeholder="Pix، بطاقة، تحويل بنكي…" /></label>
              <label className="trk-field"><span>utm_source</span><input className="input mono" value={form.origin_source} onChange={(e) => setForm({ ...form, origin_source: e.target.value })} /></label>
              <label className="trk-field"><span>utm_medium</span><input className="input mono" value={form.origin_medium} onChange={(e) => setForm({ ...form, origin_medium: e.target.value })} /></label>
              <label className="trk-field"><span>حملة</span><input className="input" value={form.origin_campaign} onChange={(e) => setForm({ ...form, origin_campaign: e.target.value })} /></label>
              <label className="trk-field span-3"><span>الوسوم (مفصولة بفاصلة)</span><input className="input" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></label>
              <label className="trk-field span-3"><span>الاحتياج الرئيسي</span><textarea className="textarea" rows={2} value={form.pain} onChange={(e) => setForm({ ...form, pain: e.target.value })} /></label>
              <label className="trk-field span-3"><span>ملخص الملف</span><textarea className="textarea" rows={2} value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></label>
              <label className="trk-field span-2"><span>الاعتراضات المرصودة</span><input className="input" value={form.objections} onChange={(e) => setForm({ ...form, objections: e.target.value })} /></label>
              <label className="trk-field"><span>الخطوة التالية</span><input className="input" value={form.nextStep} onChange={(e) => setForm({ ...form, nextStep: e.target.value })} /></label>
              <label className="trk-field span-3"><span>ملاحظات داخلية</span><textarea className="textarea" rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
            </div>
          )}
        </section>
      )}

      {/* === ABA 3: PEDIDOS & DOCUMENTOS A4 === */}
      {tab === 'negocios' && (
        <div className="cli360-split-2">
          <section className="trk-panel">
            <div className="cli360-section-head">
              <div>
                <h3>الطلبات ({liveOrders.length})</h3>
                <p>مشتريات وخدمات مسجّلة لهذا العميل.</p>
              </div>
              <button type="button" className="btn" onClick={() => newOrderFor(c.name)}>
                <Plus size={14} /> طلب جديد
              </button>
            </div>
            {liveOrders.length === 0 ? (
              <p className="cli-d-muted">لا توجد طلبات مسجّلة بعد.</p>
            ) : (
              <ul className="cli-d-orders">
                {liveOrders.map((o) => (
                  <li key={o.id}>
                    <span className="cli-d-oico"><ShoppingBag size={14} /></span>
                    <div>
                      <strong>{o.item_name}</strong>
                      <span>{o.quantity}× · {new Date(o.created_at).toLocaleDateString('ar')} · {o.op_stage || 'registrado'}</span>
                    </div>
                    <b className="mono">{brl(o.total_amount)}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="trk-panel">
            <div className="cli360-section-head">
              <div>
                <h3>العروض والعقود والتنبيهات ({proposals.length})</h3>
                <p>مستندات A4 مرتبطة بهذا العميل.</p>
              </div>
              {openProposals && (
                <button type="button" className="btn" onClick={openProposals}>
                  <Briefcase size={14} /> فتح العروض
                </button>
              )}
            </div>
            {proposals.length === 0 ? (
              <p className="cli-d-muted">لم يُنشأ أي عرض أو عقد أو تنبيه بعد.</p>
            ) : (
              <ul className="cli-d-orders">
                {proposals.map((p) => (
                  <li key={p.id}>
                    <span className="cli-d-oico"><FileText size={14} /></span>
                    <div>
                      <strong>{p.title}</strong>
                      <span>
                        {DOC_TYPE_LABEL[p.doc_type || 'proposta'] || 'Documento'} · {PROP_STATUS_LABEL[p.status] || p.status} · {new Date(p.created_at).toLocaleDateString('ar')}
                      </span>
                    </div>
                    <b className="mono">{p.doc_type === 'aviso' && !p.amount ? 'Comunicado' : brl(p.amount)}</b>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* === ABA 4: CONVERSAS & AGENDA === */}
      {tab === 'interacoes' && (
        <div className="cli360-split-2">
          <section className="trk-panel">
            <div className="cli360-section-head">
              <div>
                <h3>أحدث المحادثات ({messages.length})</h3>
                <p>سجل WhatsApp الحديث المتزامن.</p>
              </div>
              <button type="button" className="btn btn-acao" onClick={() => openChat(c.id)}>
                <MessageSquare size={14} /> فتح المحادثة كاملة
              </button>
            </div>
            {messages.length === 0 ? (
              <p className="cli-d-muted">لا توجد رسائل مسجّلة لهذه الجهة.</p>
            ) : (
              <div className="cli360-msgs">
                {messages.slice(-15).map((m) => (
                  <div key={m.id} className={`cli360-msg ${m.sender === 'client' ? 'in' : 'out'}`}>
                    <div className="cli360-msg-meta">
                      <strong>{m.sender === 'client' ? cleanName(c.name) : m.agent_name || 'الفريق'}</strong>
                      <span className="mono">{new Date(m.created_at).toLocaleString('ar', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <p>{cleanClientText(m.body)}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="trk-panel">
            <div className="cli360-section-head">
              <div>
                <h3>الاجتماعات ({meetings.length})</h3>
                <p>المواعيد التجارية واللقاءات المسجّلة.</p>
              </div>
            </div>
            {meetings.length === 0 ? (
              <p className="cli-d-muted">لا توجد اجتماعات مجدولة لهذا العميل.</p>
            ) : (
              <ul className="cli-d-orders">
                {meetings.map((m) => (
                  <li key={m.id}>
                    <span className="cli-d-oico"><Calendar size={14} /></span>
                    <div>
                      <strong>{m.title}</strong>
                      <span>
                        {new Date(m.scheduled_at).toLocaleString('ar', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} · {m.status || 'agendada'}
                      </span>
                    </div>
                    {m.meet_url && (
                      <a className="btn btn-quieto" href={m.meet_url} target="_blank" rel="noreferrer">
                        دخول <ExternalLink size={12} />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
