/**
 * نصوص عربية موحّدة لمحرك التحقيق (consult-intel).
 * كل نص يراه المستخدم يُؤخذ من هنا حتى لا يعود النص البرتغالي.
 */

/** رسائل «لا يوجد» المتكررة في أكثر من ملف. */
export const NO = {
  meetings: 'لا يوجد موعد مسجّل في الأجندة.',
  tracking: 'لا توجد نقرة تتبع في القاعدة.',
  agentMessages: 'لا توجد رسالة بهذا الفلتر (الوكيل × جهة الاتصال).',
  proposals: 'لا يوجد عرض مسجّل.',
  objections: 'لا يوجد اعتراض موسوم في الرسائل.',
  results: 'ما في نتائج.',
};

/** مراحل المسار (تأتي من قاعدة البيانات بالبرتغالية). */
export const STAGE_AR = {
  novo: 'جديد',
  lead: 'عميل محتمل',
  qualificacao: 'تأهيل',
  qualificado: 'مؤهَّل',
  proposta: 'عرض',
  negociacao: 'تفاوض',
  fechado: 'مغلق',
  ganho: 'رابح',
  perdido: 'خسارة',
  cliente: 'عميل',
  recorrente: 'عميل متكرر',
  risco: 'معرّض للفقد',
};

export function stageAr(stage) {
  const key = String(stage || '').trim().toLowerCase();
  if (!key) return 'غير محددة';
  return STAGE_AR[key] || stage;
}

/** أنواع الوقوف التي تُعرض في الرحلة. */
export const STALL_AR = {
  proposal_without_order: 'عرض بلا طلب',
  no_agent_reply_after_client: 'لا رد للوكيل بعد رسالة العميل',
  no_followup: 'بلا متابعة',
  stale: 'متوقف',
};

export function stallAr(kind) {
  return STALL_AR[kind] || kind;
}

/** أسماء أدوات التحقيق كما تظهر في الواجهة. */
export const TOOL_AR = {
  search_contacts: 'البحث عن جهات الاتصال',
  get_client_context: 'فتح ملف الجهة',
  ops_snapshot: 'لقطة العمليات',
  stale_leads: 'العملاء المتوقفون',
  campaign_stats: 'إحصاء الحملات',
  top_buyers: 'أكثر المشترين',
  search_messages: 'البحث في الرسائل',
  crm_origin_funnel: 'مسار المصدر',
  proposals_no_reply: 'عروض بلا رد',
  objection_stats: 'إحصاء الاعتراضات',
  response_vs_conversion: 'زمن الرد × التحويل',
  open_opportunities: 'الفرص المفتوحة',
  operation_diagnosis: 'تشخيص العمليات',
  list_meetings: 'الأجندة',
  check_calendar_availability: 'فحص التوفر في الأجندة',
  schedule_meeting: 'جدولة اجتماع',
  reschedule_meeting: 'إعادة جدولة اجتماع',
  cancel_meeting: 'إلغاء اجتماع',
  catalog_search: 'البحث في الكتالوج',
  catalog_check_availability: 'توفّر المنتج',
  catalog_top_sellers: 'الأكثر بيعًا',
  catalog_margin_analysis: 'تحليل الهامش',
  catalog_restock_forecast: 'توقع إعادة التعبئة',
  catalog_production_capacity: 'القدرة الإنتاجية',
  catalog_supplier_comparison: 'مقارنة الموردين',
  tracking_stats: 'إحصاء التتبع',
  resolve_entity: 'تحديد الاسم',
  agent_contact_messages: 'رسائل الوكيل × الجهة',
  agent_performance: 'أداء الوكيل',
  compare_periods: 'مقارنة الفترات',
  campaign_agent_orders: 'الحملات × الوكيل × الطلبات',
  purchase_intent_scan: 'مسح نية الشراء',
  contact_journey: 'رحلة الجهة',
  agent_intel: 'تحليل الوكيل',
  compare_agents: 'مقارنة الوكلاء',
  recovery_opportunities: 'فرص الاستعادة',
  investigate_operation: 'التحقيق في العمليات',
  hybrid_retrieve: 'البحث الهجين',
  list_learnings: 'الذاكرة',
  conversation_learnings: 'تعلّم المحادثات',
  graph_neighbors: 'خريطة المعرفة',
  list_public_apis: 'قائمة واجهات API العامة',
  call_public_api: 'استدعاء واجهة API عامة',
  propose_crm_action: 'اقتراح إجراء',
  save_learning: 'حفظ تعلّم',
  search_campaigns: 'البحث في الحملات',
  get_campaign_context: 'ملف الحملة',
  campaign_funnel: 'مسار الحملة',
  revenue_leakage: 'تسريبات الإيراد',
  keyword_to_sale: 'الكلمات × البيع',
  attribution_model_compare: 'مقارنة الإسناد',
  campaign_cohort_analysis: 'تحليل الأفواج',
  conversion_discrepancies: 'فروق التحويل',
  imported_report_search: 'التقارير المستوردة',
  tracking_health: 'سلامة التتبع',
  budget_simulation: 'محاكاة الميزانية',
  financial_snapshot: 'الملخص المالي',
  cashflow_analysis: 'التدفق النقدي',
  financial_period_compare: 'مقارنة الفترات المالية',
  accounts_receivable: 'المستحقات لك',
  accounts_payable: 'المستحقات عليك',
  expense_breakdown: 'تفصيل المصروفات',
  contract_financial_status: 'حالة العقود',
  project_profitability: 'ربحية المشاريع',
  campaign_profitability: 'ربحية الحملات',
  agent_profitability: 'ربحية الوكلاء',
  ai_usage_summary: 'استهلاك الذكاء الاصطناعي',
  ai_cost_by_model: 'التكلفة حسب النموذج',
  ai_cost_by_provider: 'التكلفة حسب المزود',
  ai_cost_by_agent: 'التكلفة حسب الوكيل',
  ai_context_breakdown: 'تركيب السياق',
  consultation_cost_analysis: 'تكلفة الاستعلام',
  ai_cost_anomalies: 'شذوذ التكلفة',
  budget_status: 'حالة الميزانية',
  cost_optimization: 'خفض التكلفة',
  financial_forecast: 'توقع الرصيد',
};

export function toolAr(tool) {
  return TOOL_AR[tool] || String(tool || 'أداة');
}

/** مراحل خط التحقيق كما تظهر في الواجهة. */
export const PHASE_AR = {
  interpret: 'فهم',
  plan: 'خطة',
  execute: 'تشغيل',
  result: 'نتيجة',
  analyze: 'تحليل',
  replan: 'إعادة تخطيط',
  round: 'جولة',
  synthesize: 'تركيب',
  limit: 'حد',
  llm: 'تلخيص',
  step: 'خطوة',
};

export function phaseAr(phase) {
  return PHASE_AR[phase] || 'خطوة';
}
