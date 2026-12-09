// Biblioteca universal de APIs públicas reais do Brasil & Mundo (sem custo de chave) + DataJud CNJ oficial + Webhook custom
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXTRA_API_CATALOG, EXTRA_API_META } from './api-catalog-extra.mjs';

const __catalogDir = path.dirname(fileURLToPath(import.meta.url));
const AUDIT_REPORT_FILE = path.resolve(__catalogDir, '..', 'data', 'api-audit-report.json');
let _catalogAuditMemo = { mtimeMs: 0, byId: new Map(), checkedAt: null, summary: null };

export function getPublicApiAuditSummary() {
  try {
    if (!fs.existsSync(AUDIT_REPORT_FILE)) return _catalogAuditMemo;
    const st = fs.statSync(AUDIT_REPORT_FILE);
    if (st.mtimeMs === _catalogAuditMemo.mtimeMs) return _catalogAuditMemo;
    const raw = JSON.parse(fs.readFileSync(AUDIT_REPORT_FILE, 'utf8'));
    const byId = new Map();
    for (const r of raw.results || []) byId.set(r.id, r);
    _catalogAuditMemo = {
      mtimeMs: st.mtimeMs,
      byId,
      checkedAt: raw.checkedAt || null,
      summary: raw.summary || null,
    };
  } catch {
    /* ignore */
  }
  return _catalogAuditMemo;
}

const DATAJUD_PUBLIC_HEADERS = {
  Authorization: 'APIKey cDZHYzlZa0JadVREZDJCendQbXY6SkJlTzNjLV9TRENyQk1RdnFKZGRQdw==',
  'Content-Type': 'application/json',
};

const DATAJUD_QUERY_TEMPLATE = '{"size":3,"query":{"match":{"numeroProcesso":"{{input}}"}}}';

export const PUBLIC_API_CATALOG = [
  // === JURÍDICO (CNJ DATAJUD OFICIAL COM CHAVE PÚBLICA) ===
  {
    id: 'cat_datajud_tjsp',
    name: 'CNJ DataJud · TJSP (محاكم ولاية ساو باولو)',
    category: 'القانون والقضايا',
    method: 'POST',
    url: 'https://api-publica.datajud.cnj.jus.br/api_publica_tjsp/_search',
    headers: DATAJUD_PUBLIC_HEADERS,
    bodyTemplate: '{"size":2,"query":{"match_all":{}}}',
    sampleInput: '',
    stable: false,
    description: 'API رسمية من CNJ — غير مستقرة: تعطي غالباً مهلة أو HTTP 429 (حد الطلبات). ليست عطلاً في sud-ai.',
  },
  {
    id: 'cat_datajud_trf1',
    name: 'CNJ DataJud · TRF1 (المحكمة الاتحادية)',
    category: 'القانون والقضايا',
    method: 'POST',
    url: 'https://api-publica.datajud.cnj.jus.br/api_publica_trf1/_search',
    headers: DATAJUD_PUBLIC_HEADERS,
    bodyTemplate: DATAJUD_QUERY_TEMPLATE,
    sampleInput: '00008323520184013202',
    stable: false,
    description: 'بحث القضية برقم CNJ في TRF1. سيرفر CNJ يرفض الطلبات المتتابعة (429) كثيراً.',
  },
  {
    id: 'cat_datajud_tst',
    name: 'CNJ DataJud · TST (محكمة العمل)',
    category: 'القانون والقضايا',
    method: 'POST',
    url: 'https://api-publica.datajud.cnj.jus.br/api_publica_tst/_search',
    headers: DATAJUD_PUBLIC_HEADERS,
    bodyTemplate: '{"size":2,"query":{"match_all":{}}}',
    sampleInput: '',
    stable: false,
    description: 'استعلام عمالي في TST عبر DataJud. نفس عدم استقرار عنقود CNJ العام.',
  },
  {
    id: 'cat_datajud_stj',
    name: 'CNJ DataJud · STJ (المحكمة العليا)',
    category: 'القانون والقضايا',
    method: 'POST',
    url: 'https://api-publica.datajud.cnj.jus.br/api_publica_stj/_search',
    headers: DATAJUD_PUBLIC_HEADERS,
    bodyTemplate: '{"size":2,"query":{"match_all":{}}}',
    sampleInput: '',
    stable: false,
    description: 'استعلام في STJ عبر DataJud. قد يفشل بسبب حد الطلبات في CNJ.',
  },

  // === EMPRESAS & FISCAL ===
  {
    id: 'cat_cnpj',
    name: 'BrasilAPI · استعلام CNPJ',
    category: 'الشركات والضرائب',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/cnpj/v1/{{input}}',
    sampleInput: '19131243000197',
    description: 'الاسم الرسمي والحالة والسجل والشركاء (QSA) والعنوان وCNAE لأي شركة برازيلية.',
  },
  {
    id: 'cat_receitaws',
    name: 'ReceitaWS · استعلام CNPJ (احتياطي)',
    category: 'الشركات والضرائب',
    method: 'GET',
    url: 'https://receitaws.com.br/v1/cnpj/{{input}}',
    sampleInput: '27865757000102',
    description: 'مصدر مجاني بديل لاستعلام CNPJ والأنشطة الثانوية ورأس المال.',
  },
  {
    id: 'cat_ncm',
    name: 'BrasilAPI · جدول NCM (ضرائب)',
    category: 'الشركات والضرائب',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/ncm/v1?search={{input}}',
    sampleInput: 'computador',
    description: 'بحث أكواد NCM الرسمية في Mercosul بكلمة أو كود لإصدار الفاتورة الضريبية.',
  },
  {
    id: 'cat_cnae',
    name: 'IBGE · استعلام CNAE (النشاط الاقتصادي)',
    category: 'الشركات والضرائب',
    method: 'GET',
    url: 'https://servicodados.ibge.gov.br/api/v2/cnae/classes/{{input}}',
    sampleInput: '62015',
    description: 'تفصيل الأوصاف والتصنيفات الرسمية لأكواد CNAE من IBGE مباشرة.',
  },
  {
    id: 'cat_cvm',
    name: 'BrasilAPI · وسطاء مسجلون في CVM',
    category: 'الشركات والضرائب',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/cvm/corretoras/v1',
    sampleInput: '',
    description: 'القائمة الرسمية لوسطاء الأوراق المالية المسجلين في هيئة الأوراق المالية.',
  },

  // === ENDEREÇOS & FRETE ===
  {
    id: 'cat_cep',
    name: 'BrasilAPI · استعلام CEP v2 (مع الإحداثيات)',
    category: 'العناوين والشحن',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/cep/v2/{{input}}',
    sampleInput: '01310100',
    description: 'العنوان الكامل مع خط العرض والطول لحساب التوصيل أو الزيارة أو التغطية.',
  },
  {
    id: 'cat_viacep',
    name: 'ViaCEP · استعلام CEP الكلاسيكي',
    category: 'العناوين والشحن',
    method: 'GET',
    url: 'https://viacep.com.br/ws/{{input}}/json/',
    sampleInput: '01001000',
    description: 'يعيد الشارع والحي والمدينة والولاية وكود IBGE وSIAFI من CEP.',
  },
  {
    id: 'cat_ddd',
    name: 'BrasilAPI · استعلام DDD (مدن كل كود)',
    category: 'العناوين والشحن',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/ddd/v1/{{input}}',
    sampleInput: '11',
    description: 'يحدد الولاية وكل المدن التي يغطيها كود DDD لجوال العميل.',
  },
  {
    id: 'cat_ibge_estados',
    name: 'IBGE · ولايات البرازيل',
    category: 'العناوين والشحن',
    method: 'GET',
    url: 'https://servicodados.ibge.gov.br/api/v1/localidades/estados',
    sampleInput: '',
    description: 'القائمة الرسمية للولايات الـ27 مع الاختصارات والمناطق وأكواد IBGE.',
  },
  {
    id: 'cat_ibge_municipios',
    name: 'IBGE · بلديات الولاية (UF)',
    category: 'العناوين والشحن',
    method: 'GET',
    url: 'https://servicodados.ibge.gov.br/api/v1/localidades/estados/{{input}}/municipios',
    sampleInput: 'SP',
    description: 'كل البلديات الرسمية لأي ولاية برازيلية بالاختصار (مثل SP وRJ وMG).',
  },
  {
    id: 'cat_geo',
    name: 'OpenStreetMap · تحويل العنوان إلى إحداثيات',
    category: 'العناوين والشحن',
    method: 'GET',
    url: 'https://nominatim.openstreetmap.org/search?format=json&limit=2&q={{input}}',
    sampleInput: 'Avenida Paulista, Sao Paulo',
    description: 'يحوّل أي عنوان أو نقطة مرجعية إلى إحداثيات جغرافية.',
  },

  // === FINANCEIRO & BANCO CENTRAL ===
  {
    id: 'cat_taxas',
    name: 'BrasilAPI · معدلات SELIC / CDI / IPCA',
    category: 'المال',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/taxas/v1',
    sampleInput: '',
    description: 'مؤشرات البنك المركزي الرسمية المحدثة للمحاكاة المالية والعقود.',
  },
  {
    id: 'cat_bcb_selic',
    name: 'البنك المركزي (BCB) · SELIC اليومي (SGS 11)',
    category: 'المال',
    method: 'GET',
    url: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.11/dados/ultimos/5?formato=json',
    sampleInput: '',
    description: 'أحدث معدلات SELIC اليومية من نظام السلاسل الزمنية للبنك المركزي.',
  },
  {
    id: 'cat_bcb_ipca',
    name: 'البنك المركزي (BCB) · IPCA الشهري (SGS 433)',
    category: 'المال',
    method: 'GET',
    url: 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/6?formato=json',
    sampleInput: '',
    description: 'التضخم الرسمي (IPCA الشهري) من البنك المركزي لتعديل العقود والإيجارات.',
  },
  {
    id: 'cat_bcb_ptax',
    name: 'البنك المركزي (BCB) · عملات PTAX الرسمية',
    category: 'المال',
    method: 'GET',
    url: 'https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/Moedas?$top=20&$format=json',
    sampleInput: '',
    description: 'القائمة الرسمية للعملات المدعومة في سعر صرف PTAX (API Olinda).',
  },
  {
    id: 'cat_cambio',
    name: 'AwesomeAPI · سعر الدولار واليورو وBTC',
    category: 'المال',
    method: 'GET',
    url: 'https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL',
    sampleInput: '',
    description: 'سعر صرف لحظي للاستيراد والسياحة والاستشارات والتسعير بالدولار.',
  },
  {
    id: 'cat_pix_participantes',
    name: 'BrasilAPI · المشاركون الرسميون في Pix',
    category: 'المال',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/pix/v1/participants',
    sampleInput: '',
    description: 'كل البنوك وشركات التقنية المصرّح لها من البنك المركزي في Pix مع ISPB.',
  },
  {
    id: 'cat_bancos',
    name: 'BrasilAPI · بنك بكود COMPE',
    category: 'المال',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/banks/v1/{{input}}',
    sampleInput: '260',
    description: 'يحدد أي مؤسسة مصرفية برازيلية بكودها (مثل 260 Nubank و341 Itaú و001 BB).',
  },

  // === GOVERNO, LICITAÇÕES & LEGISLATIVO ===
  {
    id: 'cat_pncp',
    name: 'PNCP · المناقصات والمشتريات العامة',
    category: 'الحكومة والمناقصات',
    method: 'GET',
    url: 'https://pncp.gov.br/api/consulta/v1/contratacoes/publicacao?dataInicial=20250102&dataFinal=20250102&codigoModalidadeContratacao=6&pagina=1&tamanhoPagina=10',
    sampleInput: '',
    stable: false,
    description: 'استعلام الإعلانات والمزادات الإلكترونية في البوابة الوطنية للمشتريات (سيرفر حكومي قد يتعثر).',
  },
  {
    id: 'cat_camara_deputados',
    name: 'مجلس النواب · النواب النشطون',
    category: 'الحكومة والمناقصات',
    method: 'GET',
    url: 'https://dadosabertos.camara.leg.br/api/v2/deputados?itens=5&ordem=ASC&ordenarPor=nome',
    sampleInput: '',
    description: 'بيانات رسمية مفتوحة لنواب البرازيل الحاليين وأحزابهم وولاياتهم ومكاتبهم.',
  },
  {
    id: 'cat_camara_pls',
    name: 'مجلس النواب · مشاريع القوانين (PL)',
    category: 'الحكومة والمناقصات',
    method: 'GET',
    url: 'https://dadosabertos.camara.leg.br/api/v2/proposicoes?siglaTipo=PL&itens=5',
    sampleInput: '',
    description: 'متابعة مشاريع القوانين الحديثة قيد المناقشة في مجلس النواب.',
  },
  {
    id: 'cat_senado',
    name: 'مجلس الشيوخ · الشيوخ الحاليون',
    category: 'الحكومة والمناقصات',
    method: 'GET',
    url: 'https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json',
    sampleInput: '',
    description: 'قائمة رسمية بصيغة JSON لشيوخ البرازيل الحاليين وكتلهم.',
  },
  {
    id: 'cat_ibge_nomes',
    name: 'IBGE · تكرار الأسماء في البرازيل',
    category: 'الحكومة والمناقصات',
    method: 'GET',
    url: 'https://servicodados.ibge.gov.br/api/v2/censos/nomes/{{input}}',
    sampleInput: 'matheus',
    description: 'إحصاءات رسمية من IBGE عن تكرار الأسماء حسب العقد في البرازيل.',
  },

  // === VEÍCULOS & SEGUROS ===
  {
    id: 'cat_fipe',
    name: 'BrasilAPI · جدول FIPE (السيارات)',
    category: 'المركبات والتأمين',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/fipe/marcas/v1/carros',
    sampleInput: '',
    description: 'قائمة رسمية للماركات والأسعار المرجعية في FIPE للمعارض والورش وشركات التأمين.',
  },
  {
    id: 'cat_fipe_motos',
    name: 'BrasilAPI · جدول FIPE (الدراجات)',
    category: 'المركبات والتأمين',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/fipe/marcas/v1/motos',
    sampleInput: '',
    description: 'قائمة رسمية لماركات الدراجات النارية في جدول FIPE.',
  },
  {
    id: 'cat_fipe_caminhoes',
    name: 'BrasilAPI · جدول FIPE (الشاحنات)',
    category: 'المركبات والتأمين',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/fipe/marcas/v1/caminhoes',
    sampleInput: '',
    description: 'قائمة رسمية لماركات الشاحنات والمركبات الثقيلة في جدول FIPE.',
  },

  // === AGENDA, CLIMA & OPERAÇÃO ===
  {
    id: 'cat_feriados',
    name: 'BrasilAPI · العطل الوطنية',
    category: 'التقويم والتشغيل',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/feriados/v1/{{input}}',
    sampleInput: '2026',
    description: 'يتجنب جدولة الاجتماعات والتوصيل والزيارات في العطل الوطنية.',
  },
  {
    id: 'cat_cptec',
    name: 'BrasilAPI · مدن CPTEC/INPE (الأرصاد)',
    category: 'التقويم والتشغيل',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/cptec/v1/cidade/{{input}}',
    sampleInput: 'Sao Paulo',
    description: 'بحث كود المدينة الرسمي في CPTEC/INPE لحالة الطقس والأمواج في البرازيل.',
  },
  {
    id: 'cat_clima',
    name: 'Open-Meteo · الطقس المباشر',
    category: 'التقويم والتشغيل',
    method: 'GET',
    url: 'https://api.open-meteo.com/v1/forecast?latitude=-23.55&longitude=-46.63&current_weather=true',
    sampleInput: '',
    description: 'الحرارة والطقس الحالي للخدمات اللوجستية والفعاليات الخارجية والأعمال والزراعة.',
  },

  // === PRODUTOS & VAREJO ===
  {
    id: 'cat_isbn',
    name: 'BrasilAPI · كتاب برقم ISBN',
    category: 'المنتجات والتجزئة',
    method: 'GET',
    url: 'https://brasilapi.com.br/api/isbn/v1/{{input}}',
    sampleInput: '9788545702870',
    description: 'يعيد العنوان والمؤلف والناشر والملخص والصفحات للكتب البرازيلية برقم ISBN.',
  },
  {
    id: 'cat_ean',
    name: 'Open Food Facts · الباركود (EAN)',
    category: 'المنتجات والتجزئة',
    method: 'GET',
    url: 'https://world.openfoodfacts.org/api/v2/product/{{input}}.json',
    sampleInput: '7894900011517',
    description: 'يعيد الاسم والعلامة والجدول الغذائي والمكونات لأي منتج من الباركود.',
  },

  // === TECH, WEB & AUTOMAÇÃO ===
  {
    id: 'cat_registrobr',
    name: 'RDAP Registro.br · فحص نطاق .com.br',
    category: 'التقنية والويب',
    method: 'GET',
    url: 'https://rdap.registro.br/domain/{{input}}',
    sampleInput: 'google.com.br',
    description: 'استعلام رسمي من Registro.br للتحقق من المالك والحالة وتوفر نطاقات .br.',
  },
  {
    id: 'cat_github',
    name: 'GitHub · الملف العام للمطوّر',
    category: 'التقنية والويب',
    method: 'GET',
    url: 'https://api.github.com/users/{{input}}',
    sampleInput: 'matheusmongarde',
    description: 'استعلام السيرة والمستودعات العامة والمتابعين للتوظيف والتنقيب التقني.',
  },
  {
    id: 'cat_webhook',
    name: 'ويب هوك عام (n8n / Make / ERP)',
    category: 'الأتمتة',
    method: 'POST',
    url: 'https://httpbin.org/post',
    bodyTemplate: '{"evento":"zapflow_teste","payload":"{{input}}"}',
    sampleInput: 'teste',
    stable: true,
    description: 'عرض حي عبر httpbin.org. عند التوصيل الحقيقي، استبدل العنوان بويب هوك n8n/Make/ERP.',
  },

  ...EXTRA_API_CATALOG,
];

/** Onde cada API encaixa no CRM (nicho + módulo + frase de uso). */
const API_CRM_META = {
  ...EXTRA_API_META,
  cat_datajud_tjsp: { niches: ['advogado'], modules: ['inbox', 'kanban', 'customers'], crmUse: 'متابعة القضية في الملف وفي المحادثة (TJSP).' },
  cat_datajud_trf1: { niches: ['advogado'], modules: ['inbox', 'kanban', 'customers'], crmUse: 'استعلام القضية الاتحادية في الفرز القانوني.' },
  cat_datajud_tst: { niches: ['advogado'], modules: ['inbox', 'kanban', 'customers'], crmUse: 'قضايا العمل: آخر تحرك في الملف.' },
  cat_datajud_stj: { niches: ['advogado'], modules: ['inbox', 'kanban', 'customers'], crmUse: 'الطعون في STJ المرتبطة بالعميل المحتمل.' },
  cat_cnpj: { niches: ['advogado', 'agencia', 'loja', 'imobiliaria'], modules: ['customers', 'inbox', 'kanban'], crmUse: 'يثري ملف PJ: الاسم الرسمي وCNAE والحالة.' },
  cat_receitaws: { niches: ['advogado', 'agencia', 'loja'], modules: ['customers', 'inbox'], crmUse: 'بديل لاستعلام CNPJ عندما يتعطل BrasilAPI.' },
  cat_ncm: { niches: ['loja'], modules: ['catalog', 'cash'], crmUse: 'كود NCM في المنتج لإصدار NF-e.' },
  cat_cnae: { niches: ['agencia', 'advogado', 'loja'], modules: ['customers'], crmUse: 'يصنّف النشاط الاقتصادي للعميل PJ.' },
  cat_cvm: { niches: ['agencia', 'infoprodutor'], modules: ['customers'], crmUse: 'يتحقق من الوسطاء في العملاء الماليين.' },
  cat_cep: { niches: ['loja', 'imobiliaria', 'nutricionista', 'agencia', 'advogado', 'infoprodutor'], modules: ['customers', 'catalog', 'meetings'], crmUse: 'العنوان + الموقع: الشحن والزيارة والتغطية.' },
  cat_viacep: { niches: ['loja', 'imobiliaria'], modules: ['customers', 'catalog'], crmUse: 'CEP الكلاسيكي في التسجيل والشحن.' },
  cat_ddd: { niches: ['loja', 'nutricionista', 'imobiliaria', 'infoprodutor', 'advogado'], modules: ['customers', 'tracking'], crmUse: 'منطقة رقم WhatsApp → تجميع الحملة.' },
  cat_ibge_estados: { niches: ['imobiliaria', 'loja', 'agencia'], modules: ['customers', 'tracking'], crmUse: 'فلتر جغرافي للمحفظة والحملات.' },
  cat_ibge_municipios: { niches: ['imobiliaria', 'loja'], modules: ['customers', 'catalog'], crmUse: 'بلديات الولاية في الملف والعقارات.' },
  cat_geo: { niches: ['imobiliaria', 'agencia', 'loja'], modules: ['customers', 'meetings', 'catalog'], crmUse: 'خط العرض/الطول لمسار الزيارة والخريطة.' },
  cat_taxas: { niches: ['advogado', 'imobiliaria', 'infoprodutor', 'agencia'], modules: ['cash', 'kanban'], crmUse: 'SELIC/CDI/IPCA في العرض والعقد.' },
  cat_bcb_selic: { niches: ['imobiliaria', 'advogado', 'infoprodutor'], modules: ['cash', 'kanban'], crmUse: 'سياق التمويل / الأتعاب.' },
  cat_bcb_ipca: { niches: ['advogado', 'agencia', 'imobiliaria'], modules: ['cash'], crmUse: 'تعديل العقد والإيجار.' },
  cat_bcb_ptax: { niches: ['loja', 'agencia'], modules: ['cash', 'catalog'], crmUse: 'العملات الرسمية للتسعير.' },
  cat_cambio: { niches: ['loja', 'infoprodutor', 'agencia', 'nutricionista'], modules: ['cash', 'catalog'], crmUse: 'الدولار/اليورو/BTC مباشرة في العرض.' },
  cat_pix_participantes: { niches: ['loja', 'agencia', 'infoprodutor'], modules: ['cash', 'customers'], crmUse: 'يتحقق من بنك Pix للعميل أو المورد.' },
  cat_bancos: { niches: ['loja', 'agencia', 'infoprodutor'], modules: ['cash', 'customers'], crmUse: 'يتعرف على البنك بكود COMPE.' },
  cat_pncp: { niches: ['agencia', 'advogado'], modules: ['kanban', 'customers'], crmUse: 'المناقصات العامة كمصدر عملاء B2G.' },
  cat_camara_deputados: { niches: ['agencia', 'advogado'], modules: ['tracking', 'kanban'], crmUse: 'سياق سياسي / علاقات مؤسسية.' },
  cat_camara_pls: { niches: ['advogado', 'agencia'], modules: ['kanban'], crmUse: 'يتابع مشاريع القوانين ذات الصلة بمجال العميل.' },
  cat_senado: { niches: ['advogado', 'agencia'], modules: ['kanban'], crmUse: 'خريطة مؤسسية (الكتل).' },
  cat_ibge_nomes: { niches: ['infoprodutor', 'agencia'], modules: ['customers', 'tracking'], crmUse: 'معلومة للفكاهة / تخصيص النصوص.' },
  cat_fipe: { niches: ['loja'], modules: ['catalog', 'kanban', 'inbox'], crmUse: 'جدول أسعار السيارات في عرض السعر.' },
  cat_fipe_motos: { niches: ['loja'], modules: ['catalog', 'inbox'], crmUse: 'جدول أسعار الدراجات في عرض السعر.' },
  cat_fipe_caminhoes: { niches: ['loja', 'agencia'], modules: ['catalog', 'inbox'], crmUse: 'جدول المركبات الثقيلة للأسطول والورشة.' },
  cat_feriados: { niches: ['nutricionista', 'imobiliaria', 'agencia', 'loja', 'advogado', 'infoprodutor'], modules: ['meetings', 'workflow'], crmUse: 'يتجنب المواعيد والحملات في العطل.' },
  cat_cptec: { niches: ['imobiliaria', 'loja', 'nutricionista'], modules: ['meetings', 'catalog'], crmUse: 'كود مدينة CPTEC للطقس التشغيلي.' },
  cat_clima: { niches: ['imobiliaria', 'loja', 'nutricionista'], modules: ['meetings', 'kanban'], crmUse: 'الطقس يوم الزيارة / التوصيل الخارجي.' },
  cat_isbn: { niches: ['loja', 'infoprodutor'], modules: ['catalog'], crmUse: 'تسجيل كتاب أو دورة مطبوعة برقم ISBN.' },
  cat_ean: { niches: ['loja', 'nutricionista'], modules: ['catalog', 'inbox'], crmUse: 'الباركود → المنتج في المحادثة.' },
  cat_registrobr: { niches: ['agencia'], modules: ['customers', 'kanban', 'inbox'], crmUse: 'يفحص نطاق .br للعميل المحتمل في التدقيق.' },
  cat_github: { niches: ['agencia', 'infoprodutor'], modules: ['customers', 'inbox'], crmUse: 'الملف التقني للعميل المحتمل / التوظيف.' },
  cat_webhook: { niches: ['agencia', 'loja', 'infoprodutor'], modules: ['workflow', 'cash', 'customers'], crmUse: 'يشغّل n8n/Make/ERP عند الإغلاق.' },
};

const MODULE_LABEL = {
  tracking: 'التتبع',
  customers: 'العملاء',
  kanban: 'المسار',
  inbox: 'المحادثات',
  catalog: 'الكتالوج',
  meetings: 'المواعيد',
  cash: 'المالية',
  workflow: 'المخطط',
  agents: 'الوكلاء',
};

const NICHE_LABEL = {
  advogado: 'المحاماة',
  nutricionista: 'عيادة/تغذية',
  agencia: 'وكالة',
  loja: 'متجر/تجزئة',
  imobiliaria: 'عقارات',
  infoprodutor: 'منتج رقمي',
};

export function enrichApiCatalog(catalog = PUBLIC_API_CATALOG) {
  const audit = getPublicApiAuditSummary();
  return catalog.map((item) => {
    const meta = API_CRM_META[item.id] || {
      niches: ['agencia'],
      modules: ['agents'],
      crmUse: item.description,
    };
    const rep = audit.byId.get(item.id);
    const healthStatus = rep
      ? rep.ok
        ? 'verified'
        : rep.classification || 'unavailable'
      : item.stable === false
        ? 'degraded'
        : 'unverified';
    return {
      ...item,
      niches: meta.niches,
      modules: meta.modules,
      crmUse: meta.crmUse,
      nicheLabels: meta.niches.map((n) => NICHE_LABEL[n] || n),
      moduleLabels: meta.modules.map((m) => MODULE_LABEL[m] || m),
      healthStatus,
      lastCheckedAt: audit.checkedAt,
      lastCheckedMs: rep?.ms ?? null,
      validationNote: rep && !rep.ok ? rep.reason : '',
    };
  });
}
