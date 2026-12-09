import { buildA4ThemeCss, getA4Theme, type A4ThemeId } from './a4-layout-themes';
import { escapeHtml, openHtmlPrintWindow } from './proposal-a4';
import type { Contact, MeetingItem, OrderItem, ProposalItem } from '../types';

export type Client360Message = {
  id: string;
  sender: string;
  agent_name?: string;
  body: string;
  created_at: string;
};

export type Client360Payload = {
  contact: Contact & {
    dossier?: Record<string, any>;
  };
  orders: OrderItem[];
  proposals: ProposalItem[];
  meetings: MeetingItem[];
  messages: Client360Message[];
  recommendedProduct?: { id: string; name: string; price: number; category?: string; description?: string } | null;
  systemConfig?: { systemName?: string; operatorName?: string; operatorEmail?: string };
  revenue: number;
  ticket: number;
  statusLabel: string;
  channelLabel: string;
  timeline: { at: string; label: string; sub?: string }[];
};

const STAGE_LABEL: Record<string, string> = {
  novo: 'جديد',
  qualificacao: 'قيد المراجعة',
  proposta: 'عرض سعر',
  reuniao: 'اجتماع',
  fechado: 'مغلق',
  perdido: 'مفقود',
};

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

const TEMP_LABEL: Record<string, string> = {
  frio: 'بارد',
  morno: 'دافئ',
  quente: 'ساخن',
  vip: 'VIP',
};

function brl(v: number): string {
  return Number(v || 0).toLocaleString('ar', { style: 'currency', currency: 'SDG' });
}

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('ar', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('ar', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function cleanClientText(raw?: string | null): string {
  return String(raw || '')
    .replace(/\uFFFD+/g, '·')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildClient360PrintHtml(payload: Client360Payload, themeId: A4ThemeId = 'executivo'): string {
  const theme = getA4Theme(themeId);
  const c = payload.contact;
  const d = (c.dossier || {}) as Record<string, any>;
  const sysName = payload.systemConfig?.systemName || 'sud-ai';
  const opName = payload.systemConfig?.operatorName || 'Equipe مبيعات';
  const nowStr = new Date().toLocaleString('ar', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const pipelineVal = payload.proposals
    .filter((p) => ['draft', 'sent'].includes(p.status))
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const checklist: { text: string; done?: boolean }[] = Array.isArray(d.checklist) ? d.checklist : [];
  const tags: string[] = Array.isArray(d.tags) ? d.tags : [];

  const profileRows: [string, string][] = [
    ['الاسم / الاسم التجاري', cleanClientText(c.name) || '—'],
    ['الشركة / الاسم التجاري', cleanClientText(d.company) || '—'],
    ['CPF / CNPJ', cleanClientText(c.doc) || '—'],
    ['WhatsApp / الهاتف', cleanClientText(c.phone) || '—'],
    ['البريد الإلكتروني', cleanClientText(c.email) || '—'],
    ['المنصب / صاحب القرار', cleanClientText(d.decisionMaker || d.role) || '—'],
    ['المدينة / الولاية', [cleanClientText(c.city), cleanClientText(d.state)].filter(Boolean).join(' / ') || '—'],
    ['العنوان / الرمز البريدي', [cleanClientText(d.address), cleanClientText(d.cep)].filter(Boolean).join(' · ') || '—'],
    ['المجال / القطاع', cleanClientText(d.segment || c.niche) || '—'],
    ['النشاط الاقتصادي', cleanClientText(d.cnae) || '—'],
    ['الموقع / Instagram', [cleanClientText(d.website), cleanClientText(d.instagram)].filter(Boolean).join(' · ') || '—'],
    ['المصدر / حملة', [payload.channelLabel, cleanClientText(c.origin_source), cleanClientText(c.origin_campaign)].filter(Boolean).join(' · ') || 'مباشر'],
    ['طريقة الدفع المفضلة', cleanClientText(d.paymentPref) || '—'],
    ['الميزانية التقديرية', cleanClientText(d.budget) || (Number(c.deal_value) > 0 ? brl(Number(c.deal_value)) : '—')],
  ];

  const mindMapPillars = [
    {
      title: '1. الملف والبيانات الرسمية',
      items: [
        c.doc ? `المستند: ${cleanClientText(c.doc)}` : 'السجل التجاري غير مذكور',
        c.city ? `الموقع: ${cleanClientText(c.city)}` : 'المدينة غير مذكورة',
        c.email ? `البريد الإلكتروني: ${cleanClientText(c.email)}` : 'البريد غير مذكور',
        d.cnae ? `النشاط الاقتصادي: ${cleanClientText(d.cnae)}` : `المجال: ${cleanClientText(c.niche) || 'عام'}`,
      ],
    },
    {
      title: '2. المصدر والتتبع',
      items: [
        `القناة: ${payload.channelLabel}`,
        c.origin_source ? `utm_source: ${cleanClientText(c.origin_source)}` : 'بدون utm_source',
        c.origin_medium ? `utm_medium: ${cleanClientText(c.origin_medium)}` : 'بدون utm_medium',
        c.origin_campaign ? `الحملة: ${cleanClientText(c.origin_campaign)}` : `إدخال: ${fmtDate(c.created_at)}`,
      ],
    },
    {
      title: '3. ملف الذكاء الاصطناعي والاحتياجات',
      items: [
        d.pain ? `الاحتياج: ${cleanClientText(d.pain)}` : 'الاحتياج الرئيسي غير مسجّل',
        d.objections ? `الاعتراض: ${cleanClientText(d.objections)}` : 'بدون اعتراضات مرصودة',
        d.nextStep ? `الخطوة التالية: ${cleanClientText(d.nextStep)}` : 'تحديد الخطوة التالية',
        payload.recommendedProduct ? `المنتج المقترح: ${payload.recommendedProduct.name}` : `الحرارة: ${TEMP_LABEL[d.temperature] || 'دافئ'}`,
      ],
    },
    {
      title: '4. المالية والطلبات',
      items: [
        `إجمالي الإنفاق (LTV): ${brl(payload.revenue)}`,
        `متوسط قيمة الطلب: ${payload.ticket > 0 ? brl(payload.ticket) : '—'}`,
        `الطلبات المسجّلة: ${payload.orders.length}`,
        `الصفقة في المسار: ${brl(Number(c.deal_value || 0))}`,
      ],
    },
    {
      title: '5. مستندات A4',
      items: [
        `إجمالي المستندات: ${payload.proposals.length}`,
        `المفتوح: ${brl(pipelineVal)}`,
        payload.proposals[0] ? `الأخير: ${cleanClientText(payload.proposals[0].title)}` : 'لم يُنشأ أي عرض أو عقد',
        `المرحلة الحالية: ${STAGE_LABEL[c.stage] || c.stage}`,
      ],
    },
    {
      title: '6. العلاقة والمواعيد',
      items: [
        `الرسائل المتبادلة: ${payload.messages.length}`,
        `الاجتماعات: ${payload.meetings.length}`,
        `آخر تفاعل: ${fmtDate(c.last_message_at || c.created_at)}`,
        tags.length ? `الوسوم: ${tags.map((t) => `#${t}`).join(' ')}` : 'بدون وسوم مسجّلة',
      ],
    },
  ];

  const ordersRows = payload.orders.length
    ? payload.orders
        .map(
          (o) => `<tr>
            <td><strong>${escapeHtml(cleanClientText(o.item_name))}</strong></td>
            <td style="text-align:center;">${Number(o.quantity || 1)}×</td>
            <td>${escapeHtml(String(o.op_stage || 'مسجّل'))}</td>
            <td>${fmtDate(o.created_at)}</td>
            <td style="text-align:right;font-weight:700;">${brl(Number(o.total_amount || 0))}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="5" style="text-align:center;opacity:0.65;padding:12px;">لا توجد طلبات مسجّلة لهذا العميل.</td></tr>`;

  const proposalsRows = payload.proposals.length
    ? payload.proposals
        .map(
          (p) => `<tr>
            <td><strong>${escapeHtml(DOC_TYPE_LABEL[p.doc_type || 'proposta'] || 'مستند')}</strong></td>
            <td>${escapeHtml(cleanClientText(p.title))}</td>
            <td>${escapeHtml(PROP_STATUS_LABEL[p.status] || p.status)}</td>
            <td>${fmtDate(p.created_at)}</td>
            <td style="text-align:right;font-weight:700;">${p.doc_type === 'aviso' && !p.amount ? 'إشعار' : brl(Number(p.amount || 0))}</td>
          </tr>`
        )
        .join('')
    : `<tr><td colspan="5" style="text-align:center;opacity:0.65;padding:12px;">لم يُنشأ أي عرض أو عقد أو تنبيه بعد.</td></tr>`;

  const meetingsHtml = payload.meetings.length
    ? `<table class="a4-tbl">
        <thead><tr><th>اجتماع</th><th>التاريخ / الساعة</th><th>الحالة</th><th>الرابط / ملاحظة</th></tr></thead>
        <tbody>
          ${payload.meetings
            .map(
              (m) => `<tr>
                <td><strong>${escapeHtml(cleanClientText(m.title))}</strong></td>
                <td>${fmtDateTime(m.scheduled_at)}</td>
                <td>${escapeHtml(m.status || 'مجدول')}</td>
                <td>${escapeHtml(cleanClientText(m.meet_url || m.notes || '—'))}</td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>`
    : `<p class="a4-empty">لا توجد اجتماعات مجدولة أو منفذة.</p>`;

  const recentMsgs = payload.messages.slice(-10);
  const msgsHtml = recentMsgs.length
    ? `<div class="a4-msgs">
        ${recentMsgs
          .map(
            (m) => `<div class="a4-msg ${m.sender === 'client' ? 'in' : 'out'}">
              <div class="a4-msg-meta">
                <strong>${escapeHtml(m.sender === 'client' ? cleanClientText(c.name) : m.agent_name || opName)}</strong>
                <span>${fmtDateTime(m.created_at)}</span>
              </div>
              <div>${escapeHtml(cleanClientText(m.body).slice(0, 320))}</div>
            </div>`
          )
          .join('')}
      </div>`
    : `<p class="a4-empty">لا توجد محادثات مسجّلة في السجل المحلي.</p>`;

  const timelineHtml = payload.timeline.length
    ? `<ol class="a4-tl">
        ${payload.timeline
          .map(
            (ev) => `<li>
              <span class="a4-tl-date">${fmtDate(ev.at)}</span>
              <div><strong>${escapeHtml(ev.label)}</strong>${ev.sub ? ` — <span>${escapeHtml(cleanClientText(ev.sub))}</span>` : ''}</div>
            </li>`
          )
          .join('')}
      </ol>`
    : `<p class="a4-empty">لا أحداث في الخط الزمني.</p>`;

  return `<!doctype html>
<html lang="ar">
<head>
  <meta charset="utf-8" />
  <title>ملف 360° — ${escapeHtml(cleanClientText(c.name))}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" />
  <style>
    @page { size: A4; margin: 14mm 14mm 16mm 14mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      font-family: ${theme.fontFamily};
      color: ${theme.textColor};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .print-toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 24px;
      background: #0f172a;
      color: #f8fafc;
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      font-size: 13px;
    }
    .print-toolbar button {
      background: #ffffff;
      color: #0f172a;
      border: none;
      border-radius: 999px;
      padding: 7px 16px;
      font-weight: 700;
      cursor: pointer;
    }
    .guia-themed-sheet {
      position: relative;
      width: 210mm;
      margin: 20px auto 40px;
      padding: 16mm 15mm 18mm;
      background: ${theme.pageBg};
      box-shadow: 0 10px 36px rgba(15, 23, 42, 0.16);
      font-size: 9.5pt;
      line-height: 1.46;
    }
    ${buildA4ThemeCss(theme)}
    .a4-top-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid ${theme.cardBorder};
      padding-bottom: 6px;
      margin-bottom: 14px;
      font-size: 8pt;
      opacity: 0.78;
    }
    .a4-banner-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
    }
    .a4-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .a4-pill {
      display: inline-block;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 7.5pt;
      font-weight: 700;
      background: rgba(255,255,255,0.14);
      border: 1px solid rgba(255,255,255,0.22);
    }
    .a4-kpi-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin: 0 0 16px;
    }
    .a4-mindmap {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 9px;
      margin: 8px 0 16px;
      break-inside: avoid;
    }
    .a4-mm-card {
      background: ${theme.cardBg};
      border: 1px solid ${theme.cardBorder};
      border-top: 3px solid ${theme.accentColor};
      border-radius: 8px;
      padding: 9px 11px;
      break-inside: avoid;
    }
    .a4-mm-card h4 {
      margin: 0 0 6px;
      font-size: 8.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: ${theme.textColor};
    }
    .a4-mm-card ul {
      margin: 0;
      padding-left: 14px;
      font-size: 8.3pt;
    }
    .a4-mm-card li {
      margin-bottom: 3px;
    }
    .a4-profile-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px 14px;
      margin: 8px 0 14px;
      break-inside: avoid;
    }
    .a4-pf-row {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      padding: 5px 0;
      border-bottom: 1px solid ${theme.cardBorder};
      font-size: 8.6pt;
    }
    .a4-pf-row span { opacity: 0.7; }
    .a4-pf-row strong { text-align: right; max-width: 62%; word-break: break-word; }
    .a4-tbl {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 14px;
      font-size: 8.5pt;
    }
    .a4-tbl th {
      text-align: left;
      padding: 6px 8px;
      background: ${theme.cardBg};
      border-bottom: 2px solid ${theme.accentColor};
      font-size: 7.5pt;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .a4-tbl td {
      padding: 6px 8px;
      border-bottom: 1px solid ${theme.cardBorder};
      vertical-align: top;
    }
    .a4-msgs {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 8px 0 14px;
    }
    .a4-msg {
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid ${theme.cardBorder};
      background: ${theme.cardBg};
      font-size: 8.5pt;
      break-inside: avoid;
    }
    .a4-msg.in { border-left: 3px solid ${theme.accentColor}; }
    .a4-msg-meta {
      display: flex;
      justify-content: space-between;
      font-size: 7.5pt;
      opacity: 0.72;
      margin-bottom: 3px;
    }
    .a4-tl {
      margin: 8px 0 14px;
      padding-left: 0;
      list-style: none;
    }
    .a4-tl li {
      display: grid;
      grid-template-columns: 74px 1fr;
      gap: 10px;
      padding: 5px 0;
      border-bottom: 1px dashed ${theme.cardBorder};
      font-size: 8.5pt;
    }
    .a4-tl-date { font-weight: 700; opacity: 0.72; }
    .a4-empty { font-size: 8.5pt; opacity: 0.65; margin: 4px 0 12px; }
    .a4-footer {
      margin-top: 20px;
      padding-top: 8px;
      border-top: 1px solid ${theme.cardBorder};
      display: flex;
      justify-content: space-between;
      font-size: 7.8pt;
      opacity: 0.72;
    }
    .a4-section { break-inside: avoid; margin-bottom: 12px; }
    @media print {
      html, body { background: ${theme.pageBg}; }
      .print-toolbar { display: none !important; }
      .guia-themed-sheet { margin: 0; padding: 0; width: 100%; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <span><strong>${escapeHtml(sysName)}</strong> · ملف 360° والخريطة الذهنية — ${escapeHtml(cleanClientText(c.name))} (المظهر: ${escapeHtml(theme.name)})</span>
    <button type="button" onclick="window.print()">طباعة / حفظ PDF A4</button>
  </div>

  <main class="guia-themed-sheet">
    ${theme.sideBarColor ? '<div class="a4-sidebar-accent"></div>' : ''}
    <div class="a4-top-meta">
      <strong>${escapeHtml(sysName)} · ملف العميل الكامل (360°)</strong>
      <span>صدر في ${escapeHtml(nowStr)} · المسؤول: ${escapeHtml(opName)}</span>
    </div>

    <div class="a4-banner">
      <div class="a4-banner-row">
        <div>
          <div class="a4-banner-sub">ملف تنفيذي وخريطة ذهنية · المعرف ${escapeHtml(c.id.toUpperCase())}</div>
          <div class="a4-banner-title">${escapeHtml(cleanClientText(c.name))}</div>
          <div class="a4-badges">
            <span class="a4-pill">${escapeHtml(payload.statusLabel)}</span>
            <span class="a4-pill">المرحلة: ${escapeHtml(STAGE_LABEL[c.stage] || c.stage)}</span>
            <span class="a4-pill">Temperatura: ${escapeHtml(TEMP_LABEL[d.temperature] || 'دافئ')}</span>
            <span class="a4-pill">المصدر: ${escapeHtml(payload.channelLabel)}</span>
          </div>
        </div>
        <div style="text-align:right;font-size:8.5pt;opacity:0.9;">
          <div><strong>${escapeHtml(cleanClientText(c.phone))}</strong></div>
          <div>${escapeHtml(cleanClientText(c.email) || 'بدون بريد')}</div>
          <div>${escapeHtml(cleanClientText(c.city) || 'المدينة غير مذكورة')}</div>
        </div>
      </div>
    </div>

    <div class="a4-kpi-4">
      <div class="a4-meta-card"><span>إجمالي الإنفاق (LTV)</span><strong>${brl(payload.revenue)}</strong></div>
      <div class="a4-meta-card"><span>المفتوح / المسار</span><strong>${brl(pipelineVal || Number(c.deal_value || 0))}</strong></div>
      <div class="a4-meta-card"><span>الطلبات / متوسط الطلب</span><strong>${payload.orders.length} · ${payload.ticket > 0 ? brl(payload.ticket) : '—'}</strong></div>
      <div class="a4-meta-card"><span>المستندات / التفاعلات</span><strong>${payload.proposals.length} docs · ${payload.messages.length} msgs</strong></div>
    </div>

    <h3>الخريطة الذهنية للعميل (6 محاور)</h3>
    <div class="a4-mindmap">
      ${mindMapPillars
        .map(
          (p) => `<div class="a4-mm-card">
            <h4>${escapeHtml(p.title)}</h4>
            <ul>${p.items.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}</ul>
          </div>`
        )
        .join('')}
    </div>

    <div class="a4-section">
      <h3>البيانات الكاملة والتأهيل</h3>
      <div class="a4-profile-grid">
        ${profileRows
          .map(
            ([k, v]) => `<div class="a4-pf-row"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`
          )
          .join('')}
      </div>
    </div>

    <div class="a4-section">
      <h3>التشخيص التجاري وملف الذكاء الاصطناعي والملاحظات</h3>
      <div class="a4-callout">
        <p style="margin:0 0 6px;"><strong>الملخص:</strong> ${escapeHtml(cleanClientText(d.summary) || 'لا ملخص مسجّل.')}</p>
        <p style="margin:0 0 6px;"><strong>الاحتياج / الحاجة:</strong> ${escapeHtml(cleanClientText(d.pain) || 'غير مرصودة.')}</p>
        <p style="margin:0 0 6px;"><strong>الاعتراضات:</strong> ${escapeHtml(cleanClientText(d.objections) || 'لا اعتراضات مسجّلة.')}</p>
        <p style="margin:0 0 6px;"><strong>الخطوة التالية:</strong> ${escapeHtml(cleanClientText(d.nextStep) || 'تحديد التواصل التالي.')}</p>
        ${c.notes ? `<p style="margin:6px 0 0;padding-top:6px;border-top:1px solid ${theme.cardBorder};"><strong>ملاحظات داخلية:</strong> ${escapeHtml(cleanClientText(c.notes))}</p>` : ''}
      </div>
      ${
        checklist.length
          ? `<ul style="margin:6px 0 0 18px;font-size:8.6pt;">${checklist
              .map((it) => `<li>${it.done ? '☑' : '☐'} ${escapeHtml(cleanClientText(it.text))}</li>`)
              .join('')}</ul>`
          : ''
      }
    </div>

    <div class="a4-section">
      <h3>الطلبات والسجل المالي (${payload.orders.length})</h3>
      <table class="a4-tbl">
        <thead><tr><th>العنصر / الخدمة</th><th style="text-align:center;">الكمية</th><th>المرحلة</th><th>التاريخ</th><th style="text-align:right;">الإجمالي</th></tr></thead>
        <tbody>${ordersRows}</tbody>
      </table>
    </div>

    <div class="a4-section">
      <h3>العروض والعقود والتنبيهات (${payload.proposals.length})</h3>
      <table class="a4-tbl">
        <thead><tr><th>النوع</th><th>العنوان</th><th>الحالة</th><th>التاريخ</th><th style="text-align:right;">المبلغ</th></tr></thead>
        <tbody>${proposalsRows}</tbody>
      </table>
    </div>

    <div class="a4-section">
      <h3>الاجتماعات المجدولة والمنفذة (${payload.meetings.length})</h3>
      ${meetingsHtml}
    </div>

    <div class="a4-section">
      <h3>أحدث محادثات WhatsApp (${recentMsgs.length} من ${payload.messages.length})</h3>
      ${msgsHtml}
    </div>

    <div class="a4-section">
      <h3>الخط الزمني للعلاقة</h3>
      ${timelineHtml}
    </div>

    <div class="a4-footer">
      <span>${escapeHtml(sysName)} · مستند CRM سري</span>
      <span>العميل: ${escapeHtml(cleanClientText(c.name))} · صدر في ${escapeHtml(nowStr)}</span>
    </div>
  </main>
  <script>window.addEventListener('load', () => { setTimeout(() => window.print(), 260); });</script>
</body>
</html>`;
}

export function openClient360PrintWindow(payload: Client360Payload, themeId: A4ThemeId = 'executivo'): boolean {
  const html = buildClient360PrintHtml(payload, themeId);
  return openHtmlPrintWindow(html);
}
