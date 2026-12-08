const APP_BRAND_NAME = "sud-ai";

const DICTIONARY: Record<string, string> = {
  "ZapFlow OS": APP_BRAND_NAME,
  "ZapFlow": APP_BRAND_NAME,
  "Dashboard": "لوحة التحكم",
  "Conversas": "المحادثات",
  "Contatos": "جهات الاتصال",
  "Agentes": "الوكلاء",
  "Conexões": "التوصيلات",
  "Configurações": "الإعدادات",
  "Propostas": "العروض",
  "Rastreamento": "التتبع",
  "Funil & Pedidos": "مسار المبيعات والطلبات",
  "Clientes": "العملاء",
  "Financeiro": "المالية",
  "Catálogo": "الكتالوج",
  "Consulta": "الاستعلام",
  "Desenvolvedor": "المطوّر",
  "Desenvolvedor do aplicativo": "مطوّر التطبيق",
  "Sobre o aplicativo": "عن التطبيق",
  "Meu nome é الصادق حمد الصادق. Siga-me no Facebook.": "أنا مطوّر التطبيق، اسمي الصادق حمد الصادق. تابعني على فيسبوك.",
  "Seguir no Facebook": "تابعني على فيسبوك",
  "Facebook: alsadeg.hamd.2025": "فيسبوك: alsadeg.hamd.2025",
  "Siga-nos no Facebook": "تابعنا على فيسبوك",
  "Acompanhe as novidades do sud-ai por lá!": "تابع آخر أخبار sud-ai على صفحتنا!",
  "Agenda": "المواعيد",
  "Sua Operação": "مساحة عملك",
  "Novo pedido +": "طلب جديد +",
  "+ Novo pedido": "+ طلب جديد",
  "Novo lançamento +": "قيد مالي جديد +",
  "+ Novo lançamento": "+ قيد مالي جديد",
  "Novo cliente +": "عميل جديد +",
  "+ Novo cliente": "+ عميل جديد",
  "Nova campanha +": "حملة جديدة +",
  "Nova reunião +": "اجتماع جديد +",
  "Nova consulta +": "استعلام جديد +",
  "Novo item +": "عنصر جديد +",
  "Registrar pedido +": "تسجيل طلب +",
  "Visão geral": "نظرة عامة",
  "Fluxo de caixa": "التدفق النقدي",
  "Receitas & Despesas": "الإيرادات والمصروفات",
  "Contratos": "العقود",
  "Consumo de IA": "استهلاك الذكاء الاصطناعي",
  "Rentabilidade": "الربحية",
  "Fechamento": "الإقفال المالي",
  "Saldo disponível": "الرصيد المتاح",
  "Receita recebida": "الإيرادات المحصّلة",
  "A receber": "مستحق للتحصيل",
  "Resultado gerencial": "النتيجة الإدارية",
  "Fluxo financeiro (30d)": "التدفق المالي (30 يوماً)",
  "Saúde & Atenção": "الصحة والتنبيهات",
  "Investigar período": "فحص الفترة",
  "Barras": "أعمدة",
  "Curva": "منحنى",
  "Salvar": "حفظ",
  "Cancelar": "إلغاء",
  "Editar": "تعديل",
  "Excluir": "حذف",
  "Enviar": "إرسال",
  "Salvar alterações": "حفظ التغييرات",
  "Novo produto": "منتج جديد",
  "Novo fornecedor": "مورد جديد",
  "Novo contrato": "عقد جديد",
  "Novo lançamento": "قيد مالي جديد",
  "Nova campanha": "حملة جديدة",
  "Nova reunião": "اجتماع جديد",
  "Nova consulta": "استعلام جديد",
  "Novo cliente": "عميل جديد",
  "Novo pedido": "طلب جديد",
  "Novo agente": "وكيل جديد",
  "Editar perfil": "تعديل الملف الشخصي",
  "Abrir biblioteca": "فتح المكتبة",
  "Ver todos": "عرض الكل",
  "Ver detalhes": "عرض التفاصيل",
  "Atualizar dados": "تحديث البيانات",
  "Exportar dados": "تصدير البيانات",
  "Importar dados": "استيراد البيانات",
  "Cadastro": "تسجيل",
  "Pesquisar": "بحث",
  "Nenhum resultado": "لا توجد نتائج",
  "Carregando": "جارٍ التحميل",
  "Erro": "خطأ",
  "Sucesso": "تم بنجاح",
  "Informações": "معلومات",
  "Atenção": "تنبيه",
  "Confirmação": "تأكيد",
  "Excluir item": "حذف العنصر",
  "Novo item": "عنصر جديد",
  "Conectar": "ربط",
  "Desconectar": "إلغاء الربط",
  "Automação": "أتمتة",
  "Fluxograma": "مخطط سير العمل",
  "Habilidades": "المهارات",
  "Todos": "الكل",
  "Todas": "الكل",
  "Hoje": "اليوم",
  "Ontem": "أمس",
  "Amanhã": "غداً",
  "Esta semana": "هذا الأسبوع",
  "Este mês": "هذا الشهر"
};

const PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bZapFlow OS\b/g, APP_BRAND_NAME],
  [/\bZapFlow\b/g, APP_BRAND_NAME],
  [/\bFinanceiro\b/gi, "المالية"],
  [/\bDashboard\b/gi, "لوحة التحكم"],
  [/\bConversas\b/gi, "المحادثات"],
  [/\bPropostas\b/gi, "العروض"],
  [/\bRastreamento\b/gi, "التتبع"],
  [/\bClientes\b/gi, "العملاء"],
  [/\bCatálogo\b/gi, "الكتالوج"],
  [/\bNovo pedido\b/gi, "طلب جديد"],
  [/\bNovo lançamento\b/gi, "قيد مالي جديد"],
  [/\bVisão geral\b/gi, "نظرة عامة"],
  [/\bFluxo de caixa\b/gi, "التدفق النقدي"],
  [/\bReceitas & Despesas\b/gi, "الإيرادات والمصروفات"],
  [/\bContratos\b/gi, "العقود"],
  [/\bConsumo de IA\b/gi, "استهلاك الذكاء الاصطناعي"],
  [/\bRentabilidade\b/gi, "الربحية"],
  [/\bFechamento\b/gi, "الإقفال المالي"],
  [/\bSaldo disponível\b/gi, "الرصيد المتاح"],
  [/\bReceita recebida\b/gi, "الإيرادات المحصّلة"],
  [/\bA receber\b/gi, "مستحق للتحصيل"],
  [/\bResultado gerencial\b/gi, "النتيجة الإدارية"],
  [/\bSaúde & Atenção\b/gi, "الصحة والتنبيهات"],
  [/\bInvestigar período\b/gi, "فحص الفترة"],
  [/\bBarras\b/gi, "أعمدة"],
  [/\bCurva\b/gi, "منحنى"],
  [/\bagentes\b/gi, "وكلاء"],
  [/\baguardando\b/gi, "بانتظار الرد"],
  [/\bPedidos ativos\b/gi, "الطلبات النشطة"],
  [/\bConversão\b/gi, "معدل التحويل"],
  [/\bFaturado:/gi, "المفوتر:"],
  [/\bA receber:/gi, "المستحق للتحصيل:"],
  [/\bMargem\b/gi, "الهامش"],
  [/\bDespesas/gi, "المصروفات"],
  [/\bA pagar em aberto/gi, "مستحقات دفع مفتوحة"]
];

const SUDAN_PAYMENT_CONFIG = {
  bankName: "بنك الخرطوم",
  accountNumber: "4521212",
  accountName: "الصادق حمد الصادق",
  whatsappNumber: "249923145635",
  freeLimit: 50,
  adminConfirmCode: "SUD2026",
  upgradeNote:
    "الحد المجاني 50 استخداماً. للترقية يلزم التحويل إلى بنك الخرطوم وإرسال رقم الإشعار/العملية لتأكيده وتفعيل الخطة."
};

interface PaymentOrderItem {
  id: string;
  plan: string;
  reference: string;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
}

const USAGE_STORAGE_KEY = "sud_ai_free_usage_count";
const PLAN_TIER_KEY = "sud_ai_plan_tier";
const PAYMENT_PROOF_KEY = "sud_ai_payment_proof";
const ORDERS_STORAGE_KEY = "sud_ai_payment_orders";
const LANG_STORAGE_KEY = "sud_ai_lang";

let isApplying = false;
let debounceTimer: number | null = null;
let observerInstance: MutationObserver | null = null;

function makeEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  styles: Partial<CSSStyleDeclaration> = {},
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  Object.assign(el.style, styles);
  if (typeof text === "string") el.textContent = text;
  return el;
}

function getCurrentLang(): "ar" | "pt" {
  const saved = localStorage.getItem(LANG_STORAGE_KEY);
  if (saved === "pt" || saved === "ar") return saved;
  localStorage.setItem(LANG_STORAGE_KEY, "ar");
  return "ar";
}

function getUsageCount(): number {
  const raw = localStorage.getItem(USAGE_STORAGE_KEY);
  const parsed = raw ? parseInt(raw, 10) : 0;
  return Number.isNaN(parsed) ? 0 : parsed;
}

function setUsageCount(val: number): void {
  localStorage.setItem(USAGE_STORAGE_KEY, String(Math.max(0, val)));
}

function getPlanTier(): "free" | "pending" | "pro" {
  const raw = localStorage.getItem(PLAN_TIER_KEY);
  if (raw === "pro" || raw === "pending") return raw;
  return "free";
}

function getOrders(): PaymentOrderItem[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOrders(orders: PaymentOrderItem[]): void {
  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
}

function isLimitReached(): boolean {
  return getPlanTier() !== "pro" && getUsageCount() >= SUDAN_PAYMENT_CONFIG.freeLimit;
}

function buildWhatsAppUrl(plan: string, reference: string): string {
  const message =
    "إشعار دفع جديد — " +
    APP_BRAND_NAME +
    "\nالباقة: " +
    plan +
    "\nرقم العملية / الإشعار: " +
    reference +
    "\nالبنك: " +
    SUDAN_PAYMENT_CONFIG.bankName +
    "\nرقم الحساب: " +
    SUDAN_PAYMENT_CONFIG.accountNumber +
    "\nباسم: " +
    SUDAN_PAYMENT_CONFIG.accountName;

  return (
    "https://wa.me/" +
    SUDAN_PAYMENT_CONFIG.whatsappNumber +
    "?text=" +
    encodeURIComponent(message)
  );
}

function translateText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return text;
  if (DICTIONARY[trimmed]) return text.replace(trimmed, DICTIONARY[trimmed]);
  let result = text;
  for (const [pattern, replacement] of PHRASE_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  const commonWords: Array<[RegExp, string]> = [
    [/\bclientes?\b/gi, "العملاء"],
    [/\bcontatos?\b/gi, "جهات الاتصال"],
    [/\blead(s)?\b/gi, "عميل محتمل"],
    [/\bpedidos?\b/gi, "الطلبات"],
    [/\bprodutos?\b/gi, "المنتجات"],
    [/\bfornecedor(es)?\b/gi, "الموردون"],
    [/\bcontratos?\b/gi, "العقود"],
    [/\breuniões?\b/gi, "اجتماعات"],
    [/\breuniao\b/gi, "اجتماع"],
    [/\bagend(a|ar|amento)\b/gi, "المواعيد"],
    [/\bcampanhas?\b/gi, "الحملات"],
    [/\bcampanhas?\b/gi, "الحملات"],
    [/\bcampanha\b/gi, "حملة"],
    [/\bagentes?\b/gi, "الوكلاء"],
    [/\bmensagens?\b/gi, "الرسائل"],
    [/\batendimento(s)?\b/gi, "خدمة العملاء"],
    [/\bcliente\b/gi, "عميل"],
    [/\bnome\b/gi, "الاسم"],
    [/\btelefone\b/gi, "الهاتف"],
    [/\be-?mail\b/gi, "البريد الإلكتروني"],
    [/\bsenhas?\b/gi, "كلمة المرور"],
    [/\bempresa\b/gi, "الشركة"],
    [/\bcadastro(s)?\b/gi, "التسجيل"],
    [/\bcadastrar\b/gi, "تسجيل"],
    [/\bsalvar\b/gi, "حفظ"],
    [/\bcancelar\b/gi, "إلغاء"],
    [/\bexcluir\b/gi, "حذف"],
    [/\bremover\b/gi, "إزالة"],
    [/\beditar\b/gi, "تعديل"],
    [/\batualizar\b/gi, "تحديث"],
    [/\bpagar\b/gi, "دفع"],
    [/\bpagamento(s)?\b/gi, "المدفوعات"],
    [/\breceber\b/gi, "تحصيل"],
    [/\breceita(s)?\b/gi, "الإيرادات"],
    [/\bdespesa(s)?\b/gi, "المصروفات"],
    [/\bsaldo\b/gi, "الرصيد"],
    [/\bconta(s)?\b/gi, "الحسابات"],
    [/\bestoque\b/gi, "المخزون"],
    [/\bdisponivel\b/gi, "متاح"],
    [/\bdisponível\b/gi, "متاح"],
    [/\bindisponível\b/gi, "غير متاح"],
    [/\bpendente(s)?\b/gi, "معلق"],
    [/\bconcluíd[oa]s?\b/gi, "مكتمل"],
    [/\bcancelad[oa]s?\b/gi, "ملغى"],
    [/\bconfirmad[oa]s?\b/gi, "مؤكد"],
    [/\bnovo(s)?\b/gi, "جديد"],
    [/\bnova(s)?\b/gi, "جديد"],
    [/\bativo(s)?\b/gi, "نشط"],
    [/\binativo(s)?\b/gi, "غير نشط"],
    [/\btodos\b/gi, "الكل"],
    [/\btodas\b/gi, "الكل"],
    [/\bnenhum\b/gi, "لا يوجد"],
    [/\bnenhuma\b/gi, "لا يوجد"],
    [/\berro\b/gi, "خطأ"],
    [/\bsucesso\b/gi, "نجاح"],
    [/\bbuscar\b/gi, "بحث"],
    [/\bpesquisar\b/gi, "بحث"],
    [/\bfiltrar\b/gi, "تصفية"],
    [/\bfiltros?\b/gi, "التصفية"],
    [/\binício\b/gi, "البداية"],
    [/\binicio\b/gi, "البداية"],
    [/\bpróximo(s)?\b/gi, "التالي"],
    [/\bproxima(s)?\b/gi, "التالي"],
    [/\bvoltar\b/gi, "رجوع"],
    [/\bfechar\b/gi, "إغلاق"],
    [/\babrir\b/gi, "فتح"],
    [/\bdetalhes?\b/gi, "التفاصيل"],
    [/\bstatus\b/gi, "الحالة"],
    [/\bvalor(es)?\b/gi, "القيمة"],
    [/\bquantidade\b/gi, "الكمية"],
    [/\bpreço(s)?\b/gi, "الأسعار"],
    [/\bpreco(s)?\b/gi, "الأسعار"],
    [/\bdescrição\b/gi, "الوصف"],
    [/\bdescricao\b/gi, "الوصف"],
    [/\bobservação\b/gi, "ملاحظة"],
    [/\bobservacao\b/gi, "ملاحظة"],
    [/\bobservações\b/gi, "ملاحظات"],
    [/\bconfigurações\b/gi, "الإعدادات"],
    [/\bconfiguracao\b/gi, "الإعداد"],
    [/\bperfil\b/gi, "الملف الشخصي"],
    [/\bsegurança\b/gi, "الأمان"],
    [/\bseguranca\b/gi, "الأمان"],
    [/\bprivacidade\b/gi, "الخصوصية"],
    [/\btermos?\b/gi, "الشروط"],
    [/\bajuda\b/gi, "المساعدة"],
    [/\bopções?\b/gi, "الخيارات"],
    [/\bopcao\b/gi, "خيار"],
    [/\bopções\b/gi, "الخيارات"],
    [/\benviar\b/gi, "إرسال"],
    [/\bbaixar\b/gi, "تنزيل"],
    [/\bcarregando\b/gi, "جارٍ التحميل"],
    [/\baguardando\b/gi, "بانتظار الرد"],
    [/\bsem resposta\b/gi, "بلا رد"],
    [/\brelatório(s)?\b/gi, "التقارير"],
    [/\brelatorio(s)?\b/gi, "التقارير"],
    [/\brelatório executivo\b/gi, "التقرير التنفيذي"],
    [/\bplano(s)?\b/gi, "الخطط"],
    [/\bassinatura(s)?\b/gi, "الاشتراكات"],
    [/\bpagos?\b/gi, "مدفوع"],
    [/\bgratuito\b/gi, "مجاني"],
    [/\bbloqueado(s)?\b/gi, "محجوب"],
    [/\bpermite\b/gi, "يسمح"],
    [/\bintegracões\b/gi, "التكاملات"],
    [/\bintegrações\b/gi, "التكاملات"],
    [/\bintegração\b/gi, "تكامل"],
    [/\bintegration\b/gi, "تكامل"],
    [/\bconnections?\b/gi, "الاتصالات"],
    [/\bsave\b/gi, "حفظ"],
    [/\bcancel\b/gi, "إلغاء"],
    [/\bdelete\b/gi, "حذف"],
    [/\bedit\b/gi, "تعديل"],
    [/\bsearch\b/gi, "بحث"],
    [/\bloading\b/gi, "جارٍ التحميل"],
    [/\berror\b/gi, "خطأ"],
    [/\bsuccess\b/gi, "نجاح"],
    [/\bsettings\b/gi, "الإعدادات"],
    [/\bprofile\b/gi, "الملف الشخصي"],
    [/\bdetails\b/gi, "التفاصيل"],
    [/\bstatus\b/gi, "الحالة"],
  ];
  for (const [pattern, replacement] of commonWords) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

function applyTranslation() {
  if (!document.body) return;
  const lang = getCurrentLang();
  const desiredTitle = APP_BRAND_NAME + " — نظام إدارة العمليات والذكاء الاصطناعي";
  if (document.title !== desiredTitle) document.title = desiredTitle;
  if (document.documentElement.lang !== lang) document.documentElement.lang = lang;
  const desiredDir = lang === "ar" ? "rtl" : "ltr";
  if (document.documentElement.dir !== desiredDir) document.documentElement.dir = desiredDir;
  if (lang !== "ar") return;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node: Node | null;
  while ((node = walker.nextNode())) {
    if (
      node.nodeValue &&
      node.parentElement &&
      !node.parentElement.closest(
        "#sud-ai-bank-card, #sud-ai-lang-btn, #sud-ai-reopen-bank-btn, #sud-ai-checkout-modal, #sud-ai-admin-modal"
      )
    ) {
      const updated = translateText(node.nodeValue);
      if (updated !== node.nodeValue) node.nodeValue = updated;
    }
  }
}

function updateSudanCardUI() {
  const countEl = document.getElementById("sud-usage-text");
  const statusPill = document.getElementById("sud-tier-pill");
  const alertEl = document.getElementById("sud-limit-alert");
  const pendingEl = document.getElementById("sud-pending-badge");
  const barEl = document.getElementById("sud-usage-bar");

  const count = getUsageCount();
  const limit = SUDAN_PAYMENT_CONFIG.freeLimit;
  const tier = getPlanTier();
  const reached = isLimitReached();

  if (statusPill) {
    if (tier === "pro") {
      statusPill.textContent = "مفعّلة";
      statusPill.style.background = "#dcfce7";
      statusPill.style.color = "#15803d";
      statusPill.style.borderColor = "#86efac";
    } else if (tier === "pending") {
      statusPill.textContent = "بانتظار التأكيد";
      statusPill.style.background = "#fef3c7";
      statusPill.style.color = "#b45309";
      statusPill.style.borderColor = "#fcd34d";
    } else {
      statusPill.textContent = "مجانية";
      statusPill.style.background = "#f1f5f9";
      statusPill.style.color = "#334155";
      statusPill.style.borderColor = "#cbd5e1";
    }
  }

  if (countEl) {
    countEl.textContent =
      tier === "pro"
        ? "الاستخدام المسجل: " + String(count) + " (غير محدود)"
        : "الاستهلاك: " + String(count) + " / " + String(limit);
  }

  if (barEl) {
    const pct = tier === "pro" ? 100 : Math.min(100, Math.round((count / limit) * 100));
    barEl.style.width = String(pct) + "%";
    barEl.style.background = reached
      ? "#dc2626"
      : tier === "pro"
      ? "#16a34a"
      : tier === "pending"
      ? "#d97706"
      : "#0f172a";
  }

  if (pendingEl) {
    const savedProof = localStorage.getItem(PAYMENT_PROOF_KEY) || "";
    if (tier === "pending") {
      pendingEl.style.display = "block";
      pendingEl.textContent =
        "إشعار مرسل (" + (savedProof || "بدون مرجع") + ") — بانتظار تأكيد الدفع.";
    } else {
      pendingEl.style.display = "none";
    }
  }

  if (alertEl) {
    alertEl.style.display = reached ? "block" : "none";
  }
}

function openAdminModal() {
  if (!document.body) return;
  document.getElementById("sud-ai-admin-modal")?.remove();

  const overlay = makeEl("div", {
    position: "fixed",
    inset: "0",
    zIndex: "100001",
    background: "rgba(15, 23, 42, 0.5)",
    backdropFilter: "blur(3px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px"
  });
  overlay.id = "sud-ai-admin-modal";
  overlay.dir = "rtl";

  const box = makeEl("div", {
    width: "100%",
    maxWidth: "520px",
    maxHeight: "86vh",
    overflowY: "auto",
    background: "#ffffff",
    color: "#0f172a",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "20px",
    boxShadow: "0 20px 50px rgba(15, 23, 42, 0.18)",
    fontSize: "12.5px",
    lineHeight: "1.6"
  });

  const header = makeEl("div", {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: "12px",
    borderBottom: "1px solid #f1f5f9",
    marginBottom: "14px"
  });

  const headingWrap = makeEl("div");
  headingWrap.appendChild(
    makeEl("div", { fontSize: "15px", fontWeight: "700", color: "#0f172a" }, "لوحة الأدمن — إدارة الاشتراكات والدفع")
  );
  headingWrap.appendChild(
    makeEl("div", { fontSize: "11px", color: "#64748b" }, "واتساب الإشعارات: +" + SUDAN_PAYMENT_CONFIG.whatsappNumber)
  );

  const closeBtn = makeEl(
    "button",
    {
      width: "28px",
      height: "28px",
      borderRadius: "8px",
      border: "1px solid #e2e8f0",
      background: "#f8fafc",
      color: "#475569",
      cursor: "pointer"
    },
    "✕"
  );
  closeBtn.type = "button";
  closeBtn.onclick = () => overlay.remove();

  header.appendChild(headingWrap);
  header.appendChild(closeBtn);
  box.appendChild(header);

  const authRow = makeEl("div", { display: "flex", gap: "8px", marginBottom: "12px" });
  const codeInput = makeEl("input", {
    flex: "1",
    padding: "8px 10px",
    borderRadius: "10px",
    border: "1px solid #cbd5e1",
    fontSize: "12px"
  });
  codeInput.type = "password";
  codeInput.placeholder = "أدخل رمز الأدمن (" + SUDAN_PAYMENT_CONFIG.adminConfirmCode + ")";

  const unlockBtn = makeEl(
    "button",
    {
      padding: "8px 14px",
      borderRadius: "10px",
      border: "none",
      background: "#0f172a",
      color: "#ffffff",
      fontWeight: "600",
      cursor: "pointer",
      fontSize: "12px"
    },
    "دخول الأدمن"
  );
  unlockBtn.type = "button";

  const statusMsg = makeEl("div", { fontSize: "12px", marginBottom: "10px", minHeight: "18px" });
  const panelContainer = makeEl("div", { display: "none" });

  function renderOrdersList() {
    panelContainer.innerHTML = "";
    const orders = getOrders();

    const controlsRow = makeEl("div", {
      display: "flex",
      flexWrap: "wrap",
      gap: "6px",
      marginBottom: "12px"
    });

    const add10Btn = makeEl(
      "button",
      {
        padding: "6px 10px",
        borderRadius: "8px",
        border: "1px solid #cbd5e1",
        background: "#f8fafc",
        color: "#0f172a",
        cursor: "pointer",
        fontSize: "11.5px"
      },
      "+10 استخدام (اختبار)"
    );
    add10Btn.type = "button";
    add10Btn.onclick = () => {
      if (getPlanTier() === "pro") localStorage.setItem(PLAN_TIER_KEY, "free");
      setUsageCount(getUsageCount() + 10);
      updateSudanCardUI();
      renderOrdersList();
    };

    const resetBtn = makeEl(
      "button",
      {
        padding: "6px 10px",
        borderRadius: "8px",
        border: "1px solid #fecaca",
        background: "#fef2f2",
        color: "#b91c1c",
        cursor: "pointer",
        fontSize: "11.5px"
      },
      "إعادة للخطة المجانية"
    );
    resetBtn.type = "button";
    resetBtn.onclick = () => {
      localStorage.setItem(PLAN_TIER_KEY, "free");
      localStorage.removeItem(PAYMENT_PROOF_KEY);
      setUsageCount(0);
      updateSudanCardUI();
      renderOrdersList();
    };

    controlsRow.appendChild(add10Btn);
    controlsRow.appendChild(resetBtn);
    panelContainer.appendChild(controlsRow);

    if (orders.length === 0) {
      panelContainer.appendChild(
        makeEl(
          "div",
          {
            padding: "12px",
            borderRadius: "10px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            color: "#64748b",
            fontSize: "12px"
          },
          "لا توجد طلبات دفع مسجلة حتى الآن."
        )
      );
      return;
    }

    orders
      .slice()
      .reverse()
      .forEach((ord) => {
        const cardItem = makeEl("div", {
          padding: "10px 12px",
          borderRadius: "12px",
          border: "1px solid #e2e8f0",
          background: "#f8fafc",
          marginBottom: "8px"
        });

        cardItem.appendChild(
          makeEl("div", { fontWeight: "700", color: "#0f172a" }, ord.plan + " — مرجع: " + ord.reference)
        );
        cardItem.appendChild(
          makeEl(
            "div",
            { fontSize: "11px", color: "#64748b", marginBottom: "6px" },
            "التاريخ: " +
              ord.createdAt +
              " · الحالة: " +
              (ord.status === "approved"
                ? "مؤكد ومفعّل"
                : ord.status === "rejected"
                ? "مرفوض"
                : "بانتظار التأكيد")
          )
        );

        const actRow = makeEl("div", { display: "flex", gap: "6px" });
        const approveBtn = makeEl(
          "button",
          {
            padding: "5px 10px",
            borderRadius: "8px",
            border: "none",
            background: "#16a34a",
            color: "#ffffff",
            fontWeight: "600",
            cursor: "pointer",
            fontSize: "11px"
          },
          "تأكيد وتفعيل الخطة"
        );
        approveBtn.type = "button";
        approveBtn.onclick = () => {
          const updated = getOrders().map((x) =>
            x.id === ord.id ? { ...x, status: "approved" as const } : x
          );
          saveOrders(updated);
          localStorage.setItem(PLAN_TIER_KEY, "pro");
          updateSudanCardUI();
          renderOrdersList();
        };

        const rejectBtn = makeEl(
          "button",
          {
            padding: "5px 10px",
            borderRadius: "8px",
            border: "1px solid #cbd5e1",
            background: "#ffffff",
            color: "#334155",
            cursor: "pointer",
            fontSize: "11px"
          },
          "رفض"
        );
        rejectBtn.type = "button";
        rejectBtn.onclick = () => {
          const updated = getOrders().map((x) =>
            x.id === ord.id ? { ...x, status: "rejected" as const } : x
          );
          saveOrders(updated);
          if (getPlanTier() !== "pro") {
            localStorage.setItem(PLAN_TIER_KEY, "free");
          }
          updateSudanCardUI();
          renderOrdersList();
        };

        actRow.appendChild(approveBtn);
        actRow.appendChild(rejectBtn);
        cardItem.appendChild(actRow);
        panelContainer.appendChild(cardItem);
      });
  }

  unlockBtn.onclick = () => {
    if (codeInput.value.trim() !== SUDAN_PAYMENT_CONFIG.adminConfirmCode) {
      statusMsg.style.color = "#dc2626";
      statusMsg.textContent = "رمز الأدمن غير صحيح.";
      return;
    }
    statusMsg.style.color = "#15803d";
    statusMsg.textContent = "تم فتح لوحة الأدمن.";
    panelContainer.style.display = "block";
    renderOrdersList();
  };

  authRow.appendChild(codeInput);
  authRow.appendChild(unlockBtn);
  box.appendChild(authRow);
  box.appendChild(statusMsg);
  box.appendChild(panelContainer);

  overlay.appendChild(box);
  document.body.appendChild(overlay);
}

function openCheckoutModal() {
  if (!document.body) return;
  document.getElementById("sud-ai-checkout-modal")?.remove();

  const overlay = makeEl("div", {
    position: "fixed",
    inset: "0",
    zIndex: "100000",
    background: "rgba(15, 23, 42, 0.45)",
    backdropFilter: "blur(3px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px"
  });
  overlay.id = "sud-ai-checkout-modal";
  overlay.dir = "rtl";

  const box = makeEl("div", {
    width: "100%",
    maxWidth: "440px",
    background: "#ffffff",
    color: "#0f172a",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "20px",
    boxShadow: "0 20px 50px rgba(15, 23, 42, 0.16)",
    fontSize: "13px",
    lineHeight: "1.6"
  });

  const header = makeEl("div", {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: "12px",
    borderBottom: "1px solid #f1f5f9",
    marginBottom: "14px"
  });

  const titleWrap = makeEl("div");
  titleWrap.appendChild(
    makeEl("div", { fontSize: "15px", fontWeight: "700", color: "#0f172a" }, "الدفع وتأكيد الاشتراك")
  );
  titleWrap.appendChild(
    makeEl(
      "div",
      { fontSize: "11.5px", color: "#64748b" },
      APP_BRAND_NAME + " · تحويل مباشر عبر " + SUDAN_PAYMENT_CONFIG.bankName
    )
  );

  const closeBtn = makeEl(
    "button",
    {
      width: "28px",
      height: "28px",
      borderRadius: "8px",
      border: "1px solid #e2e8f0",
      background: "#f8fafc",
      color: "#475569",
      fontSize: "13px",
      cursor: "pointer"
    },
    "✕"
  );
  closeBtn.type = "button";
  closeBtn.onclick = () => overlay.remove();

  header.appendChild(titleWrap);
  header.appendChild(closeBtn);
  box.appendChild(header);

  const planSelect = makeEl("select", {
    width: "100%",
    padding: "9px 11px",
    borderRadius: "10px",
    background: "#f8fafc",
    color: "#0f172a",
    border: "1px solid #cbd5e1",
    fontSize: "12.5px",
    marginBottom: "12px"
  });
  ["باقة النمو — 250 استخدام", "باقة الأعمال — 1000 استخدام", "باقة غير محدودة"].forEach((p) => {
    const opt = document.createElement("option");
    opt.value = p;
    opt.textContent = p;
    planSelect.appendChild(opt);
  });
  box.appendChild(planSelect);

  const bankBox = makeEl("div", {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    padding: "11px 13px",
    borderRadius: "12px",
    marginBottom: "12px",
    fontSize: "12px"
  });
  bankBox.appendChild(makeEl("div", {}, "البنك: " + SUDAN_PAYMENT_CONFIG.bankName));
  bankBox.appendChild(makeEl("div", {}, "رقم الحساب: " + SUDAN_PAYMENT_CONFIG.accountNumber));
  bankBox.appendChild(makeEl("div", {}, "اسم الحساب: " + SUDAN_PAYMENT_CONFIG.accountName));
  box.appendChild(bankBox);

  const refInput = makeEl("input", {
    width: "100%",
    boxSizing: "border-box",
    padding: "9px 11px",
    borderRadius: "10px",
    background: "#ffffff",
    color: "#0f172a",
    border: "1px solid #cbd5e1",
    fontSize: "12.5px",
    marginBottom: "10px"
  });
  refInput.type = "text";
  refInput.placeholder = "رقم إشعار التحويل أو رقم العملية";
  box.appendChild(refInput);
  overlay.appendChild(box);
  document.body.appendChild(overlay);
}
function applySudanPricesAndHideApproval(): void {
  if (typeof document === "undefined" || !document.body) return;

  // 1) إزالة أي عنصر يحتوي على عبارة اعتماد وموافقة المدير
  document.querySelectorAll("button, a, div, span, p, label, input").forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    if (el.id === "sud-prices-bar" || el.closest("#sud-prices-bar")) return;
    if (el === document.body || el === document.documentElement) return;

    const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
    const ph = (el.getAttribute("placeholder") || "").trim();

    if (
      txt.includes("اعتماد وموافقة المدير") ||
      txt.includes("موافقة المدير على التفعيل") ||
      ph.includes("اعتماد")
    ) {
      if (txt.length < 150) {
        el.style.setProperty("display", "none", "important");
      }
    }
  });

  // 2) إضافة الأسعار وتحديث القوائم في قسم الدفع والمودال
  const boxes = Array.from(document.querySelectorAll("div, section")).filter((el) => {
    if (!(el instanceof HTMLElement)) return false;
    const t = el.textContent || "";
    return (
      (t.includes("بيانات التحويل البنكي / الدفع السوداني") ||
        t.includes("المالية وشراء الخطط") ||
        el.id === "sud-ai-pay-modal" ||
        el.id === "sud-ai-finance-pay-section") &&
      t.length < 4000
    );
  });

  boxes.forEach((box) => {
    if (!(box instanceof HTMLElement)) return;

    box.querySelectorAll("select").forEach((sel) => {
      const s = sel as HTMLSelectElement;
      if (s.options && s.options[0]) s.options[0].textContent = "الخطة الشهرية — 30,000 جنيه سوداني";
      if (s.options && s.options[1]) s.options[1].textContent = "الخطة السنوية — 120,000 جنيه سوداني";
    });

    if (!box.querySelector("#sud-prices-bar")) {
      const bar = document.createElement("div");
      bar.id = "sud-prices-bar";
      bar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;direction:rtl;";
      bar.innerHTML =
        "<div style='flex:1;min-width:150px;padding:8px 10px;border:1px solid #d1d5db;border-radius:8px;background:#fff;color:#111;'>الخطة الشهرية: <b>30,000 جنيه سوداني</b></div>" +
        "<div style='flex:1;min-width:150px;padding:8px 10px;border:1px solid #111;border-radius:8px;background:#111;color:#fff;'>الخطة السنوية: <b>120,000 جنيه سوداني</b></div>";

      const firstSel = box.querySelector("select");
      if (firstSel && firstSel.parentElement) {
        firstSel.parentElement.insertBefore(bar, firstSel);
      } else {
        box.prepend(bar);
      }
    }
  });
}

function startSudanPayPriceSync(): void {
  applySudanPricesAndHideApproval();
  if (typeof MutationObserver !== "undefined" && document.body) {
    const observer = new MutationObserver(() => {
      applySudanPricesAndHideApproval();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}
export function initAutoTranslateWithSudanPay(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const exactMap: Record<string, string> = {
    "Novo pedido": "طلب جديد",
    "Dashboard": "لوحة التحكم",
    "Conversas": "المحادثات",
    "Funil & Pedidos": "القمع والطلبات",
    "Propostas": "العروض",
    "Clientes": "العملاء",
    "Rastreamento": "التتبع",
    "Agenda": "المواعيد",
    "Financeiro": "المالية",
    "Catálogo": "الكتالوج",
    "Consulta": "الاستعلام",
    "Desenvolvedor": "المطوّر",
    "Desenvolvedor do aplicativo": "مطوّر التطبيق",
    "Sobre o aplicativo": "عن التطبيق",
    "Meu nome é الصادق حمد الصادق. Siga-me no Facebook.": "أنا مطوّر التطبيق، اسمي الصادق حمد الصادق. تابعني على فيسبوك.",
    "Seguir no Facebook": "تابعني على فيسبوك",
    "Facebook: alsadeg.hamd.2025": "فيسبوك: alsadeg.hamd.2025",
    "Siga-nos no Facebook": "تابعنا على فيسبوك",
    "Acompanhe as novidades do sud-ai por lá!": "تابع آخر أخبار sud-ai على صفحتنا!",
    "Sua Operação": "مساحة عملك",
    "Sua Operação (Sala Espacial ao Vivo)": "مساحة عملك (المقر الافتراضي المباشر)",
    "SUA OPERAÇÃO · WHATSAPP": "مساحة عملك · واتساب",
    "Planta ao vivo": "المخطط الحي",
    "Ficha da Empresa": "ملف الشركة",
    "Ficha da empresa": "ملف الشركة",
    "Visões de Sua Operação": "طرق عرض مساحة عملك",
    "6 SALAS CONECTADAS · OPERAÇÃO ESPACIAL AO VIVO": "٦ غرف متصلة · مساحة تشغيل افتراضية مباشرة",
    "Identidade da Empresa": "هوية الشركة",
    "O nome aparece na fachada da sua operação, na barra lateral e guia todos os agentes no WhatsApp.": "يظهر اسم الشركة على واجهة مساحة عملك وفي الشريط الجانبي، ويوجّه جميع الوكلاء على واتساب.",
    "Nome da empresa": "اسم الشركة",
    "Segmento / Nicho": "القطاع / المجال",
    "O que a empresa faz": "ماذا تقدم الشركة",
    "Para quem resolve (público-alvo / ICP)": "من تخدم الشركة (الجمهور المستهدف)",
    "Tom de voz": "أسلوب التواصل",
    "Horário comercial": "ساعات العمل",
    "Diferenciais & garantias reais": "المزايا والضمانات الفعلية",
    "Lista Negra, Jargões & Regras": "قائمة المحظورات والمصطلحات والقواعد",
    "Tudo que os agentes são proibidos de falar, abordar ou prometer durante o atendimento.": "كل ما يُمنع على الوكلاء قوله أو مناقشته أو الوعد به أثناء خدمة العملاء.",
    "Lista negra (temas, concorrentes, práticas ou contatos bloqueados)": "قائمة المحظورات (المواضيع والمنافسون والممارسات وجهات الاتصال المحظورة)",
    "Nenhum item na lista negra.": "لا توجد عناصر في قائمة المحظورات.",
    "Jargões e palavras que a empresa NÃO gosta de usar": "المصطلحات والكلمات التي لا تفضّل الشركة استخدامها",
    "Nenhum jargão proibido cadastrado.": "لم تُسجّل أي مصطلحات محظورة.",
    "Regras gerais de atendimento": "القواعد العامة لخدمة العملاء",
    "Salvar Ficha da Empresa": "حفظ ملف الشركة",
    "Salvando…": "جارٍ الحفظ…",
    "Ver na planta ao vivo": "عرض المخطط الحي",
    "Ficha da empresa salva e aplicada aos agentes": "تم حفظ ملف الشركة وتطبيقه على الوكلاء",
    "Falha ao salvar ficha da empresa.": "تعذّر حفظ ملف الشركة.",
    "Erro ao salvar ficha da empresa": "حدث خطأ أثناء حفظ ملف الشركة",
    "Operação online": "مساحة التشغيل متصلة",
    "Modo local": "الوضع المحلي",
    "Inbox monitorado": "صندوق الوارد قيد المراقبة",
    "Atendimento": "خدمة العملاء",
    "Conversas WhatsApp": "محادثات واتساب",
    "Comercial & Funil": "المبيعات ومسار المبيعات",
    "Kanban, Leads & Pedidos": "كانبان، العملاء المحتملون والطلبات",
    "Cofre Financeiro": "الخزينة المالية",
    "Caixa, Receita & Títulos": "الصندوق والإيرادات والمستحقات",
    "Catálogo & Estoque": "الكتالوج والمخزون",
    "Produtos, Insumos & Propostas": "المنتجات والمستلزمات والعروض",
    "Lab de IA & Skills": "مختبر الذكاء الاصطناعي والمهارات",
    "Fluxos, Skills & 116 APIs": "سير العمل والمهارات و116 واجهة API",
    "Conexões & Rastreio": "الاتصالات والتتبع",
    "Integrações & Entregas": "التكاملات والتسليمات",
    "S01 · ATENDIMENTO": "S01 · خدمة العملاء",
    "S02 · COMERCIAL & FUNIL": "S02 · المبيعات ومسار المبيعات",
    "S03 · COFRE FINANCEIRO": "S03 · الخزينة المالية",
    "S04 · CATÁLOGO": "S04 · الكتالوج",
    "S05 · LAB IA & SKILLS": "S05 · مختبر الذكاء الاصطناعي والمهارات",
    "S06 · CONEXÕES": "S06 · الاتصالات",
    "Planta baixa isométrica de 6 salas da operação ZapFlow": "مخطط إيزومتري يضم ست غرف لمساحة تشغيل sud-ai",
    "Estamos construindo para você!": "نعمل على التطوير من أجلك!",
    "Fique de olho no X do Matheus...": "ترقّبوا جديدنا على منصة X...",
    "É @mongarde_": "إنه @mongarde_",
    "as novas atualizações prometem!": "التحديثات القادمة واعدة!",
    "Inspetor da operação": "مستكشف مساحة التشغيل",
    "AGENTE EM OPERAÇÃO": "وكيل قيد التشغيل",
    "Fechar inspetor": "إغلاق المستكشف",
    "Pausado": "متوقف مؤقتاً",
    "Sala atual": "الغرفة الحالية",
    "Mandar agente para sala": "نقل الوكيل إلى غرفة",
    "Skills vinculadas (": "المهارات المرتبطة (",
    "Nenhuma skill vinculada ainda.": "لا توجد مهارات مرتبطة بعد.",
    "Em operação": "قيد التشغيل",
    "Abrir ficha em Agentes": "فتح ملف الوكيل",
    "Indicador em tempo real": "مؤشر مباشر",
    "Agentes nesta sala (": "الوكلاء في هذه الغرفة (",
    "Sala vazia no momento. Clique em um agente para enviá-lo aqui.": "الغرفة فارغة حالياً. انقر على وكيل لنقله إليها.",
    "Ao vivo": "مباشر",
    "Pausar circulação dos agentes": "إيقاف حركة الوكلاء مؤقتاً",
    "Retomar circulação dos agentes": "استئناف حركة الوكلاء",
    "Salas": "الغرف",
    "Diminuir zoom": "تصغير",
    "Aumentar zoom": "تكبير",
    "Resetar visão": "إعادة ضبط العرض",
    "Resetar posições e câmera": "إعادة ضبط المواقع والكاميرا",
    "Centralizar câmera": "توسيط الكاميرا",
    "Centralizar": "توسيط",
    "Agentes": "الوكلاء",
    "Visão geral": "نظرة عامة",
    "Fluxo de caixa": "التدفق النقدي",
    "Receitas & Despesas": "الإيرادات والمصروفات",
    "Contratos": "العقود",
    "Consumo de IA": "استهلاك الذكاء الاصطناعي",
    "Rentabilidade": "الربحية",
    "Fechamento": "الإقفال",
    "Novo lançamento": "قيد جديد",
    "Novo lançamento +": "قيد جديد +",
    "Resultado gerencial": "النتيجة الإدارية",
    "A receber": "مستحقات للتحصيل",
    "Receita recebida": "الإيرادات المستلمة",
    "Saldo disponível": "الرصيد المتاح",
    "Saúde & Atenção": "الصحة والتنبيهات",
    "Fluxo financeiro (30d)": "التدفق المالي (30 يوم)",
    "Investigar período": "فحص الفترة",
    "Curva": "منحنى",
    "Barras": "أعمدة",
    "Atendimento & IA": "الدعم والذكاء الاصطناعي",
    "Fila prioritária de atendimento": "قائمة الانتظار ذات الأولوية",
    "Ver todos": "عرض الكل",
    "Novo agente": "وكيل جديد",
    "Resumo da equipe": "ملخص الفريق",
    "Abrir ficha": "فتح الملف",
    "Excluir": "حذف",
    "Editar": "تعديل",
    "Em análise": "قيد المراجعة",
    "Proposta": "عرض سعر",
    "Resumo operacional": "الملخص التشغيلي",
    "A pagar em aberto": "مستحقات قائمة للدفع",
    "Faturado": "مفوتر",
    "90d": "90 يوم",
    "30d": "30 يوم",
    "7d": "7 أيام",
    "Workspace": "مساحة العمل",
    "Skills": "المهارات",
    "Ativos": "نشط",
    "Ativo": "نشط",
    "Fichas da equipe": "ملفات الفريق",
    "Sem skills vinculadas": "بدون مهارات مرتبطة",
    "skills vinculadas": "مهارات مرتبطة",
    "agentes ativos": "وكلاء نشطون",
    "na sua operação": "في عملياتك",
    "Distribuição de skills": "توزيع المهارات",
    "Status": "الحالة",
    "Salvar": "حفظ",
    "Cancelar": "إلغاء",
    "Buscar": "بحث",
    "Filtrar": "تصفية",
    "Configurações": "الإعدادات",
    "Sair": "خروج",
    "Atualizar": "تحديث",
    "Revisar despesas": "مراجعة المصروفات",
    "Recebimentos pendentes": "مستحقات قيد التحصيل",
    "Próximos pagamentos": "المدفوعات القادمة",
    "Sem consumo": "بدون استهلاك",
    "Pedidos ativos": "الطلبات النشطة",
    "Conversão": "التحويل",
    "Conversas ativas": "المحادثات النشطة",
    "Saúde do sistema": "حالة النظام",
    "Local": "محلي",
    "Pronta": "جاهز",
    "Sem chave": "بدون مفتاح",
    "Offline": "غير متصل",
    "Abrir Conversas": "فتح المحادثات",
    "Pausar IA": "إيقاف الذكاء الاصطناعي مؤقتاً",
    "Mover p/ Fechado": "نقل إلى مغلق",
    "Gerar proposta": "إنشاء عرض سعر",
    "Follow-up": "متابعة",
    "Todas (2)": "الكل (2)",
    "Alterar etapa": "تغيير المرحلة",
    "Leitura da IA": "قراءة الذكاء الاصطناعي",
    "Oferta sugerida": "العرض المقترح",
    "Áudio IA": "صوت الذكاء الاصطناعي",
    "Simular cliente": "محاكاة العميل",
    "Registrar pedido +": "تسجيل طلب +",
    "Etapas": "المراحل",
    "Histórico": "السجل",
    "Ordem manual": "ترتيب يدوي",
    "Funil": "القمع",
    "Solte um lead aqui": "أفلت عميلاً محتملاً هنا",
    "Gerar com IA": "إنشاء بالذكاء الاصطناعي",
    "Criar A4": "إنشاء A4",
    "Relatório PDF": "تقرير PDF",
    "Todos os estados": "جميع الحالات",
    "Novo cliente +": "عميل جديد +",
    "Exportar": "تصدير",
    "Segmentos": "الشرائح",
    "Carteira (2)": "المحفظة (2)",
    "Mais recentes": "الأحدث",
    "Todas": "الكل",
    "ÚLTIMA INTERAÇÃO": "آخر تفاعل",
    "VALOR GASTO": "إجمالي الإنفاق",
    "PEDIDOS": "الطلبات",
    "SITUAÇÃO": "الحالة",
    "ORIGEM": "المصدر",
    "CLIENTE": "العميل",
    "Conectar Google Calendar": "ربط تقويم جوجل",
    "Nova reunião +": "اجتماع جديد +",
    "Hoje": "اليوم",
    "Hora": "الساعة",
    "Analisar margens": "تحليل الهوامش",
    "Todas categorias": "جميع الفئات",
    "Detalhes": "التفاصيل",
    "Novo item +": "عنصر جديد +",
    "Relatório do dia": "تقرير اليوم",
    "Categorias (4)": "الفئات (4)",
    "Produtos & Serviços (4)": "المنتجات والخدمات (4)",
    "Estoque": "المخزون",
    "Fornecedores (1)": "الموردون (1)",
    "Compras & Reposição": "المشتريات والتعويض",
    "Movimentações": "الحركات",
    "Itens no catálogo": "عناصر الكتالوج",
    "Estoque monitorado": "المخزون قيد المراقبة",
    "Controlados": "مراقب",
    "Ilimitados": "غير محدود",
    "Rascunhos": "المسودات",
    "Em aberto": "مفتوح",
    "Nichos": "التخصصات",
    "Conectadas (0)": "المتصلة (0)",
    "Biblioteca (116)": "المكتبة (116)",
    "Nova consulta +": "استعلام جديد +",
    "Arquivadas": "المؤرشفة",
    "Recentes": "الأحدث",
    "Nenhuma conversa recente": "لا توجد محادثات حديثة",
    "Mapa vivo": "الخريطة الحية",
    "Bom dia": "مرحباً",
    "Salvar histórico": "حفظ السجل",
    "Método": "الطريقة",
    "Instalação": "التثبيت",
    "Importações": "الاستيرادات",
    "Atribuição": "الإسناد",
    "Jornadas": "الرحلات",
    "Campanhas (0)": "الحملات (0)",
    "Nova campanha +": "حملة جديدة +",
    "Receita atribuída": "الإيرادات المسندة",
    "Vendas & CPA": "المبيعات وتكلفة الاستحواذ",
    "Leads pagos": "العملاء المحتملون المدفوعون",
    "Investimento realizado": "الاستثمار المنفذ",
    "Importar": "استيراد",
    "Ver todas as jornadas": "عرض جميع الرحلات",
    "Direto / Sem origem": "مباشر / بدون مصدر",
    "Kits": "الحزم",
    "Compostos": "المركبة",
    "Insumos": "المستلزمات",
    "Digitais": "الرقمية",
    "Serviços": "الخدمات",
    "Físicos": "المادية",
    "Todos": "الكل",
    "Serviço": "خدمة",
    "Nutricionista": "أخصائي تغذية",
    "Agência / Sites": "وكالة / مواقع",
    "Advocacia": "محاماة",
    "Loja / Produto": "متجر / منتج",
    "Produto físico": "منتج مادي",
    "Acompanhamento Nutricional Trimestral": "متابعة تغذية ربع سنوية",
    "Landing Page de Alta Conversão": "صفحة هبوط عالية التحويل",
    "Kit Automação Comercial (Estoque Exemplo)": "حزمة أتمتة تجارية (مخزون تجريبي)",
    "Consultoria & Ação Trabalhista / Cível": "استشارات وقضايا عمالية ومدنية"
  };

  const phraseMap: Array<[string, string]> = [
    ["ZapFlow OS", "sud-ai"],
    ["ZapFlow", "sud-ai"],
    ["conversa(s) aguardando resposta", "محادثة(ات) بانتظار الرد"],
    ["item(ns) com estoque baixo", "عنصر(عناصر) بمخزون منخفض"],
    ["pendência(s) no financeiro", "مستحقات مالية"],
    ["item(ns)", "عنصر(عناصر)"],
    ["conversa(s)", "محادثة(ات)"],
    ["6 SALAS CONECTADAS", "٦ غرف متصلة"],
    ["OPERAÇÃO ESPACIAL AO VIVO", "مساحة تشغيل افتراضية مباشرة"],
    ["AGENTES ATIVOS", "وكلاء نشطون"],
    ["SALA DO SISTEMA", "غرفة النظام"],
    ["agentes", "الوكلاء"],
    ["aguardando", "بانتظار الرد"],
    ["em andamento", "قيد التنفيذ"],
    ["leads", "عملاء محتملون"],
    ["pedidos", "طلبات"],
    ["em atenção", "تحتاج إلى متابعة"],
    ["alertas financeiros", "تنبيهات مالية"],
    ["com estoque baixo", "بمخزون منخفض"],
    ["skill(s) ativas", "مهارة(مهارات) نشطة"],
    ["skills", "المهارات"],
    ["skill(s)", "مهارة(مهارات)"],
    ["fluxo(s) ativo(s)", "سير عمل نشط"],
    ["origens rastreadas", "مصادر متتبعة"],
    ["Triando", "يفرز"],
    ["Inbox em dia", "صندوق الوارد محدّث"],
    ["WhatsApp conectado", "واتساب متصل"],
    ["WhatsApp em modo local", "واتساب في الوضع المحلي"],
    ["Movendo", "ينقل"],
    ["cards", "بطاقات"],
    ["Caixa ", "الرصيد "],
    ["itens ·", "عناصر ·"],
    ["prop.", "عروض"],
    ["itens no catálogo", "عناصر في الكتالوج"],
    ["APIs conectadas", "واجهات API متصلة"],
    ["Conexões online", "الاتصالات متصلة"],
    ["Checando integrações", "جارٍ التحقق من التكاملات"],
    ["Abrir ", "فتح "],
    ["Remover ", "إزالة "],
    ["ج.س", "ج.س"],
    ["/un", "/وحدة"],
    ["Caixa efetivo", "الصندوق الفعلي"],
    ["últimos 30d", "آخر 30 يوم"],
    ["últimos 7d", "آخر 7 أيام"],
    ["últimos 90d", "آخر 90 يوم"],
    ["Indicadores consolidados", "مؤشرات مجمعة"],
    ["janela de 30 dias", "نافذة 30 يوم"],
    ["Entradas realizadas em sólido", "المدخلات المحققة بشكل فعلي"],
    ["a receber previsto em hachura diagonal", "المستحقات المتوقعة بالتظليل المائل"],
    ["saídas pagas", "المصروفات المدفوعة"],
    ["sem séries inventadas", "بدون بيانات وهمية"],
    ["Índice de caixa", "مؤشر السيولة"],
    ["pendências reais", "المستحقات الفعلية"],
    ["conta(s)", "حساب(ات)"],
    ["caixa líquido", "الصافي النقدي"],
    ["Fluxo realizado", "التدفق المنفذ"],
    ["competência", "الاستحقاق"],
    ["Despesas", "المصروفات"],
    ["Margem", "الهامش"],
    ["A pagar em aberto", "مستحقات قائمة للدفع"],
    ["Há faturamento pendente de recebimento", "توجد فواتير بانتظار التحصيل"],
    ["confirme pagamentos reais", "يرجى تأكيد المدفوعات الفعلية"],
    ["vencido(s)", "متأخر(ة)"],
    ["título(s)", "بند(بنود)"],
    ["próximo(s) do vencimento", "قريب(ة) من الاستحقاق"],
    ["ativo(s)", "نشط(ة)"],
    ["chamadas", "مكالمات"],
    ["REFERÊNCIA DE MERCADO", "مرجع السوق"],
    ["Periodo anterior (30d): Recebido", "الفترة السابقة (30 يوم): المستلم"],
    ["Distribuição de despesas (30d)", "توزيع المصروفات (30 يوم)"],
    ["Categorias liquidadas e previstas, incluindo IA e mídia paga sem dupla contagem", "فئات مسددة ومتوقعة تشمل الذكاء الاصطناعي والإعلانات المدفوعة بدون تكرار"],
    ["Pendências financeiras & estoque", "المستحقات المالية والمخزون"],
    ["vencido(s) · 0 estoque baixo", "متأخر · 0 مخزون منخفض"],
    ["próxima(s) · Modo local", "قادمة · الوضع المحلي"],
    ["título(s) vencido(s)", "بند(بنود) متأخر"],
    ["alerta(s) de estoque", "تنبيه(ات) مخزون"],
    ["na próxima semana", "خلال الأسبوع القادم"],
    ["ou grave sua voz", "أو سجل صوتك"],
    ["WhatsApp real", "واتساب حقيقي"],
    ["Pedidos na esteira", "طلبات قيد التنفيذ"],
    ["Execução operacional", "التنفيذ التشغيلي"],
    ["Pipeline em negociação", "فرص قيد التفاوض"],
    ["Etapas abertas (exclui fechados)", "مراحل مفتوحة (باستثناء المغلقة)"],
    ["Negociações ativas", "مفاوضات نشطة"],
    ["fechada(s)", "مغلقة"],
    ["total", "الإجمالي"],
    ["Aguardando resp", "بانتظار الرد"],
    ["Taxa fechamento", "نسبة الإغلاق"],
    ["Concluidos", "مكتملة"],
    ["Puxa tudo do CRM + seu modelo", "يسحب بيانات إدارة العملاء + نموذجك"],
    ["Modelos (Guias A4)", "قوالب (أدلة A4)"],
    ["Base da IA + importação .docx", "قاعدة الذكاء الاصطناعي + استيراد .docx"],
    ["Taxa de aceite comercial", "نسبة القبول التجاري"],
    ["aceitos", "مقبولة"],
    ["Recusados", "مرفوضة"],
    ["Valor em aberto", "قيمة مفتوحة"],
    ["contratos ativos", "عقود نشطة"],
    ["modelos", "قوالب"],
    ["tipos", "أنواع"],
    ["Padrões ativos", "أنماط نشطة"],
    ["Gere propostas, contratos e avisos em segundos", "أنشئ العروض والعقود والإشعارات في ثوانٍ"],
    ["Valor por cliente", "القيمة لكل عميل"],
    ["receita da carteira", "إيرادات المحفظة"],
    ["compradores", "المشترون"],
    ["clientes com 2+ pedidos", "عملاء لديهم طلبان أو أكثر"],
    ["já compraram", "سبق لهم الشراء"],
    ["da base", "من القاعدة"],
    ["Base de contatos", "قاعدة جهات الاتصال"],
    ["nos últimos 30 dias", "خلال آخر 30 يوم"],
    ["Agenda em modo local — conecte o Google Calendar em Conexões para gerar links oficiais do Google Meet", "المواعيد في الوضع المحلي — اربط تقويم جوجل من الاتصالات لإنشاء روابط جوجل ميت الرسمية"],
    ["Clique em um horário livre para agendar ou em um compromisso para reagendar, ver histórico e link Meet", "انقر على وقت متاح للحجز أو على موعد لإعادة الجدولة وعرض السجل ورابط الاجتماع"],
    ["Horários disponíveis", "الأوقات المتاحة"],
    ["livre(s)", "متاح(ة)"],
    ["ocupado(s)", "مشغول(ة)"],
    ["Propostas geradas", "العروض المنشأة"],
    ["enviada(s)", "مرسلة"],
    ["aceita(s)", "مقبولة"],
    ["item(ns) em alerta", "عنصر(عناصر) تحت التنبيه"],
    ["Produtos e serviços", "المنتجات والخدمات"],
    ["Custo", "التكلفة"],
    ["Livre:", "متاح:"],
    ["Sem skills vinculadas", "بدون مهارات مرتبطة"],
    ["skills vinculadas", "مهارات مرتبطة"],
    ["agentes ativos", "وكلاء نشطون"],
    ["na sua operação", "في عملياتك"],
    ["Distribuição de skills", "توزيع المهارات"],
    ["Fichas da equipe", "ملفات الفريق"],
    ["Novo agente", "وكيل جديد"],
    ["Resumo da equipe", "ملخص الفريق"],
    ["Abrir ficha", "فتح الملف"],
    ["Como o sud-ai pode consultar agora?", "كيف يمكن لـ sud-ai الاستعلام الآن؟"],
    ["Como o sud-ai pode consultar agora", "كيف يمكن لـ sud-ai الاستعلام الآن"],
    ["Pergunta aberta — a Consulta interpreta, cruza CRM, financeiro, catálogo e APIs públicas e responde com evidência", "سؤال مفتوح — يقوم الاستعلام بتحليل وربط إدارة العملاء والمالية والكتالوج والواجهات العامة والرد بالأدلة"],
    ["Pergunta aberta - a Consulta interpreta, cruza CRM, financeiro, catálogo e APIs públicas e responde com evidência", "سؤال مفتوح - يقوم الاستعلام بتحليل وربط إدارة العملاء والمالية والكتالوج والواجهات العامة والرد بالأدلة"],
    ["Sem campanha", "بدون حملة"],
    ["Última não-direta", "آخر غير مباشر"],
    ["Atribuídos a campanhas", "مسندة إلى الحملات"],
    ["Sem gasto importado", "بدون إنفاق مستورد"],
    ["Importar CSV/XLSX/PDF", "استيراد CSV/XLSX/PDF"],
    ["Cobertura", "التغطية"],
    ["por venda", "لكل عملية بيع"],
    ["Origens da Base", "مصادر القاعدة"],
    ["Clique em uma pasta para abrir contatos, atribuir origens ou criar link", "انقر على مجلد لفتح جهات الاتصال أو إسناد المصادر أو إنشاء رابط"],
    ["pedido(s)", "طلب(ات)"],
    ["consultas + plano alimentar personalizado + suporte no WhatsApp", "استشارات + خطة غذائية مخصصة + دعم عبر واتساب"],
    ["Site sob medida, rápido e integrado ao WhatsApp", "موقع مخصص وسريع ومتكامل مع واتساب"],
    ["Produto físico/digital de exemplo com controle de estoque vivo", "منتج مادي/رقمي تجريبي مع مراقبة مباشرة للمخزون"],
    ["Análise completa de documentos + acompanhamento transparente", "تحليل كامل للمستندات + متابعة واضحة"],
    ["Fechar", "إغلاق"],
    ["Abrir", "فتح"],
    ["Adicionar", "إضافة"],
    ["Criar", "إنشاء"],
    ["Confirmar", "تأكيد"],
    ["Voltar", "رجوع"],
    ["Continuar", "متابعة"],
    ["Selecionar", "اختيار"],
    ["Carregar", "تحميل"],
    ["Baixar", "تنزيل"],
    ["Copiar", "نسخ"],
    ["Duplicar", "تكرار"],
    ["Arquivar", "أرشفة"],
    ["Restaurar", "استعادة"],
    ["Reabrir", "إعادة فتح"],
    ["Ativar", "تفعيل"],
    ["Desativar", "تعطيل"],
    ["Conectado", "متصل"],
    ["Desconectado", "غير متصل"],
    ["Pendente", "قيد الانتظار"],
    ["Aprovado", "مقبول"],
    ["Recusado", "مرفوض"],
    ["Pago", "مدفوع"],
    ["Em aberto", "مفتوح"],
    ["Atrasado", "متأخر"],
    ["Agendado", "مجدول"],
    ["Cancelado", "ملغى"],
    ["Concluído", "مكتمل"],
    ["Em andamento", "قيد التنفيذ"],
    ["Não iniciado", "لم يبدأ"],
    ["Disponível", "متاح"],
    ["Indisponível", "غير متاح"],
    ["Nome", "الاسم"],
    ["Telefone", "الهاتف"],
    ["E-mail", "البريد الإلكتروني"],
    ["Senha", "كلمة المرور"],
    ["Descrição", "الوصف"],
    ["Categoria", "الفئة"],
    ["Quantidade", "الكمية"],
    ["Preço", "السعر"],
    ["Valor", "القيمة"],
    ["Data", "التاريخ"],
    ["Hora", "الوقت"],
    ["Observações", "ملاحظات"],
    ["Notas", "ملاحظات"],
    ["Fornecedor", "المورد"],
    ["Produto", "المنتج"],
    ["Produtos", "المنتجات"],
    ["Serviço", "الخدمة"],
    ["Serviços", "الخدمات"],
    ["Pedido", "الطلب"],
    ["Pedidos", "الطلبات"],
    ["Cliente", "العميل"],
    ["Clientes", "العملاء"],
    ["Contato", "جهة اتصال"],
    ["Contatos", "جهات الاتصال"],
    ["Lead", "عميل محتمل"],
    ["Leads", "عملاء محتملون"],
    ["Campanha", "حملة"],
    ["Campanhas", "حملات"],
    ["Reunião", "اجتماع"],
    ["Reuniões", "اجتماعات"],
    ["Contrato", "عقد"],
    ["Contratos", "عقود"],
    ["Pagamento", "دفعة"],
    ["Pagamentos", "دفعات"],
    ["Receita", "إيراد"],
    ["Receitas", "إيرادات"],
    ["Despesa", "مصروف"],
    ["Despesas", "مصروفات"],
    ["Saldo", "الرصيد"],
    ["Relatório", "تقرير"],
    ["Relatórios", "تقارير"],
    ["Resumo", "ملخص"],
    ["Detalhes", "تفاصيل"],
    ["Histórico", "السجل"],
    ["Atividade", "النشاط"],
    ["Ações", "الإجراءات"],
    ["Opções", "الخيارات"],
    ["Configuração", "إعداد"],
    ["Configurações", "الإعدادات"],
    ["Perfil", "الملف الشخصي"],
    ["Tema", "المظهر"],
    ["Idioma", "اللغة"],
    ["Conta", "الحساب"],
    ["Entrar", "تسجيل الدخول"],
    ["Sair", "تسجيل الخروج"],
    ["Registrar", "تسجيل"],
    ["Cadastrado", "مسجل"],
    ["Cadastro", "تسجيل"],
    ["Pesquisar", "بحث"],
    ["Nenhum resultado", "لا توجد نتائج"],
    ["Carregando", "جارٍ التحميل"],
    ["Erro", "خطأ"],
    ["Sucesso", "تم بنجاح"],
    ["Informações", "معلومات"],
    ["Atenção", "تنبيه"],
    ["Confirmação", "تأكيد"],
    ["Salvar alterações", "حفظ التغييرات"],
    ["Excluir item", "حذف العنصر"],
    ["Novo item", "عنصر جديد"],
    ["Nova campanha", "حملة جديدة"],
    ["Novo fornecedor", "مورد جديد"],
    ["Novo contrato", "عقد جديد"],
    ["Novo produto", "منتج جديد"],
    ["Novo lançamento", "قيد مالي جديد"],
    ["Nova consulta", "استعلام جديد"],
    ["Nova reunião", "اجتماع جديد"],
    ["Novo cliente", "عميل جديد"],
    ["Novo pedido", "طلب جديد"],
    ["Novo agente", "وكيل جديد"],
    ["Editar perfil", "تعديل الملف الشخصي"],
    ["Abrir biblioteca", "فتح المكتبة"],
    ["Ver todos", "عرض الكل"],
    ["Ver detalhes", "عرض التفاصيل"],
    ["Atualizar dados", "تحديث البيانات"],
    ["Exportar dados", "تصدير البيانات"],
    ["Importar dados", "استيراد البيانات"],
    ["Conexões", "الاتصالات"],
    ["Conectar", "ربط"],
    ["Desconectar", "إلغاء الربط"],
    ["WhatsApp", "واتساب"],
    ["Google Calendar", "تقويم جوجل"],
    ["Google Meet", "جوجل ميت"],
    ["Automação", "أتمتة"],
    ["Fluxograma", "مخطط سير العمل"],
    ["Habilidades", "المهارات"],
    ["Todos", "الكل"],
    ["Todas", "الكل"],
    ["Hoje", "اليوم"],
    ["Ontem", "أمس"],
    ["Amanhã", "غداً"],
    ["Esta semana", "هذا الأسبوع"],
    ["Este mês", "هذا الشهر"]
  ];

  const placeholderMap: Record<string, string> = {
    "Ex.: Studio Aurora, Clínica Prime, Barbearia Central…": "مثال: استوديو أورورا، عيادة برايم، صالون الحلاقة المركزي…",
    "Ex.: Odontologia, E-commerce, Advocacia, SaaS…": "مثال: طب الأسنان، التجارة الإلكترونية، المحاماة، البرمجيات كخدمة…",
    "Explique em poucas linhas o que sua empresa vende, entrega ou presta de serviço…": "اشرح بإيجاز ما تبيعه شركتك أو تقدّمه من منتجات وخدمات…",
    "Quem é seu cliente ideal e qual dor real você resolve para ele…": "من عميلك المثالي، وما المشكلة التي تحلّها له؟…",
    "Ex.: Consultivo, direto, sem formalidade exagerada": "مثال: استشاري، مباشر، دون مبالغة في الرسمية",
    "Ex.: Seg a Sex, 9h às 18h · Sáb 9h às 13h": "مثال: الاثنين إلى الجمعة، 9:00–18:00 · السبت 9:00–13:00",
    "O que diferencia sua empresa sem promessas exageradas…": "ما الذي يميّز شركتك دون وعود مبالغ فيها؟…",
    "Digite um item e pressione Enter (ex.: política, desconto sem aprovação…)": "أدخل عنصراً ثم اضغط Enter (مثال: السياسة، خصم دون موافقة…)",
    "Ex.: oi sumiu, promoção imperdível, querido, top demais…": "مثال: مرحباً، عرض لا يُفوّت، عزيزي، رائع جداً…",
    "Ex.: Nunca prometer prazo sem consultar agenda; transferir reclamações para humano; confirmar endereço antes de gerar Pix…": "مثال: لا تعد بموعد قبل مراجعة الجدول؛ حوّل الشكاوى إلى موظف؛ أكّد العنوان قبل إنشاء رمز Pix…",
    "...Buscar lead": "...بحث عن عميل محتمل",
    "Buscar título ou cliente": "ابحث عن العنوان أو العميل",
    "...Nome, telefone, cidade, tag": "...الاسم، الهاتف، المدينة، وسم",
    "...Buscar por nome ou telefone": "...بحث بالاسم أو رقم الهاتف",
    "ir nome, SKU ou código": "بحث بالاسم أو الرمز أو الكود",
    "...Pergunte sobre o CRM, CNPJ, domínio, processo, CEP ou finanças": "...اسأل عن إدارة العملاء أو السجل أو النطاق أو الإجراء أو الرمز أو المالية",
    "Ex.:": "مثال:",
    "Nome": "الاسم",
    "Telefone": "رقم الهاتف",
    "E-mail": "البريد الإلكتروني",
    "Senha": "كلمة المرور",
    "Descrição": "الوصف",
    "Valor": "القيمة",
    "Quantidade": "الكمية",
    "Pesquisar": "بحث",
    "Buscar": "بحث",
    "Buscar cliente": "ابحث عن عميل",
    "Buscar cliente…": "ابحث عن عميل...",
    "Buscar campanha…": "ابحث عن حملة...",
    "Buscar produto": "ابحث عن منتج",
    "Buscar pedido": "ابحث عن طلب",
    "Selecione": "اختر",
    "Selecione uma opção": "اختر خياراً",
    "Opcional": "اختياري",
    "Opcional...": "اختياري...",
    "Digite aqui": "اكتب هنا",
    "Digite uma mensagem": "اكتب رسالة",
    "Digite sua mensagem": "اكتب رسالتك"
  };

  let timer: number | undefined;
  let observer: MutationObserver | undefined;

  const translateText = (input: string): string => {
    const trimmed = input.trim();
    if (!trimmed) return input;

    if (exactMap[trimmed]) {
      return input.replace(trimmed, exactMap[trimmed]);
    }

    let out = input;
    for (const [src, dst] of phraseMap) {
      if (out.includes(src)) {
        out = out.split(src).join(dst);
      }
    }
    return out;
  };

  const applyChanges = () => {
    if (observer) observer.disconnect();

    if (document.title && (document.title.includes("ZapFlow") || document.title.includes("zapflow"))) {
      document.title = "sud-ai";
    }

    document.documentElement.setAttribute("dir", "rtl");
    document.documentElement.setAttribute("lang", "ar");
    if (document.body) {
      document.body.setAttribute("dir", "rtl");
    }

    if (document.body) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const parentEl = node.parentElement;
        if (!parentEl) continue;
        const tag = parentEl.tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") continue;

        const raw = node.nodeValue || "";
        const next = translateText(raw);
        if (next !== raw) {
          node.nodeValue = next;
        }
      }

      document.querySelectorAll<HTMLElement>("[placeholder], [title], [aria-label]").forEach((el) => {
        const ph = el.getAttribute("placeholder");
        if (ph) {
          const mappedPh = placeholderMap[ph.trim()] || translateText(ph);
          if (mappedPh !== ph) el.setAttribute("placeholder", mappedPh);
        }
        for (const attr of ["title", "aria-label"]) {
          const val = el.getAttribute(attr);
          if (val) {
            const nextVal = translateText(val);
            if (nextVal !== val) el.setAttribute(attr, nextVal);
          }
        }
      });

      document.querySelectorAll("button, a, div, span, p, label, input").forEach((el) => {
        if (!(el instanceof HTMLElement)) return;
        if (el.id === "sud-prices-bar" || el.closest("#sud-prices-bar")) return;
        if (el === document.body || el === document.documentElement) return;

        const txt = (el.textContent || "").replace(/\s+/g, " ").trim();
        const ph = (el.getAttribute("placeholder") || "").trim();

        if (
          (txt.includes("اعتماد وموافقة المدير") ||
            txt.includes("موافقة المدير على التفعيل") ||
            ph.includes("اعتماد")) &&
          txt.length < 150
        ) {
          el.style.setProperty("display", "none", "important");
        }
      });

      document.querySelectorAll("div, section").forEach((box) => {
        if (!(box instanceof HTMLElement)) return;
        const t = box.textContent || "";
        const isPayBox =
          t.includes("بيانات التحويل البنكي / الدفع السوداني") ||
          t.includes("المالية وشراء الخطط") ||
          box.id === "sud-ai-pay-modal" ||
          box.id === "sud-ai-finance-pay-section";

        if (!isPayBox || t.length >= 4000) return;

        box.querySelectorAll("select").forEach((sel) => {
          const s = sel as HTMLSelectElement;
          if (s.options && s.options[0]) s.options[0].textContent = "الخطة الشهرية — 30,000 جنيه سوداني";
          if (s.options && s.options[1]) s.options[1].textContent = "الخطة السنوية — 120,000 جنيه سوداني";
        });

        if (!box.querySelector("#sud-prices-bar")) {
          const bar = document.createElement("div");
          bar.id = "sud-prices-bar";
          bar.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;direction:rtl;";
          bar.innerHTML =
            "<div style='flex:1;min-width:150px;padding:8px 10px;border:1px solid #d1d5db;border-radius:8px;background:#fff;color:#111;'>الخطة الشهرية: <b>30,000 جنيه سوداني</b></div>" +
            "<div style='flex:1;min-width:150px;padding:8px 10px;border:1px solid #111;border-radius:8px;background:#111;color:#fff;'>الخطة السنوية: <b>120,000 جنيه سوداني</b></div>";

          const firstSel = box.querySelector("select");
          if (firstSel && firstSel.parentElement) {
            firstSel.parentElement.insertBefore(bar, firstSel);
          } else {
            box.prepend(bar);
          }
        }
      });
    }

    if (typeof MutationObserver !== "undefined" && document.body && observer) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  };

  const scheduleApply = () => {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(applyChanges, 180);
  };

  const start = () => {
    if (typeof MutationObserver !== "undefined" && document.body) {
      observer = new MutationObserver(scheduleApply);
    }
    applyChanges();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
}