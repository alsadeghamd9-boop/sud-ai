/**
 * Playbooks CRM por nicho — o mapa que liga Rastreamento → Clientes → Funil → Catálogo → Agenda → Financeiro → APIs.
 * Não é “lista de WhatsApp”: é o sistema operacional do negócio.
 */

export const CRM_MODULES = [
  { id: 'tracking', label: 'التتبع', blurb: 'من أين جاء العميل المحتمل (حملة، UTM، إحالة)' },
  { id: 'customers', label: 'العملاء', blurb: 'المحفظة والقيمة والعمر والمصدر والملفات' },
  { id: 'kanban', label: 'المسار', blurb: 'المراحل التجارية والتشغيلية' },
  { id: 'inbox', label: 'المحادثات', blurb: 'خدمة العملاء مع إثراء مباشر' },
  { id: 'catalog', label: 'الكتالوج', blurb: 'العروض والمخزون والحزم' },
  { id: 'meetings', label: 'المواعيد', blurb: 'زيارات وجلسات ومكالمات' },
  { id: 'cash', label: 'المالية', blurb: 'Pix والفواتير وROAS والتعديل' },
  { id: 'workflow', label: 'المخطط', blurb: 'أتمتة المجال' },
  { id: 'agents', label: 'الوكلاء وواجهات API', blurb: 'أدوات متصلة بـ CRM' },
];

/** @typedef {{ id: string, name: string, color: string, promise: string, tracking: string[], stages: string[], modules: string[], apis: string[], kpis: string[], enrichment: string[] }} NichePlaybook */

/** @type {NichePlaybook[]} */
export const NICHE_PLAYBOOKS = [
  {
    id: 'advogado',
    name: 'المحاماة',
    color: '#6366f1',
    promise: 'عميل قانوني → ملف مُثرى → تحرك DataJud → عرض سعر → أتعاب',
    tracking: [
      'Google Ads (بحث: «محامٍ عمالي [المدينة]»)',
      'Meta Ads (إعادة استهداف محتوى قانوني)',
      'إحالة من عميل (رابط /r/indicacao)',
      'SEO / موقع بجزء ZapFlow في أزرار WhatsApp',
      'شراكة مع محاسبين (UTM medium=parceiro)',
    ],
    stages: ['عميل محتمل جديد', 'فرز سبب القضية', 'استعلام DataJud', 'عرض الأتعاب', 'عقد / مغلق'],
    modules: ['tracking', 'customers', 'inbox', 'kanban', 'meetings', 'cash', 'agents'],
    apis: [
      'cat_datajud_tjsp',
      'cat_datajud_trf1',
      'cat_datajud_tst',
      'cat_datajud_stj',
      'cat_cnpj',
      'cat_receitaws',
      'cat_cep',
      'cat_ddd',
      'cat_feriados',
      'cat_bcb_ipca',
    ],
    kpis: ['تكلفة العميل المحتمل القانوني', 'نسبة الفرز→الاستشارة', 'متوسط قيمة الأتعاب', 'ROAS الحملة'],
    enrichment: [
      'CNPJ للشركة المدعى عليها / العميل من نوع PJ في الملف',
      'CEP للمحكمة / الدائرة القضائية',
      'تحركات DataJud مترجمة في الملف',
      'IPCA لتعديل قيمة العقد',
    ],
  },
  {
    id: 'nutricionista',
    name: 'عيادة · تغذية · صحة',
    color: '#10b981',
    promise: 'إعلان → استمارة → حزمة جلسات → متابعة تلقائية → قيمة العميل',
    tracking: [
      'Meta Ads (قبل/بعد، ريلز)',
      'Google Ads (بحث محلي «أخصائي تغذية»)',
      'إحالة مريض (كود ZFxxxxx)',
      'شراكة صالة رياضية / مدرب شخصي',
      'Instagram عضوي → رابط متتبع',
    ],
    stages: ['عميل محتمل', 'استمارة الحالة', 'خطة / حزمة', 'جلسة محجوزة', 'متكرر'],
    modules: ['tracking', 'customers', 'inbox', 'kanban', 'catalog', 'meetings', 'cash'],
    apis: ['cat_cep', 'cat_ddd', 'cat_feriados', 'cat_clima', 'cat_ean', 'cat_cambio'],
    kpis: ['تكلفة الحجز', 'نسبة حضور الجلسات', 'الحزم المبيعة', 'إعادة الشراء خلال 30/60 يوماً'],
    enrichment: [
      'DDD/CEP لمعرفة منطقة المريض',
      'العطل الوطنية لتجنب حجز العودة في يوم إجازة',
      'EAN المكمّلات في الكتالوج',
    ],
  },
  {
    id: 'agencia',
    name: 'وكالة · مواقع · خدمات',
    color: '#f59e0b',
    promise: 'عميل من الموقع → تدقيق مباشر → عرض سعر → إتمام → بيع إضافي',
    tracking: [
      'Google Ads (إنشاء موقع / زيارات)',
      'Meta Ads (حالات نجاح)',
      'LinkedIn / إحالة B2B',
      'تواصل مباشر مع UTM في WhatsApp',
      'شركاء (محاسبة، إرشاد)',
    ],
    stages: ['عميل محتمل', 'تدقيق الموقع', 'عرض سعر', 'بدء التنفيذ', 'تسليم / متكرر'],
    modules: ['tracking', 'customers', 'inbox', 'kanban', 'catalog', 'meetings', 'workflow', 'cash'],
    apis: ['cat_registrobr', 'cat_github', 'cat_cnpj', 'cat_cep', 'cat_geo', 'cat_feriados', 'cat_webhook'],
    kpis: ['تكلفة العميل المحتمل B2B', 'نسبة التدقيق→العرض', 'قيمة المشروع', 'الإيراد الشهري المتكرر للصيانة'],
    enrichment: [
      'CNPJ في ملف العميل المحتمل من نوع PJ',
      'نطاق .br في الملف (Registro.br)',
      'موقع عنوان الشركة على الخريطة',
      'Webhook إلى ERP / n8n عند الإغلاق',
    ],
  },
  {
    id: 'loja',
    name: 'متجر · تجارة إلكترونية · تجزئة',
    color: '#ec4899',
    promise: 'نقرة على الإعلان → محادثة → مخزون فعلي → طلب → شحن → إعادة شراء',
    tracking: [
      'Meta Ads (كتالوج / إعادة استهداف)',
      'Google Ads Shopping / Performance Max',
      'مؤثر (utm_content=criador)',
      'عضوي / رابط البايو',
      'كوبون إحالة متتبع',
    ],
    stages: ['عميل محتمل', 'اهتمام بمنتج', 'سلة / عرض سعر', 'مدفوع', 'تم الشحن'],
    modules: ['tracking', 'customers', 'inbox', 'kanban', 'catalog', 'cash', 'agents'],
    apis: [
      'cat_cep',
      'cat_viacep',
      'cat_ddd',
      'cat_ean',
      'cat_isbn',
      'cat_fipe',
      'cat_fipe_motos',
      'cat_cambio',
      'cat_pix_participantes',
      'cat_bancos',
      'cat_ncm',
      'cat_feriados',
      'cat_clima',
    ],
    kpis: ['ROAS', 'تكلفة الطلب', 'متوسط قيمة الطلب', 'نفاد المخزون', 'إعادة الشراء'],
    enrichment: [
      'CEP → الشحن / التغطية',
      'EAN → إدخال سريع للمنتج',
      'FIPE لقطع السيارات / السيارات المستعملة',
      'سعر الصرف إذا كانت التسعيرة بالدولار',
      'NCM لإصدار NF-e',
    ],
  },
  {
    id: 'imobiliaria',
    name: 'عقارات · وسطاء',
    color: '#06b6d4',
    promise: 'حملة عقار → تأهيل → زيارة → عرض سعر → إتمام',
    tracking: [
      'Meta Ads (كاروسيل العقارات)',
      'Google Ads (الحي + «إيجار/بيع»)',
      'بوابة (ZAP/VivaReal) مع UTM',
      'لوحة العقار → QR / رابط /r/',
      'إحالة وسيط شريك',
    ],
    stages: ['عميل محتمل', 'تأهيل (الحي/النطاق)', 'زيارة', 'عرض سعر / عرض إيجار', 'مغلق'],
    modules: ['tracking', 'customers', 'inbox', 'kanban', 'catalog', 'meetings', 'cash'],
    apis: ['cat_cep', 'cat_viacep', 'cat_geo', 'cat_ibge_municipios', 'cat_ddd', 'cat_feriados', 'cat_clima', 'cat_cnpj', 'cat_bcb_selic'],
    kpis: ['تكلفة العميل المحتمل لكل حي', 'الزيارات/الأسبوع', 'نسبة الزيارة→العرض', 'قيمة الصفقة / العمولة'],
    enrichment: [
      'CEP/موقع العقار والعميل المحتمل',
      'بلدية IBGE في الملف',
      'الطقس يوم الزيارة',
      'CNPJ لشركة البناء / الوكالة العقارية الشريكة',
      'SELIC كسياق للتمويل',
    ],
  },
  {
    id: 'infoprodutor',
    name: 'منتج رقمي · إرشاد',
    color: '#a855f7',
    promise: 'حملة → تأهيل الحالة → العرض المناسب → مكالمة → دفع → دفعة تدريب',
    tracking: [
      'Meta Ads (فيديو بيعي / هدية مجانية)',
      'YouTube / Google Ads',
      'عضوي (بايو، ستوري، بث)',
      'العمولة (utm_content=afiliado_id)',
      'قائمة بريد → WhatsApp بكود ZF',
    ],
    stages: ['عميل محتمل', 'تغذية / تشخيص', 'العرض', 'مكالمة محجوزة', 'طالب / مغلق'],
    modules: ['tracking', 'customers', 'inbox', 'kanban', 'catalog', 'meetings', 'cash', 'workflow'],
    apis: ['cat_cambio', 'cat_taxas', 'cat_feriados', 'cat_ddd', 'cat_cep', 'cat_webhook', 'cat_github'],
    kpis: ['CPL', 'نسبة حضور المكالمة', 'تحويل المكالمة→بيع', 'ROAS لكل إعلان', 'قيمة العميل مدى الحياة'],
    enrichment: [
      'DDD لتجميع الدفعات حسب المنطقة',
      'العطل الوطنية في تقويم البث المباشر',
      'Webhook إلى الدفع / منطقة الأعضاء',
      'سعر الصرف إذا كان الإرشاد يُباع دولياً',
    ],
  },
];

export function getPlaybook(id) {
  return NICHE_PLAYBOOKS.find((p) => p.id === id) || null;
}

export function playbooksForBootstrap() {
  return NICHE_PLAYBOOKS.map((p) => ({
    ...p,
    moduleDetails: CRM_MODULES.filter((m) => p.modules.includes(m.id)),
  }));
}
