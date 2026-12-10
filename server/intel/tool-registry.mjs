/**
 * Tool Registry unificado — descoberta + execução com schema, risco e timeout.
 * Preserva executores CRM/API existentes; não duplica connectors.
 */
import { db } from '../db.mjs';
import { applyConsultAction } from '../consult-intel.mjs';
import { getAvailability, createMeeting, updateMeeting, cancelMeeting } from '../google-calendar.mjs';
import {
  analyzeCatalogMargins,
  analyzeCatalogSales,
  analyzeSupplierConditions,
  checkProductAvailability,
  computeProductionCapacity,
  computeRestockSuggestions,
  listCatalogProducts,
} from '../catalog-v3.mjs';
import {
  buildClientContext,
  buildOpsSnapshot,
  findContactsByQuery,
  formatClientDossier,
  listStaleLeads,
  topBuyers,
  topCampaigns,
} from './context.mjs';
import {
  investigateOriginFunnel,
  proposalsWithoutReply,
  objectionStats,
  responseTimeVsConversion,
  openOpportunities,
  operationDiagnosis,
  learningsAboutConversations,
  listMeetings,
  trackingStats,
  resolveEntityName,
  messagesByAgentAndContact,
  agentPerformance,
  comparePeriods,
  campaignAgentOrdersCross,
} from './crm360.mjs';
import { resolveComparePeriods } from './periods.mjs';
import {
  purchaseIntentScan,
  buildContactJourney,
  analyzeAgentIntel,
  compareAgentsIntel,
  recoveryOpportunities,
  investigateOperation,
} from './ops-intel.mjs';
import { listLearnings, recallLearnings, saveLearning } from './memory.mjs';
import { getLiveMindMap } from './graph.mjs';
import { hybridSearch } from './search.mjs';
import { hitCatalog, listCatalogTools } from './catalog-runtime.mjs';
import {
  detectAiWaste,
  getAgentProfitability,
  getAiUsageAnalytics,
  getBudgetStatuses,
  getConsultationCostAnalysis,
} from '../ai-metering.mjs';
import {
  compareFinancialPeriods,
  computeFinancialOverview,
  getCampaignProfitability,
  getClientProfitability,
  getCostOptimization,
  getFinancialForecast,
  getProjectProfitability,
  listContracts,
} from '../finance-v3.mjs';
import {
  buildCampaignFinancialMetrics,
  buildCohortAnalysis,
  buildConversionDiscrepancies,
  buildDynamicJourneys,
  buildInvestigableFunnel,
  computeAttribution,
  detectRevenueLeakage,
  getTrackingHealth,
  simulateBudgetReallocation,
} from '../tracking-v3.mjs';

function clip(s, n = 400) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/** Descritores ricos para o Reasoner (LLM ou rank local). */
export const TOOL_DEFS = [
  {
    id: 'search_contacts',
    name: 'search_contacts',
    description: 'يبحث عن عملاء محتملين أو جهات اتصال في CRM بالاسم أو الهاتف أو البريد أو الحملة أو الملاحظة.',
    category: 'crm',
    module: 'crm',
    params: { q: 'string', limit: 'number?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } }, required: ['q'] },
    outputSchema: { contacts: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'get_client_context',
    name: 'get_client_context',
    description: 'ملف كامل لجهة الاتصال: الرسائل والطلبات والعروض ومصدر UTM والوكلاء.',
    category: 'crm',
    module: 'crm',
    params: { contactId: 'string', name: 'string?' },
    inputSchema: {
      type: 'object',
      properties: { contactId: { type: 'string' }, name: { type: 'string' } },
    },
    outputSchema: { dossierText: 'string', client: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 5000,
    available: true,
  },
  {
    id: 'ops_snapshot',
    name: 'ops_snapshot',
    description: 'نظرة عامة على المسار: العدد لكل مرحلة والطلبات والعملاء المتوقفون والحملات.',
    category: 'crm',
    module: 'crm',
    params: {},
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { totalContacts: 'number', byStage: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'stale_leads',
    name: 'stale_leads',
    description: 'عملاء محتملون بلا رد أو حركة منذ N يومًا.',
    category: 'crm',
    module: 'crm',
    params: { days: 'number?', limit: 'number?' },
    inputSchema: { type: 'object', properties: { days: { type: 'number' }, limit: { type: 'number' } } },
    outputSchema: { leads: 'array', days: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'campaign_stats',
    name: 'campaign_stats',
    description: 'إحصاءات كل حملة أو مصدر: العملاء المحتملون والمغلقون وإيراد الطلبات.',
    category: 'crm',
    module: 'crm',
    params: { limit: 'number?' },
    inputSchema: { type: 'object', properties: { limit: { type: 'number' } } },
    outputSchema: { campaigns: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'top_buyers',
    name: 'top_buyers',
    description: 'الأكثر شراءً (طلبات أو صفقات مغلقة).',
    category: 'crm',
    module: 'crm',
    params: { limit: 'number?' },
    inputSchema: { type: 'object', properties: { limit: { type: 'number' } } },
    outputSchema: { buyers: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'search_messages',
    name: 'search_messages',
    description: 'يبحث في مقتطفات محادثات واتساب والوارد بالنص.',
    category: 'crm',
    module: 'crm',
    params: { q: 'string', limit: 'number?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } }, required: ['q'] },
    outputSchema: { messages: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 5000,
    available: true,
  },
  {
    id: 'crm_origin_funnel',
    name: 'crm_origin_funnel',
    description: 'يقاطع المصدر (إنستغرام/UTM) والوكيل والمرحلة وهل اشترى — تحقيق كامل في الاكتساب.',
    category: 'crm360',
    module: 'crm',
    params: {
      source: 'string?',
      campaign: 'string?',
      agent: 'string?',
      withoutPurchase: 'boolean?',
      stages: 'string[]?',
      limit: 'number?',
    },
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string' },
        campaign: { type: 'string' },
        agent: { type: 'string' },
        withoutPurchase: { type: 'boolean' },
        stages: { type: 'array', items: { type: 'string' } },
        limit: { type: 'number' },
      },
    },
    outputSchema: { leads: 'array', count: 'number', filters: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 8000,
    available: true,
  },
  {
    id: 'proposals_no_reply',
    name: 'proposals_no_reply',
    description: 'عروض أُرسلت ولم يرد عليها العميل بعدها.',
    category: 'crm360',
    module: 'crm',
    params: { days: 'number?', limit: 'number?' },
    inputSchema: { type: 'object', properties: { days: { type: 'number' }, limit: { type: 'number' } } },
    outputSchema: { items: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 6000,
    available: true,
  },
  {
    id: 'objection_stats',
    name: 'objection_stats',
    description: 'تكرار الاعتراضات في رسائل العميل الحقيقية (السعر، لاحقًا، منافس).',
    category: 'crm360',
    module: 'crm',
    params: { limitMsgs: 'number?' },
    inputSchema: { type: 'object', properties: { limitMsgs: { type: 'number' } } },
    outputSchema: { ranked: 'array', totalTagged: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 6000,
    available: true,
  },
  {
    id: 'response_vs_conversion',
    name: 'response_vs_conversion',
    description: 'يقارن متوسط زمن أول رد للوكيل بين الصفقات المغلقة والمفتوحة (عينة حقيقية).',
    category: 'crm360',
    module: 'crm',
    params: { sample: 'number?' },
    inputSchema: { type: 'object', properties: { sample: { type: 'number' } } },
    outputSchema: { sampleSize: 'number', avgResponseMinutesWon: 'number?' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 10000,
    available: true,
  },
  {
    id: 'open_opportunities',
    name: 'open_opportunities',
    description: 'الفرص المفتوحة بقيمة، والعملاء المتوقفون، والعروض بلا رد.',
    category: 'crm360',
    module: 'crm',
    params: { limit: 'number?' },
    inputSchema: { type: 'object', properties: { limit: { type: 'number' } } },
    outputSchema: { valuedOpen: 'array', stale5d: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 6000,
    available: true,
  },
  {
    id: 'operation_diagnosis',
    name: 'operation_diagnosis',
    description: 'تحليل كامل للعمليات: المسار والحملات والاعتراضات والمتوقفون والرد × التحويل.',
    category: 'crm360',
    module: 'crm',
    params: {},
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { snapshot: 'object', missing: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 12000,
    available: true,
  },
  {
    id: 'list_meetings',
    name: 'list_meetings',
    description: 'أجندة CRM والمواعيد (جدول الاجتماعات). لا يستخدم العطلات ولا الطقس.',
    category: 'crm360',
    module: 'crm',
    params: { contactId: 'string?', contactName: 'string?', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { contactId: { type: 'string' }, contactName: { type: 'string' }, limit: { type: 'number' } },
    },
    outputSchema: { meetings: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'check_calendar_availability',
    name: 'check_calendar_availability',
    description: 'يفحص الأوقات المتاحة في الأجندة وفي Google Calendar المرتبط (مع احترام صلاحيات الوكلاء).',
    category: 'crm360',
    module: 'agenda',
    params: { date: 'string', durationMinutes: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { date: { type: 'string' }, durationMinutes: { type: 'number' } },
      required: ['date'],
    },
    outputSchema: { slots: 'array', availableCount: 'number', busyCount: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 8000,
    available: true,
  },
  {
    id: 'schedule_meeting',
    name: 'schedule_meeting',
    description: 'يجدول اجتماعًا مع العميل في الأجندة وGoogle Calendar/Meet ضمن صلاحيات الوكلاء.',
    category: 'crm360',
    module: 'agenda',
    params: { contactId: 'string', title: 'string', scheduledAt: 'string', durationMinutes: 'number?', notes: 'string?', attendees: 'array?' },
    inputSchema: {
      type: 'object',
      properties: {
        contactId: { type: 'string' },
        title: { type: 'string' },
        scheduledAt: { type: 'string' },
        durationMinutes: { type: 'number' },
        notes: { type: 'string' },
        attendees: { type: 'array', items: { type: 'string' } },
      },
      required: ['contactId', 'title', 'scheduledAt'],
    },
    outputSchema: { meeting: 'object', googleSynced: 'boolean' },
    permissions: ['write'],
    risk: 'medium',
    timeoutMs: 12000,
    available: true,
  },
  {
    id: 'reschedule_meeting',
    name: 'reschedule_meeting',
    description: 'يعيد جدولة اجتماع قائم مع الحفاظ على رابط Google Meet (إن كان مسموحًا للوكلاء).',
    category: 'crm360',
    module: 'agenda',
    params: { meetingId: 'string', scheduledAt: 'string', durationMinutes: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { meetingId: { type: 'string' }, scheduledAt: { type: 'string' }, durationMinutes: { type: 'number' } },
      required: ['meetingId', 'scheduledAt'],
    },
    outputSchema: { meeting: 'object', linkChanged: 'boolean' },
    permissions: ['write'],
    risk: 'medium',
    timeoutMs: 12000,
    available: true,
  },
  {
    id: 'cancel_meeting',
    name: 'cancel_meeting',
    description: 'يلغي اجتماعًا قائمًا في الأجندة وفي Google Calendar (إن كان مسموحًا للوكلاء).',
    category: 'crm360',
    module: 'agenda',
    params: { meetingId: 'string', reason: 'string?' },
    inputSchema: {
      type: 'object',
      properties: { meetingId: { type: 'string' }, reason: { type: 'string' } },
      required: ['meetingId'],
    },
    outputSchema: { meeting: 'object' },
    permissions: ['write'],
    risk: 'medium',
    timeoutMs: 12000,
    available: true,
  },
  {
    id: 'catalog_search',
    name: 'catalog_search',
    description: 'يبحث عن المنتجات والخدمات والمواد والخيارات والأسعار والتوفر الحقيقي في الكتالوج.',
    category: 'catalog',
    module: 'catalog',
    params: { q: 'string?', type: 'string?', category: 'string?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, type: { type: 'string' }, category: { type: 'string' } } },
    outputSchema: { products: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'catalog_check_availability',
    name: 'catalog_check_availability',
    description: 'يتحقق من المخزون المتاح أو القدرة الإنتاجية الحقيقية لتلبية منتج أو كمية.',
    category: 'catalog',
    module: 'catalog',
    params: { productId: 'string?', query: 'string?', quantity: 'number?' },
    inputSchema: { type: 'object', properties: { productId: { type: 'string' }, query: { type: 'string' }, quantity: { type: 'number' } } },
    outputSchema: { available: 'boolean', price: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'catalog_top_sellers',
    name: 'catalog_top_sellers',
    description: 'المنتجات الأكثر بيعًا والتكلفة الحقيقية للطلبات في الفترة (اليوم أو آخر N يومًا).',
    category: 'catalog',
    module: 'catalog',
    params: { days: 'number?' },
    inputSchema: { type: 'object', properties: { days: { type: 'number' } } },
    outputSchema: { items: 'array', totalRevenueBrl: 'number', totalCostBrl: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'catalog_margin_analysis',
    name: 'catalog_margin_analysis',
    description: 'ترتيب أعلى هامش، والمنتجات كثيرة البيع بقلة ربحية.',
    category: 'catalog',
    module: 'catalog',
    params: { days: 'number?' },
    inputSchema: { type: 'object', properties: { days: { type: 'number' } } },
    outputSchema: { highestMargin: 'array', highVolumeLowMargin: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'catalog_restock_forecast',
    name: 'catalog_restock_forecast',
    description: 'اقتراح ذكي للمشتريات والمواد المعرّضة للنفاد (لا يخترع توقعًا بلا سجل).',
    category: 'catalog',
    module: 'catalog',
    params: { lookbackDays: 'number?' },
    inputSchema: { type: 'object', properties: { lookbackDays: { type: 'number' } } },
    outputSchema: { suggestions: 'array', bySupplier: 'array', totalEstimatedBrl: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'catalog_production_capacity',
    name: 'catalog_production_capacity',
    description: 'يحسب كم وحدة من المنتجات المركّبة أو الحزم يمكن إنتاجها بالمخزون الحالي من المواد.',
    category: 'catalog',
    module: 'catalog',
    params: { productId: 'string?' },
    inputSchema: { type: 'object', properties: { productId: { type: 'string' } } },
    outputSchema: { capacities: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'catalog_supplier_comparison',
    name: 'catalog_supplier_comparison',
    description: 'يقارن الموردين المسجّلين بسعر الشراء ومدة التوريد والحد الأدنى للكمية.',
    category: 'catalog',
    module: 'catalog',
    params: { productId: 'string?' },
    inputSchema: { type: 'object', properties: { productId: { type: 'string' } } },
    outputSchema: { offers: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'tracking_stats',
    name: 'tracking_stats',
    description: 'النقرات ووسوم UTM من جدول tracking_clicks (التتبع).',
    category: 'crm360',
    module: 'crm',
    params: { contactId: 'string?', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { contactId: { type: 'string' }, limit: { type: 'number' } },
    },
    outputSchema: { clicks: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'resolve_entity',
    name: 'resolve_entity',
    description: 'يوضح إن كان الاسم وكيل خدمة أم جهة اتصال أو عميلًا محتملًا.',
    category: 'crm360',
    module: 'crm',
    params: { name: 'string' },
    inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    outputSchema: { kind: 'string', agents: 'array', contacts: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 3000,
    available: true,
  },
  {
    id: 'agent_contact_messages',
    name: 'agent_contact_messages',
    description: 'رسائل مفلترة حسب الوكيل (مثل Lia) و/أو جهة الاتصال (مثل Mariana).',
    category: 'crm360',
    module: 'crm',
    params: { agent: 'string?', contactName: 'string?', contactId: 'string?', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: {
        agent: { type: 'string' },
        contactName: { type: 'string' },
        contactId: { type: 'string' },
        limit: { type: 'number' },
      },
    },
    outputSchema: { messages: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 5000,
    available: true,
  },
  {
    id: 'agent_performance',
    name: 'agent_performance',
    description: 'أداء وكيل: جهات الاتصال التي خدمها والمراحل وإيراد الطلبات المرتبط.',
    category: 'crm360',
    module: 'crm',
    params: { agent: 'string', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { agent: { type: 'string' }, limit: { type: 'number' } },
      required: ['agent'],
    },
    outputSchema: { contacts: 'array', orderRevenue: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 6000,
    available: true,
  },
  {
    id: 'compare_periods',
    name: 'compare_periods',
    description: 'يقارن جهات الاتصال والطلبات والرسائل بين فترتين (مثل 7 أيام مقابل 7 أيام سابقة).',
    category: 'crm360',
    module: 'crm',
    params: { question: 'string?' },
    inputSchema: { type: 'object', properties: { question: { type: 'string' } } },
    outputSchema: { current: 'object', previous: 'object', delta: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 6000,
    available: true,
  },
  {
    id: 'campaign_agent_orders',
    name: 'campaign_agent_orders',
    description: 'يقاطع الحملات وأداء الوكيل والطلبات الحقيقية.',
    category: 'crm360',
    module: 'crm',
    params: { agent: 'string?', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { agent: { type: 'string' }, limit: { type: 'number' } },
    },
    outputSchema: { campaigns: 'array', orders: 'array', agent: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 8000,
    available: true,
  },
  {
    id: 'purchase_intent_scan',
    name: 'purchase_intent_scan',
    description: 'يفحص رسائل العميل بحثًا عن نية شراء أو اعتراض، بغض النظر عن المرحلة.',
    category: 'ops',
    module: 'crm',
    params: { limit: 'number?' },
    inputSchema: { type: 'object', properties: { limit: { type: 'number' } } },
    outputSchema: { items: 'array', contradictions: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 8000,
    available: true,
  },
  {
    id: 'contact_journey',
    name: 'contact_journey',
    description: 'رحلة كاملة مرتبة زمنيًا لجهة الاتصال (الاكتساب، الرسائل، العروض، الطلبات، الأجندة).',
    category: 'ops',
    module: 'crm',
    params: { contactId: 'string?', name: 'string?' },
    inputSchema: {
      type: 'object',
      properties: { contactId: { type: 'string' }, name: { type: 'string' } },
    },
    outputSchema: { events: 'array', stall: 'object', advanced: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 6000,
    available: true,
  },
  {
    id: 'agent_intel',
    name: 'agent_intel',
    description: 'يدقق أداء وكيل: التعليمات مقابل الرسائل، التكرار، الاعتراضات بعد الرد، النتيجة التجارية.',
    category: 'ops',
    module: 'crm',
    params: { agent: 'string', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { agent: { type: 'string' }, limit: { type: 'number' } },
      required: ['agent'],
    },
    outputSchema: { findings: 'array', improvements: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 10000,
    available: true,
  },
  {
    id: 'compare_agents',
    name: 'compare_agents',
    description: 'يقارن وكيلين (الرسائل، جهات الاتصال، الإيراد، الأنماط) دون ادعاء سببية.',
    category: 'ops',
    module: 'crm',
    params: { agentA: 'string', agentB: 'string' },
    inputSchema: {
      type: 'object',
      properties: { agentA: { type: 'string' }, agentB: { type: 'string' } },
      required: ['agentA', 'agentB'],
    },
    outputSchema: { comparison: 'object', synthesis: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 12000,
    available: true,
  },
  {
    id: 'recovery_opportunities',
    name: 'recovery_opportunities',
    description: 'يعرض فرص الاستعادة مع الدليل وإجراءات تحتاج تأكيدًا.',
    category: 'ops',
    module: 'crm',
    params: { days: 'number?', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { days: { type: 'number' }, limit: { type: 'number' } },
    },
    outputSchema: { recommendations: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 10000,
    available: true,
  },
  {
    id: 'investigate_operation',
    name: 'investigate_operation',
    description: 'تحقيق مستقل في العملية التجارية: تشخيص وتوصيات مع الدليل.',
    category: 'ops',
    module: 'crm',
    params: { question: 'string?' },
    inputSchema: { type: 'object', properties: { question: { type: 'string' } } },
    outputSchema: { diagnosis: 'object', recommendations: 'array', hypotheses: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 15000,
    available: true,
  },
  {
    id: 'hybrid_retrieve',
    name: 'hybrid_retrieve',
    description: 'بحث هجين: FTS5 + تمثيلات محلية (hash) + تمثيلات عصبية عند توفر BYOK؛ مع إزالة التكرار.',
    category: 'search',
    module: 'search',
    params: { q: 'string', limit: 'number?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } }, required: ['q'] },
    outputSchema: { hits: 'array', fts: 'boolean', localVector: 'boolean', apiVector: 'boolean' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 8000,
    available: true,
  },
  {
    id: 'list_learnings',
    name: 'list_learnings',
    description: 'يعرض أو يسترجع التعلّمات الدائمة في الاستشارة.',
    category: 'memory',
    module: 'memory',
    params: { q: 'string?', limit: 'number?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } } },
    outputSchema: { items: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 3000,
    available: true,
  },
  {
    id: 'conversation_learnings',
    name: 'conversation_learnings',
    description: 'ما تعلّمناه من المحادثات: استرجاع الذاكرة والاعتراضات الملاحَظة.',
    category: 'memory',
    module: 'memory',
    params: { q: 'string?', limit: 'number?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } } },
    outputSchema: { learnings: 'array', objections: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 6000,
    available: true,
  },
  {
    id: 'graph_neighbors',
    name: 'graph_neighbors',
    description: 'عقد وروابط رسم المعرفة (خريطة الذكاء).',
    category: 'graph',
    module: 'graph',
    params: { q: 'string?', limit: 'number?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } } },
    outputSchema: { nodes: 'array', edges: 'array', stats: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 5000,
    available: true,
  },
  {
    id: 'list_public_apis',
    name: 'list_public_apis',
    description: 'يكتشف واجهات الكتالوج العام (116) حسب الفئة أو النص.',
    category: 'apis',
    module: 'apis',
    params: { q: 'string?', category: 'string?', limit: 'number?' },
    inputSchema: {
      type: 'object',
      properties: { q: { type: 'string' }, category: { type: 'string' }, limit: { type: 'number' } },
    },
    outputSchema: { tools: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 3000,
    available: true,
  },
  {
    id: 'call_public_api',
    name: 'call_public_api',
    description: 'ينفّذ واجهة من الكتالوج بمعرّفها (السجل التجاري، الرمز البريدي، النطاق، DataJud، إلخ).',
    category: 'apis',
    module: 'apis',
    params: { id: 'string', input: 'string?' },
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, input: { type: 'string' } },
      required: ['id'],
    },
    outputSchema: { preview: 'string', status: 'number' },
    permissions: ['read'],
    risk: 'medium',
    timeoutMs: 15000,
    available: true,
  },
  {
    id: 'propose_crm_action',
    name: 'propose_crm_action',
    description: 'يقترح إجراء CRM حساسًا (إنشاء عميل محتمل، المسار، ربط عميل) — يحتاج تأكيد المستخدم.',
    category: 'action',
    module: 'action',
    params: { action: 'string', payload: 'object' },
    inputSchema: {
      type: 'object',
      properties: { action: { type: 'string' }, payload: { type: 'object' } },
      required: ['action'],
    },
    outputSchema: { needsConfirmation: 'boolean' },
    permissions: ['propose'],
    risk: 'high',
    timeoutMs: 3000,
    available: true,
    sensitive: true,
  },
  {
    id: 'save_learning',
    name: 'save_learning',
    description: 'يحفظ تعلّمًا دائمًا مع الدليل ودرجة الثقة.',
    category: 'memory',
    module: 'memory',
    params: { title: 'string', body: 'string', confidence: 'number?', contactId: 'string?' },
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        body: { type: 'string' },
        confidence: { type: 'number' },
        contactId: { type: 'string' },
      },
      required: ['title'],
    },
    outputSchema: { ok: 'boolean', id: 'string' },
    sensitive: true,
    permissions: ['write_learning'],
    risk: 'medium',
    timeoutMs: 3000,
    available: true,
  },
  // === RASTREAMENTO 3.0 | PAID MEDIA & REVENUE INTELLIGENCE ===
  {
    id: 'search_campaigns',
    name: 'search_campaigns',
    description: 'يبحث في حملات الإعلان المدفوع والإسناد (الاستثمار، العملاء المحتملون، المبيعات، ROAS، CPA).',
    category: 'tracking',
    module: 'tracking',
    params: { q: 'string?', provider: 'string?', model: 'string?', windowDays: 'number?' },
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, provider: { type: 'string' }, model: { type: 'string' }, windowDays: { type: 'number' } } },
    outputSchema: { campaigns: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'get_campaign_context',
    name: 'get_campaign_context',
    description: 'ملف كامل لحملة: المالية والأبعاد (الإعلانات/الكلمات المفتاحية) والمسار والتسريبات وجهات الاتصال.',
    category: 'tracking',
    module: 'tracking',
    params: { campaignId: 'string?', name: 'string?', model: 'string?' },
    inputSchema: { type: 'object', properties: { campaignId: { type: 'string' }, name: { type: 'string' }, model: { type: 'string' }, windowDays:{type:'number'} } },
    outputSchema: { campaign: 'object', funnel: 'object', leakages: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 5000,
    available: true,
  },
  {
    id: 'campaign_funnel',
    name: 'campaign_funnel',
    description: 'مسار قابل للتحقيق بالكامل (المنصة مقابل CRM).',
    category: 'tracking',
    module: 'tracking',
    params: { campaignId: 'string?', model: 'string?', windowDays: 'number?' },
    inputSchema: { type: 'object', properties: { campaignId: { type: 'string' }, model: { type: 'string' }, windowDays: { type: 'number' } } },
    outputSchema: { platformLayer: 'array', observedLayer: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'revenue_leakage',
    name: 'revenue_leakage',
    description: 'يكشف تسريبات الإيراد بعد الاكتساب المدفوع (عملاء بلا رد، رد بطيء، عروض متوقفة، مصروف بلا بيع).',
    category: 'tracking',
    module: 'tracking',
    params: { campaignId: 'string?', responseSlaMinutes: 'number?' },
    inputSchema: { type: 'object', properties: { campaignId: { type: 'string' }, responseSlaMinutes: { type: 'number' } } },
    outputSchema: { leakages: 'array', count: 'number' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'keyword_to_sale',
    name: 'keyword_to_sale',
    description: 'يقاطع الكلمات المفتاحية وعبارات البحث والإعلانات المستوردة مع الاستثمار والنقرات والمبيعات.',
    category: 'tracking',
    module: 'tracking',
    params: { campaignId: 'string?', dimType: 'string?' },
    inputSchema: { type: 'object', properties: { campaignId: { type: 'string' }, dimType: { type: 'string' } } },
    outputSchema: { dimensions: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'attribution_model_compare',
    name: 'attribution_model_compare',
    description: 'يقارن المصدر الأول وآخر مصدر مدفوع وآخر غير مباشر والنموذج الخطي والتلاشي الزمني.',
    category: 'tracking',
    module: 'tracking',
    params: { windowDays: 'number?' },
    inputSchema: { type: 'object', properties: { windowDays: { type: 'number' } } },
    outputSchema: { first_touch: 'object', last_paid: 'object', linear: 'object' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 5000,
    available: true,
  },
  {
    id: 'campaign_cohort_analysis',
    name: 'campaign_cohort_analysis',
    description: 'يحلل مجموعات العملاء حسب شهر الاكتساب (التحويل والتكرار والقيمة الملاحَظة).',
    category: 'tracking',
    module: 'tracking',
    params: {},
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { cohorts: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'conversion_discrepancies',
    name: 'conversion_discrepancies',
    description: 'يقارن التحويلات المبلَّغة من المنصات مع العملاء المحتملين والمبيعات الحقيقية في CRM.',
    category: 'tracking',
    module: 'tracking',
    params: { model: 'string?', windowDays: 'number?' },
    inputSchema: { type: 'object', properties: { model: { type: 'string' }, windowDays: { type: 'number' } } },
    outputSchema: { discrepancies: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  {
    id: 'imported_report_search',
    name: 'imported_report_search',
    description: 'يعرض ويفحص تقارير الإعلانات المستوردة (CSV، XLSX، PDF).',
    category: 'tracking',
    module: 'tracking',
    params: { platform: 'string?' },
    inputSchema: { type: 'object', properties: { platform: { type: 'string' } } },
    outputSchema: { imports: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 3000,
    available: true,
  },
  {
    id: 'tracking_health',
    name: 'tracking_health',
    description: 'يشخّص سلامة التتبع: المواقع وأحداث SDK وتغطية المصدر والمطابقة.',
    category: 'tracking',
    module: 'tracking',
    params: {},
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { scriptDetected: 'boolean', alerts: 'array' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 3000,
    available: true,
  },
  {
    id: 'budget_simulation',
    name: 'budget_simulation',
    description: 'يحاكي إعادة توزيع الميزانية حسب ROAS التاريخي مع الفرضيات والقيود.',
    category: 'tracking',
    module: 'tracking',
    params: { totalBudget: 'number?', model: 'string?' },
    inputSchema: { type: 'object', properties: { totalBudget: { type: 'number' }, model: { type: 'string' } } },
    outputSchema: { allocations: 'array', disclaimer: 'string' },
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  },
  // === FINANCEIRO 3.0 & AI COST CONTROL ===
  ...[
    ['financial_snapshot', 'Resumo financeiro consolidado: receitas, despesas, saldo, caixa, DRE gerencial e IA.', { days: 'number?' }],
    ['cashflow_analysis', 'Fluxo de caixa realizado versus previsto, saldos por conta e obrigações futuras.', { days: 'number?' }],
    ['financial_period_compare', 'Compara receita recebida, despesas e custo de IA entre período atual e anterior.', { days: 'number?' }],
    ['accounts_receivable', 'Contas a receber em aberto, vencidas e valores negociados vs faturados.', {}],
    ['accounts_payable', 'Contas a pagar em aberto, vencidas, fornecedores e despesas recorrentes.', {}],
    ['expense_breakdown', 'Quebra de despesas por categoria, custos fixos/variáveis/diretos, IA e mídia.', { days: 'number?' }],
    ['contract_financial_status', 'Contratos ativos, vencendo em 30 dias, vencidos, valor recorrente e parcelas.', {}],
    ['project_profitability', 'Rentabilidade por projeto/centro de custo cruzando receita, despesas diretas, IA e rateio.', { days: 'number?' }],
    ['campaign_profitability', 'Rentabilidade real por campanha (mídia + IA + receita), separando ROAS de margem.', { days: 'number?' }],
    ['agent_profitability', 'Rentabilidade e custo de IA por agente cruzado com atendimentos, qualificados e vendas associadas.', { days: 'number?' }],
    ['ai_usage_summary', 'Consumo total de IA: custo, tokens de entrada/saída/cache, chamadas, estimado vs faturado.', { days: 'number?' }],
    ['ai_cost_by_model', 'Ranking de consumo e custo de IA por modelo e provedor.', { days: 'number?' }],
    ['ai_cost_by_provider', 'Consumo e custo de IA agrupado por provedor (OpenAI, Anthropic, Gemini, Ollama).', { days: 'number?' }],
    ['ai_cost_by_agent', 'Consumo de tokens e custo de IA por agente de atendimento.', { days: 'number?' }],
    ['ai_context_breakdown', 'Decomposição estimada de contexto por origem (sistema, agente, histórico, CRM, ferramentas).', { days: 'number?' }],
    ['consultation_cost_analysis', 'Análise de custos da própria Consulta (chamadas, rodadas, modelos, tokens e investigações mais caras).', { days: 'number?' }],
    ['ai_cost_anomalies', 'Detecta desperdícios e anomalias de IA: contexto grande, retries, modelo caro em tarefa simples, picos.', { days: 'number?' }],
    ['budget_status', 'Status de orçamentos e limites configurados (50%, 80%, 100%, projeção e bloqueios).', {}],
    ['cost_optimization', 'Recomendações determinísticas para reduzir custos em IA, campanhas, projetos e caixa.', { days: 'number?' }],
    ['financial_forecast', 'Previsão conservadora de caixa baseada em contas cadastradas e ritmo real de IA.', { horizonDays: 'number?' }],
  ].map(([name, description, params]) => ({
    id: name,
    name,
    description,
    category: name.startsWith('ai_') || name === 'consultation_cost_analysis' || name === 'budget_status' ? 'ai_cost' : 'finance',
    module: 'finance',
    params,
    inputSchema: { type: 'object', properties: {} },
    outputSchema: {},
    permissions: ['read'],
    risk: 'low',
    timeoutMs: 4000,
    available: true,
  })),
];

export function listToolDefs({ module = null, category = null, q = '', availableOnly = true } = {}) {
  const fold = (s) =>
    String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '');
  const fq = fold(q);
  return TOOL_DEFS.filter((t) => {
    if (availableOnly && t.available === false) return false;
    if (module && t.module !== module) return false;
    if (category && t.category !== category) return false;
    if (!fq) return true;
    return fold(t.name).includes(fq) || fold(t.description).includes(fq) || fold(t.category).includes(fq);
  });
}

export function getToolDef(name) {
  return TOOL_DEFS.find((t) => t.name === name || t.id === name) || null;
}

function withTimeout(promise, ms, label) {
  if (!ms || ms <= 0) return promise;
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`timeout ${ms}ms: ${label}`)), ms);
    }),
  ]);
}

async function executeToolBody(name, args, { allowSensitive }) {
  switch (name) {
    case 'search_contacts': {
      const rows = findContactsByQuery(String(args.q || ''), Number(args.limit) || 8);
      return {
        ok: true,
        data: {
          count: rows.length,
          contacts: rows.map((r) => ({
            id: r.id,
            name: r.name,
            phone: r.phone,
            stage: r.stage,
            dealValue: r.deal_value,
            campaign: r.origin_campaign,
            lastMessageAt: r.last_message_at,
          })),
        },
      };
    }
    case 'get_client_context': {
      let id = args.contactId;
      if (!id && args.name) {
        const hits = findContactsByQuery(String(args.name), 1);
        id = hits[0]?.id;
      }
      if (!id) return { ok: false, error: 'أدخل contactId أو name.' };
      const ctx = buildClientContext(id);
      if (!ctx) return { ok: false, error: 'جهة الاتصال غير موجودة.' };
      return { ok: true, data: { dossierText: formatClientDossier(ctx), client: ctx } };
    }
    case 'ops_snapshot':
      return { ok: true, data: buildOpsSnapshot() };
    case 'stale_leads':
      return {
        ok: true,
        data: {
          days: Number(args.days) || 7,
          leads: listStaleLeads(Number(args.days) || 7, Number(args.limit) || 20),
        },
      };
    case 'campaign_stats':
      return { ok: true, data: { campaigns: topCampaigns(Number(args.limit) || 15) } };
    case 'top_buyers':
      return { ok: true, data: { buyers: topBuyers(Number(args.limit) || 12) } };
    case 'search_messages': {
      const q = String(args.q || '').trim();
      if (q.length < 2) return { ok: false, error: 'q curto.' };
      const like = `%${q}%`;
      const rows = db
        .prepare(
          `SELECT m.id, m.contact_id, m.sender, m.agent_name, m.body, m.created_at, c.name AS contact_name
           FROM messages m JOIN contacts c ON c.id = m.contact_id
           WHERE m.body LIKE ? COLLATE NOCASE
           ORDER BY m.created_at DESC LIMIT ?`
        )
        .all(like, Number(args.limit) || 15);
      return {
        ok: true,
        data: {
          count: rows.length,
          messages: rows.map((r) => ({
            id: r.id,
            contactId: r.contact_id,
            contactName: r.contact_name,
            sender: r.sender,
            agent: r.agent_name,
            body: clip(r.body, 220),
            at: r.created_at,
          })),
        },
      };
    }
    case 'crm_origin_funnel':
      return {
        ok: true,
        data: investigateOriginFunnel({
          source: args.source || '',
          campaign: args.campaign || '',
          agent: args.agent || '',
          withoutPurchase: Boolean(args.withoutPurchase),
          stages: args.stages || null,
          limit: Number(args.limit) || 40,
        }),
      };
    case 'proposals_no_reply':
      return {
        ok: true,
        data: proposalsWithoutReply({
          days: Number(args.days) || 3,
          limit: Number(args.limit) || 25,
        }),
      };
    case 'objection_stats':
      return { ok: true, data: objectionStats({ limitMsgs: Number(args.limitMsgs) || 120 }) };
    case 'response_vs_conversion':
      return {
        ok: true,
        data: responseTimeVsConversion({ sample: Number(args.sample) || 80 }),
      };
    case 'open_opportunities':
      return { ok: true, data: openOpportunities({ limit: Number(args.limit) || 20 }) };
    case 'operation_diagnosis':
      return { ok: true, data: operationDiagnosis() };
    case 'list_meetings':
      return {
        ok: true,
        data: listMeetings({
          contactId: args.contactId || null,
          contactName: args.contactName || '',
          limit: Number(args.limit) || 30,
        }),
      };
    case 'check_calendar_availability':
      return {
        ok: true,
        data: await getAvailability({
          date: args.date,
          durationMinutes: Number(args.durationMinutes || args.duration_minutes) || 30,
          actor: 'agent',
        }),
      };
    case 'schedule_meeting':
      return {
        ok: true,
        data: await createMeeting(
          {
            contact_id: args.contactId || args.contact_id,
            title: args.title,
            scheduled_at: args.scheduledAt || args.scheduled_at,
            duration_minutes: Number(args.durationMinutes || args.duration_minutes) || 30,
            notes: args.notes || '',
            attendees: args.attendees || [],
          },
          { actor: 'agent' }
        ),
      };
    case 'reschedule_meeting':
      return {
        ok: true,
        data: await updateMeeting(
          String(args.meetingId || args.meeting_id || ''),
          {
            scheduled_at: args.scheduledAt || args.scheduled_at,
            duration_minutes: args.durationMinutes || args.duration_minutes,
          },
          { actor: 'agent' }
        ),
      };
    case 'cancel_meeting':
      return {
        ok: true,
        data: await cancelMeeting(String(args.meetingId || args.meeting_id || ''), {
          reason: String(args.reason || ''),
          actor: 'agent',
        }),
      };
    case 'catalog_search': {
      const products = listCatalogProducts({
        search: args.q || args.query || '',
        type: args.type || null,
        category: args.category || null,
      });
      return { ok: true, data: { count: products.length, products } };
    }
    case 'catalog_check_availability':
      return {
        ok: true,
        data: checkProductAvailability({
          productId: args.productId || args.product_id || null,
          query: args.query || args.q || '',
          quantity: Number(args.quantity) || 1,
        }),
      };
    case 'catalog_top_sellers':
      return { ok: true, data: analyzeCatalogSales({ days: Number(args.days) || 1 }) };
    case 'catalog_margin_analysis':
      return { ok: true, data: analyzeCatalogMargins({ days: Number(args.days) || 30 }) };
    case 'catalog_restock_forecast':
      return { ok: true, data: computeRestockSuggestions({ lookbackDays: Number(args.lookbackDays || args.days) || 14 }) };
    case 'catalog_production_capacity': {
      if (args.productId || args.product_id) {
        const cap = computeProductionCapacity(String(args.productId || args.product_id));
        return { ok: true, data: { capacities: cap ? [cap] : [] } };
      }
      const composites = listCatalogProducts().filter((p) => ['composite', 'kit'].includes(p.item_type) && p.components.length > 0);
      return {
        ok: true,
        data: { capacities: composites.map((p) => computeProductionCapacity(p.id)).filter(Boolean) },
      };
    }
    case 'catalog_supplier_comparison':
      return { ok: true, data: analyzeSupplierConditions({ productId: args.productId || args.product_id || null }) };
    case 'tracking_stats':
      return {
        ok: true,
        data: trackingStats({
          contactId: args.contactId || null,
          limit: Number(args.limit) || 30,
        }),
      };
    case 'resolve_entity':
      return { ok: true, data: resolveEntityName(String(args.name || '')) };
    case 'agent_contact_messages':
      return {
        ok: true,
        data: messagesByAgentAndContact({
          agent: args.agent || '',
          contactName: args.contactName || '',
          contactId: args.contactId || '',
          limit: Number(args.limit) || 20,
        }),
      };
    case 'agent_performance':
      return {
        ok: true,
        data: agentPerformance({
          agent: String(args.agent || ''),
          limit: Number(args.limit) || 20,
        }),
      };
    case 'compare_periods': {
      const windows =
        args.current && args.previous
          ? { current: args.current, previous: args.previous }
          : resolveComparePeriods(String(args.question || args.q || ''));
      if (!windows) {
        return {
          ok: false,
          error: 'لم أفهم الفترة. مثال: آخر 7 أيام مقابل السابقة، هذا الشهر مقابل الماضي.',
        };
      }
      const data = comparePeriods({
        current: windows.current,
        previous: windows.previous,
      });
      return { ok: true, data: { ...data, label: windows.label || args.label || null } };
    }
    case 'campaign_agent_orders':
      return {
        ok: true,
        data: campaignAgentOrdersCross({
          agent: args.agent || '',
          limit: Number(args.limit) || 20,
        }),
      };
    case 'purchase_intent_scan':
      return { ok: true, data: purchaseIntentScan({ limit: Number(args.limit) || 80,mode:args.mode,window:args.window }) };
    case 'contact_journey': {
      let id = args.contactId;
      if (!id && args.name) {
        const hits = findContactsByQuery(String(args.name), 1);
        id = hits[0]?.id;
      }
      if (!id) return { ok: false, error: 'أدخل contactId أو name.' };
      const journey = buildContactJourney(id);
      return { ok: Boolean(journey.ok), data: journey, error: journey.error };
    }
    case 'agent_intel': {
      const data = await analyzeAgentIntel(args.agent,{window:args.window,priorWindow:args.priorWindow});
      return {ok:data.ok,data,error:data.error};
    }
    case 'compare_agents': {
      const names = [...new Set(args.agents || [args.agentA,args.agentB])].filter(Boolean);
      const data = await compareAgentsIntel(names,{window:args.window,priorWindow:args.priorWindow});
      return {ok:data.ok,data,error:data.ok ? undefined : 'Nenhum agente identificado.'};
    }
    case 'recovery_opportunities':
      return {
        ok: true,
        data: recoveryOpportunities({
          days: Number(args.days) || 5,
          limit: Number(args.limit) || 20,
        }),
      };
    case 'investigate_operation':
      return {
        ok: true,
        data: investigateOperation({ question: String(args.question || args.q || ''), periods: args.periods }),
      };
    case 'hybrid_retrieve': {
      const out = await hybridSearch(String(args.q || ''), { limit: Number(args.limit) || 12 });
      return { ok: true, data: out };
    }
    case 'list_learnings': {
      const items = args.q
        ? recallLearnings(String(args.q), Number(args.limit) || 8)
        : listLearnings({ limit: Number(args.limit) || 20 });
      return { ok: true, data: { items } };
    }
    case 'conversation_learnings':
      return {
        ok: true,
        data: learningsAboutConversations(String(args.q || ''), Number(args.limit) || 8),
      };
    case 'graph_neighbors':
      return {
        ok: true,
        data: getLiveMindMap({ q: args.q || '', limit: Number(args.limit) || 40 }),
      };
    case 'list_public_apis':
      return {
        ok: true,
        data: {
          tools: listCatalogTools({
            q: args.q || '',
            category: args.category || '',
            limit: Number(args.limit) || 30,
          }),
        },
      };
    case 'call_public_api': {
      if (!args.id) return { ok: false, error: 'معرّف API مطلوب.' };
      const hit = await hitCatalog(String(args.id), args.input ?? '');
      return {
        ok: Boolean(hit.ok),
        data: {
          toolId: hit.toolId,
          toolName: hit.toolName,
          status: hit.status,
          ms: hit.ms,
          preview: hit.json ? clip(JSON.stringify(hit.json), 800) : clip(hit.text, 800),
          error: hit.error,
          needInput: hit.needInput,
          sampleInput: hit.sampleInput,
        },
        error: hit.ok ? undefined : hit.error,
      };
    }
      case 'propose_crm_action': {
        if (!allowSensitive) {
          return {
            ok: true,
            data: {
              needsConfirmation: true,
              action: args.action,
              payload: args.payload || {},
              message: 'Confirme no UI antes de aplicar.',
            },
          };
        }
        const out = applyConsultAction({
          action: args.action,
          payload: args.payload || {},
        });
        return { ok: Boolean(out.ok), data: out, error: out.error };
      }
    case 'save_learning': {
      const out = saveLearning({
        title: args.title,
        body: args.body || args.title,
        confidence: args.confidence,
        contactId: args.contactId,
        origin: 'reasoner',
        sourceRefs: args.sourceRefs || [{ type: 'tool', name: 'save_learning' }],
      });
      return { ok: Boolean(out.ok), data: out, error: out.error };
    }
    case 'search_campaigns': {
      const q = String(args.q || '').trim().toLowerCase();
      let list = buildCampaignFinancialMetrics({
        model: args.model || 'last_non_direct',
        windowDays: Number(args.windowDays) || 30,
        provider: args.provider || null,
      });
      if (q) {
        list = list.filter((c) => `${c.name} ${c.provider} ${c.utm_source} ${c.utm_campaign}`.toLowerCase().includes(q));
      }
      return { ok: true, data: { campaigns: list.slice(0, 20), count: list.length } };
    }
    case 'get_campaign_context': {
      const options = {model:args.model || 'last_non_direct', windowDays:Math.min(180,Math.max(1,Number(args.windowDays) || 30))};
      const all = buildCampaignFinancialMetrics(options);
      const camp = args.campaignId
        ? all.find((c) => c.id === args.campaignId)
        : all.find((c) => c.name.toLowerCase().includes(String(args.name || '').toLowerCase()));
      if (!camp) return { ok: false, error: 'الحملة غير موجودة.' };
      const dimensions = db.prepare('SELECT * FROM campaign_dimensions WHERE campaign_id = ? ORDER BY spend DESC LIMIT 20').all(camp.id);
      const funnel = buildInvestigableFunnel({ ...options, campaignId: camp.id });
      const leakages = detectRevenueLeakage({ campaignId: camp.id });
      const journeys = buildDynamicJourneys({ campaignId: camp.id, limit: 15 });
      return { ok: true, data: { campaign: camp, dimensions, funnel, leakages, journeys } };
    }
    case 'campaign_funnel':
      return {
        ok: true,
        data: buildInvestigableFunnel({
          campaignId: args.campaignId || null,
          model: args.model || 'last_non_direct',
          windowDays: Number(args.windowDays) || 30,
        }),
      };
    case 'revenue_leakage': {
      const leakages = detectRevenueLeakage({
        campaignId: args.campaignId || null,
        responseSlaMinutes: Number(args.responseSlaMinutes) || 30,
      });
      return { ok: true, data: { leakages, count: leakages.length } };
    }
    case 'keyword_to_sale': {
      const rows = args.campaignId
        ? db.prepare('SELECT * FROM campaign_dimensions WHERE campaign_id = ? ORDER BY spend DESC LIMIT 40').all(args.campaignId)
        : db.prepare('SELECT d.*, c.name as campaign_name FROM campaign_dimensions d LEFT JOIN campaigns c ON c.id = d.campaign_id ORDER BY d.spend DESC LIMIT 40').all();
      const filtered = args.dimType ? rows.filter((r) => r.dim_type === args.dimType) : rows;
      return { ok: true, data: { dimensions: filtered, count: filtered.length } };
    }
    case 'attribution_model_compare': {
      const w = Number(args.windowDays) || 30;
      return {
        ok: true,
        data: {
          windowDays: w,
          first_touch: computeAttribution({ model: 'first_touch', windowDays: w }),
          last_paid: computeAttribution({ model: 'last_paid', windowDays: w }),
          last_non_direct: computeAttribution({ model: 'last_non_direct', windowDays: w }),
          linear: computeAttribution({ model: 'linear', windowDays: w }),
          time_decay: computeAttribution({ model: 'time_decay', windowDays: w }),
        },
      };
    }
    case 'campaign_cohort_analysis':
      return { ok: true, data: { cohorts: buildCohortAnalysis() } };
    case 'conversion_discrepancies':
      return {
        ok: true,
        data: {
          discrepancies: buildConversionDiscrepancies({
            model: args.model || 'last_non_direct',
            windowDays: Number(args.windowDays) || 30,
          }),
        },
      };
    case 'imported_report_search': {
      const rows = args.reportId ? db.prepare('SELECT * FROM report_imports WHERE id=?').all(args.reportId) : args.platform
        ? db.prepare('SELECT * FROM report_imports WHERE platform = ? ORDER BY created_at DESC LIMIT 20').all(args.platform)
        : db.prepare('SELECT * FROM report_imports ORDER BY created_at DESC LIMIT 20').all();
      const imports = rows.map(r=>({...r,campaigns:JSON.parse(r.affected_campaigns_json).map(id=>buildCampaignFinancialMetrics({campaignId:id})[0]).filter(Boolean)}));
      return { ok: true, data: { imports, count: rows.length } };
    }
    case 'tracking_health':
      return { ok: true, data: getTrackingHealth() };
    case 'budget_simulation':
      return {
        ok: true,
        data: simulateBudgetReallocation({
          totalBudget: args.totalBudget !== undefined ? Number(args.totalBudget) : null,
          model: args.model || 'last_non_direct',
        }),
      };
    case 'financial_snapshot': {
      const ov = computeFinancialOverview({ days: Number(args.days) || 30 });
      return { ok: true, data: { summary: ov.summary, dre: ov.dre, accounts: ov.accounts, windowDays: ov.windowDays } };
    }
    case 'cashflow_analysis': {
      const ov = computeFinancialOverview({ days: Number(args.days) || 30 });
      return { ok: true, data: { summary: ov.summary, cashflowSeries: ov.cashflowSeries, accounts: ov.accounts } };
    }
    case 'financial_period_compare':
      return { ok: true, data: compareFinancialPeriods({ days: Number(args.days) || 30 }) };
    case 'accounts_receivable': {
      const ov = computeFinancialOverview({ days: 90 });
      const items = ov.entries.filter((e) => e.entry_type === 'income' && !['paid', 'refunded', 'canceled'].includes(e.status));
      return { ok: true, data: { totalOpenBrl: ov.summary.arOpenBrl, overdueBrl: ov.summary.arOverdueBrl, count: items.length, items: items.slice(0, 25) } };
    }
    case 'accounts_payable': {
      const ov = computeFinancialOverview({ days: 90 });
      const items = ov.entries.filter((e) => e.entry_type === 'expense' && !['paid', 'refunded', 'canceled'].includes(e.status));
      return { ok: true, data: { totalOpenBrl: ov.summary.apOpenBrl, overdueBrl: ov.summary.apOverdueBrl, count: items.length, items: items.slice(0, 25) } };
    }
    case 'expense_breakdown': {
      const ov = computeFinancialOverview({ days: Number(args.days) || 30 });
      return { ok: true, data: { totalBrl: ov.summary.competenceExpensesBrl, breakdown: ov.expenseBreakdown } };
    }
    case 'contract_financial_status': {
      const list = listContracts();
      return {
        ok: true,
        data: {
          total: list.length,
          active: list.filter((c) => c.status === 'active').length,
          expiringSoon: list.filter((c) => c.expiringSoon),
          expired: list.filter((c) => c.expired),
          contracts: list.slice(0, 25),
        },
      };
    }
    case 'project_profitability':
      return { ok: true, data: { projects: getProjectProfitability({ days: Number(args.days) || 90 }) } };
    case 'campaign_profitability':
      return { ok: true, data: { campaigns: getCampaignProfitability({ days: Number(args.days) || 30 }), clients: getClientProfitability({ days: Number(args.days) || 90 }).slice(0, 15) } };
    case 'agent_profitability':
      return { ok: true, data: { agents: getAgentProfitability({ days: Number(args.days) || 30 }) } };
    case 'ai_usage_summary': {
      const ai = getAiUsageAnalytics({ days: Number(args.days) || 30 });
      return { ok: true, data: { summary: ai.summary, byModule: ai.byModule, byModel: ai.byModel, byAgent: ai.byAgent } };
    }
    case 'ai_cost_by_model':
      return { ok: true, data: { models: getAiUsageAnalytics({ days: Number(args.days) || 30 }).byModel } };
    case 'ai_cost_by_provider':
      return { ok: true, data: { providers: getAiUsageAnalytics({ days: Number(args.days) || 30 }).byProvider } };
    case 'ai_cost_by_agent':
      return { ok: true, data: { agents: getAiUsageAnalytics({ days: Number(args.days) || 30 }).byAgent, profitability: getAgentProfitability({ days: Number(args.days) || 30 }) } };
    case 'ai_context_breakdown':
      return { ok: true, data: getAiUsageAnalytics({ days: Number(args.days) || 30 }).contextBreakdown };
    case 'consultation_cost_analysis':
      return { ok: true, data: getConsultationCostAnalysis({ days: Number(args.days) || 30 }) };
    case 'ai_cost_anomalies':
      return { ok: true, data: { anomalies: detectAiWaste({ days: Number(args.days) || 30 }) } };
    case 'budget_status':
      return { ok: true, data: { budgets: getBudgetStatuses() } };
    case 'cost_optimization':
      return { ok: true, data: getCostOptimization({ days: Number(args.days) || 30 }) };
    case 'financial_forecast':
      return { ok: true, data: getFinancialForecast({ horizonDays: Number(args.horizonDays) || 30 }) };
    default:
      return { ok: false, error: `Tool desconhecida: ${name}` };
  }
}

export async function runTool(name, args = {}, { allowSensitive = false } = {}) {
  const started = Date.now();
  const def = getToolDef(name);
  const timeoutMs = def?.timeoutMs || 10000;
  const pack = (ok, data, error) => ({
    ok,
    tool: name,
    ms: Date.now() - started,
    data: data ?? null,
    error: error || undefined,
    risk: def?.risk || 'low',
    category: def?.category || 'unknown',
  });

  if (def?.sensitive && !allowSensitive && name !== 'propose_crm_action') {
    return pack(false, null, 'أداة حساسة محجوبة دون موافقة.');
  }

  try {
    const result = await withTimeout(
      Promise.resolve().then(() => executeToolBody(name, args, { allowSensitive })),
      timeoutMs,
      name
    );
    return pack(Boolean(result.ok), result.data, result.error);
  } catch (err) {
    return pack(false, null, err.message || String(err));
  }
}
