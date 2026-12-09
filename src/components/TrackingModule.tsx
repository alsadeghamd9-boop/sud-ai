import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderOpen,
  Globe,
  LayoutGrid,
  Link2,
  List,
  MessageSquare,
  MousePointerClick,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Target,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { ChannelTag, brl, channelOf, cleanName, fmtPhone, initials } from './origin';
import { copyToClipboard } from '../lib/clipboard';

type SubTab = 'visao' | 'campanhas' | 'jornadas' | 'atribuicao' | 'importacoes' | 'instalacao';
type CreateMode = 'choose' | 'connect' | 'import' | 'track' | 'manual';
type JourneyFilter = 'all' | 'with_origin' | 'without_origin' | 'with_chat' | 'with_sale';
type FunnelScope = 'base' | 'paid';

const QUICK_ORIGINS = [
  { value: 'google_ads', label: 'Google Ads', medium: 'cpc' },
  { value: 'meta_ads', label: 'Meta Ads', medium: 'cpc' },
  { value: 'instagram', label: 'Instagram', medium: 'organic' },
  { value: 'indicacao', label: 'ترشيح', medium: 'referral' },
  { value: 'loja-fisica', label: 'متجر فعلي', medium: 'offline' },
  { value: 'site', label: 'الموقع', medium: 'organic' },
];

const MODEL_LABELS: Record<string, string> = {
  last_non_direct: 'آخر غير مباشرة',
  first_touch: 'Primeira origem',
  last_paid: 'آخر مدفوعة',
  last_touch: 'آخر تفاعل',
  linear: 'Linear',
  time_decay: 'Decaimento temporal',
  assisted: 'Assistida (60/40)',
  manual: 'Manual',
};

const PROVIDER_LABELS: Record<string, string> = {
  google_ads: 'Google Ads',
  meta_ads: 'Meta Ads',
  tiktok_ads: 'TikTok Ads',
  microsoft_ads: 'Microsoft Ads',
  ga4: 'GA4',
  other_paid: 'الإعلانات المدفوعة',
  manual: 'Manual',
  organic: 'عضوي',
};

const SOURCE_LABELS: Record<string, string> = {
  api_sync: 'API',
  import: 'التقرير',
  manual: 'Manual',
  migrated_link: 'Link migrado',
  migrated_contact: 'تم ترحيل جهة الاتصال',
};

function money(amount: number, currency: string) {
  return new Intl.NumberFormat('ar', {
    style: 'currency',
    currency: /^[A-Z]{3}$/.test(currency) ? currency : 'BRL',
  }).format(amount);
}

function fmtDate(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString('ar', { day: '2-digit', month: 'short' }).replace('.', '');
}

function fmtDateTime(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16);
  const day = d.toLocaleDateString('ar', { day: '2-digit', month: 'short' }).replace('.', '');
  const time = d.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
  return `${day} · ${time}`;
}

function fmtDelta(fromIso?: string | null, toIso?: string | null) {
  if (!fromIso || !toIso) return '';
  const a = new Date(fromIso).getTime();
  const b = new Date(toIso).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return '';
  const mins = Math.round((b - a) / 60000);
  if (mins < 1) return '<1 min';
  if (mins < 60) return `${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} h`;
  const days = Math.round(hrs / 24);
  return `${days} d`;
}

function resolveJourneyChannel(j: any) {
  const origin = j.firstOrigin || j.lastOrigin;
  if (!origin) return 'direct';
  if (origin.channel === 'google_ads' || origin.channel === 'meta_ads') return origin.channel;
  return channelOf({
    source: origin.source || origin.channel || '',
    medium: origin.channel === 'paid' ? 'cpc' : '',
  });
}

function deriveJourneyFlow(j: any) {
  const steps: any[] = j.steps || [];
  const touchStep = steps.find((s) => s.type === 'touchpoint' || s.type === 'event');
  const chatIn = steps.find((s) => s.type === 'message_in');
  const chatOut = steps.find((s) => s.type === 'message_out');
  const chatStep = chatIn || chatOut;
  const proposalStep = steps.find((s) => s.type === 'proposal' || s.type === 'meeting');
  const paymentStep = steps.find((s) => s.type === 'payment');
  const orderStep = steps.find((s) => s.type === 'order');
  const saleStep = paymentStep || orderStep;

  const hasOrigin = Boolean(touchStep || j.firstOrigin);
  const hasClick = Boolean(touchStep && /clique/i.test(touchStep.label || ''));
  const hasChat = Boolean(chatStep);
  const hasProposal = Boolean(proposalStep || ['reuniao', 'proposta'].includes(String(j.stage || '').toLowerCase()));
  const hasSale = Boolean(saleStep || j.ordersCount > 0 || j.netRevenue > 0);
  const isPaid = Boolean(paymentStep || j.paidOrdersCount > 0 || j.receivedRevenue > 0);

  const originAt = touchStep?.at || null;
  const chatAt = chatStep?.at || null;
  const proposalAt = proposalStep?.at || null;
  const saleAt = saleStep?.at || null;

  const originTitle = hasClick ? 'Clique' : hasOrigin ? 'المصدر' : 'المصدر';
  const originSub = hasOrigin
    ? fmtDateTime(originAt) || j.firstOrigin?.campaign || j.firstOrigin?.source || 'registrada'
    : 'بدون مصدر';

  const chatSub = hasChat
    ? fmtDateTime(chatAt) || (chatOut ? 'atendido' : 'iniciada')
    : 'aguardando';

  const proposalTitle = proposalStep?.type === 'meeting' ? 'اجتماع' : 'عرض سعر';
  const proposalSub = proposalStep
    ? fmtDateTime(proposalAt) || proposalStep.detail || 'enviada'
    : hasProposal
      ? `etapa: ${j.stage}`
      : 'aguardando';

  const saleSub = hasSale
    ? `${j.netRevenue > 0 ? brl(j.netRevenue) : 'الطلب'}${isPaid ? ' · pago' : ' · pendente'}`
    : 'aguardando';

  return {
    hasOrigin,
    hasClick,
    hasChat,
    hasProposal,
    hasSale,
    isPaid,
    originTitle,
    originSub,
    chatSub,
    proposalTitle,
    proposalSub,
    saleSub,
    gapOriginChat: fmtDelta(originAt, chatAt),
    gapChatProposal: fmtDelta(chatAt, proposalAt),
    gapProposalSale: fmtDelta(proposalAt || chatAt, saleAt),
  };
}

export function TrackingModule({
  toast,
  openChat,
  openConsult,
  openConnections,
}: {
  toast: (m: string) => void;
  openChat: (contactId: string) => void;
  openConsult?: (prompt: string) => void;
  openConnections?: () => void;
}) {
  const [sub, setSub] = useState<SubTab>('visao');
  const [model, setModel] = useState('last_non_direct');
  const [windowDays, setWindowDays] = useState(30);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState('');

  // Campaign list filters & detail view
  const [providerFilter, setProviderFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [loadError, setLoadError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [showAdvFilters, setShowAdvFilters] = useState(false);
  const [campView, setCampView] = useState<'grid' | 'table'>('grid');
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);
  const [campDetail, setCampDetail] = useState<any>(null);

  // Journeys filter & expand
  const [journeyFilter, setJourneyFilter] = useState<JourneyFilter>('all');
  const [journeySearch, setJourneySearch] = useState('');
  const [expandedJourneyId, setExpandedJourneyId] = useState<string | null>(null);

  // Funnel stage drill-down & scope + Selected origin folder
  const [funnelScope, setFunnelScope] = useState<FunnelScope>('base');
  const [funnelStageContacts, setFunnelStageContacts] = useState<{ label: string; contacts: any[] } | null>(null);
  const [selectedFolderKey, setSelectedFolderKey] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);

  // "Nova campanha" 4-option wizard
  const [createMode, setCreateMode] = useState<CreateMode | null>(null);
  const [campForm, setCampForm] = useState({
    name: '',
    provider: 'google_ads',
    objective: 'leads',
    budget: '',
    spend: '',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: '',
    utm_source: 'google',
    utm_medium: 'cpc',
    utm_campaign: '',
  });
  const [linkForm, setLinkForm] = useState({
    name: '',
    campaign_id: '',
    source: 'google',
    medium: 'cpc',
    campaign: '',
    message: 'مرحباً! رأيت الإعلان وأريد معرفة المزيد.',
    investment: '',
  });

  // Importer state
  const [impFile, setImpFile] = useState<{ filename: string; contentBase64: string } | null>(null);
  const [impPreview, setImpPreview] = useState<any>(null);
  const [reviewedPdf, setReviewedPdf] = useState(false);
  const [mappingName, setMappingName] = useState('');
  const [impBusy, setImpBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Attribution compare & Budget simulator & collapsed forms
  const [attrCompare, setAttrCompare] = useState<any>(null);
  const [simBudget, setSimBudget] = useState('');
  const [simResult, setSimResult] = useState<any>(null);
  const [showSimForm, setShowSimForm] = useState(false);
  const [showConvForm, setShowConvForm] = useState(false);

  // Installation forms (collapsed by default per interface guidelines)
  const [showPublicCfgForm, setShowPublicCfgForm] = useState(false);
  const [showNewSiteForm, setShowNewSiteForm] = useState(false);
  const [siteForm, setSiteForm] = useState({ name: '', domain: '' });
  const [cfgForm, setCfgForm] = useState({ publicBaseUrl: '', waNumber: '', defaultMessage: '' });
  const [testResult, setTestResult] = useState<string>('');
  const [recentEvents, setRecentEvents] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rV3, rLegacy, rEvts] = await Promise.all([
        fetch(`/api/tracking/v3/overview?model=${encodeURIComponent(model)}&windowDays=${windowDays}`).then((r) => r.json()),
        fetch(`/api/tracking/overview?days=${windowDays}`).then((r) => r.json()),
        fetch('/api/tracking/v3/events/recent?includeTest=1').then((r) => r.json()),
      ]);
      if (!rV3.ok) throw new Error('فشل تحميل التتبع.');
      setLoadError('');
      setData({ ...rV3, legacy: rLegacy });
      setRecentEvents(rEvts.events || []);
      if (rLegacy?.config) setCfgForm(rLegacy.config);
    } catch {
      setLoadError('تعذّر تحميل التتبع.');
    } finally {
      setLoading(false);
    }
  }, [model, windowDays]);

  useEffect(() => {
    load();
  }, [load]);

  const loadCampaignDetail = useCallback(
    async (id: string) => {
      const r = await fetch(`/api/tracking/v3/campaigns/${id}?model=${encodeURIComponent(model)}&windowDays=${windowDays}`);
      const out = await r.json();
      if (out.ok) setCampDetail(out);
    },
    [model, windowDays]
  );

  useEffect(() => {
    if (selectedCampaignId) loadCampaignDetail(selectedCampaignId);
    else setCampDetail(null);
  }, [selectedCampaignId, loadCampaignDetail]);

  const loadAttrCompare = async () => {
    const r = await fetch(`/api/tracking/v3/attribution/compare?windowDays=${windowDays}`);
    const out = await r.json();
    if (out.ok) setAttrCompare(out.comparison);
  };

  useEffect(() => {
    if (sub === 'atribuicao') loadAttrCompare();
  }, [sub, windowDays]);

  const copyText = async (text: string, key: string) => {
    if (!(await copyToClipboard(text))) {
      toast('تعذّر النسخ.');
      return;
    }
    setCopiedKey(key);
    toast('تم النسخ.');
    window.setTimeout(() => setCopiedKey(''), 1600);
  };

  const askConsult = (prompt: string) => {
    if (openConsult) openConsult(prompt);
    else toast('افتح تبويب الاستعلام للتحقيق بالذكاء الاصطناعي.');
  };

  const filteredCampaigns = useMemo(() => {
    const list = data?.campaigns || [];
    const q = search.trim().toLowerCase();
    return list.filter((c: any) => {
      if (providerFilter !== 'all' && c.provider !== providerFilter) return false;
      if (sourceFilter !== 'all' && c.data_source !== sourceFilter) return false;
      if (accountFilter !== 'all' && c.account_id !== accountFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (q && !`${c.name} ${c.provider} ${c.utm_campaign} ${c.utm_source}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, providerFilter, statusFilter, sourceFilter, accountFilter, search]);

  const filteredJourneys = useMemo(() => {
    const list = data?.journeys || [];
    const q = journeySearch.trim().toLowerCase();
    return list.filter((j: any) => {
      const flow = deriveJourneyFlow(j);
      if (journeyFilter === 'with_origin' && !flow.hasOrigin) return false;
      if (journeyFilter === 'without_origin' && flow.hasOrigin) return false;
      if (journeyFilter === 'with_chat' && !flow.hasChat) return false;
      if (journeyFilter === 'with_sale' && !flow.hasSale) return false;
      if (q) {
        const hay = `${j.name || ''} ${j.phone || ''} ${j.firstOrigin?.source || ''} ${j.firstOrigin?.campaign || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, journeyFilter, journeySearch]);

  const originFolders = useMemo(() => {
    const list: any[] = data?.journeys || [];
    const tones = ['lilas', 'azul', 'menta', 'sol'] as const;
    const map = new Map<string, { key: string; label: string; searchKey: string; items: any[]; revenue: number; sales: number }>();
    for (const j of list) {
      const raw = String(j.firstOrigin?.source || j.lastOrigin?.source || '');
      const key = raw ? raw.toLowerCase() : '__direct__';
      const label = raw
        ? ({
            instagram: 'Instagram',
            google: 'Google',
            google_ads: 'Google Ads',
            meta: 'Meta Ads',
            meta_ads: 'Meta Ads',
            facebook: 'Facebook',
            'loja-fisica': 'متجر فعلي',
            indicacao: 'ترشيح',
            site: 'الموقع',
          } as Record<string, string>)[key] || raw.replace(/[-_]+/g, ' ').replace(/\b\w/g, (m: string) => m.toUpperCase())
        : 'Direto / Sem origem';
      const cur: { key: string; label: string; searchKey: string; items: any[]; revenue: number; sales: number } =
        map.get(key) || { key, label, searchKey: raw, items: [], revenue: 0, sales: 0 };
      cur.items.push(j);
      cur.revenue += Number(j.netRevenue || 0);
      cur.sales += Number(j.ordersCount || 0);
      map.set(key, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.items.length - a.items.length)
      .slice(0, 4)
      .map((f, idx) => ({ ...f, tone: tones[idx % tones.length] }));
  }, [data]);

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/tracking/v3/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...campForm,
        budget: Number(campForm.budget || 0),
        spend: Number(campForm.spend || 0),
        utm_campaign: campForm.utm_campaign || campForm.name,
      }),
    });
    const out = await r.json();
    if (!r.ok || !out.ok) return toast(out.error || 'Erro ao criar campanha.');
    toast('تم إنشاء الحملة.');
    setCreateMode(null);
    setCampForm({ ...campForm, name: '', budget: '', spend: '', utm_campaign: '' });
    await load();
    setSub('campanhas');
    setSelectedCampaignId(out.campaign.id);
  };

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/tracking/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...linkForm,
        investment: Number(linkForm.investment || 0),
      }),
    });
    const out = await r.json();
    if (!r.ok) return toast(out.error || 'Erro ao criar link.');
    toast('تم إنشاء الرابط القابل للتتبع.');
    setCreateMode(null);
    await load();
    if (selectedCampaignId) await loadCampaignDetail(selectedCampaignId);
  };

  const handleFilePick = async (file: File | null) => {
    if (!file || impBusy) return;
    setImpPreview(null);
    setReviewedPdf(false);
    setImpFile(null);
    if (file.size > 10 * 1024 * 1024) return toast('الحد لكل ملف 10 ميغابايت.');
    setImpBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const contentBase64 = btoa(bin);
      setImpFile({ filename: file.name, contentBase64 });
      const r = await fetch('/api/tracking/v3/imports/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, contentBase64 }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'فشل تحليل التقرير.');
      setImpPreview(out);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Erro ao ler arquivo.');
    } finally {
      setImpBusy(false);
    }
  };

  const reviseMapping = async (mapping: Record<string, string>, platform = impPreview?.platform) => {
    if (!impFile || impBusy) return;
    setImpBusy(true);
    try {
      setReviewedPdf(false);
      const response = await fetch('/api/tracking/v3/imports/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...impFile, mapping, platform }),
      });
      const preview = await response.json();
      if (!response.ok) throw new Error(preview.error);
      setImpPreview(preview);
    } catch {
      toast('تعذّر إعادة حساب المعاينة.');
    } finally {
      setImpBusy(false);
    }
  };

  const commitImport = async () => {
    if (!impFile || impBusy) return;
    setImpBusy(true);
    try {
      const r = await fetch('/api/tracking/v3/imports/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: impFile.filename,
          contentBase64: impFile.contentBase64,
          platform: impPreview?.platform,
          mapping: impPreview?.mapping,
          reviewedPdf,
        }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'فشل تأكيد الاستيراد.');
      toast(`Importado: ${out.stats.validRows} سجلات في ${out.affectedCampaigns.length} campanha(s).`);
      setImpFile(null);
      setImpPreview(null);
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'خطأ في الاستيراد.');
    } finally {
      setImpBusy(false);
    }
  };

  const revertImport = async (id: string) => {
    const r = await fetch(`/api/tracking/v3/imports/${id}/revert`, { method: 'POST' });
    const out = await r.json();
    if (!r.ok || !out.ok) return toast(out.error || 'Erro ao desfazer.');
    toast(`تم التراجع عن الاستيراد (${out.deletedMetrics || 0} قياسات محذوفة).`);
    await load();
  };

  const runSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch('/api/tracking/v3/budget/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ totalBudget: simBudget ? Number(simBudget) : undefined, model, windowDays }),
    });
    setSimResult(await r.json());
  };

  const fireSandboxTest = async (siteKey: string) => {
    setTestResult('Enviando evento isolado…');
    const r = await fetch('/t/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_key: siteKey,
        event_name: 'page_view',
        is_test: true,
        visitor_id: 'vis_sandbox_test',
        session_id: 'ses_sandbox_test',
        utm_source: 'google',
        utm_medium: 'cpc',
        utm_campaign: 'teste_isolado_sdk',
        page_url: window.location.origin + '/teste-sdk',
      }),
    });
    const out = await r.json();
    if (out.ok) {
      setTestResult(`تم استلام حدث اختبار (${out.eventId}). بيانات الإنتاج محفوظة.`);
      await load();
    } else {
      setTestResult(`خطأ في الاختبار: ${out.error || 'falha'}`);
    }
  };

  const assignContactOrigin = async (contactId: string, source: string, medium: string) => {
    if (!source) return;
    setAssigningId(contactId);
    try {
      const r = await fetch(`/api/tracking/v3/contacts/${contactId}/origin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source, medium }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'Erro ao salvar origem.');
      toast('تم تسجيل المصدر في جهة الاتصال.');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Falha ao salvar origem.');
    } finally {
      setAssigningId(null);
    }
  };

  const basePublic = (cfgForm.publicBaseUrl || window.location.origin).replace(/\/+$/, '');
  const summary = data?.summary || {
    spend: null,
    paidLeads: 0,
    sales: 0,
    attributedRevenue: 0,
    receivedRevenue: 0,
    unattributedRevenue: 0,
    cpa: null,
    cpl: null,
    roas: null,
  };
  const health = data?.health;
  const platformLayer: any[] = data?.funnel?.platformLayer || [];
  const observedLayer: any[] = data?.funnel?.observedLayer || [];
  const baseLayer: any[] = data?.funnel?.baseLayer || [];
  const activeFunnelLayer = funnelScope === 'base' && baseLayer.length > 0 ? baseLayer : observedLayer;
  const maxObserved = Math.max(1, ...activeFunnelLayer.filter((s) => !s.isCurrency).map((s) => Number(s.count || 0)));
  const selectedFolder = originFolders.find((f) => f.key === selectedFolderKey) || null;

  if (loadError) {
    return (
      <section className="trk-panel" role="alert">
        <div className="trk-empty">
          <strong>{loadError}</strong>
          <button type="button" className="btn btn-acao" onClick={load}>
            المحاولة مرة أخرى
          </button>
        </div>
      </section>
    );
  }

  // ============================================================================
  // DETALHE DE UMA CAMPANHA (com Links, Dimensões, Funil, Vazamentos e Consulta)
  // ============================================================================
  if (selectedCampaignId && campDetail?.campaign) {
    const camp = campDetail.campaign;
    const dims = campDetail.dimensions || [];
    const links = camp.links || [];
    return (
      <div className="miolo trk">
        <div className="cli360-header">
          <div className="cli360-header-top">
            <button type="button" className="cli360-back-btn" onClick={() => setSelectedCampaignId(null)}>
              <ArrowLeft size={15} /> رجوع إلى الحملات
            </button>
            <div className="cli360-status-controls">
              <span className="selo">{PROVIDER_LABELS[camp.provider] || camp.provider}</span>
              <span className="selo">{camp.status === 'active' ? 'Ativa' : camp.status}</span>
              <span className="selo">{SOURCE_LABELS[camp.data_source] || camp.data_source}</span>
            </div>
          </div>
          <div className="cli360-header-main">
            <div className="cli360-title">
              <h2>{camp.name}</h2>
              <p className="mono">
                utm_source={camp.utm_source || '—'} · utm_medium={camp.utm_medium || '—'} · utm_campaign={camp.utm_campaign || '—'}
              </p>
            </div>
            <div className="cli360-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setLinkForm({
                    name: `Link · ${camp.name}`,
                    campaign_id: camp.id,
                    source: camp.utm_source || 'google',
                    medium: camp.utm_medium || 'cpc',
                    campaign: camp.utm_campaign || camp.name,
                    message: 'مرحباً! رأيت الإعلان وأريد معرفة المزيد.',
                    investment: '',
                  });
                  setCreateMode('track');
                }}
              >
                <Link2 size={14} /> رابط جديد في هذه الحملة
              </button>
              <button
                type="button"
                className="btn btn-acao"
                onClick={() =>
                  askConsult(
                    `افحص الحملة ${camp.id} ("${camp.name}") في القالب ${model} (${windowDays} يوماً): قيّم الاستثمار والعملاء والمبيعات والتسريبات وما يجب تحسينه.`
                  )
                }
              >
                <Bot size={14} /> التحقيق في الاستعلام
              </button>
            </div>
          </div>
        </div>

        <div className="bento-grid-4">
          <div className="bento-card trk-kpi">
            <div className="bento-title">الاستثمار</div>
            <div className="bento-big mono">{money(camp.financial.spend, camp.currency)}</div>
            <div className="bento-sub">
              الميزانية: {money(camp.financial.budget, camp.currency)} · تكلفة النقرة: {camp.financial.cpc != null ? money(camp.financial.cpc, camp.currency) : '—'}
            </div>
          </div>
          <div className="bento-card trk-kpi">
            <div className="bento-title">العملاء المحتملون وتكلفة العميل</div>
            <div className="bento-big mono">{camp.observedMetrics.leads}</div>
            <div className="bento-sub">
              المؤهلون: {camp.observedMetrics.qualifiedLeads} · تكلفة العميل: {camp.financial.cpl != null ? money(camp.financial.cpl, camp.currency) : '—'}
            </div>
          </div>
          <div className="bento-card trk-kpi">
            <div className="bento-title">المبيعات وتكلفة الاستحواذ</div>
            <div className="bento-big mono">{camp.observedMetrics.sales}</div>
            <div className="bento-sub">
              تكلفة الاستحواذ: {camp.financial.cac != null ? money(camp.financial.cac, camp.currency) : '—'} · التحويل: {camp.financial.conversionRate != null ? `${camp.financial.conversionRate}%` : '—'}
            </div>
          </div>
          <div className="bento-card trk-kpi trk-kpi-ink">
            <div className="bento-title">الإيراد الصافي</div>
            <div className="bento-big mono">{brl(camp.observedMetrics.netRevenue)}</div>
            <div className="trk-roas">
              <span>ROAS</span>
              <strong className="mono">{camp.financial.roas != null ? `${camp.financial.roas}x` : '—'}</strong>
            </div>
          </div>
        </div>

        <div className="cli360-split-2">
          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>روابط الحملة القابلة للتتبع ({links.length})</h3>
                <p>تُدار هنا مباشرة مع الحفاظ على الروابط والنقرات السابقة.</p>
              </div>
            </div>
            {links.length === 0 ? (
              <p className="cli-d-muted">هذه الحملة تعمل بدون رابط sud-ai (تتبع عبر UTM أو استيراد أو API).</p>
            ) : (
              <div className="trk-flat-list">
                {links.map((l: any) => {
                  const url = `${basePublic}/r/${l.slug}`;
                  return (
                    <div key={l.id} className="trk-flat-item">
                      <div className="trk-flat-main">
                        <strong>{l.name}</strong>
                        <span className="mono">{url}</span>
                      </div>
                      <button type="button" className="btn" onClick={() => copyText(url, l.id)}>
                        {copiedKey === l.id ? <Check size={13} /> : <Copy size={13} />} نسخ
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>الإعلانات والكلمات المفتاحية والمصطلحات ({dims.length})</h3>
                <p>أبعاد مستوردة أو متزامنة من المنصة.</p>
              </div>
            </div>
            {dims.length === 0 ? (
              <p className="cli-d-muted">لم تُستورد أي أبعاد تفصيلية بعد. استورد CSV/XLSX للإعلانات أو الكلمات المفتاحية.</p>
            ) : (
              <div className="trk-flat-list">
                {dims.slice(0, 12).map((d: any) => (
                  <div key={d.id} className="trk-flat-item">
                    <div className="trk-flat-main">
                      <strong>{d.name}</strong>
                      <span>
                        {d.dim_type} · {d.clicks} نقرة · {d.conversions} تحويلات المنصة
                      </span>
                    </div>
                    <b className="mono">{money(d.spend, camp.currency)}</b>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <details className="trk-panel trk-disclosure">
          <summary>الأداء اليومي · آخر {windowDays} أيام</summary>
          {campDetail.daily?.length ? (
            <div className="trk-table-wrap">
              <table className="trk-tbl">
                <thead>
                  <tr>
                    <th>التاريخ</th>
                    <th className="r">المصروف</th>
                    <th className="r">النقرات</th>
                    <th className="r">تحويلات المنصة</th>
                  </tr>
                </thead>
                <tbody>
                  {campDetail.daily.map((r: any) => (
                    <tr key={r.metric_date + r.currency}>
                      <td>{fmtDate(r.metric_date + 'T12:00:00')}</td>
                      <td className="r mono">{money(r.spend, r.currency)}</td>
                      <td className="r mono">{r.clicks}</td>
                      <td className="r mono">{r.conversions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="cli-d-muted">لا قياسات يومية في الفترة المحددة.</p>
          )}
        </details>

        {campDetail.changes?.map((c: any) => (
          <p className="trk-note" key={c.metric}>
            {({ spend: 'المصروف', cpc: 'التكلفة لكل نقرة', conversionRate: 'تحويل المنصة' } as Record<string, string>)[c.metric]} تغيّر {c.changePct}% بين آخر أسبوعين كاملين من البيانات.
          </p>
        ))}

        {campDetail.leakages?.length > 0 && (
          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>تسريبات تجارية في هذه الحملة</h3>
                <p>نقاط الفقد المكتشفة بعد النقرة المدفوعة.</p>
              </div>
            </div>
            <div className="trk-flat-list">
              {campDetail.leakages.map((lk: any) => (
                <div key={lk.id} className="trk-flat-leak">
                  <div className="trk-leak-head">
                    <strong>
                      <AlertTriangle size={14} /> {lk.title}
                    </strong>
                  </div>
                  <p>
                    {lk.evidence} — {lk.recommendation}
                  </p>
                  <div className="trk-leak-contacts">
                    {(lk.contacts || []).slice(0, 6).map((ct: any) => (
                      <button key={ct.id} type="button" className="cli-chip" onClick={() => openChat(ct.id)}>
                        <MessageSquare size={12} /> {cleanName(ct.name)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {createMode && renderCreateDrawer()}
      </div>
    );
  }

  function renderCreateDrawer() {
    if (!createMode) return null;
    return (
      <div className="proposal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setCreateMode(null)}>
        <div className="proposal-drawer">
          <div className="proposal-drawer-head">
            <div>
              <p className="proposal-kicker">RASTREAMENTO</p>
              <h3>
                {createMode === 'choose'
                  ? 'حملة جديدة'
                  : createMode === 'manual'
                    ? 'تسجيل حملة يدوياً'
                    : createMode === 'track'
                      ? 'تتبع حملة قائمة'
                      : 'ربط منصة إعلانات'}
              </h3>
            </div>
            <button type="button" aria-label="إغلاق" onClick={() => setCreateMode(null)}>
              <X size={20} />
            </button>
          </div>

          {createMode === 'choose' && (
            <div className="trk-wizard-grid">
              <button type="button" className="trk-wizard-opt" onClick={() => setCreateMode('connect')}>
                <Globe size={18} />
                <div>
                  <strong>ربط المنصة</strong>
                  <span>تحقق من الحسابات المتاحة للمزامنة واضبط الوصول.</span>
                </div>
              </button>
              <button
                type="button"
                className="trk-wizard-opt"
                onClick={() => {
                  setCreateMode(null);
                  setSub('importacoes');
                }}
              >
                <FileSpreadsheet size={18} />
                <div>
                  <strong>استيراد تقرير (CSV / XLSX / PDF)</strong>
                  <span>ارفع أي تصدير إعلانات مع اكتشاف الأعمدة تلقائياً.</span>
                </div>
              </button>
              <button type="button" className="trk-wizard-opt" onClick={() => setCreateMode('track')}>
                <Link2 size={18} />
                <div>
                  <strong>تتبع حملة قائمة</strong>
                  <span>أنشئ رابطاً قابلاً للتتبع أو معلمات UTM لحملة نشطة.</span>
                </div>
              </button>
              <button type="button" className="trk-wizard-opt" onClick={() => setCreateMode('manual')}>
                <Target size={18} />
                <div>
                  <strong>تسجيل يدوي</strong>
                  <span>سجّل الحملة والمنصة والميزانية والمصروف والفترة دون API خارجية.</span>
                </div>
              </button>
            </div>
          )}

          {createMode === 'connect' && (
            <div className="proposal-fields">
              <p className="trk-subcopy">تُحمى بيانات الدخول بتشفير محلي في مركز التوصيلات.</p>
              <div className="trk-flat-list">
                {(data?.adapters || []).map((a: any) => (
                  <div key={a.provider} className="trk-flat-item">
                    <div className="trk-flat-main">
                      <strong>{a.name}</strong>
                      <span>{a.configured ? `Status: ${a.status}` : `Faltam credenciais (${a.missingFields.length})`}</span>
                    </div>
                    <div className="trk-inline-actions">
                      {a.configured && a.capabilities.importCampaigns ? (
                        <button
                          type="button"
                          className="btn"
                          onClick={async () => {
                            const r = await fetch(`/api/tracking/v3/adapters/${a.provider}/sync`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: '{}',
                            });
                            const out = await r.json();
                            toast(out.ok ? `Sincronizado (${out.campaignsSynced || 0} campanhas).` : out.error || 'Falha ao sincronizar.');
                            await load();
                          }}
                        >
                          <RefreshCw size={13} /> مزامنة
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setCreateMode(null);
                            openConnections?.();
                          }}
                        >
                          ضبط
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setCreateMode('choose')}>
                  رجوع
                </button>
                {openConnections && (
                  <button
                    type="button"
                    className="btn btn-acao"
                    onClick={() => {
                      setCreateMode(null);
                      openConnections();
                    }}
                  >
                    فتح مركز التوصيلات
                  </button>
                )}
              </div>
            </div>
          )}

          {createMode === 'manual' && (
            <form onSubmit={handleCreateCampaign} className="proposal-fields">
              <label>
                اسم الحملة
                <input
                  required
                  value={campForm.name}
                  onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
                  placeholder="مثال: بحث Google · تجميل الخرطوم"
                />
              </label>
              <div className="sys-form-grid">
                <label>
                  المنصة
                  <select
                    value={campForm.provider}
                    onChange={(e) => setCampForm({ ...campForm, provider: e.target.value, utm_source: e.target.value.replace('_ads', '') })}
                  >
                    <option value="google_ads">Google Ads</option>
                    <option value="meta_ads">Meta Ads</option>
                    <option value="tiktok_ads">TikTok Ads</option>
                    <option value="microsoft_ads">Microsoft Ads</option>
                    <option value="other_paid">إعلانات مدفوعة أخرى</option>
                  </select>
                </label>
                <label>
                  الهدف
                  <select value={campForm.objective} onChange={(e) => setCampForm({ ...campForm, objective: e.target.value })}>
                    <option value="العملاء المحتملون">توليد عملاء محتملين</option>
                    <option value="sales">مبيعات مباشرة</option>
                    <option value="whatsapp">محادثات WhatsApp</option>
                    <option value="branding">الوصول / العلامة</option>
                  </select>
                </label>
              </div>
              <div className="sys-form-grid">
                <label>
                  الميزانية المخططة (ج.س)
                  <input type="number" min="0" step="0.01" className="mono" value={campForm.budget} onChange={(e) => setCampForm({ ...campForm, budget: e.target.value })} />
                </label>
                <label>
                  الاستثمار المنفذ (ج.س)
                  <input type="number" min="0" step="0.01" className="mono" value={campForm.spend} onChange={(e) => setCampForm({ ...campForm, spend: e.target.value })} />
                </label>
              </div>
              <div className="sys-form-grid">
                <label>
                  utm_source
                  <input className="mono" value={campForm.utm_source} onChange={(e) => setCampForm({ ...campForm, utm_source: e.target.value })} />
                </label>
                <label>
                  utm_campaign
                  <input
                    className="mono"
                    value={campForm.utm_campaign}
                    onChange={(e) => setCampForm({ ...campForm, utm_campaign: e.target.value })}
                    placeholder="تلقائي حسب الاسم"
                  />
                </label>
              </div>
              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setCreateMode('choose')}>
                  رجوع
                </button>
                <button type="submit" className="btn btn-acao">
                  إنشاء حملة
                </button>
              </div>
            </form>
          )}

          {createMode === 'track' && (
            <form onSubmit={handleCreateLink} className="proposal-fields">
              <label>
                اسم الرابط القابل للتتبع
                <input
                  required
                  value={linkForm.name}
                  onChange={(e) => setLinkForm({ ...linkForm, name: e.target.value })}
                  placeholder="مثال: زر WhatsApp · إعلان 01"
                />
              </label>
              <label>
                الربط بالحملة (اختياري)
                <select value={linkForm.campaign_id} onChange={(e) => setLinkForm({ ...linkForm, campaign_id: e.target.value })}>
                  <option value="">إنشاء/تحديد عبر UTM</option>
                  {(data?.campaigns || []).map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({PROVIDER_LABELS[c.provider] || c.provider})
                    </option>
                  ))}
                </select>
              </label>
              <div className="sys-form-grid">
                <label>
                  utm_source
                  <input className="mono" value={linkForm.source} onChange={(e) => setLinkForm({ ...linkForm, source: e.target.value })} />
                </label>
                <label>
                  utm_medium
                  <input className="mono" value={linkForm.medium} onChange={(e) => setLinkForm({ ...linkForm, medium: e.target.value })} />
                </label>
              </div>
              <label>
                utm_campaign
                <input className="mono" value={linkForm.campaign} onChange={(e) => setLinkForm({ ...linkForm, campaign: e.target.value })} />
              </label>
              <label>
                الرسالة الأولى في WhatsApp
                <input value={linkForm.message} onChange={(e) => setLinkForm({ ...linkForm, message: e.target.value })} />
              </label>
              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setCreateMode('choose')}>
                  رجوع
                </button>
                <button type="submit" className="btn btn-acao">
                  إنشاء رابط قابل للتتبع
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const coveragePct = health ? Math.round(Number(health.originCoveragePct || 0)) : 0;
  const activeAdvFiltersCount = [sourceFilter !== 'all', accountFilter !== 'all', statusFilter !== 'all'].filter(Boolean).length;

  return (
    <div className="miolo trk">
      {/* Toolbar limpa inspirada na referência: sub-abas em pílulas + período 7d/30d/90d + CTA */}
      <div className="trk-toolbar">
        <div className="segmentado" role="tablist" aria-label="أقسام التتبع">
          {(
            [
              ['visao', 'نظرة عامة'],
              ['campanhas', `Campanhas (${(data?.campaigns || []).length})`],
              ['jornadas', 'الرحلات'],
              ['atribuicao', 'الإسناد'],
              ['importacoes', 'الاستيرادات'],
              ['instalacao', 'التثبيت'],
            ] as [SubTab, string][]
          ).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={sub === id} className={sub === id ? 'active' : ''} onClick={() => setSub(id)}>
              {label}
            </button>
          ))}
        </div>

        <div className="trk-toolbar-right">
          <label className="trk-model-pill" aria-label="نموذج الإسناد">
            <SlidersHorizontal size={13} />
            <select aria-label="نموذج الإسناد" value={model} onChange={(e) => setModel(e.target.value)}>
              {Object.entries(MODEL_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>

          <div className="trk-period" role="group" aria-label="نافذة الإسناد">
            {[7, 30, 90].map((d) => (
              <button key={d} type="button" className={windowDays === d ? 'on' : ''} onClick={() => setWindowDays(d)}>
                {d}d
              </button>
            ))}
          </div>

          <button type="button" className="btn btn-acao" onClick={() => setCreateMode('choose')}>
            <Plus size={15} /> حملة جديدة
          </button>
        </div>
      </div>

      {/* === ABA 1: VISÃO GERAL === */}
      {sub === 'visao' && (
        <>
          <div className="bento-grid-4">
            <div className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">الاستثمار المنفذ</div>
                  <div className="bento-sub">{summary.spend != null ? `الإعلانات المدفوعة · آخر ${windowDays}d` : 'بدون مصروف مستورد'}</div>
                </div>
                <span className="trk-kpi-ico">
                  <Wallet size={16} />
                </span>
              </div>
              <div className="bento-big mono">{summary.spend != null ? brl(summary.spend) : '—'}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">{summary.spend != null ? 'متوسط تكلفة العميل' : 'Importar CSV/XLSX/PDF'}</span>
                {summary.spend != null ? (
                  <span className="bento-meta-v mono">{summary.cpl != null ? brl(summary.cpl) : '—'}</span>
                ) : (
                  <button type="button" className="trk-inline-link" onClick={() => setSub('importacoes')}>
                    استيراد →
                  </button>
                )}
              </div>
            </div>

            <div className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">عملاء مدفوعون</div>
                  <div className="bento-sub">مسندون إلى حملات</div>
                </div>
                <span className="trk-kpi-ico">
                  <Target size={16} />
                </span>
              </div>
              <div className="bento-big mono">{summary.paidLeads}</div>
              <div className="trk-ratio">
                <div className="bento-meta-row">
                  <span className="bento-meta-k">تغطية القاعدة</span>
                  <span className="bento-meta-v mono">{health ? `${health.originCoveragePct}%` : '—'}</span>
                </div>
                <div className="trk-ratio-bar">
                  <span style={{ width: `${Math.min(100, Math.max(0, coveragePct))}%` }} />
                </div>
              </div>
            </div>

            <div className="bento-card trk-kpi">
              <div className="bento-head">
                <div>
                  <div className="bento-title">المبيعات وتكلفة الاستحواذ</div>
                  <div className="bento-sub">{MODEL_LABELS[model]}</div>
                </div>
                <span className="trk-kpi-ico">
                  <BarChart3 size={16} />
                </span>
              </div>
              <div className="bento-big mono">{summary.sales}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">التكلفة لكل بيع</span>
                <span className="bento-meta-v mono">{summary.cpa != null ? brl(summary.cpa) : '—'}</span>
              </div>
            </div>

            <div className="bento-card trk-kpi trk-kpi-ink">
              <div className="bento-head">
                <div>
                  <div className="bento-title">الإيراد المسند</div>
                  <div className="bento-sub">
                    {summary.unattributedRevenue > 0
                      ? `بدون حملة: ${brl(summary.unattributedRevenue)}`
                      : `Recebida: ${brl(summary.receivedRevenue)}`}
                  </div>
                </div>
                <span className="trk-kpi-ico">
                  <Sparkles size={16} />
                </span>
              </div>
              <div className="bento-big mono">{brl(summary.attributedRevenue)}</div>
              <div className="trk-roas">
                <span>ROAS (الإيراد / المصروف)</span>
                <strong className="mono">{summary.roas != null ? `${summary.roas}x` : '—'}</strong>
              </div>
            </div>
          </div>

          {/* Pastas de Origens (Folder Cards clicáveis com painel acionável de contatos e classificação) */}
          {originFolders.length > 0 && (
            <section className="trk-folders-block" aria-label="قنوات ومصادر الاكتساب">
              <div className="trk-section-bar">
                <div className="trk-section-title">
                  <h3>مصادر القاعدة</h3>
                  <span className="trk-count-pill mono">{originFolders.length}</span>
                  <span className="trk-section-hint">انقر على مجلد لفتح جهات الاتصال أو إسناد المصادر أو إنشاء رابط</span>
                </div>
                <button
                  type="button"
                  className="btn btn-quieto"
                  onClick={() => {
                    setJourneySearch('');
                    setJourneyFilter('all');
                    setSub('jornadas');
                  }}
                >
                  عرض جميع الرحلات <ArrowRight size={13} />
                </button>
              </div>

              <div className="trk-folders-grid">
                {originFolders.map((folder) => {
                  const previewLeads = folder.items.slice(0, 4);
                  const extra = Math.max(0, folder.items.length - previewLeads.length);
                  const isSelected = selectedFolderKey === folder.key;
                  return (
                    <button
                      key={folder.key}
                      type="button"
                      aria-expanded={isSelected}
                      className={`trk-folder tone-${folder.tone} ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedFolderKey(isSelected ? null : folder.key)}
                    >
                      <div className="trk-folder-top-edge" aria-hidden="true">
                        <span className="trk-folder-tab" />
                        <span className="trk-folder-sheet" />
                      </div>
                      <div className="trk-folder-body">
                        <div className="trk-folder-top">
                          <span className={`trk-squircle tone-${folder.tone}`}>
                            <FolderOpen size={15} />
                          </span>
                          <span className="trk-folder-arrow" aria-hidden="true">
                            {isSelected ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </span>
                        </div>
                        <div className="trk-folder-mid">
                          <strong>{folder.label}</strong>
                          <span className="mono">
                            {folder.revenue > 0 ? `${brl(folder.revenue)} · ${folder.sales} طلب` : `${folder.items.length} عميل محتمل في القاعدة`}
                          </span>
                        </div>
                        <div className="trk-folder-foot">
                          <div className="trk-avatar-stack">
                            {previewLeads.map((ld: any) => (
                              <span key={ld.contactId} className="trk-mini-av" title={cleanName(ld.name)}>
                                {initials(ld.name)}
                              </span>
                            ))}
                            {extra > 0 && <span className="trk-mini-av is-more mono">+{extra}</span>}
                          </div>
                          <span className="trk-folder-count mono">
                            {folder.items.length} {folder.items.length === 1 ? 'contato' : 'contatos'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Painel acionável aberto ao clicar em qualquer Folder Card */}
              {selectedFolder && (
                <div className="trk-panel trk-folder-drawer">
                  <div className="trk-panel-head">
                    <div>
                      <h3>
                        المجلد: {selectedFolder.label} ({selectedFolder.items.length})
                      </h3>
                      <p>
                        {selectedFolder.key === '__direct__'
                          ? 'صنّف المصدر الفعلي لهذه الجهات لزيادة تغطية القاعدة وإسناد المبيعات.'
                          : `${selectedFolder.items.length} جهة اتصال · ${selectedFolder.sales} طلب · الإيراد المتراكم: ${brl(selectedFolder.revenue)}.`}
                      </p>
                    </div>
                    <div className="trk-inline-actions">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setJourneyFilter(selectedFolder.key === '__direct__' ? 'without_origin' : 'with_origin');
                          setJourneySearch(selectedFolder.key === '__direct__' ? '' : selectedFolder.searchKey);
                          setSub('jornadas');
                        }}
                      >
                        عرض في المخطط <ArrowRight size={13} />
                      </button>
                      {selectedFolder.key !== '__direct__' && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setLinkForm({
                              ...linkForm,
                              name: `Link · ${selectedFolder.label}`,
                              source: selectedFolder.searchKey || 'manual',
                              medium: 'organic',
                              campaign: selectedFolder.searchKey || '',
                            });
                            setCreateMode('track');
                          }}
                        >
                          <Link2 size={13} /> إنشاء رابط لهذا المصدر
                        </button>
                      )}
                      <button type="button" className="btn btn-quieto" aria-label="إغلاق المجلد" onClick={() => setSelectedFolderKey(null)}>
                        <X size={14} />
                      </button>
                    </div>
                  </div>

                  <div className="trk-flat-list">
                    {selectedFolder.items.slice(0, 12).map((ld: any) => (
                      <div key={ld.contactId} className="trk-flat-item">
                        <div className="trk-jr-who">
                          <span className="trk-avatar">{initials(ld.name)}</span>
                          <div>
                            <strong>{cleanName(ld.name)}</strong>
                            <span>
                              <span className="selo">{ld.stage || 'lead'}</span>
                              {ld.phone && <em className="mono">{fmtPhone(ld.phone)}</em>}
                              {ld.netRevenue > 0 && <b className="mono">{brl(ld.netRevenue)}</b>}
                            </span>
                          </div>
                        </div>

                        <div className="trk-inline-actions">
                          {selectedFolder.key === '__direct__' && (
                            <select
                              aria-label={`إسناد مصدر لـ ${cleanName(ld.name)}`}
                              className="trk-assign-select"
                              defaultValue=""
                              disabled={assigningId === ld.contactId}
                              onChange={(e) => {
                                const opt = QUICK_ORIGINS.find((o) => o.value === e.target.value);
                                if (opt) assignContactOrigin(ld.contactId, opt.value, opt.medium);
                              }}
                            >
                              <option value="" disabled>
                                {assigningId === ld.contactId ? 'Salvando…' : 'Atribuir origem…'}
                              </option>
                              {QUICK_ORIGINS.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          )}
                          <button type="button" className="btn" onClick={() => openChat(ld.contactId)}>
                            <MessageSquare size={13} /> المحادثة
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Funil Investigável com alternador real: Toda a base do CRM vs Mídia Paga */}
          <section className="trk-panel">
            <div className="trk-panel-head trk-jr-toolbar">
              <div>
                <h3>المسار القابل للفحص</h3>
                <p>
                  {funnelScope === 'base'
                    ? 'مراحل فعلية لكل قاعدة CRM. انقر على أي مرحلة بها جهات اتصال لفحصها وفتح المحادثة.'
                    : 'قياسات المنصة المجمّعة منفصلة عن المراحل المسندة إلى الحملات المدفوعة.'}
                </p>
              </div>
              <div className="trk-inline-actions">
                <div className="trk-period" role="group" aria-label="نطاق المسار">
                  <button
                    type="button"
                    className={funnelScope === 'base' ? 'on' : ''}
                    onClick={() => {
                      setFunnelScope('base');
                      setFunnelStageContacts(null);
                    }}
                  >
                    كل القاعدة ({health?.totalContacts ?? 0})
                  </button>
                  <button
                    type="button"
                    className={funnelScope === 'paid' ? 'on' : ''}
                    onClick={() => {
                      setFunnelScope('paid');
                      setFunnelStageContacts(null);
                    }}
                  >
                    الإعلانات المدفوعة ({summary.paidLeads})
                  </button>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => askConsult('هل أخسر مالاً في الإعلانات أم في خدمة العملاء؟ حلّل مساري الكامل والتسريبات والحملات.')}
                >
                  <Bot size={14} /> التشخيص في الاستعلام
                </button>
              </div>
            </div>

            <div className="trk-funnel-rails">
              {funnelScope === 'paid' && platformLayer.length > 0 && (
                <div className="trk-funnel-band">
                  <div className="trk-funnel-band-label">المنصة (إجمالي)</div>
                  <div className="trk-funnel-rail is-platform">
                    {platformLayer.map((st: any, idx: number) => (
                      <React.Fragment key={st.id}>
                        <div className="trk-stage-node is-static">
                          <span className="trk-stage-label">{st.label.replace(/\s*\(Plataforma\)/i, '')}</span>
                          <strong className="mono">{st.isCurrency ? brl(st.count) : st.count}</strong>
                          <span className="trk-stage-rate mono">{st.rateFromPrev != null ? `${st.rateFromPrev}% conv.` : 'topo'}</span>
                        </div>
                        {idx < platformLayer.length - 1 && (
                          <span className="trk-stage-arrow" aria-hidden="true">
                            <ChevronRight size={14} />
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              <div className="trk-funnel-band">
                <div className="trk-funnel-band-label">
                  {funnelScope === 'base' ? 'التشغيل الفعلي (كل قاعدة CRM)' : 'التشغيل الفعلي (المسند إلى الإعلانات المدفوعة)'}
                </div>
                <div className="trk-funnel-rail is-crm">
                  {activeFunnelLayer.map((st: any, idx: number) => {
                    const countNum = Number(st.count || 0);
                    const hasContacts = Boolean(st.clickable && (st.contacts?.length || st.contactIds?.length));
                    const fillPct = st.isCurrency
                      ? countNum > 0
                        ? 100
                        : 0
                      : countNum > 0
                        ? Math.max(8, Math.round((countNum / maxObserved) * 100))
                        : 0;
                    const isActive = funnelStageContacts?.label === st.label;
                    return (
                      <React.Fragment key={st.id}>
                        <button
                          type="button"
                          disabled={!hasContacts}
                          className={`trk-stage-node ${hasContacts ? 'clickable' : ''} ${isActive ? 'active' : ''}`}
                          onClick={() => hasContacts && setFunnelStageContacts(isActive ? null : { label: st.label, contacts: st.contacts || [] })}
                        >
                          <span className="trk-stage-bar" aria-hidden="true">
                            <i style={{ width: `${fillPct}%` }} />
                          </span>
                          <span className="trk-stage-label">{st.label}</span>
                          <strong className="mono">{st.isCurrency ? brl(countNum) : countNum}</strong>
                          <span className="trk-stage-rate mono">
                            {st.rateFromPrev != null ? `${st.rateFromPrev}%` : hasContacts ? 'ver contatos' : '—'}
                          </span>
                        </button>
                        {idx < activeFunnelLayer.length - 1 && (
                          <span className="trk-stage-arrow" aria-hidden="true">
                            <ChevronRight size={13} />
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>

            {funnelStageContacts && (
              <div className="trk-drill-box">
                <div className="trk-panel-head">
                  <div>
                    <h3>
                      {funnelStageContacts.label} ({funnelStageContacts.contacts.length})
                    </h3>
                  </div>
                  <button type="button" className="btn btn-quieto" onClick={() => setFunnelStageContacts(null)}>
                    <X size={13} /> إغلاق
                  </button>
                </div>
                <div className="trk-flat-list">
                  {funnelStageContacts.contacts.slice(0, 15).map((ct: any) => (
                    <div key={ct.id} className="trk-flat-item">
                      <div className="trk-jr-who">
                        <span className="trk-avatar">{initials(ct.name)}</span>
                        <div>
                          <strong>{cleanName(ct.name)}</strong>
                          <span>
                            <span className="selo">{ct.stage || 'lead'}</span>
                            <em className="mono">{ct.originSource || 'بدون مصدر'}</em>
                            {ct.phone && <em className="mono">{fmtPhone(ct.phone)}</em>}
                            {ct.netRevenue > 0 && <b className="mono">{brl(ct.netRevenue)}</b>}
                          </span>
                        </div>
                      </div>
                      <button type="button" className="btn" onClick={() => openChat(ct.id)}>
                        <MessageSquare size={13} /> المحادثة
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Linha inferior equilibrada: Vazamentos + Saúde com anel de cobertura */}
          <div className="trk-row trk-row-b">
            <section className="trk-panel">
              <div className="trk-panel-head">
                <div>
                  <h3>التسريبات التجارية ({(data?.leakages || []).length})</h3>
                  <p>خسائر مكتشفة بعد الاكتساب المدفوع بأدلة فعلية من CRM.</p>
                </div>
              </div>
              {!(data?.leakages || []).length ? (
                <div className="trk-clean-ok">
                  <CheckCircle2 size={18} />
                  <div>
                    <strong>لم يُكتشف أي تسريب حرج</strong>
                    <p>عند وجود حملات بمصروف بلا عائد أو عملاء بلا رد، يظهر التنبيه هنا.</p>
                  </div>
                </div>
              ) : (
                <div className="trk-flat-list">
                  {(data?.leakages || []).slice(0, 6).map((lk: any) => (
                    <div key={lk.id} className="trk-flat-leak">
                      <div className="trk-leak-head">
                        <strong>
                          <AlertTriangle size={14} /> {lk.title}
                        </strong>
                        <button
                          type="button"
                          className="btn btn-quieto"
                          onClick={() => askConsult(`افحص التسريب "${lk.title}" في الحملة ${lk.campaignId} واقترح خطة استعادة.`)}
                        >
                          <Bot size={13} /> تحقيق
                        </button>
                      </div>
                      <p>{lk.evidence}</p>
                      <div className="trk-leak-contacts">
                        {(lk.contacts || []).slice(0, 4).map((ct: any) => (
                          <button key={ct.id} type="button" className="cli-chip" onClick={() => openChat(ct.id)}>
                            <MessageSquare size={12} /> {cleanName(ct.name)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="trk-panel trk-coverage">
              <div className="trk-panel-head">
                <div>
                  <h3>الصحة والتغطية</h3>
                  <p>جودة الأحداث والمصادر في القاعدة.</p>
                </div>
                <button type="button" className="btn btn-quieto" onClick={() => setSub('instalacao')}>
                  التشخيص <ArrowRight size={13} />
                </button>
              </div>
              {health && (
                <div className="trk-cov-body">
                  <div className="trk-cov-ring" style={{ ['--p' as string]: coveragePct }} aria-label={`Cobertura ${coveragePct}%`}>
                    <span className="mono">{coveragePct}%</span>
                  </div>
                  <ul className="trk-cov-list">
                    <li>
                      <span>سكربت SDK</span>
                      <strong className={health.scriptDetected ? 'is-ok' : 'is-muted'}>
                        {health.scriptDetected ? 'Ativo' : 'بانتظار الرد'}
                      </strong>
                    </li>
                    <li>
                      <span>جهات اتصال بمصدر</span>
                      <strong className="mono">
                        {health.totalContacts - health.contactsWithoutOrigin}/{health.totalContacts}
                      </strong>
                    </li>
                    <li>
                      <span>مبيعات بدون إسناد</span>
                      <strong className="mono">{health.unattributedOrders}</strong>
                    </li>
                    <li>
                      <span>جامع HTTPS</span>
                      <strong className={health.publicHttpsConfigured ? 'is-ok' : 'is-muted'}>
                        {health.publicHttpsConfigured ? 'جاهز' : 'Local'}
                      </strong>
                    </li>
                    <li>
                      <span>قائمة المطابقة</span>
                      <strong className="mono">{health.openReconciliations}</strong>
                    </li>
                  </ul>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* === ABA 2: CAMPANHAS INDEPENDENTES === */}
      {sub === 'campanhas' && (
        <section className="trk-panel">
          <div className="cli-filters">
            <div className="cli-chips">
              {['all', 'google_ads', 'meta_ads', 'tiktok_ads', 'microsoft_ads', 'organic'].map((p) => (
                <button key={p} type="button" className={`cli-chip ${providerFilter === p ? 'on' : ''}`} onClick={() => setProviderFilter(p)}>
                  {p === 'all' ? 'الكل' : PROVIDER_LABELS[p] || p}
                </button>
              ))}
            </div>
            <div className="cli-filters-right">
              <label className="cli-search">
                <Search size={14} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن حملة…" />
              </label>
              <div className="trk-view-toggle" role="group" aria-label="وضع العرض">
                <button type="button" className={campView === 'grid' ? 'on' : ''} onClick={() => setCampView('grid')} title="عرض بطاقات" aria-label="عرض بطاقات">
                  <LayoutGrid size={14} />
                </button>
                <button type="button" className={campView === 'table' ? 'on' : ''} onClick={() => setCampView('table')} title="عرض جدول" aria-label="عرض جدول">
                  <List size={14} />
                </button>
              </div>
              <button
                type="button"
                className={`btn ${showAdvFilters || activeAdvFiltersCount > 0 ? 'trk-btn-active' : ''}`}
                onClick={() => setShowAdvFilters((v) => !v)}
              >
                <Filter size={13} /> التصفية{activeAdvFiltersCount > 0 ? ` (${activeAdvFiltersCount})` : ''}
              </button>
            </div>
          </div>

          {showAdvFilters && (
            <div className="trk-adv-filters">
              <label>
                مصدر البيانات
                <select aria-label="مصدر البيانات" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
                  <option value="all">جميع المصادر</option>
                  {Array.from(new Set<string>((data?.campaigns || []).map((c: any) => c.data_source))).map((v) => (
                    <option key={v} value={v}>
                      {SOURCE_LABELS[v] || v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                حساب الإعلانات
                <select aria-label="حساب الإعلانات" value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)}>
                  <option value="all">جميع الحسابات</option>
                  {(data?.accounts || []).map((a: any) => (
                    <option key={a.id} value={a.id}>
                      {a.name} {a.external_account_id}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                الحالة
                <select aria-label="حالة الحملة" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">جميع الحالات</option>
                  <option value="active">النشطة</option>
                  <option value="paused">المتوقفة</option>
                </select>
              </label>
            </div>
          )}

          {filteredCampaigns.length === 0 ? (
            <div className="trk-empty">
              <strong>لم تُعثر على حملات</strong>
              <p>ابدأ باستيراد تقرير CSV/XLSX/PDF أو التسجيل اليدوي أو ربط حساب الإعلانات.</p>
              <div className="trk-empty-actions">
                <button type="button" className="btn btn-acao" onClick={() => setSub('importacoes')}>
                  <FileSpreadsheet size={14} /> استيراد تقرير
                </button>
                <button type="button" className="btn" onClick={() => setCreateMode('manual')}>
                  <Target size={14} /> تسجيل يدوي
                </button>
                <button type="button" className="btn" onClick={() => setCreateMode('connect')}>
                  <Globe size={14} /> ربط الحساب
                </button>
              </div>
            </div>
          ) : campView === 'grid' ? (
            <div className="trk-camp-grid">
              {filteredCampaigns.map((c: any) => {
                const tone =
                  c.provider === 'google_ads'
                    ? 'azul'
                    : c.provider === 'meta_ads'
                      ? 'lilas'
                      : c.provider === 'organic'
                        ? 'menta'
                        : 'sol';
                return (
                  <article key={c.id} className="trk-camp-card" onClick={() => setSelectedCampaignId(c.id)}>
                    <div className="trk-camp-card-top">
                      <span className={`trk-squircle trk-squircle-lg tone-${tone}`}>
                        <Target size={18} />
                      </span>
                      <div className="trk-camp-card-head">
                        <div className="trk-camp-meta mono">
                          {PROVIDER_LABELS[c.provider] || c.provider} · {c.linksCount} رابط · {SOURCE_LABELS[c.data_source] || c.data_source}
                        </div>
                        <h4>{c.name}</h4>
                      </div>
                      <span className={`trk-status-dot ${c.status === 'active' ? 'is-active' : ''}`} title={c.status === 'active' ? 'Ativa' : c.status} />
                    </div>

                    <div className="trk-camp-card-foot">
                      <div className="trk-camp-metric-col">
                        <span className="trk-micro-label">المسار (عميل · مؤهل · بيع)</span>
                        <div className="trk-mini-stepper" aria-label="عملاء ومؤهلون ومبيعات">
                          <span className="trk-mini-node is-menta mono">{c.observedMetrics.leads}</span>
                          <i />
                          <span className="trk-mini-node is-azul mono">{c.observedMetrics.qualifiedLeads || 0}</span>
                          <i />
                          <span className="trk-mini-node is-ink mono">{c.observedMetrics.sales}</span>
                        </div>
                      </div>

                      <div className="trk-camp-metric-col">
                        <span className="trk-micro-label">المستثمر</span>
                        <strong className="mono">{money(c.financial.spend, c.currency)}</strong>
                      </div>

                      <div className="trk-camp-metric-col is-right">
                        <span className="trk-micro-label">الإيراد · ROAS</span>
                        <strong className="mono">
                          {brl(c.observedMetrics.netRevenue)} {c.financial.roas != null ? `(${c.financial.roas}x)` : ''}
                        </strong>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="trk-table-wrap">
              <table className="trk-tbl">
                <thead>
                  <tr>
                    <th>حملة</th>
                    <th>المنصة</th>
                    <th className="r">الاستثمار</th>
                    <th className="r">العملاء المحتملون</th>
                    <th className="r">مبيعات</th>
                    <th className="r">الإيراد الصافي</th>
                    <th className="r">ROAS</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filteredCampaigns.map((c: any) => (
                    <tr key={c.id} className="trk-tbl-row" onClick={() => setSelectedCampaignId(c.id)}>
                      <td>
                        <strong>{c.name}</strong>
                        <div className="trk-tbl-sub">
                          {c.linksCount} رابط · {SOURCE_LABELS[c.data_source] || c.data_source}
                        </div>
                      </td>
                      <td>
                        <span className="selo">{PROVIDER_LABELS[c.provider] || c.provider}</span>
                      </td>
                      <td className="r mono">{money(c.financial.spend, c.currency)}</td>
                      <td className="r mono">{c.observedMetrics.leads}</td>
                      <td className="r mono">{c.observedMetrics.sales}</td>
                      <td className="r mono">
                        <strong>{brl(c.observedMetrics.netRevenue)}</strong>
                      </td>
                      <td className="r mono">{c.financial.roas != null ? `${c.financial.roas}x` : '—'}</td>
                      <td className="r" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn btn-quieto"
                          onClick={() => askConsult(`افحص الحملة ${c.id} ("${c.name}"): قارن الاستثمار والعملاء والمبيعات والهدر.`)}
                        >
                          <Bot size={13} /> أن يستعلم
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* === ABA 3: JORNADAS COM FLUXOGRAMA VISUAL LEAD POR LEAD + TRILHA COMPLETA EXPANSÍVEL === */}
      {sub === 'jornadas' && (
        <section className="trk-panel">
          <div className="trk-panel-head trk-jr-toolbar">
            <div>
              <h3>الرحلات</h3>
              <p>من النقر على الإعلان إلى البيع، عميلاً بعد عميل. انقر على عميل لفتح الخط الزمني الكامل.</p>
            </div>
            <div className="trk-jr-controls">
              <div className="cli-chips">
                {(
                  [
                    ['all', `الكل (${(data?.journeys || []).length})`],
                    ['with_origin', 'بمصدر'],
                    ['without_origin', 'بدون مصدر'],
                    ['with_chat', 'في محادثة'],
                    ['with_sale', 'ببيع'],
                  ] as [JourneyFilter, string][]
                ).map(([id, label]) => (
                  <button key={id} type="button" className={`cli-chip ${journeyFilter === id ? 'on' : ''}`} onClick={() => setJourneyFilter(id)}>
                    {label}
                  </button>
                ))}
              </div>
              <label className="cli-search">
                <Search size={14} />
                <input value={journeySearch} onChange={(e) => setJourneySearch(e.target.value)} placeholder="ابحث عن عميل أو مصدر…" />
              </label>
            </div>
          </div>

          {filteredJourneys.length === 0 ? (
            <div className="trk-empty">
              <strong>لم تُعثر على رحلات</strong>
              <p>عدّل التصفية أو انتظر نقرات جديدة أو أحداث SDK أو محادثات WhatsApp.</p>
            </div>
          ) : (
            <div className="trk-journeys">
              {filteredJourneys.map((j: any) => {
                const flow = deriveJourneyFlow(j);
                const ch = resolveJourneyChannel(j);
                const isExpanded = expandedJourneyId === j.contactId;
                return (
                  <article key={j.contactId} className={`trk-jr-item ${isExpanded ? 'is-open' : ''}`}>
                    <div className="trk-jr">
                      <button
                        type="button"
                        className="trk-jr-trigger"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedJourneyId(isExpanded ? null : j.contactId)}
                      >
                        {/* Coluna 1: Identidade + Origem */}
                        <div className="trk-jr-who">
                          <span className="trk-avatar">{initials(j.name)}</span>
                          <div>
                            <strong>{cleanName(j.name)}</strong>
                            <span>
                              <ChannelTag channel={ch} />
                              {j.phone && <em className="mono">{fmtPhone(j.phone)}</em>}
                              {j.touchpointsCount > 1 && <span className="trk-ref mono">{j.touchpointsCount} نقرات</span>}
                            </span>
                          </div>
                        </div>

                        {/* Coluna 2: Fluxograma Horizontal Conectado (Clique/Origem -> Conversa -> Proposta -> Venda) */}
                        <ol className="trk-steps trk-flow" aria-label={`مخطط رحلة ${cleanName(j.name)}`}>
                          <li className={flow.hasOrigin ? 'done' : ''}>
                            <span className="trk-step-dot">
                              {flow.hasClick ? <MousePointerClick size={13} /> : <Globe size={13} />}
                            </span>
                            <div>
                              <strong>{flow.originTitle}</strong>
                              <span className="mono">{flow.originSub}</span>
                            </div>
                          </li>

                          <li className={`trk-step-gap ${flow.hasOrigin && flow.hasChat ? 'reached' : ''}`} aria-hidden="true">
                            {flow.gapOriginChat && <span>{flow.gapOriginChat}</span>}
                          </li>

                          <li className={flow.hasChat ? 'done' : ''}>
                            <span className="trk-step-dot">
                              <MessageSquare size={13} />
                            </span>
                            <div>
                              <strong>المحادثة</strong>
                              <span className="mono">{flow.chatSub}</span>
                            </div>
                          </li>

                          <li className={`trk-step-gap ${flow.hasChat && flow.hasProposal ? 'reached' : ''}`} aria-hidden="true">
                            {flow.gapChatProposal && <span>{flow.gapChatProposal}</span>}
                          </li>

                          <li className={flow.hasProposal ? 'done' : ''}>
                            <span className="trk-step-dot">
                              {flow.proposalTitle === 'Reunião' ? <Calendar size={13} /> : <FileText size={13} />}
                            </span>
                            <div>
                              <strong>{flow.proposalTitle}</strong>
                              <span className="mono">{flow.proposalSub}</span>
                            </div>
                          </li>

                          <li className={`trk-step-gap ${flow.hasSale ? 'reached' : ''}`} aria-hidden="true">
                            {flow.gapProposalSale && <span>{flow.gapProposalSale}</span>}
                          </li>

                          <li className={`${flow.hasSale ? 'done' : ''} ${flow.isPaid ? 'win' : ''}`}>
                            <span className="trk-step-dot">
                              <CheckCircle2 size={13} />
                            </span>
                            <div>
                              <strong>بيع</strong>
                              <span className="mono">{flow.saleSub}</span>
                            </div>
                          </li>
                        </ol>
                      </button>

                      {/* Coluna 3: Ações discretas */}
                      <div className="trk-jr-side">
                        <button
                          type="button"
                          className="trk-icon-btn"
                          aria-label={isExpanded ? 'طي تفاصيل الرحلة' : 'عرض مسار الرحلة كاملاً'}
                          title={isExpanded ? 'Recolher detalhes' : 'Ver trilha completa'}
                          onClick={() => setExpandedJourneyId(isExpanded ? null : j.contactId)}
                        >
                          {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                        </button>
                        <button
                          type="button"
                          className="trk-icon-btn"
                          aria-label={`فتح محادثة ${cleanName(j.name)}`}
                          title="فتح المحادثة"
                          onClick={() => openChat(j.contactId)}
                        >
                          <MessageSquare size={15} />
                        </button>
                      </div>
                    </div>

                    {/* Detalhamento expansível com todos os eventos reais do Rastreamento 3.0 */}
                    {isExpanded && (
                      <div className="trk-jr-detail">
                        <div className="trk-jr-detail-meta">
                          <span>
                            المصدر الأول: <b>{j.firstOrigin ? `${j.firstOrigin.source || j.firstOrigin.channel}${j.firstOrigin.campaign ? ` · ${j.firstOrigin.campaign}` : ''}` : 'بدون مصدر مسجّل'}</b>
                          </span>
                          {j.lastOrigin && j.touchpointsCount > 1 && (
                            <span>
                              آخر مصدر: <b>{j.lastOrigin.source || j.lastOrigin.channel}</b>
                            </span>
                          )}
                          <span>
                            المرحلة الحالية: <b>{j.stage || 'lead'}</b>
                          </span>
                          <button
                            type="button"
                            className="btn btn-quieto"
                            onClick={() => askConsult(`حلّل رحلة جهة الاتصال كاملة ${cleanName(j.name)} (${j.contactId}): المصدر وخدمة العملاء والطلبات والخطوة التالية.`)}
                          >
                            <Bot size={13} /> التحقيق في الاستعلام
                          </button>
                        </div>

                        <ol className="trk-jr-events">
                          {(j.steps || []).map((st: any, idx: number) => (
                            <li key={idx} className={`trk-jr-evt type-${st.type}`}>
                              <span className="trk-jr-evt-dot" aria-hidden="true" />
                              <div className="trk-jr-evt-body">
                                <div className="trk-jr-evt-top">
                                  <strong>{st.label}</strong>
                                  <span className="mono">{fmtDateTime(st.at)}</span>
                                </div>
                                {st.detail && <p>{st.detail}</p>}
                              </div>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* === ABA 4: ATRIBUIÇÃO, COORTES, DIVERGÊNCIAS, SIMULADOR & FEEDBACK LOOP === */}
      {sub === 'atribuicao' && (
        <>
          <div className="cli360-split-2">
            <section className="trk-panel">
              <div className="trk-panel-head">
                <div>
                  <h3>مقارن النماذج</h3>
                  <p>يعيد الحساب على السجل نفسه دون تجاوز 100% لكل بيع.</p>
                </div>
                <button type="button" className="btn btn-quieto" onClick={loadAttrCompare}>
                  <RefreshCw size={13} /> تحديث
                </button>
              </div>
              {attrCompare ? (
                <div className="trk-attr-compare">
                  {Object.entries(attrCompare).map(([mKey, mVal]: [string, any]) => {
                    const attributed = (mVal.totals?.netRevenue || 0) - (mVal.totals?.unattributedRevenue || 0);
                    const unattributed = mVal.totals?.unattributedRevenue || 0;
                    const total = attributed + unattributed;
                    const share = total > 0 ? Math.round((attributed / total) * 100) : 0;
                    return (
                      <div key={mKey} className={`trk-attr-row ${model === mKey ? 'is-current' : ''}`}>
                        <div className="trk-attr-top">
                          <strong>{MODEL_LABELS[mKey] || mKey}</strong>
                          <span className="mono">{brl(attributed)}</span>
                        </div>
                        <div className="trk-ratio-bar">
                          <span style={{ width: `${share}%` }} />
                        </div>
                        <div className="trk-tbl-sub">
                          المسند: <b className="mono">{brl(attributed)}</b> · بدون مصدر: <span className="mono">{brl(unattributed)}</span>
                        </div>
                        {(mVal.byCampaign || []).length > 0 && (
                          <ul>
                            {(mVal.byCampaign || []).slice(0, 3).map((c: any, idx: number) => (
                              <li key={idx}>
                                <span>{c.name}</span>
                                <b className="mono">{brl(c.netRevenue)}</b>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="cli-d-muted">جارٍ تحميل المقارنة…</p>
              )}
            </section>

            <section className="trk-panel">
              <div className="trk-panel-head">
                <div>
                  <h3>محاكي الميزانية</h3>
                  <p>توقع متحفظ يعتمد فقط على ROAS الملاحظ في الفترة.</p>
                </div>
                <button type="button" className="btn" onClick={() => setShowSimForm((v) => !v)}>
                  {showSimForm ? 'إغلاق' : 'Simular verba'}
                </button>
              </div>
              {showSimForm && (
                <form className="cli360-task-form" onSubmit={runSimulation}>
                  <input
                    className="input mono"
                    type="number"
                    min="0"
                    step="100"
                    value={simBudget}
                    onChange={(e) => setSimBudget(e.target.value)}
                    placeholder={`Orçamento total em ج.س (atual: ${summary.spend ?? 0})`}
                  />
                  <button type="submit" className="btn btn-acao">
                    حساب
                  </button>
                </form>
              )}
              {simResult ? (
                <div className="trk-flat-list">
                  <p className="trk-tbl-sub">{simResult.disclaimer}</p>
                  {(simResult.allocations || []).map((a: any) => (
                    <div key={a.campaignId} className="trk-flat-item">
                      <div className="trk-flat-main">
                        <strong>{a.campaignName}</strong>
                        <span>{a.rationale}</span>
                      </div>
                      <div className="trk-right-col">
                        <b className="mono">
                          {brl(a.currentSpend)} → {brl(a.suggestedSpend)}
                        </b>
                        <span className="trk-tbl-sub mono">
                          {a.delta >= 0 ? '+' : ''}
                          {brl(a.delta)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="cli-d-muted">انقر على "محاكاة الميزانية" لاختبار إعادة التوزيع بين الحملات بسجل فعلي.</p>
              )}
            </section>
          </div>

          <div className="cli360-split-2">
            <section className="trk-panel">
              <div className="trk-panel-head">
                <div>
                  <h3>الدفعات الشهرية</h3>
                  <p>النضج والتكرار وLTV الملاحظ لكل دفعة.</p>
                </div>
              </div>
              <div className="trk-table-wrap">
                <table className="trk-tbl">
                  <thead>
                    <tr>
                      <th>الدفعة</th>
                      <th className="r">العملاء المحتملون</th>
                      <th className="r">المشترون</th>
                      <th className="r">التكرار</th>
                      <th className="r">LTV الملاحظ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.cohorts || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="cli-d-muted">
                          لا توجد دفعات كافية في الفترة.
                        </td>
                      </tr>
                    ) : (
                      (data?.cohorts || []).map((c: any) => (
                        <tr key={c.cohortMonth}>
                          <td className="mono">
                            <strong>{c.cohortMonth}</strong>
                          </td>
                          <td className="r mono">{c.leads}</td>
                          <td className="r mono">
                            {c.buyers} ({c.conversionPct}%)
                          </td>
                          <td className="r mono">{c.repeatPct}%</td>
                          <td className="r mono">
                            <strong>{brl(c.observedLtv)}</strong>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="trk-panel">
              <div className="trk-panel-head">
                <div>
                  <h3>الفروق وإرجاع التحويلات</h3>
                  <p>مقارنة المنصة مع CRM وإرسال التحويلات غير المتصلة إلى Google Ads.</p>
                </div>
                <div className="trk-inline-actions">
                  <button type="button" className="btn" onClick={() => setShowConvForm((v) => !v)}>
                    {showConvForm ? 'إغلاق' : 'Preparar envio'}
                  </button>
                  <a className="btn" href="/api/tracking/google-ads-offline.csv">
                    <Download size={13} /> CSV
                  </a>
                </div>
              </div>

              {showConvForm && (
                <form
                  className="proposal-fields trk-inline-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const fields = new FormData(e.currentTarget);
                    const response = await fetch('/api/tracking/v3/conversions/enqueue', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ ...Object.fromEntries(fields), consentGranted: fields.has('consent') }),
                    });
                    const out = await response.json();
                    toast(out.ok ? 'التحويل في قائمة المراجعة.' : out.error || out.reason);
                    if (out.ok) setShowConvForm(false);
                    await load();
                  }}
                >
                  <label>
                    طلب بنقرة من Google
                    <select required name="orderId">
                      <option value="">اختر طلباً</option>
                      {(data?.eligibleOrders || []).map((o: any) => (
                        <option key={o.id} value={o.id}>
                          {o.customer_name} · {o.item_name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="sys-form-grid">
                    <label>
                      الحساب المستهدف
                      <select required name="accountId">
                        <option value="csv">تصدير CSV فقط</option>
                        {(data?.accounts || [])
                          .filter((a: any) => a.provider === 'google_ads' && a.status === 'connected')
                          .map((a: any) => (
                            <option key={a.id} value={a.id}>
                              {a.external_account_id}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      الحدث
                      <select name="eventName">
                        <option value="sale_confirmed">بيع مؤكد</option>
                        <option value="payment_confirmed">دفعة مستلمة</option>
                      </select>
                    </label>
                  </div>
                  <label className="trk-check-row">
                    <input type="checkbox" name="consent" required /> أذن العميل بمشاركة هذا التحويل مع Google Ads.
                  </label>
                  <div>
                    <button type="submit" className="btn btn-acao">
                      إضافة إلى قائمة المراجعة
                    </button>
                  </div>
                </form>
              )}

              {(data?.discrepancies || []).length === 0 ? (
                <p className="cli-d-muted">لا فروق مسجّلة بين تقارير المنصة ومبيعات CRM.</p>
              ) : (
                <div className="trk-flat-list">
                  {(data?.discrepancies || []).map((d: any) => (
                    <div key={d.campaignId} className="trk-flat-leak">
                      <strong>{d.campaignName}</strong>
                      <p>
                        المنصة: <b>{d.platformReportedConversions}</b> تحويلات · CRM: <b>{d.crmObservedLeads}</b> عملاء / <b>{d.crmAttributedSales}</b> vendas.
                        {d.explanations?.[0] ? ` ${d.explanations[0]}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {(data?.conversionQueue || []).length > 0 && (
                <div className="trk-flat-list">
                  {(data?.conversionQueue || []).map((row: any) => (
                    <div className="trk-flat-item" key={row.id}>
                      <div className="trk-flat-main">
                        <strong>
                          {row.event_name} · {brl(row.value)}
                        </strong>
                        <span>
                          {row.status} · {row.last_error || fmtDate(row.event_time)}
                        </span>
                      </div>
                      {row.provider === 'google_ads' && row.account_id && ['pending', 'failed'].includes(row.status) && (
                        <button
                          type="button"
                          className="btn"
                          onClick={async () => {
                            if (!window.confirm(`إرسال هذا التحويل من ${brl(row.value)} إلى حساب Google Ads المرتبط؟`)) return;
                            const response = await fetch(`/api/tracking/v3/conversions/${row.id}/transmit`, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ confirmed: true }),
                            });
                            const out = await response.json();
                            toast(out.ok ? 'Recebimento confirmado pelo Google Ads.' : out.error);
                            await load();
                          }}
                        >
                          إرسال إلى Google Ads
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="trk-tbl-sub">
                قائمة إرجاع التحويلات: <b className="mono">{(data?.conversionQueue || []).length}</b> حدث مسجّل.
              </div>
            </section>
          </div>
        </>
      )}

      {/* === ABA 5: IMPORTADOR INTELIGENTE UNIVERSAL (CSV / XLSX / PDF) === */}
      {sub === 'importacoes' && (
        <>
          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>استيراد تقرير الإعلانات</h3>
                <p>اكتشاف تلقائي للمنصة والعملة وأعمدة العربية/الإنجليزية والإجماليات وتداخل الفترات — مع معاينة وتراجع.</p>
              </div>
              <div className="trk-format-chips" aria-hidden="true">
                <span className="trk-ref mono">CSV</span>
                <span className="trk-ref mono">XLSX</span>
                <span className="trk-ref mono">PDF</span>
              </div>
            </div>

            <label
              className={`trk-upload-box ${dragActive ? 'is-drag' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const f = e.dataTransfer.files?.[0] || null;
                if (f) handleFilePick(f);
              }}
            >
              <span className="trk-upload-ico">
                <Upload size={18} />
              </span>
              <strong>{impFile ? impFile.filename : 'اسحب التقرير هنا أو انقر للاختيار'}</strong>
              <span>Google Ads أو Meta Ads أو TikTok Ads أو Microsoft Ads أو GA4 أو جدول مخصص (10 ميغابايت كحد أقصى).</span>
              <input
                disabled={impBusy}
                type="file"
                accept=".csv,.xlsx,.pdf,.txt"
                style={{ display: 'none' }}
                onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
              />
            </label>

            {impPreview && (
              <div className="trk-preview-box">
                <div className="trk-panel-head">
                  <div>
                    <h3>المعاينة: {impPreview.filename}</h3>
                    <p>
                      المنصة: <b>{PROVIDER_LABELS[impPreview.platform] || impPreview.platform}</b> · التفصيل: <b>{impPreview.granularity}</b> · الفترة:{' '}
                      <b>{impPreview.periodStart ? `${impPreview.periodStart} a ${impPreview.periodEnd}` : 'غير مذكور'}</b> · العملة: <b>{impPreview.currency}</b>
                    </p>
                  </div>
                  <div className="trk-inline-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setImpFile(null);
                        setImpPreview(null);
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn-acao"
                      disabled={impBusy || !impPreview.stats.validRows || (impPreview.requiresHumanReview && !reviewedPdf)}
                      onClick={commitImport}
                    >
                      {impBusy ? 'Importando…' : `Confirmar (${impPreview.stats.validRows} صالحة)`}
                    </button>
                  </div>
                </div>

                {impPreview.requiresHumanReview && (
                  <label className="trk-check-row">
                    <input type="checkbox" checked={reviewedPdf} onChange={(e) => setReviewedPdf(e.target.checked)} /> تحققت من القيم المستخرجة مع ملف PDF الأصلي.
                  </label>
                )}

                <details className="trk-mapping">
                  <summary>مراجعة أعمدة التقرير</summary>
                  <div className="sys-form-grid">
                    <label>
                      المنصة
                      <select disabled={impBusy} value={impPreview.platform} onChange={(e) => reviseMapping(impPreview.mapping, e.target.value)}>
                        <option value="other">منصة أخرى</option>
                        {Object.entries(PROVIDER_LABELS).map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      تطبيق قالب محفوظ
                      <select
                        disabled={impBusy}
                        value=""
                        onChange={(e) => {
                          const template = data.mappingTemplates.find((t: any) => t.id === e.target.value);
                          if (template) reviseMapping(JSON.parse(template.mapping_json), template.platform);
                        }}
                      >
                        <option value="">اختر قالباً</option>
                        {(data?.mappingTemplates || []).map((t: any) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="sys-form-grid">
                    {Object.entries({
                      campaign: 'حملة',
                      date: 'التاريخ',
                      spend: 'المصروف',
                      clicks: 'النقرات',
                      impressions: 'الظهور',
                      conversions: 'التحويلات',
                      reported_revenue: 'Receita informada',
                      currency: 'Moeda',
                      ad_group: 'مجموعة الإعلانات',
                      ad: 'إعلان',
                      keyword: 'كلمة مفتاحية',
                      search_term: 'كلمة البحث',
                    }).map(([field, label]) => (
                      <label key={field}>
                        {label}
                        <select
                          disabled={impBusy}
                          value={impPreview.mapping[field] || ''}
                          onChange={(e) => reviseMapping({ ...impPreview.mapping, [field]: e.target.value })}
                        >
                          <option value="">تجاهل</option>
                          {impPreview.headers.map((h: string) => (
                            <option key={h}>{h}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                  <form
                    className="cli360-task-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const r = await fetch('/api/tracking/v3/import-templates', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name: mappingName, platform: impPreview.platform, mapping: impPreview.mapping }),
                      });
                      if (!r.ok) return toast('تعذّر حفظ القالب.');
                      setMappingName('');
                      await load();
                      toast('تم حفظ قالب الأعمدة.');
                    }}
                  >
                    <input aria-label="اسم النموذج" placeholder="اسم قالب الأعمدة" required value={mappingName} onChange={(e) => setMappingName(e.target.value)} />
                    <button type="submit" className="btn">
                      حفظ القالب
                    </button>
                  </form>
                </details>

                {impPreview.warnings?.length > 0 && (
                  <div className="trk-note">
                    {impPreview.warnings.map((w: string, i: number) => (
                      <div key={i}>• {w}</div>
                    ))}
                  </div>
                )}

                <div className="trk-tbl-sub">
                  الصالحة: <b className="mono">{impPreview.stats.validRows}</b> · غير صالحة: <b className="mono">{impPreview.stats.invalidRows}</b> · إجماليات متجاهلة:{' '}
                  <b className="mono">{impPreview.stats.skippedTotals}</b> · المكررة: <b className="mono">{impPreview.stats.duplicateRows}</b> · المصروف الكلي:{' '}
                  <b className="mono">{money(impPreview.stats.totalSpend, impPreview.currency)}</b>
                </div>

                <div className="trk-table-wrap">
                  <table className="trk-tbl">
                    <thead>
                      <tr>
                        <th>حملة</th>
                        <th>التاريخ</th>
                        <th>البعد</th>
                        <th className="r">المصروف</th>
                        <th className="r">النقرات</th>
                        <th className="r">التحويلات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(impPreview.previewRows || []).slice(0, 8).map((r: any, idx: number) => (
                        <tr key={idx}>
                          <td>{r.campaign}</td>
                          <td className="mono">{r.date || 'agregado'}</td>
                          <td>{r.searchTerm || r.keyword || r.ad || r.adGroup || '—'}</td>
                          <td className="r mono">{money(r.spend, r.currency)}</td>
                          <td className="r mono">{r.clicks}</td>
                          <td className="r mono">{r.conversions}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>سجل الاستيراد ({(data?.imports || []).length})</h3>
                <p>تراجع عن أي استيراد دون حذف بيانات المصادر الأخرى أو حلّل مباشرة في الاستعلام.</p>
              </div>
            </div>
            {!(data?.imports || []).length ? (
              <p className="cli-d-muted">لم يُستورد أي تقرير بعد.</p>
            ) : (
              <div className="trk-flat-list">
                {(data?.imports || []).map((imp: any) => (
                  <div key={imp.id} className="trk-flat-item">
                    <div className="trk-flat-main">
                      <strong>{imp.filename}</strong>
                      <span>
                        {PROVIDER_LABELS[imp.platform] || imp.platform} · {imp.period_start} a {imp.period_end} · {imp.valid_rows} سطر · <b>{imp.status}</b>
                      </span>
                    </div>
                    <div className="trk-inline-actions">
                      <button
                        type="button"
                        className="btn btn-quieto"
                        onClick={() => askConsult(`قارن التقرير ${imp.id} importado "${imp.filename}" (${imp.platform}) مع مبيعاتي الفعلية في CRM.`)}
                      >
                        <Bot size={13} /> تحليل
                      </button>
                      {imp.status === 'committed' && (
                        <button type="button" className="btn" onClick={() => revertImport(imp.id)}>
                          <RotateCcw size={13} /> تراجع
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* === ABA 6: INSTALAÇÃO GUIADA EM 3 PASSOS (FORMULÁRIOS RECOLHIDOS POR PADRÃO) === */}
      {sub === 'instalacao' && (
        <section className="trk-panel trk-setup">
          {/* Passo 01: Endereço público HTTPS & WhatsApp */}
          <div className="trk-setup-step">
            <div className="trk-setup-n mono">01</div>
            <div className="trk-setup-body trk-setup-full">
              <div className="trk-panel-head trk-w100">
                <div>
                  <h3>الجامع العام HTTPS وWhatsApp</h3>
                  <p>
                    العنوان الحالي: <b className="mono">{cfgForm.publicBaseUrl || 'Local (pendente HTTPS)'}</b> · WhatsApp:{' '}
                    <b className="mono">{cfgForm.waNumber || 'غير مضبوط'}</b>
                  </p>
                </div>
                <button type="button" className="btn" onClick={() => setShowPublicCfgForm((v) => !v)}>
                  <Settings2 size={14} /> {showPublicCfgForm ? 'إغلاق' : 'ضبط'}
                </button>
              </div>

              {showPublicCfgForm && (
                <form
                  className="proposal-fields trk-inline-form trk-w100"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const saved = await fetch('/api/tracking/config', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(cfgForm),
                    });
                    if (!saved.ok) return toast((await saved.json()).error);
                    toast('تم حفظ الإعداد العام.');
                    setShowPublicCfgForm(false);
                    await load();
                  }}
                >
                  <div className="sys-form-grid">
                    <label>
                      عنوان HTTPS للجامع العام
                      <input
                        className="input mono"
                        value={cfgForm.publicBaseUrl}
                        onChange={(e) => setCfgForm({ ...cfgForm, publicBaseUrl: e.target.value })}
                        placeholder="https://track.seudominio.com.br"
                      />
                    </label>
                    <label>
                      WhatsApp المستقبل للتحويلات
                      <input
                        className="input mono"
                        value={cfgForm.waNumber}
                        onChange={(e) => setCfgForm({ ...cfgForm, waNumber: e.target.value })}
                        placeholder="5511999999999"
                      />
                    </label>
                  </div>
                  <div>
                    <button type="submit" className="btn btn-acao">
                      حفظ العنوان العام
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Passo 02: Sites e Snippet do SDK Universal */}
          <div className="trk-setup-step">
            <div className="trk-setup-n mono">02</div>
            <div className="trk-setup-body trk-setup-full">
              <div className="trk-panel-head trk-w100">
                <div>
                  <h3>المواقع وSDK الشامل ({(health?.sites || []).length})</h3>
                  <p>يحصل كل موقع على مفتاح عام مستقل لا يمنح وصولاً إدارياً إلى CRM.</p>
                </div>
                <button type="button" className="btn btn-acao" onClick={() => setShowNewSiteForm((v) => !v)}>
                  <Plus size={14} /> {showNewSiteForm ? 'Cancelar' : 'Cadastrar site'}
                </button>
              </div>

              {showNewSiteForm && (
                <form
                  className="cli360-task-form trk-w100"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const r = await fetch('/api/tracking/v3/sites', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(siteForm),
                    });
                    const out = await r.json();
                    if (!r.ok || !out.ok) return toast(out.error || 'Erro ao cadastrar site.');
                    setSiteForm({ name: '', domain: '' });
                    setShowNewSiteForm(false);
                    toast('تم تسجيل الموقع.');
                    await load();
                  }}
                >
                  <input className="input" required placeholder="الاسم (مثال: الموقع الرئيسي)" value={siteForm.name} onChange={(e) => setSiteForm({ ...siteForm, name: e.target.value })} />
                  <input
                    className="input"
                    required
                    placeholder="النطاق (مثال: mycompany.com)"
                    value={siteForm.domain}
                    onChange={(e) => setSiteForm({ ...siteForm, domain: e.target.value })}
                  />
                  <button type="submit" className="btn btn-acao">
                    حفظ الموقع
                  </button>
                </form>
              )}

              {(health?.sites || []).length === 0 ? (
                <p className="cli-d-muted">لم يُسجّل أي موقع بعد. انقر على "تسجيل موقع" لإنشاء مقطع SDK.</p>
              ) : (
                <div className="trk-flat-list trk-w100">
                  {(health?.sites || []).map((s: any) => {
                    const snippet = `<script async src="${basePublic}/t/sdk.js?key=${s.public_key}"></script>`;
                    return (
                      <div key={s.id} className="trk-site-row">
                        <div className="trk-flat-item">
                          <div className="trk-flat-main">
                            <strong>{s.name}</strong>
                            <span className="mono">
                              {s.domain} · مفتاح {s.public_key}
                            </span>
                          </div>
                          <div className="trk-inline-actions">
                            <button type="button" className="btn" onClick={() => fireSandboxTest(s.public_key)}>
                              <Activity size={13} /> اختبار معزول
                            </button>
                            <button type="button" className="btn" onClick={() => copyText(snippet, s.id)}>
                              {copiedKey === s.id ? <Check size={13} /> : <Copy size={13} />} نسخ SDK
                            </button>
                          </div>
                        </div>
                        <div className="trk-code">
                          <code className="mono">{snippet}</code>
                        </div>
                        {Boolean(s.consent_mode) && (
                          <p className="trk-setup-hint">
                            بعد الموافقة في الموقع، اسمح بالجمع بـ <code>window.__ZAPFLOW_CONSENT__ = true; window.ZapFlowTrack?.grantConsent()</code>.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {testResult && <p className="trk-setup-hint">{testResult}</p>}
            </div>
          </div>

          {/* Passo 03: Diagnóstico & Eventos Recebidos */}
          <div className="trk-setup-step">
            <div className="trk-setup-n mono">03</div>
            <div className="trk-setup-body trk-setup-full">
              <div className="trk-panel-head trk-w100">
                <div>
                  <h3>التشخيص والأحداث المستلمة ({recentEvents.length})</h3>
                  <p>أحداث الاختبار معزولة في بيئة تجريبية ولا تلوّث بيانات الإنتاج.</p>
                </div>
                <button type="button" className="btn" onClick={() => fireSandboxTest('zf_public')}>
                  <Send size={13} /> إطلاق اختبار
                </button>
              </div>

              {health?.alerts?.length > 0 && (
                <ul className="trk-diag-alerts trk-w100">
                  {health.alerts.map((a: string, i: number) => (
                    <li key={i}>
                      <span className="trk-diag-dot" aria-hidden="true" />
                      <span>{a}</span>
                    </li>
                  ))}
                </ul>
              )}

              {recentEvents.length === 0 ? (
                <p className="cli-d-muted">لم يستقبل SDK أي حدث بعد. انقر على "إطلاق اختبار" للتحقق من الجامع.</p>
              ) : (
                <div className="trk-flat-list trk-w100">
                  {recentEvents.slice(0, 12).map((ev: any) => (
                    <div key={ev.id} className="trk-flat-item">
                      <div className="trk-flat-main">
                        <strong>
                          {ev.event_name} {ev.is_test ? '(sandbox)' : ''}
                        </strong>
                        <span className="mono">
                          {ev.utm_source || 'direto'} / {ev.utm_campaign || '—'} · {fmtDateTime(ev.created_at)}
                        </span>
                      </div>
                      <span className="selo">{ev.contact_id ? 'Identificado' : 'مجهول'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {createMode && renderCreateDrawer()}
    </div>
  );
}
