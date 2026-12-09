import { buildA4ThemeCss, getA4Theme, type A4ThemeId } from './a4-layout-themes';

/**
 * Dimensões oficiais A4 (ISO 216) e motor de folha A4 portados de secretaria-saude/src/lib/guia
 * adaptados para Propostas Comerciais no ZapFlow OS.
 */
export const A4_LARGURA_MM = 210;
export const A4_ALTURA_MM = 297;
export const A4_LARGURA_CM = 21;
export const MM_POR_INCH = 25.4;
export const DPI_REFERENCIA_TELA = 96;

export function mmParaPx(mm: number): number {
  return (mm / MM_POR_INCH) * DPI_REFERENCIA_TELA;
}

export function cmParaPx(cm: number): number {
  return mmParaPx(cm * 10);
}

/** Largura A4 em px a 96 DPI (794px). */
export const A4_LARGURA_PX = Math.round(mmParaPx(A4_LARGURA_MM));
/** Altura A4 em px a 96 DPI (1123px). */
export const A4_ALTURA_PX = Math.round(mmParaPx(A4_ALTURA_MM));

export type ProposalMarginsCm = {
  superior: number;
  inferior: number;
  esquerda: number;
  direita: number;
  cabecalhoTopo: number;
  rodapeBase: number;
};

export const DEFAULT_PROPOSAL_MARGINS: ProposalMarginsCm = {
  superior: 2.8,
  inferior: 2.2,
  esquerda: 2.5,
  direita: 2.2,
  cabecalhoTopo: 1.0,
  rodapeBase: 1.0,
};

export type ProposalA4Sections = {
  cabecalho: string;
  corpo: string;
  rodape: string;
};

export type ProposalVariable = {
  token: string;
  label: string;
  group: 'العميل' | 'عرض سعر' | 'Empresa';
};

export const PROPOSAL_VARIABLES: ProposalVariable[] = [
  { token: '{{cliente.nome}}', label: 'اسم العميل', group: 'العميل' },
  { token: '{{cliente.telefone}}', label: 'WhatsApp العميل', group: 'العميل' },
  { token: '{{cliente.etapa}}', label: 'المرحلة في المسار', group: 'العميل' },
  { token: '{{cliente.dor}}', label: 'الاحتياج (CRM)', group: 'العميل' },
  { token: '{{produto.nome}}', label: 'المنتج / الخدمة', group: 'عرض سعر' },
  { token: '{{proposta.titulo}}', label: 'عنوان المستند', group: 'عرض سعر' },
  { token: '{{proposta.valor}}', label: 'المبلغ المنسّق (ج.س)', group: 'عرض سعر' },
  { token: '{{proposta.data}}', label: 'تاريخ الإصدار', group: 'عرض سعر' },
  { token: '{{proposta.validade}}', label: 'الصلاحية', group: 'عرض سعر' },
  { token: '{{proposta.codigo}}', label: 'الرمز', group: 'عرض سعر' },
  { token: '{{ia.escopo}}', label: 'المحتوى المنشأ بالذكاء الاصطناعي', group: 'عرض سعر' },
  { token: '{{empresa.nome}}', label: 'اسم مساحة العمل', group: 'Empresa' },
  { token: '{{operador.nome}}', label: 'المسؤول', group: 'Empresa' },
  { token: '{{pix.chave}}', label: 'مفتاح Pix', group: 'Empresa' },
];

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function textToProposalBodyHtml(text: string): string {
  const trimmed = String(text || '').trim();
  if (!trimmed) return '<p>اشرح النطاق والتسليمات والاستثمار والخطوات التالية.</p>';
  if (trimmed.startsWith('<') && (trimmed.includes('</p>') || trimmed.includes('</div>') || trimmed.includes('</table>'))) {
    return trimmed;
  }
  return trimmed
    .split(/\n\s*\n/)
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.every((l) => l.startsWith('•') || l.startsWith('- '))) {
        const items = lines.map((l) => `<li>${escapeHtml(l.replace(/^[•-]\s*/, ''))}</li>`).join('');
        return `<ul style="margin:6px 0 10px 18px;padding:0;">${items}</ul>`;
      }
      return `<p style="margin:0 0 10px;">${lines.map(escapeHtml).join('<br/>')}</p>`;
    })
    .join('');
}

export function defaultHeaderHtml(systemName = 'sud-ai'): string {
  return `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0f172a;padding-bottom:8px;">
    <div>
      <div style="font-size:13pt;font-weight:700;letter-spacing:-0.02em;color:#0f172a;">${escapeHtml(systemName)}</div>
      <div style="font-size:8.5pt;color:#475569;">عرض سعر تجاري · {{proposta.codigo}}</div>
    </div>
    <div style="text-align:right;font-size:8.5pt;color:#475569;">
      <div>الإصدار: {{proposta.data}}</div>
      <div>الصلاحية: {{proposta.validade}}</div>
    </div>
  </div>`;
}

export function defaultFooterHtml(systemName = 'sud-ai'): string {
  return `<div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #cbd5e1;padding-top:6px;font-size:8pt;color:#64748b;">
    <span>${escapeHtml(systemName)} · عرض سعر مبيعات</span>
    <span>العميل: {{cliente.nome}} · الاستثمار: {{proposta.valor}}</span>
  </div>`;
}

export function signatureBlockHtml(): string {
  return `<div style="margin-top:28px;padding-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:32px;page-break-inside:avoid;">
    <div style="text-align:center;">
      <div style="border-top:1px solid #334155;padding-top:6px;font-size:9.5pt;font-weight:700;color:#0f172a;">{{empresa.nome}}</div>
      <div style="font-size:8.5pt;color:#64748b;">المسؤول مبيعات</div>
    </div>
    <div style="text-align:center;">
      <div style="border-top:1px solid #334155;padding-top:6px;font-size:9.5pt;font-weight:700;color:#0f172a;">{{cliente.nome}}</div>
      <div style="font-size:8.5pt;color:#64748b;">بالموافقة · التاريخ: ____/____/______</div>
    </div>
  </div>`;
}

export function fillProposalVariables(html: string, vars: Record<string, string>): string {
  let out = html;
  for (const [token, val] of Object.entries(vars)) {
    out = out.split(token).join(escapeHtml(val));
  }
  return out;
}

export function buildProposalPrintHtml(
  sections: ProposalA4Sections,
  margins: ProposalMarginsCm,
  title: string,
  themeId: A4ThemeId = 'executivo',
): string {
  const theme = getA4Theme(themeId);
  const mTop = Math.round(cmParaPx(margins.superior));
  const mBottom = Math.round(cmParaPx(margins.inferior));
  const mLeft = Math.round(cmParaPx(margins.esquerda));
  const mRight = Math.round(cmParaPx(margins.direita));
  const hTop = Math.round(cmParaPx(margins.cabecalhoTopo));
  const fBottom = Math.round(cmParaPx(margins.rodapeBase));

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Amiri:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" />
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #e2e8f0; font-family: ${theme.fontFamily}; text-align: start; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .guia-folha-a4 {
      position: relative;
      width: ${A4_LARGURA_PX}px;
      min-height: ${A4_ALTURA_PX}px;
      margin: 24px auto;
      background: ${theme.pageBg};
      color: ${theme.textColor};
      font-size: 10.5pt;
      line-height: 1.7;
      direction: rtl;
      text-align: start;
      box-shadow: 0 8px 32px rgba(15, 23, 42, 0.16);
      overflow: hidden;
    }
    .guia-cabecalho {
      position: absolute;
      top: ${hTop}px;
      left: ${mLeft}px;
      right: ${mRight}px;
    }
    .guia-corpo {
      padding: ${mTop}px ${mRight}px ${mBottom}px ${mLeft}px;
    }
    .guia-rodape {
      position: absolute;
      bottom: ${fBottom}px;
      left: ${mLeft}px;
      right: ${mRight}px;
    }
    ${buildA4ThemeCss(theme)}
    @media print {
      html, body { background: #ffffff; }
      .guia-folha-a4 { margin: 0; box-shadow: none; width: 210mm; min-height: 297mm; }
    }
  </style>
</head>
<body>
  <div class="guia-folha-a4 guia-themed-sheet">
    ${theme.sideBarColor ? '<div class="a4-sidebar-accent"></div>' : ''}
    <div class="guia-cabecalho">${sections.cabecalho}</div>
    <div class="guia-corpo">${sections.corpo}</div>
    <div class="guia-rodape">${sections.rodape}</div>
  </div>
  <script>window.addEventListener('load', () => { setTimeout(() => window.print(), 220); });</script>
</body>
</html>`;
}

export function openHtmlPrintWindow(html: string): boolean {
  const win = window.open('', '_blank', 'width=960,height=1080');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
