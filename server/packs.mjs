import { safeFetch } from './net-guard.mjs';
// Pacotes de Superpoderes por Nicho (Advogado DataJud CNJ, Nutri, Agência/Site, Loja/Estoque, Imobiliária, Infoprodutor)

export const NICHE_PACKS = [
  {
    id: 'advogado',
    name: 'المحاماة · DataJud CNJ',
    tagline: 'استعلام فعلي في API العامة للمجلس القضائي مع تبسيط المصطلحات وملخص القضية',
    color: '#6366f1',
    tools: ['query_datajud_process', 'summarize_case'],
    sampleTrigger: 'أرسل رقم CNJ (مثال: 0000832-35.2018.4.01.3202)',
  },
  {
    id: 'nutricionista',
    name: 'التغذية والعيادات',
    tagline: 'استمارة موجهة وحساب مؤشر الكتلة والسعرات وحزمة جلسات ومتابعة تلقائية',
    color: '#10b981',
    tools: ['nutri_assessment', 'schedule_return'],
    sampleTrigger: 'يحسب مؤشر الكتلة والهدف ويقترح خطة غذائية',
  },
  {
    id: 'agencia',
    name: 'الوكالات وبيع المواقع',
    tagline: 'تدقيق مباشر لموقع العميل المحتمل (HTTPS والهاتف والعنوان وزر الإجراء) مع عرض تجاري',
    color: '#f59e0b',
    tools: ['audit_lead_website', 'create_proposal'],
    sampleTrigger: 'أدخل رابط العميل (مثال: https://example.com)',
  },
  {
    id: 'loja',
    name: 'المتاجر والمخزون الفعلي',
    tagline: 'استعلام المخزون الفعلي فوراً وحجز الوحدة وإتمام الطلب في WhatsApp',
    color: '#ec4899',
    tools: ['check_stock', 'reserve_stock'],
    sampleTrigger: 'يتحقق من التوفر ويحجز عنصراً من الكتالوج',
  },
  {
    id: 'imobiliaria',
    name: 'العقارات والوسطاء',
    tagline: 'يؤهّل الشراء أو الإيجار والحي ونطاق السعر ويجدول زيارة العقار',
    color: '#06b6d4',
    tools: ['qualify_property'],
    sampleTrigger: 'يستخرج الحي وعدد الغرف ونطاق السعر إلى الملف',
  },
  {
    id: 'infoprodutor',
    name: 'المنتجات الرقمية والإرشاد',
    tagline: 'يقيّم مستوى المتعلم ويقترح العرض الأنسب ويجدول مكالمة في Meet',
    color: '#a855f7',
    tools: ['match_offer', 'schedule_meet'],
    sampleTrigger: 'يوجّه العميل المحتمل إلى الإرشاد أو الدورة الأنسب',
  },
];

// Chave pública oficial divulgada pelo CNJ na documentação do DataJud:
// https://datajud-wiki.cnj.jus.br/api-publica/acesso
const DATAJUD_PUBLIC_KEY =
  'APIKey cDZHYzlZa0JadVREZDJCendQbXY6SkJlTzNjLV9TRENyQk1RdnFKZGRQdw==';

const TRF_MAP = { '01': 'trf1', '02': 'trf2', '03': 'trf3', '04': 'trf4', '05': 'trf5', '06': 'trf6' };
const TJ_MAP = {
  '01': 'tjac', '02': 'tjal', '03': 'tjap', '04': 'tjam', '05': 'tjba', '06': 'tjce', '07': 'tjdft',
  '08': 'tjes', '09': 'tjgo', '10': 'tjma', '11': 'tjmt', '12': 'tjms', '13': 'tjmg', '14': 'tjpa',
  '15': 'tjpb', '16': 'tjpr', '17': 'tjpe', '18': 'tjpi', '19': 'tjrj', '20': 'tjrn', '21': 'tjrs',
  '22': 'tjro', '23': 'tjrr', '24': 'tjsc', '25': 'tjse', '26': 'tjsp', '27': 'tjto',
};

export function resolveDataJudAlias(cnjNumber) {
  const digits = String(cnjNumber || '').replace(/\D/g, '');
  if (digits.length !== 20) return null;
  const ramo = digits.slice(13, 14); // 4 = Federal, 5 = Trabalho, 8 = Estadual
  const trib = digits.slice(14, 16);
  if (ramo === '4' && TRF_MAP[trib]) return { alias: `api_publica_${TRF_MAP[trib]}`, tribunal: TRF_MAP[trib].toUpperCase(), digits };
  if (ramo === '5') return { alias: `api_publica_trt${Number(trib)}`, tribunal: `TRT${Number(trib)}`, digits };
  if (ramo === '8' && TJ_MAP[trib]) return { alias: `api_publica_${TJ_MAP[trib]}`, tribunal: TJ_MAP[trib].toUpperCase(), digits };
  return null;
}

export function translateLegalMove(moveName = '') {
  const m = moveName.toLowerCase();
  if (m.includes('conclus')) return 'أُحيلت القضية إلى مكتب القاضي للدراسة وإصدار قرار.';
  if (m.includes('juntada')) return 'أُضيف مستند أو طلب جديد إلى ملف القضية.';
  if (m.includes('intima')) return 'أرسلت المحكمة إشعاراً رسمياً يفتح مهلة للرد.';
  if (m.includes('senten') || m.includes('julg')) return 'أصدر القاضي قراراً أو حكماً في الطلب.';
  if (m.includes('audi')) return 'حدث تحرك يتعلق بجلسة القضية.';
  if (m.includes('alvar') || m.includes('exped')) return 'أصدرت المحكمة مستنداً رسمياً (مثل إذن أو خطاب).';
  if (m.includes('arquiv')) return 'أُغلقت القضية أو حُفظت في المحكمة.';
  return `تحرك جديد مسجّل في المحكمة: "${moveName}".`;
}

export async function queryDataJudProcess(cnjNumber) {
  const info = resolveDataJudAlias(cnjNumber);
  if (!info) {
    return { ok: false, error: 'رقم CNJ غير صالح. استخدم العشرين رقماً.' };
  }
  const url = `https://api-publica.datajud.cnj.jus.br/${info.alias}/_search`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: DATAJUD_PUBLIC_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: { match: { numeroProcesso: info.digits } },
      }),
    });
    if (!res.ok) {
      return { ok: false, tribunal: info.tribunal, error: `أعاد DataJud الرمز HTTP ${res.status}` };
    }
    const data = await res.json();
    const hit = data?.hits?.hits?.[0]?._source;
    if (!hit) {
      return {
        ok: false,
        tribunal: info.tribunal,
        error: 'القضية غير موجودة في DataJud العام (قد تكون سرية أو غير مفهرسة بعد).',
      };
    }
    const movimentos = Array.isArray(hit.movimentos)
      ? [...hit.movimentos]
          .sort((a, b) => String(b.dataHora || '').localeCompare(String(a.dataHora || '')))
          .slice(0, 5)
          .map((mv) => ({
            data: mv.dataHora,
            nome: mv.nome,
            traducao: translateLegalMove(mv.nome),
          }))
      : [];
    return {
      ok: true,
      tribunal: hit.tribunal || info.tribunal,
      numeroProcesso: hit.numeroProcesso,
      classe: hit.classe?.nome || 'غير مذكورة',
      orgaoJulgador: hit.orgaoJulgador?.nome || 'غير مذكور',
      assuntos: (hit.assuntos || []).map((a) => a.nome).filter(Boolean).slice(0, 4),
      ultimaAtualizacao: hit.dataHoraUltimaAtualizacao,
      movimentos,
      resumoCliente: movimentos[0]
        ? `آخر تحديث في ${String(movimentos[0].data || '').slice(0, 10)}: ${movimentos[0].traducao}`
        : 'عُثر على القضية دون تحركات عامة مسجّلة.',
    };
  } catch (err) {
    return { ok: false, tribunal: info.tribunal, error: `فشل استعلام DataJud: ${err.message}` };
  }
}

export async function auditLeadWebsite(rawUrl) {
  let url = String(rawUrl || '').trim();
  if (!url) return { ok: false, error: 'أدخل رابطاً للتدقيق.' };
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const started = Date.now();
  try {
    // A URL pode vir de mensagem de cliente: só endereço público, conferindo each redirecionamento.
    const { res, url: finalUrl } = await safeFetch(url, {
      headers: { 'User-Agent': 'ZapFlowOS-LeadAuditor/1.0' },
      signal: AbortSignal.timeout(8000),
    });
    const html = await res.text();
    const ms = Date.now() - started;
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim();
    const hasViewport = /name=["']viewport["']/i.test(html);
    const hasHttps = finalUrl.startsWith('https://');
    const hasWhatsApp = /wa\.me|api\.whatsapp\.com|whatsapp/i.test(html);
    const hasMetaDesc = /name=["']description["']/i.test(html);
    const issues = [];
    if (!hasHttps) issues.push('لا يستخدم HTTPS آمناً');
    if (!hasViewport) issues.push('غير مهيأ للهاتف (لا يوجد meta viewport)');
    if (!hasWhatsApp) issues.push('لا يوجد زر أو رابط مباشر لـ WhatsApp');
    if (!hasMetaDesc) issues.push('لا يوجد وصف تعريفي (تخسر نقرات Google)');
    if (ms > 2200) issues.push(`تحميل بطيء (${ms} مللي ثانية)`);
    return {
      ok: true,
      url: finalUrl,
      status: res.status,
      loadMs: ms,
      title: title || '(بدون عنوان)',
      checks: { hasHttps, hasViewport, hasWhatsApp, hasMetaDesc },
      issues,
      pitchHook:
        issues.length > 0
          ? `راجعت الموقع (${finalUrl}) ولاحظت ${issues.length} نقطة تخفض التحويل: ${issues.join('؛ ')}.`
          : `الموقع (${finalUrl}) سريع (${ms} مللي ثانية) وأساسه التقني جيد — يمكننا التركيز على العرض ومسار WhatsApp.`,
    };
  } catch (err) {
    return { ok: false, url, error: `تعذّر الوصول إلى الموقع: ${err.message}` };
  }
}

export function runNutriAssessment({ pesoKg, alturaCm, objetivo = 'emagrecimento' }) {
  const peso = Number(pesoKg);
  const alturaM = Number(alturaCm) / 100;
  if (!peso || !alturaM || alturaM <= 0) {
    return { ok: false, error: 'أدخل وزناً (كغ) وطولاً (سم) صالحين.' };
  }
  const imc = Number((peso / (alturaM * alturaM)).toFixed(1));
  let faixa = 'وزن مناسب';
  if (imc < 18.5) faixa = 'نقص في الوزن';
  else if (imc >= 25 && imc < 30) faixa = 'زيادة في الوزن';
  else if (imc >= 30) faixa = 'سمنة';
  return {
    ok: true,
    imc,
    faixa,
    objetivo,
    sugestaoWhatsApp: `سجّلت بياناتك! مؤشر كتلة الجسم الحالي ${imc} (${faixa}) مع تركيز على ${objetivo}. لوضع خطة واقعية تناسب روتينك، الأنسب تقييم أولي ومتابعة كل ثلاثة أشهر. هل تريد رؤية الأوقات المتاحة هذا الأسبوع؟`,
  };
}
