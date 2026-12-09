import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileText,
  Landmark,
  Layers,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { CashflowPillChart, HorizontalRankBars, RadialSegmentedGauge } from './FinanceCharts';
import { emitZapFlowSync, subscribeZapFlowSync } from '../lib/liveSync';
import { copyToClipboard } from '../lib/clipboard';

type FinSubTab = 'visao' | 'fluxo' | 'lancamentos' | 'contratos' | 'ia' | 'rentabilidade' | 'fechamento';
type DrawerKind =
  | null
  | 'entry'
  | 'entry_detail'
  | 'transfer'
  | 'import'
  | 'contract'
  | 'contract_detail'
  | 'project'
  | 'budget'
  | 'prices'
  | 'price_add'
  | 'ai_call_detail'
  | 'prof_detail'
  | 'pix_config'
  | 'pix_charge'
  | 'supplier'
  | 'pay_entry'
  | 'refund_entry';

function fmtDate(iso?: string | null) {
  if (!iso) return '—';
  const s = String(iso).slice(0, 10);
  const [y, m, d] = s.split('-');
  if (!y || !m || !d) return s;
  return `${d}/${m}/${y}`;
}

function fmtMoney(v: number | null | undefined, digits = 2) {
  if (v == null || !Number.isFinite(Number(v))) return 'غير متاح';
  return Number(v).toLocaleString('ar', {
    style: 'currency',
    currency: 'SDG',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function dueBadge(dueDate?: string | null, status?: string) {
  if (!dueDate) return null;
  if (status === 'paid') return { label: 'مسوّى', tone: 'ok' };
  if (status === 'refunded') return { label: 'مسترد', tone: 'muted' };
  if (status === 'canceled') return { label: 'ملغى', tone: 'muted' };
  const today = new Date().toISOString().slice(0, 10);
  const diff = Math.round((new Date(`${dueDate.slice(0, 10)}T12:00:00Z`).getTime() - new Date(`${today}T12:00:00Z`).getTime()) / 86400_000);
  if (diff < 0) return { label: `متأخر منذ ${Math.abs(diff)}d`, tone: 'alerta' };
  if (diff === 0) return { label: 'يستحق اليوم', tone: 'alerta' };
  if (diff <= 5) return { label: `يستحق في ${diff}d`, tone: 'warn' };
  return { label: status === 'partial' ? 'جزئي' : 'مفتوح', tone: 'muted' };
}

const ORIGIN_LABELS: Record<string, string> = {
  order: 'الطلب',
  contract: 'العقد',
  campaign: 'حملة',
  agent: 'الوكيل',
  ai_usage: 'Consumo IA',
  supplier: 'المورد',
  api: 'API',
  project: 'المشروع',
  manual: 'Manual',
  import: 'Extrato',
  pix: 'Pix EMVCo',
  restock: 'إعادة التوريد',
  legacy_expense: 'Despesa',
  transfer: 'تحويل',
};

const PROVIDER_NAMES: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  gemini: 'Google Gemini',
  grok: 'xAI Grok',
  openrouter: 'OpenRouter',
  ollama: 'Ollama (Local)',
};

export function FinanceModule({
  bootstrapData,
  marketPulse,
  loadMarketPulse,
  reloadBootstrap,
  toast,
  openConsult,
  openConnections,
  openExecutiveReport,
}: {
  bootstrapData: any;
  marketPulse: { loading?: boolean; usd?: string; selic?: string };
  loadMarketPulse: () => void;
  reloadBootstrap: () => Promise<void>;
  toast: (msg: string) => void;
  openConsult: (prompt: string) => void;
  openConnections?: () => void;
  openExecutiveReport: () => void;
}) {
  const [sub, setSub] = useState<FinSubTab>('visao');
  const [days, setDays] = useState(30);
  const [ov, setOv] = useState<any>(null);
  const [prof, setProf] = useState<any>(null);
  const [aiPrices, setAiPrices] = useState<any[]>([]);
  const [fxRates, setFxRates] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Controles visuais
  const [chartMode, setChartMode] = useState<'both' | 'realized' | 'forecast'>('both');
  const [chartStyle, setChartStyle] = useState<'bars' | 'line'>('bars');
  const [fluxAccountFilter, setFluxAccountFilter] = useState('all');

  // Receitas & Despesas
  const [lancSection, setLancSection] = useState<'ledger' | 'pix' | 'stock'>('ledger');
  const [entryFilter, setEntryFilter] = useState<'all' | 'ar' | 'ap' | 'paid' | 'overdue'>('all');
  const [entrySearch, setEntrySearch] = useState('');
  const [entryAccountFilter, setEntryAccountFilter] = useState('all');
  const [entryOriginFilter, setEntryOriginFilter] = useState('all');
  const [entrySort, setEntrySort] = useState<'due_desc' | 'due_asc' | 'amount_desc' | 'amount_asc'>('due_desc');
  const [selectedEntryIds, setSelectedEntryIds] = useState<string[]>([]);
  const [showAdvancedEntry, setShowAdvancedEntry] = useState(false);

  // IA & Rentabilidade
  const [aiInvestigateTab, setAiInvestigateTab] = useState<'agents' | 'models' | 'providers' | 'modules' | 'consult' | 'projects' | 'clients'>('agents');
  const [aiDrillKey, setAiDrillKey] = useState<string | null>(null);
  const [profTab, setProfTab] = useState<'clients' | 'agents' | 'campaigns' | 'projects'>('clients');

  // Drawers & entidades em foco
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [targetEntry, setTargetEntry] = useState<any>(null);
  const [targetContract, setTargetContract] = useState<any>(null);
  const [selectedAiCall, setSelectedAiCall] = useState<any>(null);
  const [selectedProfEntity, setSelectedProfEntity] = useState<{ kind: string; item: any } | null>(null);

  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payMethod, setPayMethod] = useState('pix');

  // Forms
  const [entryForm, setEntryForm] = useState({
    entry_type: 'expense',
    title: '',
    category_name: 'Administrativo & Operacional',
    cost_type: 'fixed',
    amount: '',
    due_date: new Date().toISOString().slice(0, 10),
    account_id: 'acc_main',
    project_id: '',
    installments: '1',
    recurrence_rule: 'none',
    recurrence_count: '3',
    status: 'pending',
    is_shared: false,
  });

  const [transferForm, setTransferForm] = useState({ fromAccountId: 'acc_main', toAccountId: 'acc_cash', amount: '', note: '' });

  const [contractForm, setContractForm] = useState({
    kind: 'client',
    title: '',
    object: '',
    contact_id: '',
    supplier_id: '',
    project_id: '',
    total: '',
    installments: '12',
    periodicity: 'monthly',
    start_date: new Date().toISOString().slice(0, 10),
    due_day: '10',
    auto_renew: false,
    readjustment_index: 'IPCA',
    owner_name: '',
    generate_entries: true,
  });

  const [projectForm, setProjectForm] = useState({
    name: '',
    kind: 'project',
    contact_id: '',
    budget: '',
    allocation_rule: 'direct',
    shared_expense_share_pct: '0',
    notes: '',
  });

  const [budgetForm, setBudgetForm] = useState({
    scope_type: 'ai',
    scope_id: '*',
    scope_label: 'الاستهلاك الشهري للذكاء الاصطناعي',
    period: 'monthly',
    limitBrl: '200',
    enforce_block: false,
  });

  const [priceForm, setPriceForm] = useState({
    provider: 'openai',
    model_pattern: '',
    version: `v${new Date().toISOString().slice(0, 10)}`,
    currency: 'USD',
    input_per_1m: '',
    output_per_1m: '',
    cache_read_per_1m: '',
    billing_mode: 'token',
    infra_cost_per_call_brl: '0',
  });

  const [pixCfg, setPixCfg] = useState({
    key: bootstrapData?.pixConfig?.key || '',
    merchantName: bootstrapData?.pixConfig?.merchantName || 'sud-ai',
    city: bootstrapData?.pixConfig?.city || 'SAO PAULO',
  });
  const [pixChargeForm, setPixChargeForm] = useState({ amount: '', description: '', contact_id: '', due_date: new Date().toISOString().slice(0, 10) });
  const [lastGeneratedPix, setLastGeneratedPix] = useState<any>(null);
  const [supForm, setSupForm] = useState({ name: '', phone: '', category: 'Insumos' });

  // Importador CSV/XLSX/OFX
  const [impFile, setImpFile] = useState<{ filename: string; contentBase64: string } | null>(null);
  const [impPreview, setImpPreview] = useState<any>(null);
  const [impBusy, setImpBusy] = useState(false);

  // Fechamento WhatsApp
  const [closePhone, setClosePhone] = useState('');

  const loadAll = useCallback(async (propagate = false) => {
    setLoading(true);
    try {
      const [rOv, rProf, rPrices, rAudit] = await Promise.all([
        fetch(`/api/finance/v3/overview?days=${days}`).then((r) => r.json()),
        fetch(`/api/finance/v3/profitability?days=${days}`).then((r) => r.json()),
        fetch('/api/finance/v3/ai/prices').then((r) => r.json()),
        fetch('/api/finance/v3/audit').then((r) => r.json()),
      ]);
      if (!rOv.ok) throw new Error('فشل تحميل المالية.');
      setLoadError('');
      setOv(rOv);
      if (rProf.ok) setProf(rProf);
      if (rPrices.ok) {
        setAiPrices(rPrices.prices || []);
        setFxRates(rPrices.fx || []);
      }
      if (rAudit.ok) setAuditLogs(rAudit.logs || []);
      if (propagate) {
        await reloadBootstrap();
        emitZapFlowSync(['finance', 'dashboard', 'kanban']);
      }
    } catch {
      setLoadError('تعذّر تحميل البيانات المالية.');
    } finally {
      setLoading(false);
    }
  }, [days, reloadBootstrap]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    return subscribeZapFlowSync(({ domains }) => {
      if (domains.includes('all') || domains.includes('kanban') || domains.includes('orders') || domains.includes('proposals')) {
        loadAll(false);
      }
    });
  }, [loadAll]);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer]);

  useEffect(() => {
    if (bootstrapData?.pixConfig) {
      setPixCfg({
        key: bootstrapData.pixConfig.key || '',
        merchantName: bootstrapData.pixConfig.merchantName || 'sud-ai',
        city: bootstrapData.pixConfig.city || 'SAO PAULO',
      });
    }
  }, [bootstrapData?.pixConfig]);

  // Lançamentos filtrados e ordenados (Central Operacional)
  const filteredEntries = useMemo(() => {
    const list: any[] = ov?.entries || [];
    const q = entrySearch.trim().toLowerCase();
    const out = list.filter((e) => {
      if (entryFilter === 'ar' && !(e.entry_type === 'income' && !['paid', 'refunded', 'canceled'].includes(e.status))) return false;
      if (entryFilter === 'ap' && !(e.entry_type === 'expense' && !['paid', 'refunded', 'canceled'].includes(e.status))) return false;
      if (entryFilter === 'paid' && e.status !== 'paid') return false;
      if (entryFilter === 'overdue' && e.status !== 'overdue') return false;
      if (entryAccountFilter !== 'all' && e.account_id !== entryAccountFilter) return false;
      if (entryOriginFilter !== 'all' && e.origin_type !== entryOriginFilter) return false;
      if (q && !`${e.title} ${e.category_name} ${e.description || ''} ${e.origin_type}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return out.sort((a, b) => {
      if (entrySort === 'due_asc') return String(a.due_date).localeCompare(String(b.due_date));
      if (entrySort === 'amount_desc') return Number(b.amount_cents || 0) - Number(a.amount_cents || 0);
      if (entrySort === 'amount_asc') return Number(a.amount_cents || 0) - Number(b.amount_cents || 0);
      return String(b.due_date).localeCompare(String(a.due_date));
    });
  }, [ov, entryFilter, entrySearch, entryAccountFilter, entryOriginFilter, entrySort]);

  const filteredTotals = useMemo(() => {
    let total = 0;
    let paid = 0;
    let open = 0;
    let overdue = 0;
    for (const e of filteredEntries) {
      if (!['income', 'expense'].includes(e.entry_type)) continue;
      const sign = e.entry_type === 'income' ? 1 : -1;
      total += (e.amountBrl || 0) * sign;
      paid += (e.paidBrl || 0) * sign;
      open += e.openBrl || 0;
      if (e.status === 'overdue') overdue += e.openBrl || 0;
    }
    return { total, paid, open, overdue };
  }, [filteredEntries]);

  // Extrato cronológico do fluxo de caixa (por conta)
  const chronologicalLedger = useMemo(() => {
    const accounts: any[] = ov?.accounts || [];
    const initialCents =
      fluxAccountFilter === 'all'
        ? accounts.reduce((sum, a) => sum + Number(a.initial_balance_cents || 0), 0)
        : Number(accounts.find((a) => a.id === fluxAccountFilter)?.initial_balance_cents || 0);

    const list: any[] = (ov?.entries || [])
      .filter((e: any) => fluxAccountFilter === 'all' || e.account_id === fluxAccountFilter)
      .filter((e: any) => {
        if (chartMode === 'realized') return e.status === 'paid' || e.status === 'partial';
        if (chartMode === 'forecast') return ['pending', 'partial', 'overdue', 'planned'].includes(e.status);
        return true;
      })
      .slice()
      .sort((a: any, b: any) => String(a.paid_at || a.due_date).localeCompare(String(b.paid_at || b.due_date)));

    let runningCents = initialCents;
    const rows = list.map((e: any) => {
      const valCents =
        chartMode === 'forecast'
          ? Math.max(0, Number(e.amount_cents || 0) - Number(e.discount_cents || 0) - Number(e.paid_cents || 0))
          : e.status === 'paid' || e.status === 'partial'
            ? Math.max(0, Number(e.paid_cents || 0) - Number(e.refunded_cents || 0))
            : Number(e.amount_cents || 0);
      const signed = e.entry_type === 'income' || e.entry_type === 'transfer_in' ? valCents : -valCents;
      runningCents += signed;
      return { ...e, flowAmountBrl: signed / 100, runningBalanceBrl: runningCents / 100 };
    });

    return { initialBrl: initialCents / 100, finalBrl: runningCents / 100, rows: rows.reverse() };
  }, [ov, fluxAccountFilter, chartMode]);

  // Métricas resumidas de contratos
  const contractStats = useMemo(() => {
    const list: any[] = ov?.contracts || [];
    const active = list.filter((c) => c.status === 'active');
    return {
      totalContracted: list.reduce((s, c) => s + (c.totalBrl || 0), 0),
      recurringMonthly: active.filter((c) => c.periodicity === 'monthly' && c.kind === 'client').reduce((s, c) => s + (c.recurringBrl || 0), 0),
      activeCount: active.length,
      expiringCount: list.filter((c) => c.expiringSoon).length,
      openTotal: list.reduce((s, c) => s + (c.openBrl || 0), 0),
    };
  }, [ov]);

  // Chamadas de IA filtradas por drill-down
  const aiCallsFiltered = useMemo(() => {
    const list: any[] = ov?.ai?.recentCalls || [];
    if (!aiDrillKey) return list;
    return list.filter((c) => {
      if (aiInvestigateTab === 'agents') return c.agentId === aiDrillKey || c.agentName === aiDrillKey;
      if (aiInvestigateTab === 'models') return `${c.provider}/${c.usedModel}` === aiDrillKey;
      if (aiInvestigateTab === 'providers') return c.provider === aiDrillKey;
      if (aiInvestigateTab === 'modules') return c.module === aiDrillKey;
      if (aiInvestigateTab === 'consult') return c.module === 'consult' && (c.feature === aiDrillKey || c.investigationId === aiDrillKey);
      if (aiInvestigateTab === 'projects') return c.projectId === aiDrillKey;
      if (aiInvestigateTab === 'clients') return c.contactId === aiDrillKey;
      return true;
    });
  }, [ov, aiDrillKey, aiInvestigateTab]);

  const handleImportFile = async (file: File | null) => {
    if (!file || impBusy) return;
    setImpBusy(true);
    setImpPreview(null);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const contentBase64 = btoa(bin);
      setImpFile({ filename: file.name, contentBase64 });
      const r = await fetch('/api/finance/v3/imports/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, contentBase64 }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'Falha ao ler extrato.');
      setImpPreview(out);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erro ao analisar arquivo.');
    } finally {
      setImpBusy(false);
    }
  };

  const commitImport = async () => {
    if (!impFile || impBusy) return;
    setImpBusy(true);
    try {
      const r = await fetch('/api/finance/v3/imports/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...impFile, accountId: fluxAccountFilter !== 'all' ? fluxAccountFilter : 'acc_main' }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'Erro ao importar.');
      toast(`Importado: ${out.inserted} قيد (${out.duplicatesSkipped} duplicados ignorados).`);
      setImpFile(null);
      setImpPreview(null);
      setDrawer(null);
      await loadAll(true);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'خطأ في الاستيراد.');
    } finally {
      setImpBusy(false);
    }
  };

  const batchPaySelected = async () => {
    const eligible = filteredEntries.filter(
      (e) => selectedEntryIds.includes(e.id) && ['pending', 'partial', 'overdue', 'planned'].includes(e.status) && ['income', 'expense'].includes(e.entry_type)
    );
    if (!eligible.length) return toast('حدّد القيود المفتوحة لتسويتها.');
    let okCount = 0;
    for (const e of eligible) {
      const r = await fetch(`/api/finance/v3/entries/${e.id}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: 'pix', note: 'تسوية جماعية' }),
      });
      if (r.ok) okCount += 1;
    }
    setSelectedEntryIds([]);
    toast(`${okCount} قيد مسوّى.`);
    await loadAll();
  };

  if (loadError) {
    return (
      <section className="trk-panel" role="alert">
        <div className="trk-empty">
          <strong>{loadError}</strong>
          <button type="button" className="btn btn-acao" onClick={() => loadAll(false)}>
            المحاولة مرة أخرى
          </button>
        </div>
      </section>
    );
  }

  if (loading && !ov) {
    return (
      <div className="miolo trk fin3">
        <div className="bento-grid-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bento-card fin-skeleton" />
          ))}
        </div>
        <div className="fin-skeleton fin-skeleton-lg" />
      </div>
    );
  }

  const s = ov?.summary || {};
  const dre = ov?.dre || {};
  const cmp = ov?.comparison || {};
  const ai = ov?.ai || { summary: {}, byModel: [], byProvider: [], byModule: [], byAgent: [], byProject: [], byContact: [], contextBreakdown: { parts: [] }, wasteFindings: [], recentCalls: [] };
  const contacts: any[] = bootstrapData?.contacts || [];
  const suppliers: any[] = bootstrapData?.suppliers || [];
  const lowStock: any[] = bootstrapData?.dailyClose?.lowStock || [];
  const projectsList: any[] = prof?.projects || [];
  const accountsList: any[] = ov?.accounts || [];
  const cashSeries: any[] = ov?.cashflowSeries || [];
  const aiCfg = bootstrapData?.aiConfig || {};
  const hasAiKey = Boolean(aiCfg.apiKey || aiCfg.provider === 'ollama');
  const pendingReceivables = (ov?.entries || []).filter((e: any) => e.entry_type === 'income' && !['paid', 'refunded', 'canceled'].includes(e.status));
  const pendingPayables = (ov?.entries || []).filter((e: any) => e.entry_type === 'expense' && !['paid', 'refunded', 'canceled'].includes(e.status));
  const expiringContracts = (ov?.contracts || []).filter((c: any) => c.expiringSoon || c.expired);
  const cashRisk = ov?.forecast && Number(ov.forecast.projectedEndBalanceBrl) < 0;

  // Itens de ranking para Nível 2 do Consumo de IA
  const aiRankItems = (() => {
    const mapList = (arr: any[]) =>
      (arr || []).slice(0, 10).map((x) => ({
        key: x.key,
        label: x.label,
        sub: `${x.calls} chamadas · ${(x.inputTokens + x.outputTokens).toLocaleString('ar')} tokens`,
        value: x.costBrl || x.calls,
        display: x.unavailableCalls === x.calls ? 'غير متاح' : fmtMoney(x.costBrl, 4),
        tone: 'azul' as const,
      }));
    if (aiInvestigateTab === 'agents') return mapList(ai.byAgent);
    if (aiInvestigateTab === 'models') return mapList(ai.byModel);
    if (aiInvestigateTab === 'providers') return mapList(ai.byProvider);
    if (aiInvestigateTab === 'modules') return mapList(ai.byModule);
    if (aiInvestigateTab === 'projects') return mapList(ai.byProject);
    if (aiInvestigateTab === 'clients') return mapList(ai.byContact);
    if (aiInvestigateTab === 'consult') {
      return (ai.byFeature || [])
        .filter((f: any) => String(f.key).startsWith('consult:'))
        .map((x: any) => ({
          key: String(x.key).replace('consult:', ''),
          label: x.label,
          sub: `${x.calls} chamadas · ${(x.inputTokens + x.outputTokens).toLocaleString('ar')} tokens`,
          value: x.costBrl || x.calls,
          display: fmtMoney(x.costBrl, 4),
          tone: 'ink' as const,
        }));
    }
    return [];
  })();

  return (
    <div className="miolo trk fin3">
      {/* Toolbar limpa e estável com 7 sub-abas + período + CTA principal */}
      <div className="trk-toolbar">
        <div className="segmentado" role="tablist" aria-label="أقسام المالية">
          {(
            [
              ['visao', 'نظرة عامة'],
              ['fluxo', 'التدفق النقدي'],
              ['lancamentos', 'Receitas & Despesas'],
              ['contratos', `Contratos${(ov?.contracts || []).length ? ` (${ov.contracts.length})` : ''}`],
              ['ia', 'استهلاك الذكاء الاصطناعي'],
              ['rentabilidade', 'Rentabilidade'],
              ['fechamento', 'Fechamento'],
            ] as [FinSubTab, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={sub === id} className={sub === id ? 'active' : ''} onClick={() => setSub(id)}>
              {label}
            </button>
          ))}
        </div>

        <div className="trk-toolbar-right">
          <div className="trk-period" role="group" aria-label="الفترة المالية">
            {[7, 30, 90].map((d) => (
              <button key={d} type="button" className={days === d ? 'on' : ''} onClick={() => setDays(d)}>
                {d}d
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-acao"
            onClick={() => {
              setShowAdvancedEntry(false);
              setDrawer('entry');
            }}
          >
            <Plus size={15} /> قيد مالي جديد
          </button>
        </div>
      </div>

      {/* ================================================================ */}
      {/* ABA 1: VISÃO GERAL — HIERARQUIA EXECUTIVA + GRÁFICO + OPERACIONAL */}
      {/* ================================================================ */}
      {sub === 'visao' && (
        <>
          <div className="bento-grid-4">
            {/* 1. Saldo Disponível (Protagonista) */}
            <article className="bento-card trk-kpi trk-kpi-ink">
              <div className="bento-head">
                <div>
                  <div className="bento-title">الرصيد المتاح</div>
                  <div className="bento-sub">{accountsList.length} حساب · صندوق صافٍ {days}d</div>
                </div>
                <span className="trk-kpi-ico"><Landmark size={15} /></span>
              </div>
              <div className="bento-big mono">{fmtMoney(s.accountsBalanceBrl ?? 0)}</div>
              <div className="trk-roas">
                <span>التدفق الفعلي ({days}d)</span>
                <strong className="mono">{fmtMoney(s.cashFlowNetBrl ?? 0)}</strong>
              </div>
            </article>

            {/* 2. Receita Recebida (Caixa) vs Competência */}
            <article className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">Receita recebida</div>
                  <div className="bento-sub">الصندوق الفعلي · آخر {days}d</div>
                </div>
                {cmp.deltasPct?.received != null && (
                  <span className={`fin-delta mono ${cmp.deltasPct.received >= 0 ? 'is-up' : 'is-down'}`}>
                    {cmp.deltasPct.received >= 0 ? '+' : ''}
                    {cmp.deltasPct.received}%
                  </span>
                )}
              </div>
              <div className="bento-big mono">{fmtMoney(s.receivedBrl ?? 0)}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">المفوتر (الاستحقاق)</span>
                <span className="bento-meta-v mono">{fmtMoney(s.billedBrl ?? 0)}</span>
              </div>
            </article>

            {/* 3. Compromissos (A Receber & A Pagar) */}
            <article className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">مستحق للتحصيل</div>
                  <div className="bento-sub">
                    {s.arOverdueBrl > 0 ? `${fmtMoney(s.arOverdueBrl)} vencido(s)` : `${s.arOpenCount || 0} مستحق مفتوح`}
                  </div>
                </div>
                <button type="button" className="trk-icon-btn" aria-label="فتح المستحقات" onClick={() => { setEntryFilter('ar'); setSub('lancamentos'); }}>
                  <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="bento-big mono">{fmtMoney(s.arOpenBrl ?? 0)}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">مستحق للدفع</span>
                <span className="bento-meta-v mono">{fmtMoney(s.apOpenBrl ?? 0)}</span>
              </div>
            </article>

            {/* 4. Resultado Gerencial (Competência) + Despesas */}
            <article className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">Resultado gerencial</div>
                  <div className="bento-sub">
                    الهامش: {s.operatingMarginPct != null ? `${s.operatingMarginPct}%` : 'غير متاح'}
                  </div>
                </div>
                <span className="trk-kpi-ico"><Wallet size={15} /></span>
              </div>
              <div className="bento-big mono">{fmtMoney(s.operatingResultBrl ?? 0)}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">المصروفات ({days}d)</span>
                <span className="bento-meta-v mono">{fmtMoney(s.competenceExpensesBrl ?? 0)}</span>
              </div>
            </article>
          </div>

          {/* Grid Principal 8/4: Gráfico Financeiro Realizado×Previsto + Saúde & Atenção Operacional */}
          <div className="fin-main-grid">
            <section className="trk-panel">
              <div className="trk-panel-head trk-jr-toolbar">
                <div>
                  <h3>التدفق المالي ({days}d)</h3>
                  <p>الإدخالات المنفذة بلون ثابت، والمتوقع تحصيله بخطوط مائلة، والمصروفات المدفوعة — دون بيانات مُفترضة.</p>
                </div>
                <div className="trk-inline-actions">
                  <div className="trk-period" role="group" aria-label="وضع الرسم">
                    <button type="button" className={chartStyle === 'bars' ? 'on' : ''} onClick={() => setChartStyle('bars')}>Barras</button>
                    <button type="button" className={chartStyle === 'line' ? 'on' : ''} onClick={() => setChartStyle('line')}>Curva</button>
                  </div>
                  <button
                    type="button"
                    className="btn btn-quieto"
                    onClick={() => openConsult(`افحص هذه الفترة المالية لـ ${days} يوماً: الرصيد المتاح والمستحقات قيد التحصيل والمصروفات والنتيجة الإدارية.`)}
                  >
                    <Bot size={13} /> فحص الفترة
                  </button>
                </div>
              </div>

              <CashflowPillChart series={cashSeries} mode={chartMode} chartStyle={chartStyle} />

              <div className="fin-chart-foot">
                <div className="fin-legend">
                  <span><i className="fin-dot is-in" /> المحصّل (الصندوق)</span>
                  <span><i className="fin-dot is-prev-hatch" /> المستحق (المتوقع)</span>
                  <span><i className="fin-dot is-out" /> المصروفات المدفوعة</span>
                </div>
                {cmp.previousPeriod && (
                  <span className="fin-cmp-note mono">
                    الفترة السابقة ({days}d): Recebido {fmtMoney(cmp.previousPeriod.receivedBrl)} · المصروفات {fmtMoney(cmp.previousPeriod.expensesBrl)}
                  </span>
                )}
              </div>
            </section>

            <section className="trk-panel fin-health-panel">
              <div className="trk-panel-head">
                <div>
                  <h3>الصحة والتنبيهات</h3>
                  <p>مؤشر الصندوق والمتأخرات الفعلية</p>
                </div>
                <button type="button" className="btn btn-quieto" onClick={() => setSub('fechamento')}>
                  Fechamento <ArrowRight size={13} />
                </button>
              </div>

              <RadialSegmentedGauge
                value={s.healthScore ?? null}
                subtitle={
                  s.healthScore == null
                    ? 'بانتظار الحركات لحساب المؤشر.'
                    : s.receivedBrl === 0 && s.arOpenBrl > 0
                      ? 'توجد مبيعات تنتظر التحصيل — أكّد المدفوعات الفعلية.'
                      : s.apOverdueBrl > 0
                        ? `تنبيه: ${fmtMoney(s.apOverdueBrl)} في مستحقات دفع متأخرة.`
                        : 'الصندوق مراقب حسب التسويات المؤكدة.'
                }
              />

              {/* Área Operacional Agrupada (sem cards fragmentados!) */}
              <div className="fin-ops-list">
                <button type="button" className="fin-ops-row" onClick={() => { setEntryFilter('ar'); setSub('lancamentos'); }}>
                  <div>
                    <strong>مستحقات قيد التحصيل</strong>
                    <span>{pendingReceivables.length} مستحق{s.arOverdueBrl > 0 ? ` · ${fmtMoney(s.arOverdueBrl)} vencido(s)` : ''}</span>
                  </div>
                  <b className="mono">{fmtMoney(s.arOpenBrl ?? 0)}</b>
                </button>

                <button type="button" className="fin-ops-row" onClick={() => { setEntryFilter('ap'); setSub('lancamentos'); }}>
                  <div>
                    <strong>المدفوعات القادمة</strong>
                    <span>{pendingPayables.length} مستحق للدفع</span>
                  </div>
                  <b className="mono">{fmtMoney(s.apOpenBrl ?? 0)}</b>
                </button>

                <button type="button" className="fin-ops-row" onClick={() => setSub('contratos')}>
                  <div>
                    <strong>العقود والتجديدات</strong>
                    <span>{expiringContracts.length} قريب من الاستحقاق</span>
                  </div>
                  <b className="mono">{(ov?.contracts || []).length} نشط</b>
                </button>

                <button type="button" className="fin-ops-row" onClick={() => setSub('ia')}>
                  <div>
                    <strong>استهلاك الذكاء الاصطناعي ({days}d)</strong>
                    <span>{s.aiCalls || 0} نداء · {(s.aiTokens || 0).toLocaleString('ar')} الرموز</span>
                  </div>
                  <b className="mono">{s.aiCostBrl != null ? fmtMoney(s.aiCostBrl, 4) : 'بدون استهلاك'}</b>
                </button>
              </div>
            </section>
          </div>

          {/* Composição de Despesas + Referência Macro Secundária (BCB) */}
          <div className="fin-secondary-row">
            <section className="trk-panel">
              <div className="trk-panel-head">
                <div>
                  <h3>توزيع المصروفات ({days}d)</h3>
                  <p>الفئات المسوّاة والمتوقعة، بما فيها الذكاء الاصطناعي والإعلانات المدفوعة دون تكرار.</p>
                </div>
                <button type="button" className="btn btn-quieto" onClick={() => openConsult('حدّد أكبر مصروفاتي وقُل أيها يمكن مراجعته.')}>
                  <Bot size={13} /> مراجعة المصروفات
                </button>
              </div>
              {(ov?.expenseBreakdown || []).length === 0 ? (
                <p className="cli-d-muted">لا مصروفات مسجّلة في آخر {days} dias.</p>
              ) : (
                <HorizontalRankBars
                  items={(ov.expenseBreakdown || []).slice(0, 6).map((x: any, idx: number) => ({
                    key: x.category,
                    label: x.category,
                    value: x.amountBrl || 0,
                    display: fmtMoney(x.amountBrl),
                    tone: idx === 0 ? 'ink' : 'azul',
                  }))}
                />
              )}
            </section>

            {/* Referência Macro (secundária, discreta, como pedido no item 3) */}
            <aside className="fin-macro-bar">
              <div className="fin-macro-head">
                <span>مرجع السوق (BCB)</span>
                <button type="button" className="btn btn-quieto" disabled={marketPulse.loading} onClick={loadMarketPulse}>
                  <RefreshCw size={12} /> {marketPulse.loading ? 'Atualizando…' : 'تحديث'}
                </button>
              </div>
              <div className="fin-macro-metrics">
                <div>
                  <span>USD / BRL</span>
                  <strong className="mono">{marketPulse.usd || (fxRates[0] ? `ج.س ${Number(fxRates[0].rate).toFixed(2)}` : '—')}</strong>
                </div>
                <div>
                  <span>سعر SELIC</span>
                  <strong className="mono">{marketPulse.selic || '—'}</strong>
                </div>
                <div>
                  <span>المتفاوض عليه (العروض)</span>
                  <strong className="mono">{fmtMoney(s.negotiatedBrl ?? 0)}</strong>
                </div>
              </div>
            </aside>
          </div>
        </>
      )}

      {/* ================================================================ */}
      {/* ABA 2: FLUXO DE CAIXA — GESTÃO DIÁRIA, SALDOS & DRE GERENCIAL    */}
      {/* ================================================================ */}
      {sub === 'fluxo' && (
        <>
          <div className="fin-strip-5">
            <div className="fin-strip-cell">
              <span>الرصيد الابتدائي</span>
              <strong className="mono">{fmtMoney(chronologicalLedger.initialBrl)}</strong>
            </div>
            <div className="fin-strip-cell">
              <span>+ الإدخالات المنفذة</span>
              <strong className="mono is-ok">{fmtMoney(s.receivedBrl ?? 0)}</strong>
            </div>
            <div className="fin-strip-cell">
              <span>− المصروفات المدفوعة</span>
              <strong className="mono">{fmtMoney(s.paidExpensesBrl ?? 0)}</strong>
            </div>
            <div className="fin-strip-cell">
              <span>= الرصيد الحالي</span>
              <strong className="mono">
                {fmtMoney(
                  fluxAccountFilter === 'all'
                    ? (s.accountsBalanceBrl ?? 0)
                    : (accountsList.find((a: any) => a.id === fluxAccountFilter)?.balanceBrl ?? 0)
                )}
              </strong>
            </div>
            <div className={`fin-strip-cell ${cashRisk ? 'is-risk' : ''}`}>
              <span>الرصيد المتوقع (30 يوماً)</span>
              <strong className="mono">{fmtMoney(ov?.forecast?.projectedEndBalanceBrl ?? 0)}</strong>
            </div>
          </div>

          {cashRisk && (
            <div className="fin-risk-banner" role="alert">
              <AlertTriangle size={15} />
              <span>
                خطر نقص الصندوق في الثلاثين يوماً القادمة: الرصيد المتوقع <b className="mono">{fmtMoney(ov.forecast.projectedEndBalanceBrl)}</b> حسب الالتزامات المسجّلة.
              </span>
            </div>
          )}

          <div className="fin-main-grid">
            <section className="trk-panel">
              <div className="trk-panel-head trk-jr-toolbar">
                <div>
                  <h3>التطور وكشف الحساب الزمني</h3>
                  <p>صفِّ حسب الحساب وبدّل بين الصندوق الفعلي والمتوقع.</p>
                </div>
                <div className="trk-inline-actions">
                  <select className="trk-assign-select" aria-label="تصفية حسب الحساب" value={fluxAccountFilter} onChange={(e) => setFluxAccountFilter(e.target.value)}>
                    <option value="all">جميع الحسابات</option>
                    {accountsList.map((a: any) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                  <div className="trk-period" role="group" aria-label="فعلي أو متوقع">
                    <button type="button" className={chartMode === 'both' ? 'on' : ''} onClick={() => setChartMode('both')}>كلاهما</button>
                    <button type="button" className={chartMode === 'realized' ? 'on' : ''} onClick={() => setChartMode('realized')}>فعلي</button>
                    <button type="button" className={chartMode === 'forecast' ? 'on' : ''} onClick={() => setChartMode('forecast')}>متوقع</button>
                  </div>
                  <button type="button" className="btn" onClick={() => setDrawer('transfer')}>
                    <ArrowLeftRight size={13} /> تحويل
                  </button>
                  <button type="button" className="btn" onClick={() => setDrawer('import')}>
                    <Upload size={13} /> استيراد كشف الحساب
                  </button>
                </div>
              </div>

              <CashflowPillChart series={cashSeries} mode={chartMode} chartStyle="line" />

              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr>
                      <th>التاريخ</th>
                      <th>الحركة</th>
                      <th>الحالة</th>
                      <th className="r">المبلغ</th>
                      <th className="r">الرصيد التراكمي</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chronologicalLedger.rows.length === 0 ? (
                      <tr><td colSpan={5} className="cli-d-muted">لا حركات في هذه الفترة.</td></tr>
                    ) : (
                      chronologicalLedger.rows.slice(0, 30).map((e: any) => {
                        const badge = dueBadge(e.due_date, e.status);
                        return (
                          <tr
                            key={e.id}
                            className="trk-tbl-row"
                            onClick={() => {
                              setTargetEntry(e);
                              setDrawer('entry_detail');
                            }}
                          >
                            <td className="mono">{fmtDate(e.paid_at || e.due_date)}</td>
                            <td>
                              <strong>{e.title}</strong>
                              <div className="trk-tbl-sub">{e.category_name} · {ORIGIN_LABELS[e.origin_type] || e.origin_type}</div>
                            </td>
                            <td>
                              {badge && <span className={`fin-status-dot tone-${badge.tone}`}>{badge.label}</span>}
                            </td>
                            <td className={`r mono ${e.flowAmountBrl >= 0 ? 'fin-val-in' : ''}`}>
                              {e.flowAmountBrl >= 0 ? '+' : '−'} {fmtMoney(Math.abs(e.flowAmountBrl))}
                            </td>
                            <td className="r mono"><strong>{fmtMoney(e.runningBalanceBrl)}</strong></td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="fin-side-stack">
              <section className="trk-panel">
                <div className="trk-panel-head">
                  <div>
                    <h3>الحسابات المالية</h3>
                    <p>أرصدة صافية مؤكدة</p>
                  </div>
                </div>
                <div className="trk-flat-list">
                  {accountsList.map((a: any) => (
                    <div key={a.id} className="trk-flat-item">
                      <div className="trk-flat-main">
                        <strong>{a.name}</strong>
                        <span>{a.kind} · {a.currency}</span>
                      </div>
                      <strong className="mono">{fmtMoney(a.balanceBrl)}</strong>
                    </div>
                  ))}
                </div>
              </section>

              <section className="trk-panel">
                <div className="trk-panel-head">
                  <div>
                    <h3>قائمة الدخل الإدارية ({days}d)</h3>
                    <p>استحقاق داخلي · غير ضريبي</p>
                  </div>
                </div>
                <ul className="trk-cov-list">
                  <li><span>الإيرادات الإجمالية</span><strong className="mono">{fmtMoney(dre.grossRevenueBrl ?? 0)}</strong></li>
                  <li><span>(−) الخصومات والمردودات</span><strong className="mono">− {fmtMoney(dre.deductionsBrl ?? 0)}</strong></li>
                  <li><span>(=) الإيرادات الصافية</span><strong className="mono">{fmtMoney(dre.netRevenueBrl ?? 0)}</strong></li>
                  <li><span>(−) التكاليف المباشرة + الذكاء الاصطناعي</span><strong className="mono">− {fmtMoney(dre.directCostsBrl ?? 0)}</strong></li>
                  <li><span>(=) الهامش الإجمالي</span><strong className="mono">{fmtMoney(dre.grossMarginBrl ?? 0)}</strong></li>
                  <li><span>(−) المصروفات التشغيلية</span><strong className="mono">− {fmtMoney(dre.operatingExpensesBrl ?? 0)}</strong></li>
                  <li><span>(=) النتيجة الإدارية</span><strong className="mono">{fmtMoney(dre.netResultBrl ?? 0)}</strong></li>
                </ul>
              </section>
            </div>
          </div>
        </>
      )}

      {/* ================================================================ */}
      {/* ABA 3: RECEITAS & DESPESAS — CENTRAL OPERACIONAL + PIX + ESTOQUE */}
      {/* ================================================================ */}
      {sub === 'lancamentos' && (
        <section className="trk-panel">
          <div className="trk-panel-head trk-jr-toolbar">
            <div className="cli-chips">
              <button type="button" className={`cli-chip ${lancSection === 'ledger' ? 'on' : ''}`} onClick={() => setLancSection('ledger')}>
                القيود ({(ov?.entries || []).length})
              </button>
              <button type="button" className={`cli-chip ${lancSection === 'pix' ? 'on' : ''}`} onClick={() => setLancSection('pix')}>
                Pix فعلي EMVCo ({(ov?.pixCharges || []).length})
              </button>
              <button type="button" className={`cli-chip ${lancSection === 'stock' ? 'on' : ''}`} onClick={() => setLancSection('stock')}>
                الموردون وإعادة التوريد ({lowStock.length})
              </button>
            </div>

            <div className="trk-inline-actions">
              {lancSection === 'pix' && (
                <>
                  <button type="button" className="btn" onClick={() => setDrawer('pix_config')}><QrCode size={14} /> مفتاح Pix</button>
                  <button type="button" className="btn btn-acao" onClick={() => setDrawer('pix_charge')}><Plus size={14} /> فاتورة Pix جديدة</button>
                </>
              )}
              {lancSection === 'stock' && (
                <button type="button" className="btn btn-acao" onClick={() => setDrawer('supplier')}><Plus size={14} /> مورد جديد</button>
              )}
            </div>
          </div>

          {lancSection === 'ledger' && (
            <>
              {/* Resumo financeiro dinâmico dos registros filtrados */}
              <div className="fin-strip-4">
                <div className="fin-strip-cell">
                  <span>السجلات المعروضة</span>
                  <strong className="mono">{filteredEntries.length}</strong>
                </div>
                <div className="fin-strip-cell">
                  <span>الرصيد بعد التصفية</span>
                  <strong className="mono">{fmtMoney(filteredTotals.total)}</strong>
                </div>
                <div className="fin-strip-cell">
                  <span>مسوّى</span>
                  <strong className="mono">{fmtMoney(filteredTotals.paid)}</strong>
                </div>
                <div className="fin-strip-cell">
                  <span>مفتوح {filteredTotals.overdue > 0 ? `(vencido ${fmtMoney(filteredTotals.overdue)})` : ''}</span>
                  <strong className="mono">{fmtMoney(filteredTotals.open)}</strong>
                </div>
              </div>

              {/* Barra de busca, filtros e ordenação */}
              <div className="cli-filters">
                <div className="cli-chips">
                  {(
                    [
                      ['all', 'الكل'],
                      ['ar', 'مستحق للتحصيل'],
                      ['ap', 'مستحق للدفع'],
                      ['paid', 'Liquidados'],
                      ['overdue', 'Vencidos'],
                    ] as [typeof entryFilter, string][]
                  ).map(([k, lbl]) => (
                    <button key={k} type="button" className={`cli-chip ${entryFilter === k ? 'on' : ''}`} onClick={() => setEntryFilter(k)}>
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="cli-filters-right">
                  <label className="cli-search">
                    <Search size={14} />
                    <input value={entrySearch} onChange={(e) => setEntrySearch(e.target.value)} placeholder="ابحث بالوصف أو الفئة…" />
                  </label>
                  <select className="trk-assign-select" aria-label="المصدر" value={entryOriginFilter} onChange={(e) => setEntryOriginFilter(e.target.value)}>
                    <option value="all">جميع المصادر</option>
                    {Object.entries(ORIGIN_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>{lbl}</option>
                    ))}
                  </select>
                  <select className="trk-assign-select" aria-label="الحساب" value={entryAccountFilter} onChange={(e) => setEntryAccountFilter(e.target.value)}>
                    <option value="all">جميع الحسابات</option>
                    {accountsList.map((a: any) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                  <select className="trk-assign-select" aria-label="الترتيب" value={entrySort} onChange={(e) => setEntrySort(e.target.value as any)}>
                    <option value="due_desc">الاستحقاق ↓</option>
                    <option value="due_asc">الاستحقاق ↑</option>
                    <option value="amount_desc">الأعلى قيمة</option>
                    <option value="amount_asc">الأقل قيمة</option>
                  </select>
                </div>
              </div>

              {/* Barra contextual de seleção múltipla */}
              {selectedEntryIds.length > 0 && (
                <div className="fin-batch-bar">
                  <span><b>{selectedEntryIds.length}</b> محدد</span>
                  <div className="trk-inline-actions">
                    <button type="button" className="btn btn-acao" onClick={batchPaySelected}>
                      <Check size={14} /> تسوية المحدد
                    </button>
                    <button type="button" className="btn btn-quieto" onClick={() => setSelectedEntryIds([])}>
                      مسح التحديد
                    </button>
                  </div>
                </div>
              )}

              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr>
                      <th style={{ width: 32 }}>
                        <input
                          type="checkbox"
                          aria-label="تحديد الكل"
                          checked={filteredEntries.length > 0 && selectedEntryIds.length === filteredEntries.length}
                          onChange={(e) => setSelectedEntryIds(e.target.checked ? filteredEntries.map((x: any) => x.id) : [])}
                        />
                      </th>
                      <th>القيد</th>
                      <th>المصدر</th>
                      <th>الاستحقاق</th>
                      <th>الحالة</th>
                      <th className="r">المبلغ</th>
                      <th className="r">مفتوح</th>
                      <th className="r">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEntries.length === 0 ? (
                      <tr><td colSpan={8} className="cli-d-muted">لا توجد قيود مطابقة للتصفية.</td></tr>
                    ) : (
                      filteredEntries.map((e: any) => {
                        const badge = dueBadge(e.due_date, e.status);
                        const isInc = e.entry_type === 'income';
                        const isSelected = selectedEntryIds.includes(e.id);
                        return (
                          <tr
                            key={e.id}
                            className={`trk-tbl-row ${isSelected ? 'is-checked' : ''}`}
                            onClick={() => {
                              setTargetEntry(e);
                              setDrawer('entry_detail');
                            }}
                          >
                            <td onClick={(ev) => ev.stopPropagation()}>
                              <input
                                type="checkbox"
                                aria-label={`Selecionar ${e.title}`}
                                checked={isSelected}
                                onChange={(ev) =>
                                  setSelectedEntryIds((prev) =>
                                    ev.target.checked ? [...prev, e.id] : prev.filter((id) => id !== e.id)
                                  )
                                }
                              />
                            </td>
                            <td>
                              <strong>{e.title}</strong>
                              <div className="trk-tbl-sub">
                                {e.category_name}
                                {e.installment_total > 1 ? ` · Parcela ${e.installment_no}/${e.installment_total}` : ''}
                              </div>
                            </td>
                            <td className="trk-tbl-sub">{ORIGIN_LABELS[e.origin_type] || e.origin_type}</td>
                            <td className="mono">{fmtDate(e.due_date)}</td>
                            <td>
                              {badge && <span className={`fin-status-dot tone-${badge.tone}`}>{badge.label}</span>}
                            </td>
                            <td className={`r mono ${isInc ? 'fin-val-in' : ''}`}>
                              <strong>{isInc ? '+' : '−'} {fmtMoney(e.amountBrl)}</strong>
                            </td>
                            <td className="r mono">{e.openBrl > 0 ? fmtMoney(e.openBrl) : '—'}</td>
                            <td className="r" onClick={(ev) => ev.stopPropagation()}>
                              {['pending', 'partial', 'overdue', 'planned'].includes(e.status) && ['income', 'expense'].includes(e.entry_type) ? (
                                <button
                                  type="button"
                                  className="btn"
                                  onClick={() => {
                                    setTargetEntry(e);
                                    setPayAmount(String(e.openBrl || e.amountBrl || ''));
                                    setPayNote('');
                                    setDrawer('pay_entry');
                                  }}
                                >
                                  {isInc ? 'استلام' : 'Pagar'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-quieto"
                                  onClick={() => {
                                    setTargetEntry(e);
                                    setDrawer('entry_detail');
                                  }}
                                >
                                  التفاصيل
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {lancSection === 'pix' && (
            <div className="trk-flat-list">
              <div className="trk-flat-item">
                <div className="trk-flat-main">
                  <strong>مفتاح Pix EMVCo BACEN</strong>
                  <span>{pixCfg.key ? `${pixCfg.key} · ${pixCfg.merchantName} (${pixCfg.city})` : 'Nenhuma chave configurada.'}</span>
                </div>
                <span className={`fin-status-dot tone-${pixCfg.key ? 'ok' : 'alerta'}`}>{pixCfg.key ? 'Ativa' : 'Pendente'}</span>
              </div>
              {lastGeneratedPix?.brCode && (
                <div className="trk-code">
                  <code className="mono">{lastGeneratedPix.brCode}</code>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      void copyToClipboard(lastGeneratedPix.brCode);
                      toast('تم نسخ رمز Pix.');
                    }}
                  >
                    نسخ
                  </button>
                </div>
              )}
              {(ov?.pixCharges || []).length === 0 ? (
                <p className="cli-d-muted">لا توجد فاتورة Pix منشأة. رمز QR الثابت لا يسجّل الدفع تلقائياً — أكّد فقط بعد التحقق من البنك.</p>
              ) : (
                (ov?.pixCharges || []).map((p: any) => (
                  <div key={p.id} className="trk-flat-item">
                    <div className="trk-flat-main">
                      <strong>{p.description || 'فاتورة Pix'} · {fmtMoney(p.amountBrl)}</strong>
                      <span className="mono">المحصّل: {fmtMoney(p.paidBrl)} · {p.status === 'confirmed' ? 'Confirmado' : 'بانتظار التأكيد'} · {fmtDate(p.created_at)}</span>
                    </div>
                    {p.status !== 'confirmed' && p.status !== 'refunded' && (
                      <button
                        type="button"
                        className="btn btn-acao"
                        onClick={async () => {
                          const r = await fetch(`/api/finance/v3/pix-charges/${p.id}/confirm`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ source: 'manual' }),
                          });
                          if (r.ok) {
                            toast('تم تأكيد استلام Pix مع تدقيق.');
                            await loadAll(true);
                          }
                        }}
                      >
                        تأكيد الاستلام
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {lancSection === 'stock' && (
            <div className="cli360-split-2">
              <div>
                <h4 className="fin-subhead">تنبيهات المخزون المنخفض ({lowStock.length})</h4>
                {lowStock.length === 0 ? (
                  <p className="cli-d-muted">لا يوجد عنصر تحت الحد الأدنى.</p>
                ) : (
                  <div className="trk-flat-list">
                    {lowStock.map((p: any) => (
                      <div key={p.id} className="trk-flat-item">
                        <div className="trk-flat-main">
                          <strong>{p.name}</strong>
                          <span className="mono">المتبقي {p.stock} (الحد الأدنى {p.min_stock}) · {p.supplier_name || 'بدون مورد'}</span>
                        </div>
                        {p.supplier_id && (
                          <button
                            type="button"
                            className="btn"
                            onClick={async () => {
                              const r = await fetch(`/api/suppliers/${p.supplier_id}/order-restock`, { method: 'POST' });
                              const out = await r.json();
                              if (out.ok) {
                                toast(out.sentViaWhatsApp ? `أُرسل الطلب إلى ${out.supplier}!` : `أُعدّ الطلب لـ ${out.supplier} (copiado).`);
                                if (!out.sentViaWhatsApp && out.message) void copyToClipboard(out.message);
                              }
                            }}
                          >
                            <Truck size={14} /> إعادة التوريد
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="fin-subhead">الموردون المسجّلون ({suppliers.length})</h4>
                {suppliers.length === 0 ? (
                  <p className="cli-d-muted">لا يوجد مورد مسجّل.</p>
                ) : (
                  <div className="trk-flat-list">
                    {suppliers.map((sup: any) => (
                      <div key={sup.id} className="trk-flat-item">
                        <div className="trk-flat-main">
                          <strong>{sup.name}</strong>
                          <span className="mono">{sup.category} · {sup.phone}</span>
                        </div>
                        <button
                          type="button"
                          className="trk-icon-btn danger"
                          aria-label={`Remover ${sup.name}`}
                          onClick={async () => {
                            await fetch(`/api/suppliers/${sup.id}`, { method: 'DELETE' });
                            await reloadBootstrap();
                            toast('تمت إزالة المورد.');
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================================================================ */}
      {/* ABA 4: GESTÃO DE CONTRATOS                                       */}
      {/* ================================================================ */}
      {sub === 'contratos' && (
        <>
          <div className="fin-strip-5">
            <div className="fin-strip-cell">
              <span>القيمة المتعاقد عليها</span>
              <strong className="mono">{fmtMoney(contractStats.totalContracted)}</strong>
            </div>
            <div className="fin-strip-cell">
              <span>الإيراد الشهري المتكرر</span>
              <strong className="mono">{fmtMoney(contractStats.recurringMonthly)}</strong>
            </div>
            <div className="fin-strip-cell">
              <span>العقود النشطة</span>
              <strong className="mono">{contractStats.activeCount}</strong>
            </div>
            <div className="fin-strip-cell">
              <span>التجديدات (≤ 30 يوماً)</span>
              <strong className="mono">{contractStats.expiringCount}</strong>
            </div>
            <div className="fin-strip-cell">
              <span>المبالغ المفتوحة</span>
              <strong className="mono">{fmtMoney(contractStats.openTotal)}</strong>
            </div>
          </div>

          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>محفظة العقود</h3>
                <p>السريان والأقساط والتجديدات والالتزامات المالية دون تكرار الطلبات المرتبطة.</p>
              </div>
              <div className="trk-inline-actions">
                {(ov?.contracts || []).length > 0 && (
                  <button type="button" className="btn btn-quieto" onClick={() => openConsult('أي العقود تنتهي في الثلاثين يوماً القادمة، وما الإيراد المتكرر المرتبط بها؟')}>
                    <Bot size={13} /> تحليل التجديدات
                  </button>
                )}
                <button type="button" className="btn btn-acao" onClick={() => setDrawer('contract')}>
                  <Plus size={14} /> عقد جديد
                </button>
              </div>
            </div>

            {!(ov?.contracts || []).length ? (
              <div className="fin-empty-rich">
                <span className="fin-empty-ico"><FileText size={20} /></span>
                <h4>مركز العقود جاهز</h4>
                <p>سجّل عقود العملاء أو الموردين لمتابعة السريان وإنشاء الأقساط تلقائياً في الإيرادات والمصروفات وتلقي تنبيهات قبل الاستحقاق.</p>
                <button type="button" className="btn btn-acao" onClick={() => setDrawer('contract')}>
                  <Plus size={14} /> تسجيل أول عقد
                </button>
              </div>
            ) : (
              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr>
                      <th>العقد</th>
                      <th>السريان</th>
                      <th className="r">متكرر</th>
                      <th className="r">الإجمالي</th>
                      <th className="r">مفتوح</th>
                      <th>الحالة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(ov?.contracts || []).map((c: any) => (
                      <tr
                        key={c.id}
                        className="trk-tbl-row"
                        onClick={() => {
                          setTargetContract(c);
                          setDrawer('contract_detail');
                        }}
                      >
                        <td>
                          <strong>{c.title}</strong>
                          <div className="trk-tbl-sub">
                            {c.kind === 'supplier' ? 'المورد' : 'العميل'}: {c.counterpartyName} · {c.installments}× ({c.periodicity})
                          </div>
                        </td>
                        <td className="mono">{fmtDate(c.start_date)} → {fmtDate(c.end_date)}</td>
                        <td className="r mono">{fmtMoney(c.recurringBrl)}</td>
                        <td className="r mono"><strong>{fmtMoney(c.totalBrl)}</strong></td>
                        <td className="r mono">{fmtMoney(c.openBrl)}</td>
                        <td>
                          <span className={`fin-status-dot tone-${c.expired || c.expiringSoon ? 'alerta' : c.status === 'active' ? 'ok' : 'muted'}`}>
                            {c.expired ? 'متأخر' : c.expiringSoon ? 'Renovar ≤30d' : c.status === 'active' ? 'Ativo' : c.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* ================================================================ */}
      {/* ABA 5: CONSUMO DE IA — 3 NÍVEIS + ESTADO VAZIO EXECUTIVO         */}
      {/* ================================================================ */}
      {sub === 'ia' && (
        <>
          <div className="fin-ai-topbar">
            <div>
              <h3>مراقبة الذكاء الاصطناعي وتكاليفه</h3>
              <p>مراقبة مركزية للوكلاء والاستعلام والمستندات والأتمتة — دون تخزين الطلبات الخاصة.</p>
            </div>
            <div className="trk-inline-actions">
              <button type="button" className="btn" onClick={() => setDrawer('budget')}>
                <ShieldAlert size={14} /> الميزانيات ({(ov?.budgets || []).length})
              </button>
              <button type="button" className="btn" onClick={() => setDrawer('prices')}>
                <SlidersHorizontal size={14} /> جدول الأسعار ({aiPrices.length})
              </button>
            </div>
          </div>

          {/* ESTADO SEM CONSUMO — Executivo, limpo e útil (sem tabela técnica gigante!) */}
          {(ai.summary.totalCalls || 0) === 0 ? (
            <div className="fin-main-grid">
              <section className="trk-panel fin-ai-empty-hero">
                <span className="fin-empty-ico"><Cpu size={22} /></span>
                <h3>قياس الذكاء الاصطناعي مفعّل وينتظر أول تنفيذ</h3>
                <p>
                  تُقاس هنا تلقائياً كل نداءات LLM التي يجريها وكلاء WhatsApp والاستعلام والعروض وإنشاء مستندات A4 — بما فيها رموز الإدخال والإخراج والتخزين المؤقت والإعادة والتكلفة التقديرية.
                </p>

                <div className="fin-ai-checklist">
                  <div className="fin-ai-check-item">
                    <strong>المزود المضبوط</strong>
                    <span>
                      {hasAiKey
                        ? `${PROVIDER_NAMES[aiCfg.provider] || aiCfg.provider} · modelo ${aiCfg.model || 'افتراضي'}`
                        : 'لا مفتاح BYOK متصل الآن (الوضع المحلي مفعّل)'}
                    </span>
                  </div>
                  <div className="fin-ai-check-item">
                    <strong>ما يُتتبع تلقائياً</strong>
                    <span>وكلاء الدعم · الاستعلام والتحليل · العروض والعقود A4 · التصنيف التشغيلي</span>
                  </div>
                  <div className="fin-ai-check-item">
                    <strong>التسعير والخصوصية</strong>
                    <span>{aiPrices.length} أسعار جاهزة بإصدارات (OpenAI وAnthropic وGemini وGrok وOllama) · لا تُسجّل المفاتيح والرسائل الخاصة في السجل المالي.</span>
                  </div>
                </div>

                <div className="trk-inline-actions">
                  {openConnections && (
                    <button type="button" className="btn btn-acao" onClick={openConnections}>
                      <Settings2 size={14} /> {hasAiKey ? 'مراجعة المزود في التوصيلات' : 'ربط مزود ذكاء اصطناعي في التوصيلات'}
                    </button>
                  )}
                  <button type="button" className="btn" onClick={() => setDrawer('budget')}>
                    <Plus size={14} /> تحديد ميزانية شهرية للذكاء الاصطناعي
                  </button>
                </div>
              </section>

              <section className="trk-panel">
                <div className="trk-panel-head">
                  <div>
                    <h3>الميزانيات والحدود</h3>
                    <p>تنبيهات عند 50% و80% و100% مع إمكانية الحظر</p>
                  </div>
                </div>
                {(ov?.budgets || []).length === 0 ? (
                  <p className="cli-d-muted">لم تُحدد ميزانية بعد. يمكنك إنشاء سقف عام للذكاء الاصطناعي أو لكل وكيل أو للاستعلام.</p>
                ) : (
                  <div className="trk-flat-list">
                    {(ov?.budgets || []).map((b: any) => (
                      <div key={b.id} className="trk-flat-item">
                        <div className="trk-flat-main">
                          <strong>{b.scope_label}</strong>
                          <span className="mono">{fmtMoney(b.spentBrl)} / {fmtMoney(b.limitBrl)} · {b.enforceBlock ? 'Bloqueio ativo' : 'Alerta'}</span>
                        </div>
                        <button
                          type="button"
                          className="trk-icon-btn danger"
                          aria-label={`إزالة الميزانية ${b.scope_label}`}
                          onClick={async () => {
                            await fetch(`/api/finance/v3/ai/budgets/${b.id}`, { method: 'DELETE' });
                            await loadAll(true);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : (
            /* ESTADO COM CONSUMO — 3 NÍVEIS CLAROS */
            <>
              {/* Nível 1: Visão Executiva */}
              <div className="bento-grid-4">
                <article className="bento-card trk-kpi trk-kpi-ink">
                  <div className="bento-head">
                    <div>
                      <div className="bento-title">التكلفة الكلية للذكاء الاصطناعي ({days}d)</div>
                      <div className="bento-sub">اليوم: {fmtMoney(ai.summary.dailyCostBrl || 0, 4)}</div>
                    </div>
                    {cmp.deltasPct?.aiCost != null && (
                      <span className="fin-delta-dark mono">{cmp.deltasPct.aiCost >= 0 ? '+' : ''}{cmp.deltasPct.aiCost}%</span>
                    )}
                  </div>
                  <div className="bento-big mono">{ai.summary.totalCostBrl != null ? fmtMoney(ai.summary.totalCostBrl, 4) : 'غير متاح'}</div>
                  <div className="trk-roas">
                    <span>متوسط التكلفة للنداء</span>
                    <strong className="mono">{ai.summary.avgCostPerCallBrl != null ? fmtMoney(ai.summary.avgCostPerCallBrl, 5) : '—'}</strong>
                  </div>
                </article>

                <article className="bento-card trk-kpi">
                  <div className="bento-head">
                    <div>
                      <div className="bento-title">الرموز المستهلكة</div>
                      <div className="bento-sub">المقروء من الذاكرة: {(ai.summary.cacheReadTokens || 0).toLocaleString('ar')}</div>
                    </div>
                    <span className="trk-kpi-ico"><Layers size={15} /></span>
                  </div>
                  <div className="bento-big mono">{(ai.summary.totalTokens || 0).toLocaleString('ar')}</div>
                  <div className="bento-meta-row">
                    <span className="bento-meta-k">الإدخال / الإخراج</span>
                    <span className="bento-meta-v mono">{(ai.summary.inputTokens || 0).toLocaleString('ar')} / {(ai.summary.outputTokens || 0).toLocaleString('ar')}</span>
                  </div>
                </article>

                <article className="bento-card trk-kpi">
                  <div className="bento-head">
                    <div>
                      <div className="bento-title">التنفيذات</div>
                      <div className="bento-sub">الموقع: {ai.summary.localInfraCalls || 0} · بدون تسعير: {ai.summary.unavailableCount || 0}</div>
                    </div>
                    <span className="trk-kpi-ico"><Cpu size={15} /></span>
                  </div>
                  <div className="bento-big mono">{(ai.summary.totalCalls || 0).toLocaleString('ar')}</div>
                  <div className="bento-meta-row">
                    <span className="bento-meta-k">الأخطاء / الإعادة</span>
                    <span className="bento-meta-v mono">{ai.summary.errorCalls || 0} / {ai.summary.totalRetries || 0}</span>
                  </div>
                </article>

                <article className="bento-card trk-kpi">
                  <div className="bento-head">
                    <div>
                      <div className="bento-title">الميزانية والتقدير</div>
                      <div className="bento-sub">{(ov?.budgets || []).length} حد نشط</div>
                    </div>
                    <span className="trk-kpi-ico"><ShieldAlert size={15} /></span>
                  </div>
                  <div className="bento-big mono">
                    {(ov?.budgets || [])[0] ? `${(ov.budgets[0].pct ?? 0)}%` : fmtMoney(ai.summary.estimatedCostBrl || 0, 4)}
                  </div>
                  <div className="bento-meta-row">
                    <span className="bento-meta-k">المزود مؤكد</span>
                    <span className="bento-meta-v mono">{fmtMoney(ai.summary.confirmedCostBrl || 0, 4)}</span>
                  </div>
                </article>
              </div>

              {/* Nível 2: Investigação do Consumo */}
              <div className="fin-main-grid">
                <section className="trk-panel">
                  <div className="trk-panel-head trk-jr-toolbar">
                    <div className="cli-chips">
                      {(
                        [
                          ['agents', 'Agentes'],
                          ['models', 'قوالب'],
                          ['providers', 'Provedores'],
                          ['modules', 'الوحدات'],
                          ['consult', 'Consulta'],
                          ['projects', 'Projetos'],
                          ['clients', 'العملاء'],
                        ] as [typeof aiInvestigateTab, string][]
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          className={`cli-chip ${aiInvestigateTab === k ? 'on' : ''}`}
                          onClick={() => {
                            setAiInvestigateTab(k);
                            setAiDrillKey(null);
                          }}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="btn btn-quieto" onClick={() => openConsult('لماذا إنفاقي على الذكاء الاصطناعي بهذا المستوى؟ أشر إلى أكبر المتسببين حسب الوكيل والنموذج والسياق.')}>
                      <Bot size={13} /> شرح الاستهلاك
                    </button>
                  </div>

                  {aiRankItems.length === 0 ? (
                    <p className="cli-d-muted">لا استهلاك مسجّل في هذا البعد خلال آخر {days} dias.</p>
                  ) : (
                    <HorizontalRankBars items={aiRankItems} onSelect={(k) => setAiDrillKey(aiDrillKey === k ? null : k)} />
                  )}
                </section>

                <section className="trk-panel">
                  <div className="trk-panel-head">
                    <div>
                      <h3>السياق والهدر</h3>
                      <p>تحليل تقديري محلي (غير رسمي من المزود).</p>
                    </div>
                  </div>
                  {(ai.contextBreakdown?.parts || []).length > 0 && (
                    <HorizontalRankBars
                      items={(ai.contextBreakdown.parts || []).slice(0, 6).map((p: any) => ({
                        key: p.part,
                        label: p.part,
                        value: p.tokens,
                        display: `${p.sharePct}% · ${p.tokens.toLocaleString('ar')} tok`,
                        tone: 'ink',
                      }))}
                    />
                  )}
                  {(ai.wasteFindings || []).length > 0 && (
                    <div className="trk-flat-list">
                      {(ai.wasteFindings || []).map((w: any) => (
                        <div key={w.id} className="trk-flat-leak">
                          <strong><AlertTriangle size={14} /> {w.title}</strong>
                          <p>{w.evidence}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Nível 3: Detalhamento até a chamada individual */}
              <section className="trk-panel">
                <div className="trk-panel-head">
                  <div>
                    <h3>
                      النداءات الفردية ({aiCallsFiltered.length})
                      {aiDrillKey ? ` · filtro: ${aiDrillKey}` : ''}
                    </h3>
                    <p>انقر على أي تنفيذ لعرض تفصيل الرموز وزمن الاستجابة والإعادة والسياق.</p>
                  </div>
                  {aiDrillKey && (
                    <button type="button" className="btn btn-quieto" onClick={() => setAiDrillKey(null)}>
                      مسح التصفية
                    </button>
                  )}
                </div>
                <div className="trk-table-wrap">
                  <table className="trk-tbl">
                    <thead>
                      <tr><th>التاريخ</th><th>الوحدة</th><th>النموذج</th><th>الوكيل / جهة الاتصال</th><th className="r">الرموز</th><th className="r">التكلفة</th><th>الحالة</th></tr>
                    </thead>
                    <tbody>
                      {aiCallsFiltered.slice(0, 25).map((c: any) => (
                        <tr
                          key={c.id}
                          className="trk-tbl-row"
                          onClick={() => {
                            setSelectedAiCall(c);
                            setDrawer('ai_call_detail');
                          }}
                        >
                          <td className="mono">{fmtDate(c.createdAt)}</td>
                          <td><strong>{c.module}</strong> · {c.feature}</td>
                          <td className="mono">{c.provider}/{c.usedModel}</td>
                          <td>{c.agentName || c.contactName || '—'}</td>
                          <td className="r mono">{(c.inputTokens + c.outputTokens).toLocaleString('ar')}</td>
                          <td className="r mono">{c.costBrl != null ? fmtMoney(c.costBrl, 4) : c.billingMode === 'local_infra' ? 'Infra local' : 'غير متاح'}</td>
                          <td><span className={`fin-status-dot tone-${c.status === 'ok' ? 'ok' : 'alerta'}`}>{c.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}

      {/* ================================================================ */}
      {/* ABA 6: RENTABILIDADE — CLIENTES, AGENTES, CAMPANHAS & PROJETOS   */}
      {/* ================================================================ */}
      {sub === 'rentabilidade' && (
        <section className="trk-panel">
          <div className="trk-panel-head trk-jr-toolbar">
            <div className="cli-chips">
              {(
                [
                  ['clients', `العملاء (${(prof?.clients || []).length})`],
                  ['agents', `Agentes (${(prof?.agents || []).length})`],
                  ['campaigns', `Campanhas (${(prof?.campaigns || []).length})`],
                  ['projects', `Projetos (${projectsList.length})`],
                ] as [typeof profTab, string][]
              ).map(([k, lbl]) => (
                <button key={k} type="button" className={`cli-chip ${profTab === k ? 'on' : ''}`} onClick={() => setProfTab(k)}>
                  {lbl}
                </button>
              ))}
            </div>
            <div className="trk-inline-actions">
              {profTab === 'projects' && (
                <button type="button" className="btn btn-acao" onClick={() => setDrawer('project')}>
                  <Plus size={14} /> مشروع جديد
                </button>
              )}
              <button
                type="button"
                className="btn btn-quieto"
                onClick={() => {
                  const ptLabel = { clients: 'clientes', agents: 'agentes', campaigns: 'campanhas', projects: 'projetos' }[profTab];
                  openConsult(`حلّل الربحية في ${ptLabel} في آخر ${days} يوماً وأبرز الهوامش المنخفضة أو التكاليف غير المتناسبة.`);
                }}
              >
                <Bot size={13} /> تحليل {({ clients: 'clientes', agents: 'agentes', campaigns: 'campanhas', projects: 'projetos' } as Record<string, string>)[profTab]}
              </button>
            </div>
          </div>

          {profTab === 'clients' && (
            !(prof?.clients || []).length ? (
              <p className="cli-d-muted">لا عملاء لديهم إيراد أو استهلاك ذكاء اصطناعي في الفترة.</p>
            ) : (
              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr><th>العميل</th><th>المصدر</th><th className="r">الإيرادات</th><th className="r">مُستلم</th><th className="r">التكاليف + الذكاء الاصطناعي</th><th className="r">المساهمة</th><th className="r">الهامش</th></tr>
                  </thead>
                  <tbody>
                    {(prof?.clients || []).map((c: any) => (
                      <tr key={c.contactId} className="trk-tbl-row" onClick={() => { setSelectedProfEntity({ kind: 'client', item: c }); setDrawer('prof_detail'); }}>
                        <td><strong>{c.name}</strong></td>
                        <td className="trk-tbl-sub">
                          {c.originSource ? `${String(c.originSource).charAt(0).toUpperCase()}${String(c.originSource).slice(1)}` : 'بدون مصدر'}
                        </td>
                        <td className="r mono">{fmtMoney(c.revenueBrl)}</td>
                        <td className="r mono">{fmtMoney(c.receivedBrl)}</td>
                        <td className="r mono">{fmtMoney(c.totalCostBrl)}</td>
                        <td className="r mono"><strong>{fmtMoney(c.netContributionBrl)}</strong></td>
                        <td className="r mono">{c.marginPct != null ? `${c.marginPct}%` : 'غير متاح'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {profTab === 'agents' && (
            <div className="trk-table-wrap">
              <table className="trk-tbl">
                <thead>
                  <tr><th>الوكيل</th><th className="r">المحادثات</th><th className="r">المؤهلون</th><th className="r">نداءات الذكاء الاصطناعي</th><th className="r">تكلفة الذكاء الاصطناعي</th><th className="r">الإيراد المرتبط</th></tr>
                </thead>
                <tbody>
                  {(prof?.agents || []).map((a: any) => (
                    <tr key={a.agentId} className="trk-tbl-row" onClick={() => { setSelectedProfEntity({ kind: 'agent', item: a }); setDrawer('prof_detail'); }}>
                      <td><strong>{a.agentName}</strong><div className="trk-tbl-sub">{a.role || 'الوكيل'}</div></td>
                      <td className="r mono">{a.attendances}</td>
                      <td className="r mono">{a.qualifiedLeads}</td>
                      <td className="r mono">{a.calls}</td>
                      <td className="r mono">{fmtMoney(a.costBrl, 4)}</td>
                      <td className="r mono"><strong>{fmtMoney(a.associatedRevenueBrl)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {profTab === 'campaigns' && (
            !(prof?.campaigns || []).length ? (
              <div className="fin-empty-rich">
                <h4>لا توجد حملات مسجّلة في التتبع</h4>
                <p>عند إنشاء حملة أو استيراد تقرير CSV/XLSX/PDF في التتبع، يظهر هنا تقاطع الإعلانات والذكاء الاصطناعي مع الإيرادات، ويفصل ROAS عن الهامش الفعلي.</p>
              </div>
            ) : (
              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr><th>حملة</th><th className="r">الإعلانات</th><th className="r">الذكاء الاصطناعي</th><th className="r">الإيراد المنسوب</th><th className="r">ROAS</th><th className="r">هامش المساهمة</th></tr>
                  </thead>
                  <tbody>
                    {(prof?.campaigns || []).map((c: any) => (
                      <tr key={c.campaignId} className="trk-tbl-row" onClick={() => { setSelectedProfEntity({ kind: 'campaign', item: c }); setDrawer('prof_detail'); }}>
                        <td><strong>{c.name}</strong><div className="trk-tbl-sub">{c.provider} · {c.leads} عملاء محتملون · {c.sales} مبيعات</div></td>
                        <td className="r mono">{fmtMoney(c.mediaSpendBrl)}</td>
                        <td className="r mono">{fmtMoney(c.aiCostBrl, 4)}</td>
                        <td className="r mono">{fmtMoney(c.attributedRevenueBrl)}</td>
                        <td className="r mono">{c.roas != null ? `${c.roas}x` : '—'}</td>
                        <td className="r mono"><strong>{fmtMoney(c.contributionMarginBrl)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {profTab === 'projects' && (
            !projectsList.length ? (
              <div className="fin-empty-rich">
                <h4>لا يوجد مشروع أو مركز تكلفة</h4>
                <p>اجمع الإيرادات والمصروفات المباشرة واستهلاك الذكاء الاصطناعي والتوزيعات لمتابعة هامش كل مشروع.</p>
                <button type="button" className="btn btn-acao" onClick={() => setDrawer('project')}>
                  <Plus size={14} /> مشروع جديد
                </button>
              </div>
            ) : (
              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr><th>المشروع</th><th className="r">الإيرادات</th><th className="r">المصروفات المباشرة</th><th className="r">الذكاء الاصطناعي</th><th className="r">التوزيع</th><th className="r">النتيجة</th><th className="r">الهامش</th></tr>
                  </thead>
                  <tbody>
                    {projectsList.map((p: any) => (
                      <tr key={p.id} className="trk-tbl-row" onClick={() => { setSelectedProfEntity({ kind: 'project', item: p }); setDrawer('prof_detail'); }}>
                        <td><strong>{p.name}</strong><div className="trk-tbl-sub">{p.contactName || p.allocation_rule}</div></td>
                        <td className="r mono">{fmtMoney(p.revenueBrl)}</td>
                        <td className="r mono">{fmtMoney(p.directExpensesBrl)}</td>
                        <td className="r mono">{fmtMoney(p.aiCostBrl, 4)}</td>
                        <td className="r mono">{fmtMoney(p.sharedAllocatedBrl)}</td>
                        <td className="r mono"><strong>{fmtMoney(p.profitBrl)}</strong></td>
                        <td className="r mono">{p.marginPct != null ? `${p.marginPct}%` : 'غير متاح'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>
      )}

      {/* ================================================================ */}
      {/* ABA 7: FECHAMENTO — PRÉVIA EXECUTIVA DE RELATÓRIO + AUDITORIA    */}
      {/* ================================================================ */}
      {sub === 'fechamento' && (
        <div className="fin-main-grid">
          <section className="trk-panel fin-report-sheet">
            <div className="fin-report-head">
              <div>
                <span className="proposal-kicker">مراجعة الإقفال · آخر {days} أيام</span>
                <h3>التقرير المالي الإداري</h3>
                <p>صدر في {fmtDate(ov?.asOf)} · {bootstrapData?.workspaceProfile?.businessName || 'sud-ai'}</p>
              </div>
              <button type="button" className="btn btn-acao" onClick={openExecutiveReport}>
                <Printer size={14} /> تصدير PDF A4
              </button>
            </div>

            <div className="fin-strip-4">
              <div className="fin-strip-cell">
                <span>المحصّل (الصندوق)</span>
                <strong className="mono">{fmtMoney(s.receivedBrl ?? 0)}</strong>
              </div>
              <div className="fin-strip-cell">
                <span>المدفوع (الصندوق)</span>
                <strong className="mono">{fmtMoney(s.paidExpensesBrl ?? 0)}</strong>
              </div>
              <div className="fin-strip-cell">
                <span>Resultado gerencial</span>
                <strong className="mono">{fmtMoney(s.operatingResultBrl ?? 0)}</strong>
              </div>
              <div className="fin-strip-cell">
                <span>المتأخرات (للتحصيل)</span>
                <strong className="mono">{fmtMoney(s.arOpenBrl ?? 0)}</strong>
              </div>
            </div>

            <div className="cli360-split-2">
              <div>
                <h4 className="fin-subhead">القائمة الإدارية</h4>
                <ul className="trk-cov-list">
                  <li><span>الإيرادات الإجمالية</span><strong className="mono">{fmtMoney(dre.grossRevenueBrl ?? 0)}</strong></li>
                  <li><span>الخصومات / المردودات</span><strong className="mono">− {fmtMoney(dre.deductionsBrl ?? 0)}</strong></li>
                  <li><span>التكاليف المباشرة + الذكاء الاصطناعي</span><strong className="mono">− {fmtMoney(dre.directCostsBrl ?? 0)}</strong></li>
                  <li><span>المصروفات التشغيلية</span><strong className="mono">− {fmtMoney(dre.operatingExpensesBrl ?? 0)}</strong></li>
                  <li><span>النتيجة الإدارية الصافية</span><strong className="mono">{fmtMoney(dre.netResultBrl ?? 0)}</strong></li>
                </ul>
              </div>
              <div>
                <h4 className="fin-subhead">متأخرات للمراجعة قبل الإقفال</h4>
                <ul className="trk-cov-list">
                  <li><span>مستحقات مفتوحة للتحصيل</span><strong className="mono">{s.arOpenCount || 0} ({fmtMoney(s.arOpenBrl ?? 0)})</strong></li>
                  <li><span>مستحقات مفتوحة للدفع</span><strong className="mono">{s.apOpenCount || 0} ({fmtMoney(s.apOpenBrl ?? 0)})</strong></li>
                  <li><span>عقود تنتهي (≤ 30 يوماً)</span><strong className="mono">{expiringContracts.length}</strong></li>
                  <li><span>تكلفة الذكاء الاصطناعي المحتسبة</span><strong className="mono">{s.aiCostBrl != null ? fmtMoney(s.aiCostBrl, 4) : 'بدون استهلاك'}</strong></li>
                  <li><span>عناصر مخزون منخفض</span><strong className="mono">{lowStock.length}</strong></li>
                </ul>
              </div>
            </div>

            <form
              className="cli360-task-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!closePhone.trim()) return;
                const r = await fetch('/api/daily-close/send', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ phone: closePhone }),
                });
                const out = await r.json();
                toast(out.ok ? (out.sentViaWhatsApp ? 'أُرسل الإقفال في WhatsApp!' : 'Resumo preparado (WhatsApp desconectado).') : out.error || 'Erro ao enviar.');
              }}
            >
              <input className="input mono" value={closePhone} onChange={(e) => setClosePhone(e.target.value)} placeholder="إرسال الملخص في WhatsApp (مثال: 249912345678)" />
              <button type="submit" className="btn"><Send size={14} /> إرسال الملخص</button>
            </form>
          </section>

          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>التدقيق المالي</h3>
                <p>التغييرات المسجّلة ({auditLogs.length})</p>
              </div>
            </div>
            <div className="trk-flat-list">
              {auditLogs.length === 0 ? (
                <p className="cli-d-muted">لا تغييرات مدققة بعد.</p>
              ) : (
                auditLogs.slice(0, 14).map((l: any) => (
                  <div key={l.id} className="trk-flat-item">
                    <div className="trk-flat-main">
                      <strong>{l.entity_type} · {l.action}</strong>
                      <span className="mono">{l.actor} · {fmtDate(l.created_at)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================ */}
      {/* DRAWERS CONTEXTUAIS (FORMULÁRIOS E DETALHES RECOLHIDOS)          */}
      {/* ================================================================ */}
      {drawer && (
        <div className="proposal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setDrawer(null)}>
          <div className="proposal-drawer">
            <div className="proposal-drawer-head">
              <div>
                <p className="proposal-kicker">FINANCEIRO</p>
                <h3>
                  {drawer === 'entry' && 'قيد مالي جديد'}
                  {drawer === 'entry_detail' && (targetEntry?.title || 'تفاصيل القيد')}
                  {drawer === 'transfer' && 'تحويل بين الحسابات'}
                  {drawer === 'import' && 'Importar extrato (CSV, XLSX, OFX)'}
                  {drawer === 'contract' && 'عقد جديد'}
                  {drawer === 'contract_detail' && (targetContract?.title || 'تفاصيل العقد')}
                  {drawer === 'project' && 'Novo projeto / centro de custo'}
                  {drawer === 'budget' && 'الميزانيات والحدود'}
                  {drawer === 'prices' && 'جدول أسعار الذكاء الاصطناعي المُصدّر'}
                  {drawer === 'price_add' && 'تحديث تسعيرة الذكاء الاصطناعي'}
                  {drawer === 'ai_call_detail' && 'تفصيل نداء الذكاء الاصطناعي'}
                  {drawer === 'prof_detail' && 'تحليل الربحية'}
                  {drawer === 'pix_config' && 'Chave Pix Real (EMVCo)'}
                  {drawer === 'pix_charge' && 'فاتورة Pix EMVCo جديدة'}
                  {drawer === 'supplier' && 'مورد جديد'}
                  {drawer === 'pay_entry' && 'Registrar pagamento'}
                  {drawer === 'refund_entry' && 'Registrar estorno'}
                </h3>
              </div>
              <button type="button" aria-label="إغلاق" onClick={() => setDrawer(null)}>
                <X size={20} />
              </button>
            </div>

            {/* Novo Lançamento — Progressivo (Simples primeiro, Avançado expansível!) */}
            {drawer === 'entry' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch('/api/finance/v3/entries', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      ...entryForm,
                      amount: Number(entryForm.amount),
                      installments: Number(entryForm.installments || 1),
                      recurrence_count: Number(entryForm.recurrence_count || 3),
                      project_id: entryForm.project_id || null,
                    }),
                  });
                  const out = await r.json();
                  if (!r.ok || !out.ok) return toast(out.error || 'خطأ في التسجيل.');
                  toast(`Salvo: ${out.entries.length} قيد.`);
                  setDrawer(null);
                  setEntryForm({ ...entryForm, title: '', amount: '' });
                  await loadAll(true);
                }}
              >
                <div className="sys-form-grid">
                  <label>
                    النوع
                    <select value={entryForm.entry_type} onChange={(e) => setEntryForm({ ...entryForm, entry_type: e.target.value })}>
                      <option value="expense">مصروف (للدفع)</option>
                      <option value="income">إيراد (للتحصيل)</option>
                    </select>
                  </label>
                  <label>
                    الحالة
                    <select value={entryForm.status} onChange={(e) => setEntryForm({ ...entryForm, status: e.target.value })}>
                      <option value="pending">مفتوح</option>
                      <option value="paid">مسوّى بالفعل</option>
                      <option value="planned">متوقع</option>
                    </select>
                  </label>
                </div>
                <label>
                  الوصف
                  <input required value={entryForm.title} onChange={(e) => setEntryForm({ ...entryForm, title: e.target.value })} placeholder="مثال: خادم VPS، OpenAI API، اشتراك شهري" />
                </label>
                <div className="sys-form-grid">
                  <label>
                    Valor (ج.س)
                    <input required type="number" min="0.01" step="0.01" className="mono" value={entryForm.amount} onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })} />
                  </label>
                  <label>
                    الاستحقاق
                    <input required type="date" className="mono" value={entryForm.due_date} onChange={(e) => setEntryForm({ ...entryForm, due_date: e.target.value })} />
                  </label>
                </div>

                <button type="button" className="btn btn-quieto" onClick={() => setShowAdvancedEntry((v) => !v)}>
                  {showAdvancedEntry ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  {showAdvancedEntry ? 'إخفاء الخيارات المتقدمة' : 'خيارات متقدمة (الفئة، الحساب، الأقساط، التكرار)'}
                </button>

                {showAdvancedEntry && (
                  <>
                    <div className="sys-form-grid">
                      <label>
                        الفئة
                        <select value={entryForm.category_name} onChange={(e) => setEntryForm({ ...entryForm, category_name: e.target.value })}>
                          {(ov?.categories || []).map((c: any) => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                      </label>
                      <label>
                        الحساب
                        <select value={entryForm.account_id} onChange={(e) => setEntryForm({ ...entryForm, account_id: e.target.value })}>
                          {accountsList.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
                        </select>
                      </label>
                    </div>
                    <div className="sys-form-grid">
                      <label>
                        الأقساط
                        <input type="number" min="1" max="48" className="mono" value={entryForm.installments} onChange={(e) => setEntryForm({ ...entryForm, installments: e.target.value })} />
                      </label>
                      <label>
                        التكرار
                        <select value={entryForm.recurrence_rule} onChange={(e) => setEntryForm({ ...entryForm, recurrence_rule: e.target.value })}>
                          <option value="none">دفعة واحدة / أقساط</option>
                          <option value="monthly">شهري</option>
                          <option value="weekly">أسبوعي</option>
                          <option value="quarterly">ربع سنوي</option>
                          <option value="yearly">سنوي</option>
                        </select>
                      </label>
                    </div>
                    {projectsList.length > 0 && (
                      <label>
                        المشروع / مركز التكلفة
                        <select value={entryForm.project_id} onChange={(e) => setEntryForm({ ...entryForm, project_id: e.target.value })}>
                          <option value="">بدون ربط</option>
                          {projectsList.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      </label>
                    )}
                    <label className="trk-check-row">
                      <input type="checkbox" checked={entryForm.is_shared} onChange={(e) => setEntryForm({ ...entryForm, is_shared: e.target.checked })} /> مصروف مشترك (قابل للتوزيع)
                    </label>
                  </>
                )}

                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">حفظ القيد</button>
                </div>
              </form>
            )}

            {/* Drawer de Detalhes do Lançamento */}
            {drawer === 'entry_detail' && targetEntry && (
              <div className="proposal-fields">
                <ul className="trk-cov-list">
                  <li><span>النوع</span><strong>{targetEntry.entry_type === 'income' ? 'الإيرادات' : targetEntry.entry_type === 'expense' ? 'Despesa' : 'تحويل'}</strong></li>
                  <li><span>المصدر</span><strong>{ORIGIN_LABELS[targetEntry.origin_type] || targetEntry.origin_type}</strong></li>
                  <li><span>الفئة</span><strong>{targetEntry.category_name}</strong></li>
                  <li><span>الاستحقاق / تاريخ السداد</span><strong className="mono">{fmtDate(targetEntry.competence_date)} · {fmtDate(targetEntry.due_date)}</strong></li>
                  <li><span>المبلغ الإجمالي</span><strong className="mono">{fmtMoney(targetEntry.amountBrl)}</strong></li>
                  <li><span>مسوّى</span><strong className="mono">{fmtMoney(targetEntry.paidBrl)}</strong></li>
                  <li><span>مفتوح</span><strong className="mono">{fmtMoney(targetEntry.openBrl)}</strong></li>
                  {targetEntry.refundedBrl > 0 && <li><span>مسترد</span><strong className="mono">{fmtMoney(targetEntry.refundedBrl)}</strong></li>}
                </ul>
                <div className="proposal-drawer-actions">
                  {['pending', 'partial', 'overdue', 'planned'].includes(targetEntry.status) && ['income', 'expense'].includes(targetEntry.entry_type) && (
                    <button
                      type="button"
                      className="btn btn-acao"
                      onClick={() => {
                        setPayAmount(String(targetEntry.openBrl || targetEntry.amountBrl || ''));
                        setPayNote('');
                        setDrawer('pay_entry');
                      }}
                    >
                      {targetEntry.entry_type === 'income' ? 'Registrar recebimento' : 'Registrar pagamento'}
                    </button>
                  )}
                  {Number(targetEntry.paid_cents) > Number(targetEntry.refunded_cents) && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setPayAmount(String(((targetEntry.paid_cents - targetEntry.refunded_cents) / 100).toFixed(2)));
                        setPayNote('');
                        setDrawer('refund_entry');
                      }}
                    >
                      رد
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-quieto"
                    onClick={async () => {
                      await fetch(`/api/finance/v3/entries/${targetEntry.id}`, { method: 'DELETE' });
                      toast('تم إلغاء القيد.');
                      setDrawer(null);
                      await loadAll(true);
                    }}
                  >
                    إلغاء المستحق
                  </button>
                </div>
              </div>
            )}

            {/* Drawer de Importação CSV/XLSX/OFX */}
            {drawer === 'import' && (
              <div className="proposal-fields">
                <label className="trk-upload-box">
                  <span className="trk-upload-ico"><Upload size={18} /></span>
                  <strong>{impFile ? impFile.filename : 'اختيار كشف حساب (.csv أو .xlsx أو .ofx)'}</strong>
                  <span>إزالة التكرار تلقائياً وتقديم اقتراحات المطابقة.</span>
                  <input type="file" accept=".csv,.xlsx,.ofx,.txt" disabled={impBusy} style={{ display: 'none' }} onChange={(e) => handleImportFile(e.target.files?.[0] || null)} />
                </label>

                {impPreview && (
                  <div className="trk-preview-box">
                    <p className="trk-subcopy">
                      الصالحة: <b>{impPreview.stats.validRows}</b> · المكررة: <b>{impPreview.stats.duplicateRows}</b> · الإدخالات: <b className="mono">{fmtMoney(impPreview.stats.totalIncomeBrl)}</b> · المصروفات: <b className="mono">{fmtMoney(impPreview.stats.totalExpenseBrl)}</b>
                    </p>
                    <div className="trk-table-wrap">
                      <table className="trk-tbl">
                        <thead><tr><th>التاريخ</th><th>الوصف</th><th className="r">المبلغ</th><th>الحالة</th></tr></thead>
                        <tbody>
                          {(impPreview.previewRows || []).slice(0, 8).map((r: any, idx: number) => (
                            <tr key={idx}>
                              <td className="mono">{fmtDate(r.date)}</td>
                              <td>{r.title}</td>
                              <td className="r mono">{fmtMoney(r.amount)}</td>
                              <td>{r.isDuplicate ? 'Duplicado' : r.reconciliationSuggestion?.status === 'ambiguous' ? 'غامض' : 'جديد'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="proposal-drawer-actions">
                      <button type="button" className="btn" onClick={() => { setImpFile(null); setImpPreview(null); }}>مسح</button>
                      <button type="button" className="btn btn-acao" disabled={impBusy || !impPreview.stats.validRows || impPreview.alreadyImportedFile} onClick={commitImport}>
                        {impPreview.alreadyImportedFile ? 'ملف مستورد مسبقاً' : `Confirmar (${impPreview.stats.validRows})`}
                      </button>
                    </div>
                  </div>
                )}

                {(ov?.imports || []).length > 0 && (
                  <div className="trk-flat-list">
                    <h4 className="fin-subhead">سجل الاستيراد</h4>
                    {(ov?.imports || []).slice(0, 6).map((imp: any) => (
                      <div key={imp.id} className="trk-flat-item">
                        <div className="trk-flat-main">
                          <strong>{imp.filename}</strong>
                          <span>{imp.valid_rows} مستورد · {imp.status}</span>
                        </div>
                        {imp.status === 'committed' && (
                          <button
                            type="button"
                            className="btn"
                            onClick={async () => {
                              const r = await fetch(`/api/finance/v3/imports/${imp.id}/revert`, { method: 'POST' });
                              if (r.ok) {
                                toast('تم التراجع عن الاستيراد.');
                                await loadAll(true);
                              }
                            }}
                          >
                            <RotateCcw size={13} /> تراجع
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Drawer de Transferência */}
            {drawer === 'transfer' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch('/api/finance/v3/transfers', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...transferForm, amount: Number(transferForm.amount) }),
                  });
                  const out = await r.json();
                  if (!r.ok || !out.ok) return toast(out.error || 'Erro ao transferir.');
                  toast('تم تسجيل التحويل.');
                  setDrawer(null);
                  setTransferForm({ ...transferForm, amount: '', note: '' });
                  await loadAll(true);
                }}
              >
                <div className="sys-form-grid">
                  <label>المصدر<select value={transferForm.fromAccountId} onChange={(e) => setTransferForm({ ...transferForm, fromAccountId: e.target.value })}>{accountsList.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
                  <label>الجهة<select value={transferForm.toAccountId} onChange={(e) => setTransferForm({ ...transferForm, toAccountId: e.target.value })}>{accountsList.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
                </div>
                <label>Valor (ج.س)<input required type="number" min="0.01" step="0.01" className="mono" value={transferForm.amount} onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })} /></label>
                <label>ملاحظة<input value={transferForm.note} onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })} placeholder="اختياري" /></label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">تحويل</button>
                </div>
              </form>
            )}

            {/* Drawer de Novo Contrato */}
            {drawer === 'contract' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch('/api/finance/v3/contracts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      ...contractForm,
                      total: Number(contractForm.total),
                      installments: Number(contractForm.installments || 1),
                      due_day: Number(contractForm.due_day || 10),
                      contact_id: contractForm.contact_id || null,
                      supplier_id: contractForm.supplier_id || null,
                      project_id: contractForm.project_id || null,
                    }),
                  });
                  const out = await r.json();
                  if (!r.ok || !out.ok) return toast(out.error || 'Erro ao criar contrato.');
                  toast(`Contrato criado (${out.generatedEntries?.length || 0} parcelas).`);
                  setDrawer(null);
                  setContractForm({ ...contractForm, title: '', object: '', total: '' });
                  await loadAll(true);
                }}
              >
                <div className="sys-form-grid">
                  <label>النوع<select value={contractForm.kind} onChange={(e) => setContractForm({ ...contractForm, kind: e.target.value })}><option value="client">عميل (إيراد)</option><option value="supplier">مورد (مصروف)</option></select></label>
                  <label>الدورية<select value={contractForm.periodicity} onChange={(e) => setContractForm({ ...contractForm, periodicity: e.target.value })}><option value="monthly">شهري</option><option value="quarterly">ربع سنوي</option><option value="yearly">سنوي</option><option value="once">لمرة واحدة</option></select></label>
                </div>
                <label>العنوان<input required value={contractForm.title} onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })} placeholder="مثال: أتعاب شهرية · عيادة النور" /></label>
                <label>
                  {contractForm.kind === 'client' ? 'العميل' : 'المورد'}
                  {contractForm.kind === 'client' ? (
                    <select value={contractForm.contact_id} onChange={(e) => setContractForm({ ...contractForm, contact_id: e.target.value })}>
                      <option value="">اختر (اختياري)</option>
                      {contacts.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  ) : (
                    <select value={contractForm.supplier_id} onChange={(e) => setContractForm({ ...contractForm, supplier_id: e.target.value })}>
                      <option value="">اختر (اختياري)</option>
                      {suppliers.map((sup: any) => <option key={sup.id} value={sup.id}>{sup.name}</option>)}
                    </select>
                  )}
                </label>
                <div className="sys-form-grid">
                  <label>المبلغ الإجمالي (ج.س)<input required type="number" min="0.01" step="0.01" className="mono" value={contractForm.total} onChange={(e) => setContractForm({ ...contractForm, total: e.target.value })} /></label>
                  <label>الأقساط<input required type="number" min="1" max="60" className="mono" value={contractForm.installments} onChange={(e) => setContractForm({ ...contractForm, installments: e.target.value })} /></label>
                </div>
                <div className="sys-form-grid">
                  <label>البداية<input required type="date" className="mono" value={contractForm.start_date} onChange={(e) => setContractForm({ ...contractForm, start_date: e.target.value })} /></label>
                  <label>يوم الاستحقاق<input type="number" min="1" max="28" className="mono" value={contractForm.due_day} onChange={(e) => setContractForm({ ...contractForm, due_day: e.target.value })} /></label>
                </div>
                <label className="trk-check-row"><input type="checkbox" checked={contractForm.generate_entries} onChange={(e) => setContractForm({ ...contractForm, generate_entries: e.target.checked })} /> إنشاء المستحقات تلقائياً</label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">حفظ العقد</button>
                </div>
              </form>
            )}

            {/* Drawer de Detalhes do Contrato + Timeline das Parcelas */}
            {drawer === 'contract_detail' && targetContract && (
              <div className="proposal-fields">
                <ul className="trk-cov-list">
                  <li><span>الطرف الآخر</span><strong>{targetContract.counterpartyName}</strong></li>
                  <li><span>السريان</span><strong className="mono">{fmtDate(targetContract.start_date)} → {fmtDate(targetContract.end_date)}</strong></li>
                  <li><span>المبلغ الكلي / المتكرر</span><strong className="mono">{fmtMoney(targetContract.totalBrl)} · {fmtMoney(targetContract.recurringBrl)}</strong></li>
                  <li><span>مسوّى / مفتوح</span><strong className="mono">{fmtMoney(targetContract.paidBrl)} / {fmtMoney(targetContract.openBrl)}</strong></li>
                  <li><span>تجديد تلقائي</span><strong>{targetContract.auto_renew ? 'Sim' : 'Manual'}</strong></li>
                </ul>
                <h4 className="fin-subhead">الالتزامات المالية المرتبطة</h4>
                <div className="trk-flat-list">
                  {(ov?.entries || []).filter((e: any) => e.contract_id === targetContract.id).map((e: any) => (
                    <div key={e.id} className="trk-flat-item">
                      <div className="trk-flat-main">
                        <strong>{e.title}</strong>
                        <span className="mono">{fmtDate(e.due_date)} · {e.status}</span>
                      </div>
                      <strong className="mono">{fmtMoney(e.amountBrl)}</strong>
                    </div>
                  ))}
                </div>
                <div className="proposal-drawer-actions">
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setDrawer(null);
                      openConsult(`حلّل العقد "${targetContract.title}" (${targetContract.counterpartyName}): القيم والأقساط المفتوحة والتجديد.`);
                    }}
                  >
                    <Bot size={13} /> فحص العقد
                  </button>
                  <button type="button" className="btn btn-quieto" onClick={() => setDrawer(null)}>إغلاق</button>
                </div>
              </div>
            )}

            {/* Drawer de Novo Projeto */}
            {drawer === 'project' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch('/api/finance/v3/projects', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...projectForm, budget: Number(projectForm.budget || 0), contact_id: projectForm.contact_id || null }),
                  });
                  const out = await r.json();
                  if (!r.ok || !out.ok) return toast(out.error || 'Erro ao criar projeto.');
                  toast('تم إنشاء المشروع.');
                  setDrawer(null);
                  setProjectForm({ ...projectForm, name: '', budget: '', notes: '' });
                  await loadAll(true);
                }}
              >
                <label>الاسم<input required value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} placeholder="مثال: تنفيذ عيادة النور" /></label>
                <div className="sys-form-grid">
                  <label>النوع<select value={projectForm.kind} onChange={(e) => setProjectForm({ ...projectForm, kind: e.target.value })}><option value="project">المشروع</option><option value="cost_center">مركز التكلفة</option><option value="department">العملية</option></select></label>
                  <label>التوزيع<select value={projectForm.allocation_rule} onChange={(e) => setProjectForm({ ...projectForm, allocation_rule: e.target.value })}><option value="direct">المباشرة فقط</option><option value="equal">توزيع متساوٍ</option></select></label>
                </div>
                <label>الميزانية المتوقعة (ج.س)<input type="number" min="0" step="0.01" className="mono" value={projectForm.budget} onChange={(e) => setProjectForm({ ...projectForm, budget: e.target.value })} /></label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">حفظ المشروع</button>
                </div>
              </form>
            )}

            {/* Drawer de Orçamentos */}
            {drawer === 'budget' && (
              <div className="proposal-fields">
                <form
                  className="proposal-fields"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const r = await fetch('/api/finance/v3/ai/budgets', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ...budgetForm, limitBrl: Number(budgetForm.limitBrl) }),
                    });
                    if (r.ok) {
                      toast('تم حفظ الميزانية.');
                      await loadAll(true);
                    }
                  }}
                >
                  <label>الاسم<input required value={budgetForm.scope_label} onChange={(e) => setBudgetForm({ ...budgetForm, scope_label: e.target.value })} /></label>
                  <div className="sys-form-grid">
                    <label>
                      النطاق
                      <select value={budgetForm.scope_type} onChange={(e) => setBudgetForm({ ...budgetForm, scope_type: e.target.value })}>
                        <option value="ai">كل الذكاء الاصطناعي</option>
                        <option value="global">كل العمليات</option>
                        <option value="consult">Consulta</option>
                        <option value="agent">الوكيل</option>
                        <option value="provider">المزود</option>
                        <option value="model">النموذج</option>
                        <option value="project">المشروع</option>
                      </select>
                    </label>
                    <label>الفترة<select value={budgetForm.period} onChange={(e) => setBudgetForm({ ...budgetForm, period: e.target.value })}><option value="monthly">شهري</option><option value="weekly">أسبوعي</option><option value="daily">يومي</option></select></label>
                  </div>
                  <div className="sys-form-grid">
                    <label>المعرّف (* = الكل)<input className="mono" value={budgetForm.scope_id} onChange={(e) => setBudgetForm({ ...budgetForm, scope_id: e.target.value })} /></label>
                    <label>السقف (ج.س)<input required type="number" min="1" step="0.01" className="mono" value={budgetForm.limitBrl} onChange={(e) => setBudgetForm({ ...budgetForm, limitBrl: e.target.value })} /></label>
                  </div>
                  <label className="trk-check-row"><input type="checkbox" checked={budgetForm.enforce_block} onChange={(e) => setBudgetForm({ ...budgetForm, enforce_block: e.target.checked })} /> حظر نداءات الذكاء الاصطناعي الجديدة عند 100%</label>
                  <button type="submit" className="btn btn-acao">حفظ الميزانية</button>
                </form>

                {(ov?.budgets || []).length > 0 && (
                  <div className="trk-flat-list">
                    <h4 className="fin-subhead">نشطة</h4>
                    {(ov.budgets || []).map((b: any) => (
                      <div key={b.id} className="trk-flat-item">
                        <div className="trk-flat-main">
                          <strong>{b.scope_label}</strong>
                          <span className="mono">{fmtMoney(b.spentBrl)} / {fmtMoney(b.limitBrl)} ({b.pct ?? 0}%)</span>
                        </div>
                        <button
                          type="button"
                          className="trk-icon-btn danger"
                          aria-label={`Remover ${b.scope_label}`}
                          onClick={async () => {
                            await fetch(`/api/finance/v3/ai/budgets/${b.id}`, { method: 'DELETE' });
                            await loadAll(true);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Drawer secundário: Tabela de Preços Versionada de IA */}
            {drawer === 'prices' && (
              <div className="proposal-fields">
                <div className="trk-panel-head">
                  <p className="trk-subcopy">تُحفظ الإصدارات السابقة. النماذج المحلية (Ollama) تستخدم تكلفة بنية تحتية منفصلة.</p>
                  <button type="button" className="btn btn-acao" onClick={() => setDrawer('price_add')}><Plus size={13} /> تسعيرة جديدة</button>
                </div>
                <div className="trk-table-wrap">
                  <table className="trk-tbl">
                    <thead><tr><th>النموذج</th><th>الوضع</th><th className="r">إدخال / مليون</th><th className="r">إخراج / مليون</th><th>الإصدار</th></tr></thead>
                    <tbody>
                      {aiPrices.map((p: any) => (
                        <tr key={p.id}>
                          <td><strong>{p.provider}</strong>/<span className="mono">{p.model_pattern}</span></td>
                          <td className="trk-tbl-sub">{p.billing_mode}</td>
                          <td className="r mono">{p.input_per_1m != null ? `${p.currency} ${p.input_per_1m}` : '—'}</td>
                          <td className="r mono">{p.output_per_1m != null ? `${p.currency} ${p.output_per_1m}` : '—'}</td>
                          <td className="mono">{p.version}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {drawer === 'price_add' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch('/api/finance/v3/ai/prices', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(priceForm),
                  });
                  if (r.ok) {
                    toast('تم حفظ التسعيرة.');
                    setDrawer('prices');
                    await loadAll(true);
                  }
                }}
              >
                <div className="sys-form-grid">
                  <label>المزود<select value={priceForm.provider} onChange={(e) => setPriceForm({ ...priceForm, provider: e.target.value })}><option value="openai">OpenAI</option><option value="anthropic">Anthropic</option><option value="gemini">Gemini</option><option value="grok">Grok</option><option value="ollama">Ollama</option></select></label>
                  <label>النموذج<input required className="mono" value={priceForm.model_pattern} onChange={(e) => setPriceForm({ ...priceForm, model_pattern: e.target.value })} placeholder="gpt-4o-mini" /></label>
                </div>
                <div className="sys-form-grid">
                  <label>الإدخال / مليون<input type="number" step="0.0001" className="mono" value={priceForm.input_per_1m} onChange={(e) => setPriceForm({ ...priceForm, input_per_1m: e.target.value })} /></label>
                  <label>الإخراج / مليون<input type="number" step="0.0001" className="mono" value={priceForm.output_per_1m} onChange={(e) => setPriceForm({ ...priceForm, output_per_1m: e.target.value })} /></label>
                </div>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer('prices')}>رجوع</button>
                  <button type="submit" className="btn btn-acao">حفظ التسعيرة</button>
                </div>
              </form>
            )}

            {/* Drawer de Inspeção da Chamada Individual de IA */}
            {drawer === 'ai_call_detail' && selectedAiCall && (
              <div className="proposal-fields">
                <ul className="trk-cov-list">
                  <li><span>الوحدة / المورد</span><strong>{selectedAiCall.module} · {selectedAiCall.feature}</strong></li>
                  <li><span>المزود / النموذج</span><strong className="mono">{selectedAiCall.provider} / {selectedAiCall.usedModel}</strong></li>
                  <li><span>الرموز (الإدخال / الإخراج / الذاكرة)</span><strong className="mono">{selectedAiCall.inputTokens} / {selectedAiCall.outputTokens} / {selectedAiCall.cacheReadTokens}</strong></li>
                  <li><span>زمن الاستجابة / الإعادة</span><strong className="mono">{selectedAiCall.latencyMs} مللي ثانية · {selectedAiCall.retryCount} إعادة</strong></li>
                  <li><span>التكلفة ({selectedAiCall.costStatus})</span><strong className="mono">{selectedAiCall.costBrl != null ? fmtMoney(selectedAiCall.costBrl, 5) : 'غير متاح'}</strong></li>
                  <li><span>الجدول / سعر الصرف</span><strong className="mono">{selectedAiCall.priceVersion} · {selectedAiCall.fxRate ?? '—'}</strong></li>
                </ul>
              </div>
            )}

            {/* Drawer de Detalhe de Rentabilidade */}
            {drawer === 'prof_detail' && selectedProfEntity && (
              <div className="proposal-fields">
                <ul className="trk-cov-list">
                  {selectedProfEntity.kind === 'client' && (
                    <>
                      <li><span>العميل</span><strong>{selectedProfEntity.item.name}</strong></li>
                      <li><span>الإيراد / المحصّل</span><strong className="mono">{fmtMoney(selectedProfEntity.item.revenueBrl)} / {fmtMoney(selectedProfEntity.item.receivedBrl)}</strong></li>
                      <li><span>التكاليف المباشرة + الذكاء الاصطناعي</span><strong className="mono">{fmtMoney(selectedProfEntity.item.totalCostBrl)} ({selectedProfEntity.item.aiCalls} نداءات الذكاء الاصطناعي)</strong></li>
                      <li><span>الهامش</span><strong className="mono">{selectedProfEntity.item.marginPct != null ? `${selectedProfEntity.item.marginPct}%` : 'غير متاح'}</strong></li>
                    </>
                  )}
                  {selectedProfEntity.kind === 'agent' && (
                    <>
                      <li><span>الوكيل</span><strong>{selectedProfEntity.item.agentName}</strong></li>
                      <li><span>المحادثات / المؤهلون</span><strong className="mono">{selectedProfEntity.item.attendances} / {selectedProfEntity.item.qualifiedLeads}</strong></li>
                      <li><span>تكلفة الذكاء الاصطناعي / الرموز</span><strong className="mono">{fmtMoney(selectedProfEntity.item.costBrl, 4)} · {(selectedProfEntity.item.tokens || 0).toLocaleString('ar')}</strong></li>
                      <li><span>الإيراد المرتبط</span><strong className="mono">{fmtMoney(selectedProfEntity.item.associatedRevenueBrl)}</strong></li>
                    </>
                  )}
                  {selectedProfEntity.kind === 'campaign' && (
                    <>
                      <li><span>حملة</span><strong>{selectedProfEntity.item.name}</strong></li>
                      <li><span>الإعلانات + الذكاء الاصطناعي</span><strong className="mono">{fmtMoney(selectedProfEntity.item.mediaSpendBrl)} + {fmtMoney(selectedProfEntity.item.aiCostBrl, 4)}</strong></li>
                      <li><span>ROAS / هامش المساهمة</span><strong className="mono">{selectedProfEntity.item.roas != null ? `${selectedProfEntity.item.roas}x` : '—'} · {fmtMoney(selectedProfEntity.item.contributionMarginBrl)}</strong></li>
                    </>
                  )}
                  {selectedProfEntity.kind === 'project' && (
                    <>
                      <li><span>المشروع</span><strong>{selectedProfEntity.item.name}</strong></li>
                      <li><span>الإيراد / التكاليف الكلية</span><strong className="mono">{fmtMoney(selectedProfEntity.item.revenueBrl)} / {fmtMoney(selectedProfEntity.item.totalCostBrl)}</strong></li>
                      <li><span>النتيجة / الهامش</span><strong className="mono">{fmtMoney(selectedProfEntity.item.profitBrl)} ({selectedProfEntity.item.marginPct != null ? `${selectedProfEntity.item.marginPct}%` : 'غير متاح'})</strong></li>
                    </>
                  )}
                </ul>
                <div className="proposal-drawer-actions">
                  <button
                    type="button"
                    className="btn btn-acao"
                    onClick={() => {
                      const k = selectedProfEntity.kind;
                      const nm = selectedProfEntity.item.name || selectedProfEntity.item.agentName;
                      setDrawer(null);
                      openConsult(
                        k === 'agent'
                          ? `افحص استهلاك الذكاء الاصطناعي والعائد المرتبط بالوكيل ${nm} في آخر ${days} dias.`
                          : k === 'client'
                            ? `حلّل الربحية الفعلية للعميل ${nm} بمقاطعة الإيرادات وخدمة العملاء وتكاليف الذكاء الاصطناعي.`
                            : k === 'campaign'
                              ? `كم تبلغ تكلفة اكتساب عميل وخدمته من حملة "${nm}" بمقارنة ROAS والهامش الفعلي؟`
                              : `حلّل ربحية مشروع "${nm}" وأشر إلى فرص تحسين الهامش.`
                      );
                    }}
                  >
                    <Bot size={14} /> التحقيق في الاستعلام
                  </button>
                </div>
              </div>
            )}

            {/* Drawers Pix, Fornecedor, Pagamento e Estorno */}
            {drawer === 'pix_config' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await fetch('/api/settings/pix', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(pixCfg) });
                  await reloadBootstrap();
                  toast('تم حفظ مفتاح Pix EMVCo.');
                  setDrawer(null);
                }}
              >
                <label>مفتاح Pix<input required className="mono" value={pixCfg.key} onChange={(e) => setPixCfg({ ...pixCfg, key: e.target.value })} /></label>
                <div className="sys-form-grid">
                  <label>المستلم<input value={pixCfg.merchantName} onChange={(e) => setPixCfg({ ...pixCfg, merchantName: e.target.value })} /></label>
                  <label>المدينة<input value={pixCfg.city} onChange={(e) => setPixCfg({ ...pixCfg, city: e.target.value })} /></label>
                </div>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">حفظ المفتاح</button>
                </div>
              </form>
            )}

            {drawer === 'pix_charge' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch('/api/finance/v3/pix-charges', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...pixChargeForm, amount: Number(pixChargeForm.amount), contact_id: pixChargeForm.contact_id || null }),
                  });
                  const out = await r.json();
                  if (!r.ok || !out.ok) return toast(out.error || 'خطأ في إنشاء فاتورة Pix.');
                  setLastGeneratedPix(out.pix);
                  toast('تم إنشاء فاتورة Pix كمعلقة.');
                  setDrawer(null);
                  await loadAll(true);
                }}
              >
                <label>Valor (ج.س)<input required type="number" min="0.01" step="0.01" className="mono" value={pixChargeForm.amount} onChange={(e) => setPixChargeForm({ ...pixChargeForm, amount: e.target.value })} /></label>
                <label>الوصف<input required value={pixChargeForm.description} onChange={(e) => setPixChargeForm({ ...pixChargeForm, description: e.target.value })} /></label>
                <label>العميل<select value={pixChargeForm.contact_id} onChange={(e) => setPixChargeForm({ ...pixChargeForm, contact_id: e.target.value })}><option value="">اختياري</option>{contacts.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">إنشاء فاتورة</button>
                </div>
              </form>
            )}

            {drawer === 'supplier' && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await fetch('/api/suppliers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(supForm) });
                  setSupForm({ name: '', phone: '', category: 'Insumos' });
                  await reloadBootstrap();
                  toast('تم تسجيل المورد.');
                  setDrawer(null);
                }}
              >
                <label>الاسم<input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} /></label>
                <label>WhatsApp<input required className="mono" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} /></label>
                <label>الفئة<input value={supForm.category} onChange={(e) => setSupForm({ ...supForm, category: e.target.value })} /></label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">Salvar</button>
                </div>
              </form>
            )}

            {drawer === 'pay_entry' && targetEntry && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch(`/api/finance/v3/entries/${targetEntry.id}/payment`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ amount: Number(payAmount), method: payMethod, note: payNote }),
                  });
                  const out = await r.json();
                  if (!r.ok || !out.ok) return toast(out.error || 'Erro ao liquidar.');
                  toast(out.entry.status === 'paid' ? 'Liquidado.' : 'Pagamento parcial registrado.');
                  setDrawer(null);
                  await loadAll(true);
                }}
              >
                <p className="trk-subcopy">الرصيد المفتوح: <b className="mono">{fmtMoney(targetEntry.openBrl)}</b></p>
                <div className="sys-form-grid">
                  <label>Valor (ج.س)<input required type="number" min="0.01" step="0.01" className="mono" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></label>
                  <label>الوسيلة<select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}><option value="pix">Pix</option><option value="transfer">تحويل</option><option value="card">بطاقة</option><option value="فاتورة">فاتورة</option><option value="cash">نقداً</option></select></label>
                </div>
                <label>ملاحظة<input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="اختياري" /></label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">تأكيد</button>
                </div>
              </form>
            )}

            {drawer === 'refund_entry' && targetEntry && (
              <form
                className="proposal-fields"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const r = await fetch(`/api/finance/v3/entries/${targetEntry.id}/refund`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ amount: Number(payAmount), note: payNote }),
                  });
                  const out = await r.json();
                  if (!r.ok || !out.ok) return toast(out.error || 'Erro ao estornar.');
                  toast('تم تسجيل الرد.');
                  setDrawer(null);
                  await loadAll(true);
                }}
              >
                <label>مبلغ الرد (ج.س)<input required type="number" min="0.01" step="0.01" className="mono" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} /></label>
                <label>السبب<input required value={payNote} onChange={(e) => setPayNote(e.target.value)} /></label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-acao">تأكيد الرد</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
