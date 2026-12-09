/**
 * Modelo de Relatório Executivo A4 (PDF/Impressão) portado de
 * secretaria-saude/src/app/relatorio/marcacao/print/relatorio-marcacao-print-client.tsx
 * e adaptado para todos os relatórios em PDF do ZapFlow OS.
 */
import type { BootstrapData } from '../types';
import { escapeHtml, openHtmlPrintWindow } from './proposal-a4';

const TEAL = '#0D9488';
const TEXT_PRIMARY = '#0F172A';
const TEXT_SECONDARY = '#334155';
const TEXT_LABEL = '#64748B';
const BORDER_SEP = '#E2E8F0';
const BG_SUBTLE = '#F8FAFC';

type KpiItem = {
  label: string;
  value: string;
  sub?: string;
  trend?: 'up' | 'down' | 'flat';
  trendLabel?: string;
};

type DonutItem = { label: string; value: number; color: string };
type BarItem = { label: string; value: number; formatted?: string };

type ReportSection = {
  kicker: string;
  title: string;
  kpis?: KpiItem[];
  donut?: { title: string; items: DonutItem[] };
  bars?: { title: string; items: BarItem[] };
  table?: { title?: string; columns: string[]; rows: string[][] };
  insights?: string[];
};

type ExecutiveReportSpec = {
  workspaceName: string;
  reportTitle: string;
  subtitle: string;
  periodLabel: string;
  sections: ReportSection[];
};

const money = (v: number) => Number(v || 0).toLocaleString('ar', { style: 'currency', currency: 'SDG' });

function trunc(s: string, max: number) {
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

function buildDonutSvg(items: DonutItem[]): string {
  const svgW = 220;
  const chartH = 114;
  const innerR = 30;
  const outerR = 48;
  const cx = svgW / 2;
  const cy = chartH / 2 + 4;
  const total = items.reduce((s, d) => s + d.value, 0) || 1;
  const active = items.filter((d) => d.value > 0);
  const legendStartY = chartH + 12;
  const totalH = legendStartY + Math.max(1, active.length) * 14 + 8;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgW} ${totalH}" width="220" height="${totalH}" style="display:block">`;
  let angle = -Math.PI / 2;
  if (active.length === 0) {
    svg += `<circle cx="${cx}" cy="${cy}" r="${(innerR + outerR) / 2}" fill="none" stroke="${BORDER_SEP}" stroke-width="${outerR - innerR}"/>`;
  } else if (active.length === 1) {
    svg += `<circle cx="${cx}" cy="${cy}" r="${(innerR + outerR) / 2}" fill="none" stroke="${active[0].color}" stroke-width="${outerR - innerR}"/>`;
  } else {
    for (const item of active) {
      const slice = (item.value / total) * Math.PI * 2;
      const x1o = cx + outerR * Math.cos(angle);
      const y1o = cy + outerR * Math.sin(angle);
      const x2o = cx + outerR * Math.cos(angle + slice);
      const y2o = cy + outerR * Math.sin(angle + slice);
      const x1i = cx + innerR * Math.cos(angle + slice);
      const y1i = cy + innerR * Math.sin(angle + slice);
      const x2i = cx + innerR * Math.cos(angle);
      const y2i = cy + innerR * Math.sin(angle);
      const large = slice > Math.PI ? 1 : 0;
      svg += `<path d="M ${x1o} ${y1o} A ${outerR} ${outerR} 0 ${large} 1 ${x2o} ${y2o} L ${x1i} ${y1i} A ${innerR} ${innerR} 0 ${large} 0 ${x2i} ${y2i} Z" fill="${item.color}"/>`;
      angle += slice;
    }
  }
  svg += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="15" font-weight="800" fill="${TEXT_PRIMARY}" font-family="Plus Jakarta Sans,Inter,sans-serif">${items.reduce((s, d) => s + d.value, 0).toLocaleString('ar')}</text>`;
  svg += `<text x="${cx}" y="${cy + 12}" text-anchor="middle" font-size="8" fill="${TEXT_LABEL}" font-family="Plus Jakarta Sans,Inter,sans-serif">TOTAL</text>`;

  let ly = legendStartY;
  for (const item of active) {
    const pct = ((item.value / total) * 100).toFixed(1);
    svg += `<rect x="8" y="${ly - 8}" width="8" height="8" rx="1.5" fill="${item.color}"/>`;
    svg += `<text x="22" y="${ly}" font-size="8.5" fill="${TEXT_SECONDARY}" font-family="Plus Jakarta Sans,Inter,sans-serif">${escapeHtml(trunc(item.label, 24))} (${pct}%)</text>`;
    ly += 14;
  }
  svg += '</svg>';
  return svg;
}

function buildBarsSvg(items: BarItem[]): string {
  const maxVal = Math.max(1, ...items.map((i) => i.value));
  const rowH = 26;
  const h = Math.max(40, items.length * rowH + 10);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 ${h}" width="100%" height="${h}" style="display:block">`;
  items.slice(0, 8).forEach((it, idx) => {
    const y = idx * rowH + 6;
    const w = Math.max(6, Math.round((it.value / maxVal) * 200));
    svg += `<text x="0" y="${y + 12}" font-size="9.5" fill="${TEXT_SECONDARY}" font-family="Plus Jakarta Sans,Inter,sans-serif">${escapeHtml(trunc(it.label, 22))}</text>`;
    svg += `<rect x="132" y="${y + 2}" width="200" height="12" rx="6" fill="#F1F5F9"/>`;
    svg += `<rect x="132" y="${y + 2}" width="${w}" height="12" rx="6" fill="${TEAL}"/>`;
    svg += `<text x="340" y="${y + 12}" font-size="9.5" font-weight="700" fill="${TEXT_PRIMARY}" font-family="IBM Plex Mono,monospace">${escapeHtml(it.formatted ?? String(it.value))}</text>`;
  });
  svg += '</svg>';
  return svg;
}

function renderKpiCard(k: KpiItem): string {
  const pillBg = k.trend === 'up' ? '#F0FDF4' : k.trend === 'down' ? '#FEF2F2' : BG_SUBTLE;
  const pillColor = k.trend === 'up' ? '#16A34A' : k.trend === 'down' ? '#DC2626' : TEXT_LABEL;
  return `<div class="kpi">
    <div class="kpi-top">
      <span class="kpi-label">${escapeHtml(k.label)}</span>
      ${k.trendLabel ? `<span class="kpi-pill" style="background:${pillBg};color:${pillColor};">${escapeHtml(k.trendLabel)}</span>` : ''}
    </div>
    <div class="kpi-val">${escapeHtml(k.value)}</div>
    ${k.sub ? `<div class="kpi-sub">${escapeHtml(k.sub)}</div>` : ''}
  </div>`;
}

function renderTable(columns: string[], rows: string[][]): string {
  const head = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const body = rows.length
    ? rows.map((r) => `<tr>${r.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${columns.length}" style="color:${TEXT_LABEL};text-align:center;padding:16px;">لا شيء registro encontrado.</td></tr>`;
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

export function buildExecutiveReportHtml(spec: ExecutiveReportSpec): string {
  const now = new Date();
  const dateStr = now.toLocaleDateString('ar');
  const timeStr = now.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
  const totalPages = 1 + spec.sections.length;

  const coverPage = `
  <section class="page cover">
    <div class="cover-bar"></div>
    <svg width="78" height="78" viewBox="0 0 90 90" style="margin-bottom:28px" aria-hidden="true">
      <rect x="15" y="15" width="48" height="48" rx="8" fill="${TEAL}" opacity="0.22" transform="rotate(45 39 39)" />
      <rect x="27" y="27" width="48" height="48" rx="8" fill="${TEAL}" opacity="0.34" transform="rotate(45 51 51)" />
    </svg>
    <div class="cover-kicker">${escapeHtml(spec.workspaceName.toUpperCase())} · التقرير التنفيذي</div>
    <h1 class="cover-title">${escapeHtml(spec.reportTitle)}</h1>
    <p class="cover-sub">${escapeHtml(spec.subtitle)}</p>
    <div class="cover-meta">
      <div><span>فترة المرجع</span><strong>${escapeHtml(spec.periodLabel)}</strong></div>
      <div><span>صدر في</span><strong>${dateStr} الساعة ${timeStr}</strong></div>
      <div><span>مصدر البيانات</span><strong>قاعدة SQLite المحلية (sud-ai)</strong></div>
      <div><span>الأقسام</span><strong>${spec.sections.length} دفاتر تحليلية</strong></div>
    </div>
    <div class="page-footer">
      <span>${escapeHtml(spec.reportTitle)}</span>
      <span>الصفحة 1 من ${totalPages}</span>
      <span>${dateStr} ${timeStr}</span>
    </div>
  </section>`;

  const sectionPages = spec.sections
    .map((sec, idx) => {
      const pageNum = idx + 2;
      const isLast = idx === spec.sections.length - 1;
      return `
      <section class="page ${isLast ? 'last' : ''}">
        <div class="page-header">
          <div class="page-header-row">
            <span>${escapeHtml(spec.workspaceName.toUpperCase())} — عمليات CRM</span>
            <span>${escapeHtml(sec.kicker)}</span>
          </div>
          <div class="sep"></div>
        </div>

        <div class="sec-title">
          <div class="sec-kicker">${escapeHtml(sec.kicker)}</div>
          <h2>${escapeHtml(sec.title)}</h2>
        </div>

        ${sec.kpis?.length ? `<div class="kpi-grid">${sec.kpis.map(renderKpiCard).join('')}</div>` : ''}

        ${sec.donut || sec.bars ? `<div class="charts-row">
          ${sec.donut ? `<div class="chart-box"><div class="chart-title">${escapeHtml(sec.donut.title)}</div>${buildDonutSvg(sec.donut.items)}</div>` : ''}
          ${sec.bars ? `<div class="chart-box grow"><div class="chart-title">${escapeHtml(sec.bars.title)}</div>${buildBarsSvg(sec.bars.items)}</div>` : ''}
        </div>` : ''}

        ${sec.table ? `<div class="table-wrap">
          ${sec.table.title ? `<div class="chart-title">${escapeHtml(sec.table.title)}</div>` : ''}
          ${renderTable(sec.table.columns, sec.table.rows)}
        </div>` : ''}

        ${sec.insights?.length ? `<div class="insights">
          <div class="insights-title">رؤى تنفيذية</div>
          ${sec.insights.map((txt) => `<p><span>▪</span><span>${escapeHtml(txt)}</span></p>`).join('')}
        </div>` : ''}

        <div class="page-footer">
          <span>${escapeHtml(spec.reportTitle)}</span>
          <span>Página ${pageNum} من ${totalPages}</span>
          <span>${dateStr} ${timeStr}</span>
        </div>
      </section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="ar">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(spec.reportTitle)}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      color: ${TEXT_PRIMARY};
      font-family: 'Plus Jakarta Sans', Inter, system-ui, -apple-system, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      width: 210mm;
      min-height: 297mm;
      margin: 18px auto;
      padding: 18mm 18mm 26mm;
      background: #ffffff;
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 16px;
      box-shadow: 0 8px 28px rgba(15, 23, 42, 0.14);
      page-break-after: always;
    }
    .page.last { page-break-after: auto; }
    .cover { justify-content: center; padding-left: 24mm; }
    .cover-bar { position: absolute; left: 0; top: 0; bottom: 0; width: 10mm; background: ${TEAL}; }
    .cover-kicker { font-size: 10px; font-weight: 700; letter-spacing: 2px; color: ${TEAL}; text-transform: uppercase; margin-bottom: 10px; }
    .cover-title { font-size: 32px; font-weight: 800; letter-spacing: -0.6px; margin: 0 0 12px; color: ${TEXT_PRIMARY}; line-height: 1.15; }
    .cover-sub { font-size: 14px; color: ${TEXT_SECONDARY}; margin: 0 0 32px; max-width: 56ch; line-height: 1.55; }
    .cover-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 24px; padding-top: 20px; border-top: 1px solid ${BORDER_SEP}; }
    .cover-meta span { display: block; font-size: 9px; font-weight: 700; letter-spacing: 1px; color: ${TEXT_LABEL}; }
    .cover-meta strong { display: block; font-size: 13px; color: ${TEXT_PRIMARY}; margin-top: 3px; }
    .page-header-row { display: flex; justify-content: space-between; font-size: 9px; color: ${TEXT_LABEL}; font-weight: 600; letter-spacing: 0.4px; }
    .sep { height: 1px; background: ${BORDER_SEP}; margin-top: 7px; }
    .sec-title { border-left: 3px solid ${TEAL}; padding-left: 12px; }
    .sec-kicker { font-size: 9.5px; letter-spacing: 1.8px; color: ${TEAL}; text-transform: uppercase; font-weight: 700; }
    .sec-title h2 { margin: 2px 0 0; font-size: 21px; font-weight: 800; letter-spacing: -0.4px; color: ${TEXT_PRIMARY}; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .kpi { border: 1px solid ${BORDER_SEP}; border-radius: 10px; padding: 12px; background: ${BG_SUBTLE}; }
    .kpi-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 6px; }
    .kpi-label { font-size: 10px; font-weight: 600; color: ${TEXT_LABEL}; }
    .kpi-pill { font-size: 9px; font-weight: 700; padding: 2px 6px; border-radius: 999px; }
    .kpi-val { font-size: 18px; font-weight: 800; color: ${TEXT_PRIMARY}; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 10px; color: ${TEXT_LABEL}; margin-top: 2px; }
    .charts-row { display: flex; gap: 14px; align-items: stretch; }
    .chart-box { border: 1px solid ${BORDER_SEP}; border-radius: 10px; padding: 14px; background: #ffffff; }
    .chart-box.grow { flex: 1; }
    .chart-title { font-size: 11px; font-weight: 700; color: ${TEXT_SECONDARY}; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.6px; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    thead th { text-align: left; background: #F1F5F9; color: ${TEXT_SECONDARY}; padding: 8px 10px; font-weight: 700; border-bottom: 1px solid #CBD5E1; }
    tbody td { padding: 8px 10px; border-bottom: 1px solid ${BORDER_SEP}; color: ${TEXT_PRIMARY}; font-variant-numeric: tabular-nums; }
    .insights { margin-top: auto; padding: 14px 18px; background: ${BG_SUBTLE}; border-radius: 0 8px 8px 0; border-left: 3px solid ${TEAL}; }
    .insights-title { font-size: 9.5px; font-weight: 800; letter-spacing: 1.4px; color: ${TEAL}; margin-bottom: 6px; }
    .insights p { margin: 0 0 5px; font-size: 11.5px; color: ${TEXT_SECONDARY}; line-height: 1.55; display: flex; gap: 8px; }
    .insights p span:first-child { color: ${TEAL}; }
    .page-footer { position: absolute; bottom: 12mm; left: 18mm; right: 18mm; border-top: 1px solid ${BORDER_SEP}; padding-top: 7px; display: flex; justify-content: space-between; font-size: 9px; color: ${TEXT_LABEL}; }
    @media print {
      html, body { background: #ffffff; }
      .page { margin: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  ${coverPage}
  ${sectionPages}
  <script>window.addEventListener('load', () => { setTimeout(() => window.print(), 220); });</script>
</body>
</html>`;
}

export function openDailyCloseExecutiveReport(data: BootstrapData, workspaceName = 'sud-ai') {
  const dc = data.dailyClose;
  const marginPct = dc.totalSales > 0 ? Math.round((dc.netProfit / dc.totalSales) * 100) : 0;
  const html = buildExecutiveReportHtml({
    workspaceName,
    reportTitle: 'التقرير التنفيذي — الإقفال والصندوق',
    subtitle: 'ملخص مالي لليوم مع المبيعات والتكاليف التشغيلية والربح الصافي والطلبات وتنبيه إعادة التوريد.',
    periodLabel: `إقفال ${dc.date}`,
    sections: [
      {
        kicker: 'القسم 01 · مالية اليوم',
        title: 'ملخص الصندوق والنتيجة',
        kpis: [
          { label: 'المبيعات', value: money(dc.totalSales), trend: dc.totalSales > 0 ? 'up' : 'flat', trendLabel: `${dc.ordersCount} طلب` },
          { label: 'التكاليف المسجّلة', value: money(dc.totalExpenses), trend: dc.totalExpenses > 0 ? 'down' : 'flat', trendLabel: `${data.expenses.length} عنصر` },
          { label: 'الربح الصافي', value: money(dc.netProfit), trend: dc.netProfit >= 0 ? 'up' : 'down', trendLabel: `هامش ${marginPct}%` },
          { label: 'إعادة التوريد', value: String(dc.lowStock.length), sub: 'عناصر تحت الحد الأدنى', trend: dc.lowStock.length > 0 ? 'down' : 'up', trendLabel: dc.lowStock.length > 0 ? 'تنبيه' : 'جيد' },
        ],
        donut: {
          title: 'الإيرادات مقابل التكاليف',
          items: [
            { label: 'الربح الصافي', value: Math.max(0, dc.netProfit), color: '#0D9488' },
            { label: 'التكاليف التشغيلية', value: Math.max(0, dc.totalExpenses), color: '#D97706' },
          ],
        },
        bars: {
          title: 'أحدث الطلبات',
          items: data.orders.slice(0, 6).map((o) => ({ label: o.customer_name, value: Number(o.total_amount || 0), formatted: money(o.total_amount) })),
        },
        table: {
          title: 'الأوامر والطلبات',
          columns: ['العميل', 'العنصر', 'الكمية', 'المرحلة', 'الإجمالي'],
          rows: data.orders.slice(0, 14).map((o) => [o.customer_name, o.item_name, String(o.quantity), o.op_stage, money(o.total_amount)]),
        },
        insights: [
          `المبيعات المجمّعة في ${money(dc.totalSales)} بهامش صافٍ قدره ${marginPct}% (${money(dc.netProfit)}).`,
          dc.lowStock.length > 0
            ? `${dc.lowStock.length} عنصر وصل إلى الحد الأدنى ويحتاج إعادة توريد.`
            : 'المخزون جيد: لا عنصر تحت الحد الأدنى المضبوط.',
        ],
      },
    ],
  });
  openHtmlPrintWindow(html);
}

export function openDashboardExecutiveReport(data: BootstrapData, workspaceName = 'sud-ai') {
  const totalPipeline = data.contacts.reduce((s, c) => s + Number(c.deal_value || 0), 0);
  const stageCounts: Record<string, number> = {};
  for (const c of data.contacts) stageCounts[c.stage] = (stageCounts[c.stage] || 0) + 1;
  const stageColors = ['#0D9488', '#2563EB', '#D97706', '#16A34A', '#64748B'];

  const html = buildExecutiveReportHtml({
    workspaceName,
    reportTitle: 'التقرير التنفيذي — عمليات CRM',
    subtitle: 'نظرة شاملة على مسار المبيعات والعروض والطلبات التشغيلية ومبيعات sud-ai.',
    periodLabel: `الوضع في ${new Date().toLocaleDateString('ar')}`,
    sections: [
      {
        kicker: 'القسم 01 · النظرة التجارية',
        title: 'المسار وجهات الاتصال والعروض',
        kpis: [
          { label: 'جهات الاتصال في CRM', value: String(data.contacts.length), trend: 'up', trendLabel: 'قاعدة نشطة' },
          { label: 'إجمالي المسار', value: money(totalPipeline), trend: 'up', trendLabel: 'قيد التفاوض' },
          { label: 'العروض', value: String(data.proposals.length), sub: `${data.proposals.filter((p) => p.status === 'accepted').length} مقبولة` },
          { label: 'ربح اليوم', value: money(data.dailyClose.netProfit), trend: data.dailyClose.netProfit >= 0 ? 'up' : 'down', trendLabel: `${data.orders.length} طلب` },
        ],
        donut: {
          title: 'التوزيع حسب المرحلة',
          items: Object.entries(stageCounts).map(([label, value], i) => ({ label, value, color: stageColors[i % stageColors.length] })),
        },
        bars: {
          title: 'أكبر الفرص',
          items: [...data.contacts]
            .sort((a, b) => Number(b.deal_value || 0) - Number(a.deal_value || 0))
            .slice(0, 6)
            .map((c) => ({ label: c.name, value: Number(c.deal_value || 0), formatted: money(c.deal_value) })),
        },
        table: {
          title: 'المحفظة النشطة',
          columns: ['العميل', 'WhatsApp', 'المجال', 'المرحلة', 'المبلغ'],
          rows: data.contacts.slice(0, 15).map((c) => [c.name, c.phone, c.niche, c.stage, money(c.deal_value)]),
        },
        insights: [
          `مسار المبيعات يبلغ ${money(totalPipeline)} موزعاً على ${data.contacts.length} جهة اتصال نشطة.`,
          `وحدة العروض تسجّل ${data.proposals.length} مستند و ${data.meetings.length} اجتماع في المواعيد.`,
        ],
      },
    ],
  });
  openHtmlPrintWindow(html);
}

export function openProposalsExecutiveReport(data: BootstrapData, workspaceName = 'sud-ai') {
  const openAmt = data.proposals.filter((p) => ['draft', 'sent'].includes(p.status)).reduce((s, p) => s + Number(p.amount || 0), 0);
  const accAmt = data.proposals.filter((p) => p.status === 'accepted').reduce((s, p) => s + Number(p.amount || 0), 0);
  const html = buildExecutiveReportHtml({
    workspaceName,
    reportTitle: 'التقرير التنفيذي — العروض التجارية',
    subtitle: 'ملخص العروض المسودة والمرسلة والمقبولة والمرفوضة مع القيم ومعدل التحويل.',
    periodLabel: `صدر في ${new Date().toLocaleDateString('ar')}`,
    sections: [
      {
        kicker: 'القسم 01 · المبيعات والعروض',
        title: 'أداء العروض',
        kpis: [
          { label: 'إجمالي المُصدر', value: String(data.proposals.length) },
          { label: 'المبلغ المفتوح', value: money(openAmt), trend: 'flat', trendLabel: 'مسودة + مرسلة' },
          { label: 'القيمة المقبولة', value: money(accAmt), trend: accAmt > 0 ? 'up' : 'flat', trendLabel: 'مغلق' },
          { label: 'المرفوضة', value: String(data.proposals.filter((p) => p.status === 'rejected').length) },
        ],
        donut: {
          title: 'حالة العروض',
          items: [
            { label: 'مسودة', value: data.proposals.filter((p) => p.status === 'draft').length, color: '#64748B' },
            { label: 'مرسلة', value: data.proposals.filter((p) => p.status === 'sent').length, color: '#2563EB' },
            { label: 'مقبولة', value: data.proposals.filter((p) => p.status === 'accepted').length, color: '#16A34A' },
            { label: 'مرفوضة', value: data.proposals.filter((p) => p.status === 'rejected').length, color: '#DC2626' },
          ],
        },
        table: {
          title: 'قائمة العروض',
          columns: ['العنوان', 'العميل', 'الحالة', 'التاريخ', 'المبلغ'],
          rows: data.proposals.map((p) => [p.title, p.contact_name || 'العميل', p.status, new Date(p.created_at).toLocaleDateString('ar'), money(p.amount)]),
        },
        insights: [
          `إجمالي المفتوح في العروض: ${money(openAmt)}؛ والقيمة المقبولة: ${money(accAmt)}.`,
        ],
      },
    ],
  });
  openHtmlPrintWindow(html);
}
