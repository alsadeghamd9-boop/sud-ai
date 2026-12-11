import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Database,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  Mic,
  Plug,
  Plus,
  QrCode,
  RefreshCw,
  Rocket,
  Shield,
  Sliders,
  Sparkles,
  Target,
  Trash2,
  User,
  Users,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import type { BootstrapData } from '../types';
import { AudioWave, EnergyBar, RingGauge, SegmentBlocks } from './BentoWidgets';
import { ThemeSettingsTab } from './ThemeSettingsTab';
import { GoogleCalendarConnectionPanel } from './GoogleCalendarConnectionPanel';
import { emitZapFlowSync } from '../lib/liveSync';
import { copyToClipboard } from '../lib/clipboard';

export type SystemSubTab = 'provedores' | 'chaves' | 'configuracoes' | 'travas' | 'tema';

type FieldDef = {
  id: string;
  rotulo: string;
  secreto?: boolean;
  tipo?: 'texto' | 'url' | 'email' | 'booleano' | 'lista';
  dica?: string;
  exemplo?: string;
  opcional?: boolean;
  sugestoes?: string[];
};

type ProviderDef = {
  id: string;
  nome: string;
  resumo: string;
  nativo?: boolean;
  oficial?: boolean;
  recomendado?: boolean;
  naoOficial?: boolean;
  riscoBan?: boolean;
  badge?: string;
  ondePegar?: { texto: string; link: string };
  campos: FieldDef[];
};

type GroupDef = {
  id: string;
  nome: string;
  pergunta: string;
  multiplo: boolean;
  provedores: ProviderDef[];
};

type GroupSummary = {
  ativo: string | null;
  provedores: Record<string, Record<string, { preenchido: boolean; mostra: string }>>;
  envProvider?: string | null;
};

type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  active: number;
  last_used_at: string | null;
  created_at: string;
};

type ApiRouteItem = {
  area: string;
  method: string;
  path: string;
  summary: string;
};

type OperatorItem = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar?: string;
  createdAt: string;
};

type SystemConfig = {
  operatorName: string;
  operatorEmail: string;
  operatorRole?: string;
  operatorPhone?: string;
  operatorBio?: string;
  operatorAvatar?: string;
  systemName: string;
  appUrl: string;
  proposalValidityDays: number;
  defaultNiche: string;
  operators: OperatorItem[];
};

type ApiHealthSummary = {
  total: number;
  verified: number;
  attentionCount: number;
  checkedAt: string | null;
  attentionItems: { id: string; name: string; category: string; healthStatus: string; validationNote: string }[];
};

type BackupStatus = {
  configured: boolean;
  lastSuccessAt: string | null;
  lastError: string | null;
  lastRestoreAt: string | null;
  lastRestoreAttemptAt: string | null;
  lastRestoreCount: number;
  lastRestoreError: string | null;
  lastRestoreReason: string | null;
  restoredFiles: string[];
  restoredAuthFiles?: string[];
  skippedFiles: number;
  lastReloadAt?: string | null;
  lastReloadError?: string | null;
  lastReloadMode?: 'boot' | 'open' | null;
  restartRequired?: boolean;
  authFileCount?: number;
  skippedEmptyUploads?: string[];
  uploadBlocked?: boolean;
  uploadBlockedReason?: string | null;
  blockedUploadFiles?: string[];
  localFileCount?: number;
  localFiles?: { file: string; bytes: number; tables: number; rows: number; businessRows: number; modifiedAt: string | null }[];
  remoteSnapshotCount?: number;
  remoteError?: string | null;
};

type GuardrailsState = {
  pausa: { ligado: boolean };
  modoTeste: { ligado: boolean; numeros: string[] };
  limiteDia: { ligado: boolean; valor: number };
  espacamento: { ligado: boolean; minSeg: number; maxSeg: number };
  horario: { ligado: boolean; inicio: string; fim: string; dias: number[] };
  iaPorConversa: { ligado: boolean; valor: number };
  iaPorDia: { ligado: boolean; valor: number };
  iaAtraso: { ligado: boolean; minSeg: number; maxSeg: number };
  teto: { ligado: boolean; valorReais: number };
};

type Props = {
  subTab: SystemSubTab;
  onSubTabChange: (next: SystemSubTab) => void;
  initialGroup?: string;
  data: BootstrapData;
  mcpSnippet: string;
  refreshBootstrap: () => Promise<void>;
  onOpenOnboarding: () => void;
  onToast: (msg: string) => void;
};

const GROUP_ICONS: Record<string, React.ReactNode> = {
  ia: <Sparkles size={17} />,
  whatsapp: <MessageSquare size={17} />,
  agenda: <Calendar size={17} />,
  midia: <Target size={17} />,
  checkout: <CreditCard size={17} />,
  voz: <Volume2 size={17} />,
  transcricao: <Mic size={17} />,
  email: <Mail size={17} />,
  apis_externas: <Globe size={17} />,
  mcp: <Plug size={17} />,
};

const GROUP_ORDER = ['ia', 'whatsapp', 'agenda', 'midia', 'checkout', 'voz', 'transcricao', 'email', 'apis_externas', 'mcp'];

const PROVIDER_MONOGRAM: Record<string, string> = {
  baileys: 'WA',
  evolution: 'Ev',
  meta: 'Me',
  zapi: 'ZA',
  anthropic: 'Cl',
  openai: 'AI',
  gemini: 'Ge',
  grok: 'xA',
  deepseek: 'DS',
  openrouter: 'OR',
  ollama: '</>',
  builtin: 'BR',
  elevenlabs: '11',
  voicestudio: 'VS',
  groq: 'gq',
  deepgram: 'DG',
  pix_manual: 'Pix',
  mercadopago: 'MP',
  stripe: 'St',
  asaas: 'As',
  resend: 'Re',
  google_calendar: 'GC',
  datajud_cnj: 'DJ',
  webhook_padrao: 'WH',
  mcp_local: 'MCP',
};

const DAYS_PT = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'ZF';
  return (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
}

function formatDateShort(iso: string | null) {
  if (!iso) return 'nunca usada';
  try {
    return new Date(iso).toLocaleDateString('ar', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

export function ConnectionsHub({
  subTab,
  onSubTabChange,
  initialGroup,
  data,
  mcpSnippet,
  refreshBootstrap,
  onOpenOnboarding,
  onToast,
}: Props) {
  // Connections state
  const [groups, setGroups] = useState<GroupDef[]>([]);
  const [resumo, setResumo] = useState<Record<string, GroupSummary>>({});
  const [webhooks, setWebhooks] = useState<Record<string, string[]>>({});
  const [selectedGroupId, setSelectedGroupId] = useState<string>(initialGroup || 'whatsapp');
  const [selectedProviderId, setSelectedProviderId] = useState<string>('');
  const [configOpen, setConfigOpen] = useState(false);
  const [fieldValues, setFieldValues] = useState<Record<string, string | boolean>>({});
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRemoveProvider, setConfirmRemoveProvider] = useState(false);

  // API keys state
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [apiBase, setApiBase] = useState('');
  const [apiRoutes, setApiRoutes] = useState<ApiRouteItem[]>([]);
  const [agentPrompt, setAgentPrompt] = useState('');
  const [newKeyDrawer, setNewKeyDrawer] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [createdKeyOnce, setCreatedKeyOnce] = useState<string | null>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [selectedApiArea, setSelectedApiArea] = useState<string | null>(null);

  // System config state
  const [sysConfig, setSysConfig] = useState<SystemConfig | null>(null);
  const [dbInfo, setDbInfo] = useState<{ engine: string; path: string }>({ engine: 'SQLite local', path: 'data/crm.sqlite' });
  const [backup, setBackup] = useState<BackupStatus | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [restoreNote, setRestoreNote] = useState('');
  const [openConfigSection, setOpenConfigSection] = useState<string | null>(null);
  const [cfgDraft, setCfgDraft] = useState<Partial<SystemConfig>>({});
  const [newOpDrawer, setNewOpDrawer] = useState(false);
  const [newOp, setNewOp] = useState({ name: '', email: '', role: 'operador' });
  const [confirmRemoveOpId, setConfirmRemoveOpId] = useState<string | null>(null);

  // Guardrails state
  const [guardrails, setGuardrails] = useState<GuardrailsState | null>(null);
  const [guardMetrics, setGuardMetrics] = useState<{ sentToday: number; aiToday: number }>({ sentToday: 0, aiToday: 0 });
  const [editingGuardId, setEditingGuardId] = useState<string | null>(null);
  const [guardDraft, setGuardDraft] = useState<Record<string, unknown>>({});

  // API health & profile photo upload
  const [apiHealth, setApiHealth] = useState<ApiHealthSummary | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // URL do webhook com o token secreto (sem o token o servidor recusa a mensagem).
  const [webhookUrl, setWebhookUrl] = useState('');
  useEffect(() => {
    fetch('/api/whatsapp/webhook-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => info?.token && setWebhookUrl(`${window.location.origin}${info.path}?token=${info.token}`))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialGroup && groups.some((g) => g.id === initialGroup)) {
      setSelectedGroupId(initialGroup);
    }
  }, [initialGroup, groups]);

  const loadConnections = useCallback(async () => {
    const r = await fetch('/api/system/connections');
    const out = await r.json();
    if (out.ok) {
      const sorted = [...(out.groups || [])].sort(
        (a: GroupDef, b: GroupDef) =>
          (GROUP_ORDER.indexOf(a.id) === -1 ? 99 : GROUP_ORDER.indexOf(a.id)) -
          (GROUP_ORDER.indexOf(b.id) === -1 ? 99 : GROUP_ORDER.indexOf(b.id))
      );
      setGroups(sorted);
      setResumo(out.resumo || {});
      setWebhooks(out.webhooks || {});
    }
  }, []);

  const loadApiHealth = useCallback(async () => {
    try {
      const r = await fetch('/api/system/apis/health');
      const out = await r.json();
      if (out.ok) setApiHealth(out);
    } catch {
      /* ignore */
    }
  }, []);

  const loadKeys = useCallback(async () => {
    const r = await fetch('/api/system/keys');
    const out = await r.json();
    if (out.ok) {
      setKeys(out.keys || []);
      setApiBase(out.base || '');
      setApiRoutes(out.routes || []);
      setAgentPrompt(out.prompt || '');
    }
  }, []);

  const loadSystemConfig = useCallback(async () => {
    const r = await fetch('/api/system/config');
    const out = await r.json();
    if (out.ok) {
      setSysConfig(out.config);
      setCfgDraft(out.config);
      if (out.database) setDbInfo(out.database);
    }
  }, []);

  const loadBackup = useCallback(async () => {
    try {
      const r = await fetch('/api/backup/diagnose');
      const out = await r.json();
      if (r.ok) setBackup(out);
    } catch {
      /* بدون شبكة: البطاقة تبقى كما هي */
    }
  }, []);

  const restoreNow = async () => {
    setBackupBusy(true);
    setRestoreNote('');
    try {
      const r = await fetch('/api/backup/restore', { method: 'POST' });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error || `استجاب الخادم ${r.status}`);
      await loadBackup();
      if (out.lastRestoreCount > 0) {
        setRestoreNote(
          out.restartRequired
            ? `تمت استعادة ${out.lastRestoreCount} ملف، لكن الاتصالات المفتوحة لم تتحدث. أعد تشغيل الخدمة مرة واحدة.`
            : `تمت استعادة ${out.lastRestoreCount} ملف واستُخدمت فوراً بدون إعادة تشغيل.${out.whatsappReconnectRequired ? ' جلسة واتساب استُعيدت: اضغط اتصال إذا انفصل.' : ''}`
        );
        onToast(`تمت استعادة ${out.lastRestoreCount} ملف من النسخة الاحتياطية`);
      } else if (out.lastRestoreError) {
        setRestoreNote(out.lastRestoreError);
        onToast('الاستعادة فيها مشكلة. راجع الخبر الأحمر في البطاقة.');
      } else {
        setRestoreNote('ما في ملف يحتاج استعادة. البيانات المحلية أحدث من النسخ.');
        onToast('ما في حاجة للاستعادة');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذّر الاتصال بالخادم.';
      setRestoreNote(`تعذّرت الاستعادة: ${message}`);
      onToast(`تعذّرت الاستعادة: ${message}`);
    } finally {
      setBackupBusy(false);
      setConfirmRestore(false);
    }
  };

  const loadGuardrails = useCallback(async () => {
    const r = await fetch('/api/system/guardrails');
    const out = await r.json();
    if (out.ok) {
      setGuardrails(out.guardrails);
      setGuardMetrics(out.metrics || { sentToday: 0, aiToday: 0 });
    }
  }, []);

  useEffect(() => {
    loadConnections();
    loadKeys();
    loadSystemConfig();
    loadGuardrails();
    loadApiHealth();
    loadBackup();
  }, [loadConnections, loadKeys, loadSystemConfig, loadGuardrails, loadApiHealth, loadBackup]);

  const activeGroup = useMemo(() => groups.find((g) => g.id === selectedGroupId) || groups[0] || null, [groups, selectedGroupId]);
  const groupSummary = activeGroup ? resumo[activeGroup.id] || { ativo: null, provedores: {} } : { ativo: null, provedores: {} };

  useEffect(() => {
    if (!activeGroup) return;
    const exists = activeGroup.provedores.some((p) => p.id === selectedProviderId);
    if (!exists) {
      setSelectedProviderId(groupSummary.ativo || activeGroup.provedores[0]?.id || '');
    }
  }, [activeGroup, groupSummary.ativo, selectedProviderId]);

  const activeProvider = useMemo(
    () => activeGroup?.provedores.find((p) => p.id === selectedProviderId) || activeGroup?.provedores[0] || null,
    [activeGroup, selectedProviderId]
  );

  useEffect(() => {
    setConfigOpen(false);
    setTestResult(null);
    setConfirmRemoveProvider(false);
    setError('');
    if (!activeProvider || !activeGroup) return;
    const saved = resumo[activeGroup.id]?.provedores?.[activeProvider.id];
    const next: Record<string, string | boolean> = {};
    for (const c of activeProvider.campos) {
      if (c.tipo === 'booleano') next[c.id] = saved?.[c.id]?.mostra === 'true';
      else if (c.secreto) next[c.id] = '';
      else next[c.id] = saved?.[c.id]?.mostra || '';
    }
    setFieldValues(next);
  }, [activeGroup, activeProvider, resumo]);

  const copyText = async (text: string, label: string) => {
    onToast((await copyToClipboard(text)) ? `${label} copiado` : 'تعذّر النسخ');
  };

  // --- Connection Actions ---
  const saveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !activeProvider || busy) return;
    setBusy(true); setError(''); setTestResult(null);
    try {
      const r = await fetch(`/api/system/connections/${activeGroup.id}/${activeProvider.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fieldValues, activate: true }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّر الحفظ.');
      setResumo(out.resumo || {});
      setConfigOpen(false);
      await refreshBootstrap();
      onToast(`${activeProvider.nome} محفوظ ومفعّل`);
      // Auto-test right after saving
      const tr = await fetch(`/api/system/connections/${activeGroup.id}/${activeProvider.id}/test`, { method: 'POST' });
      const tout = await tr.json();
      setTestResult({ ok: Boolean(tout.ok), text: tout.ok ? tout.message : tout.error });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل حفظ الاتصال.');
    } finally {
      setBusy(false);
    }
  };

  const activateProvider = async () => {
    if (!activeGroup || !activeProvider || busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch(`/api/system/connections/${activeGroup.id}/${activeProvider.id}/activate`, { method: 'POST' });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّر التفعيل.');
      setResumo(out.resumo || {});
      await refreshBootstrap();
      onToast(`${activeProvider.nome} قيد الاستخدام الآن`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر التفعيل.');
    } finally {
      setBusy(false);
    }
  };

  const testProvider = async () => {
    if (!activeGroup || !activeProvider || busy) return;
    setBusy(true); setError(''); setTestResult(null);
    try {
      const r = await fetch(`/api/system/connections/${activeGroup.id}/${activeProvider.id}/test`, { method: 'POST' });
      const out = await r.json();
      setTestResult({ ok: Boolean(out.ok), text: out.ok ? out.message : out.error });
    } catch {
      setTestResult({ ok: false, text: 'خطأ في الشبكة أثناء الاختبار.' });
    } finally {
      setBusy(false);
    }
  };

  const removeProvider = async () => {
    if (!activeGroup || !activeProvider || busy) return;
    if (!confirmRemoveProvider) {
      setConfirmRemoveProvider(true);
      return;
    }
    setBusy(true); setError('');
    try {
      const r = await fetch(`/api/system/connections/${activeGroup.id}/${activeProvider.id}`, { method: 'DELETE' });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّر الحذف.');
      setResumo(out.resumo || {});
      setConfirmRemoveProvider(false);
      setConfigOpen(false);
      await refreshBootstrap();
      onToast(`تم حذف مفاتيح ${activeProvider.nome}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الحذف.');
    } finally {
      setBusy(false);
    }
  };

  // --- API Keys Actions ---
  const createKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/system/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّر إنشاء المفتاح.');
      setCreatedKeyOnce(out.key);
      setNewKeyName('');
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إنشاء المفتاح.');
    } finally {
      setBusy(false);
    }
  };

  const revokeKey = async (id: string) => {
    if (confirmRevokeId !== id) {
      setConfirmRevokeId(id);
      return;
    }
    setBusy(true);
    try {
      await fetch(`/api/system/keys/${id}/revoke`, { method: 'POST' });
      setConfirmRevokeId(null);
      await loadKeys();
      onToast('Chave revogada');
    } finally {
      setBusy(false);
    }
  };

  // --- System Config Actions ---
  const saveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/system/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfgDraft),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّر الحفظ.');
      setSysConfig(out.config);
      setCfgDraft(out.config);
      setOpenConfigSection(null);
      await refreshBootstrap();
      emitZapFlowSync(['system']);
      onToast('تم حفظ الإعدادات');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الحفظ.');
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarFile = async (file: File) => {
    setError('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('صيغة غير صالحة. استخدم PNG أو JPEG أو WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('الصورة كبيرة جداً. الحد الأقصى 2 ميغابايت.');
      return;
    }
    setAvatarBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('فشل قراءة ملف الصورة.'));
        reader.readAsDataURL(file);
      });
      const r = await fetch('/api/system/profile/avatar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّر تحديث الصورة.');
      setSysConfig(out.config);
      setCfgDraft(out.config);
      await refreshBootstrap();
      emitZapFlowSync(['system']);
      onToast('تم تحديث صورة الملف الشخصي');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال الصورة.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    setError('');
    try {
      const r = await fetch('/api/system/profile/avatar', { method: 'DELETE' });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّرت إزالة الصورة.');
      setSysConfig(out.config);
      setCfgDraft(out.config);
      await refreshBootstrap();
      emitZapFlowSync(['system']);
      onToast('تمت إزالة صورة الملف الشخصي');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حذف الصورة.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const addOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOp.name.trim() || !newOp.email.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/system/operators', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newOp),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'تعذّرت الإضافة.');
      setSysConfig(out.config);
      setNewOp({ name: '', email: '', role: 'operador' });
      setNewOpDrawer(false);
      onToast('Operador adicionado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الإضافة.');
    } finally {
      setBusy(false);
    }
  };

  const removeOperator = async (id: string) => {
    if (confirmRemoveOpId !== id) {
      setConfirmRemoveOpId(id);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch(`/api/system/operators/${id}`, { method: 'DELETE' });
      const out = await r.json();
      if (out.ok) {
        setSysConfig(out.config);
        setConfirmRemoveOpId(null);
        onToast('تم حذف المشغّل');
      }
    } finally {
      setBusy(false);
    }
  };

  // --- Guardrails Actions ---
  const toggleGuardrail = async (id: keyof GuardrailsState) => {
    if (!guardrails || busy) return;
    setBusy(true);
    try {
      const nextVal = !guardrails[id].ligado;
      const r = await fetch(`/api/system/guardrails/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ligado: nextVal }),
      });
      const out = await r.json();
      if (out.ok) {
        setGuardrails(out.guardrails);
        onToast(nextVal ? 'Trava ligada' : 'Trava desligada');
      }
    } finally {
      setBusy(false);
    }
  };

  const saveGuardrailPatch = async (id: keyof GuardrailsState, patch: Record<string, unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/system/guardrails/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const out = await r.json();
      if (out.ok) {
        setGuardrails(out.guardrails);
        setEditingGuardId(null);
        onToast('Trava atualizada');
      }
    } finally {
      setBusy(false);
    }
  };

  const apiAreas = useMemo(() => [...new Set(apiRoutes.map((r) => r.area))], [apiRoutes]);
  const activeGuardCount = useMemo(() => (guardrails ? Object.values(guardrails).filter((g) => g.ligado).length : 0), [guardrails]);
  const connectedGroupsCount = useMemo(() => groups.filter((g) => Boolean(resumo[g.id]?.ativo)).length, [groups, resumo]);
  const activeKeysCount = useMemo(() => keys.filter((k) => Boolean(k.active)).length, [keys]);

  const savedCurrent = activeGroup && activeProvider ? resumo[activeGroup.id]?.provedores?.[activeProvider.id] : undefined;
  const isCurrentActive = Boolean(activeGroup && activeProvider && groupSummary.ativo === activeProvider.id);

  return (
    <div className="miolo sys-hub">
      <div className="toolbar-linha sys-toolbar">
        <div className="segmentado" role="tablist" aria-label="وحدات النظام">
          <button type="button" role="tab" aria-selected={subTab === 'provedores'} className={subTab === 'provedores' ? 'active' : ''} onClick={() => onSubTabChange('provedores')}>
            التوصيلات
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'chaves'} className={subTab === 'chaves' ? 'active' : ''} onClick={() => onSubTabChange('chaves')}>
            API والمفاتيح
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'configuracoes'} className={subTab === 'configuracoes' ? 'active' : ''} onClick={() => onSubTabChange('configuracoes')}>
            الحساب والنظام
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'travas'} className={subTab === 'travas' ? 'active' : ''} onClick={() => onSubTabChange('travas')}>
            القيود ({activeGuardCount})
          </button>
          <button type="button" role="tab" aria-selected={subTab === 'tema'} className={subTab === 'tema' ? 'active' : ''} onClick={() => onSubTabChange('tema')}>
            المظهر
          </button>
        </div>
        <div className="sys-top-actions">
          <button type="button" className="btn" onClick={onOpenOnboarding}>
            <Rocket size={15} /> الخطوات الأولى
          </button>
          {subTab === 'chaves' && (
            <button type="button" className="btn btn-acao" onClick={() => { setCreatedKeyOnce(null); setNewKeyName(''); setNewKeyDrawer(true); setError(''); }}>
              <Plus size={15} /> مفتاح جديد
            </button>
          )}
        </div>
      </div>

      {error && <p className="proposal-error" role="alert">{error}</p>}

      {/* === SUB-ABA 1: CONEXÕES (Bento Health + 7 grupos Garimpo) === */}
      {subTab === 'provedores' && activeGroup && activeProvider && (
        <div className="sys-section">
          <div className="bento-grid-4">
            <article className="bento-card sys-bento-click" onClick={() => { setSelectedGroupId('whatsapp'); setSelectedProviderId(resumo.whatsapp?.ativo || 'baileys'); }}>
              <div className="bento-head">
                <div>
                  <div className="bento-title">WhatsApp</div>
                  <div className="bento-sub">{resumo.whatsapp?.ativo ? `Ativo: ${resumo.whatsapp.ativo}` : 'بانتظار الاتصال'}</div>
                </div>
                <span className="bento-arrow"><ArrowUpRight size={15} /></span>
              </div>
              <div className="bento-big">{data.whatsapp.status === 'connected' ? 'متصل' : 'Offline'}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">القناة الرئيسية</span>
                <div className={`bento-switch ${data.whatsapp.status === 'connected' || Boolean(resumo.whatsapp?.ativo) ? 'on' : ''}`}>
                  <span className="bento-switch-knob" />
                </div>
              </div>
            </article>

            <article className="bento-card bento-dark-accent sys-bento-click" onClick={() => { setSelectedGroupId('voz'); setSelectedProviderId(resumo.voz?.ativo || 'builtin'); }}>
              <div className="bento-head">
                <div>
                  <div className="bento-title">الصوت والتدوين الصوتي</div>
                  <div className="bento-sub">{resumo.voz?.ativo === 'builtin' || !resumo.voz?.ativo ? 'صوت عربي مجاني' : resumo.voz.ativo}</div>
                </div>
                <span className="selo selo-ok">جاهز</span>
              </div>
              <AudioWave color="var(--pastel-lilas)" />
              <div className="bento-meta-row">
                <span className="bento-meta-k">النسخ النصي</span>
                <span className="bento-meta-v">{resumo.transcricao?.ativo || 'opcional'}</span>
              </div>
            </article>

            <article className="bento-card sys-bento-click" onClick={() => { setSelectedGroupId('ia'); setSelectedProviderId(resumo.ia?.ativo || 'anthropic'); }}>
              <div className="bento-head">
                <div>
                  <div className="bento-title">الذكاء الاصطناعي (BYOK)</div>
                  <div className="bento-sub">{data.aiConfig.model || '7 provedores'}</div>
                </div>
                <span className="bento-arrow"><ArrowUpRight size={15} /></span>
              </div>
              <div className="bento-main-row">
                <div className="bento-big">{(resumo.ia?.ativo || 'OFF').toUpperCase()}</div>
                <RingGauge percent={resumo.ia?.ativo ? 100 : 0} label={resumo.ia?.ativo ? 'ON' : 'OFF'} color={resumo.ia?.ativo ? 'var(--ok)' : 'var(--alerta)'} />
              </div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">تشفير محلي</span>
                <span className="bento-meta-v">AES-256</span>
              </div>
            </article>

            <article className="bento-card bento-lime-accent sys-bento-click" onClick={onOpenOnboarding}>
              <div className="bento-head">
                <div>
                  <div className="bento-title">الجاهزية</div>
                  <div className="bento-sub">المساعد الموجّه</div>
                </div>
                <span className="bento-arrow"><Rocket size={15} /></span>
              </div>
              <div className="bento-big">{connectedGroupsCount}/{groups.length || 8}</div>
              <SegmentBlocks filled={Math.round((connectedGroupsCount / Math.max(1, groups.length)) * 5)} total={5} color="var(--tinta-1)" />
            </article>
          </div>

          <nav className="sys-group-grid" aria-label="مجموعات الاتصال">
            {groups.map((g) => {
              const sel = g.id === activeGroup.id;
              const activeId = resumo[g.id]?.ativo;
              const activeName = g.provedores.find((pp) => pp.id === activeId)?.nome;
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-current={sel ? 'page' : undefined}
                  className={`sys-group-card ${sel ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedGroupId(g.id);
                    setSelectedProviderId(resumo[g.id]?.ativo || g.provedores[0]?.id || '');
                  }}
                >
                  <span className="sys-icon-chip">{GROUP_ICONS[g.id] || <Plug size={17} />}</span>
                  <span className="sys-group-meta">
                    <strong>{g.nome}</strong>
                    <span className="sys-group-status">
                      <span className={`sys-dot ${activeId ? 'on' : 'off'}`} />
                      <span>{activeName || 'غير مفعّل'}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          {activeGroup.multiplo && (
            <div className="sys-provider-grid" role="tablist" aria-label={activeGroup.pergunta}>
              {activeGroup.provedores.map((p) => {
                const sel = p.id === activeProvider.id;
                const emUso = groupSummary.ativo === p.id;
                const temSalvo = Boolean(groupSummary.provedores[p.id]);
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={sel}
                    className={`sys-provider-card ${sel ? 'active' : ''}`}
                    onClick={() => setSelectedProviderId(p.id)}
                  >
                    <span className="sys-provider-top">
                      <span className="sys-brand-tile">{PROVIDER_MONOGRAM[p.id] || p.id.slice(0, 2).toUpperCase()}</span>
                      <span style={{ display: 'inline-flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {p.oficial && <span className="selo selo-ok">رسمي</span>}
                        {p.riscoBan && <span className="selo selo-alerta">غير رسمي · خطر الحظر</span>}
                        {emUso ? (
                          <span className="selo selo-ok"><Check size={12} /> قيد الاستخدام</span>
                        ) : temSalvo ? (
                          <span className="selo">محفوظ</span>
                        ) : null}
                      </span>
                    </span>
                    <span className="sys-provider-body">
                      <strong>{p.nome}</strong>
                      <span>{p.resumo}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {activeGroup.id === 'apis_externas' && apiHealth && (
            <section className="sys-api-health-box">
              <div className="sys-api-health-head">
                <div>
                  <strong>مكتبة API العامة ({apiHealth.total})</strong>
                  <small>
                    {apiHealth.verified} تم التحقق منها ببيانات حقيقية · {apiHealth.attentionCount} تحت مراقبة خارجية (تقطع أو حدود من جهات أخرى)
                  </small>
                </div>
                <span className="selo selo-ok mono">
                  {apiHealth.verified}/{apiHealth.total} OK
                </span>
              </div>
              {apiHealth.attentionItems.length > 0 && (
                <ul className="sys-api-health-list">
                  {apiHealth.attentionItems.map((it) => {
                    const statusPt =
                      it.healthStatus === 'rate_limited'
                        ? 'limite externo'
                        : it.healthStatus === 'timeout'
                          ? 'tempo limite'
                          : it.healthStatus === 'requires_auth'
                            ? 'exige credencial'
                            : 'غير مستقر خارجياً';
                    return (
                    <li key={it.id}>
                      <strong>{it.name}</strong>
                      <span className="selo selo-alerta" style={{ alignSelf: 'flex-start' }}>{statusPt}</span>
                      <small>{it.validationNote}</small>
                    </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          <section className="sys-detail-card">
            <div className="sys-detail-head">
              <span className="sys-brand-tile lg">{PROVIDER_MONOGRAM[activeProvider.id] || activeProvider.id.slice(0, 2).toUpperCase()}</span>
              <div className="sys-detail-info">
                <div className="sys-detail-title-row">
                  <h3>{activeProvider.nome}</h3>
                  {isCurrentActive ? (
                    <span className="selo selo-ok">مفعّل</span>
                  ) : savedCurrent ? (
                    <span className="selo">محفوظ، غير مستخدم</span>
                  ) : (
                    <span className="selo selo-alerta">غير مضبوط</span>
                  )}
                </div>
                <p>{activeProvider.resumo}</p>
                {activeGroup.id === 'ia' && groupSummary.envProvider === activeProvider.id && (
                  <p className="sys-env-note">
                    المفتاح يأتي من إعدادات الخادم (متغيرات البيئة) وليس من قاعدة البيانات. المفتاح المحفوظ في قاعدة البيانات يبقى له الأولوية عند وجوده.
                  </p>
                )}
                {activeProvider.ondePegar && (
                  <a href={activeProvider.ondePegar.link} target="_blank" rel="noreferrer" className="sys-ext-link">
                    من أين تحصل عليه: {activeProvider.ondePegar.texto} <ExternalLink size={12} />
                  </a>
                )}
              </div>
              <div className="sys-detail-actions">
                {savedCurrent && !isCurrentActive && (
                  <button type="button" className="btn btn-acao" disabled={busy} onClick={activateProvider}>
                    استخدام هذا
                  </button>
                )}
                {(savedCurrent || activeProvider.nativo) && (
                  <button type="button" className="btn" disabled={busy} onClick={testProvider}>
                    اختبار
                  </button>
                )}
              </div>
            </div>

            {testResult && (
              <div className={`sys-test-banner ${testResult.ok ? 'ok' : 'err'}`} role="الحالة">
                {testResult.ok ? <Check size={15} /> : <X size={15} />}
                <span>{testResult.text}</span>
              </div>
            )}

            {/* Official Meta Cloud API Webhook Helper */}
            {activeGroup.id === 'whatsapp' && activeProvider.id !== 'baileys' && (
              <div className="sys-native-box">
                <div className="sys-native-row">
                  <div>
                    <strong>رابط Webhook ({activeProvider.nome})</strong>
                    <p>
                      {activeProvider.id === 'meta'
                        ? 'سجّل هذا الرابط في Meta for Developers (WhatsApp → الإعدادات → Webhook) باستخدام رمز التحقق نفسه أدناه.'
                        : 'سجّل هذا الرابط كـ Webhook للرسائل الواردة في بوابتك.'}{' '}
                      له رمز سري: لا تنشره.
                    </p>
                    <p className="mono" style={{ marginTop: 4, wordBreak: 'break-all' }}>{webhookUrl || 'جارٍ التحميل…'}</p>
                  </div>
                  <button
                    type="button"
                    className="btn"
                    disabled={!webhookUrl}
                    onClick={() => copyText(webhookUrl, 'رابط Webhook')}
                  >
                    <Copy size={14} /> نسخ Webhook
                  </button>
                </div>
              </div>
            )}

            {/* Unofficial WhatsApp Ban Risk Warning Banner */}
            {activeGroup.id === 'whatsapp' && activeProvider.riscoBan && (
              <div className="sys-test-banner err" role="alert">
                <AlertTriangle size={15} />
                <span>
                  <strong>API غير رسمية — خطر الحظر:</strong> {activeProvider.nome} تستخدم أتمتة خارج API Meta الرسمية وقد تؤدي إلى حظر الرقم. للإنتاج في CRM، استخدم <strong>API Meta الرسمية (Cloud API)</strong>.
                </span>
              </div>
            )}

            {/* Native Baileys QR panel */}
            {activeGroup.id === 'whatsapp' && activeProvider.id === 'baileys' && (
              <div className="sys-native-box">
                <div className="onb-wa-warn" role="note">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>Baileys غير رسمي.</strong>
                    <p>
                      يحاكي WhatsApp Web دون موافقة Meta. الإرسال الجماعي أو التلقائي لمن لا يعرفك قد
                      <strong> حظر الرقم</strong>. للإنتاج في CRM، استخدم <strong>Meta Cloud API (الرسمية)</strong>.
                    </p>
                  </div>
                </div>
                <div className="sys-native-row">
                  <div>
                    <strong>حالة Baileys المحلي</strong>
                    <p>{data.whatsapp.connectedUser ? `متصل باسم ${data.whatsapp.connectedUser.name}` : `Estado atual: ${data.whatsapp.status}`}</p>
                  </div>
                  <div className="sys-detail-actions">
                    <button
                      type="button"
                      className="btn btn-acao"
                      onClick={async () => {
                        await fetch('/api/whatsapp/connect', { method: 'POST' });
                        await refreshBootstrap();
                        await loadConnections();
                        onToast('جارٍ إنشاء رمز QR لـ WhatsApp…');
                      }}
                    >
                      <QrCode size={15} /> إنشاء رمز QR
                    </button>
                    <button
                      type="button"
                      className="btn btn-perigo"
                      onClick={async () => {
                        await fetch('/api/whatsapp/disconnect', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ wipe: true }),
                        });
                        await refreshBootstrap();
                        await loadConnections();
                        onToast('أُنهيت جلسة WhatsApp');
                      }}
                    >
                      Desconectar
                    </button>
                  </div>
                </div>
                {data.whatsapp.qrDataUrl && (
                  <div className="sys-qr-wrap">
                    <img src={data.whatsapp.qrDataUrl} alt="رمز QR لربط WhatsApp" width={200} height={200} />
                    <span>امسحه في WhatsApp من الأجهزة المتصلة</span>
                  </div>
                )}
                {data.whatsapp.lastError && <p className="proposal-error">{data.whatsapp.lastError}</p>}
              </div>
            )}

            {/* Native Google Calendar & Meet panel */}
            {activeGroup.id === 'agenda' && activeProvider.id === 'google_calendar' && (
              <GoogleCalendarConnectionPanel
                initialStatus={data.googleCalendar}
                refreshBootstrap={refreshBootstrap}
                onToast={onToast}
              />
            )}

            {/* Native MCP panel */}
            {activeGroup.id === 'mcp' && (
              <div className="sys-native-box">
                <div className="sys-native-row">
                  <div>
                    <strong>رمز MCP ({data.mcp.toolsCount} أدوات متاحة)</strong>
                    <p className="mono">{data.mcp.token}</p>
                  </div>
                  <div className="sys-detail-actions">
                    <button type="button" className="btn" onClick={() => copyText(data.mcp.token, 'Token MCP')}>
                      <Copy size={14} /> نسخ الرمز
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={async () => {
                        await fetch('/api/mcp/rotate-token', { method: 'POST' });
                        await refreshBootstrap();
                        onToast('Token MCP rotacionado');
                      }}
                    >
                      <RefreshCw size={14} /> تدوير
                    </button>
                  </div>
                </div>
                <pre className="sys-code-block">{mcpSnippet}</pre>
              </div>
            )}

            {/* Saved masked fields summary */}
            {savedCurrent && activeProvider.campos.length > 0 && (
              <dl className="sys-saved-grid">
                {activeProvider.campos.map((c) => (
                  <div key={c.id}>
                    <dt>{c.rotulo}</dt>
                    <dd className={c.secreto ? 'mono' : ''}>
                      {savedCurrent[c.id]?.preenchido ? savedCurrent[c.id].mostra : '—'}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {webhooks[activeProvider.id] && (
              <div className="sys-webhook-bar">
                <span>Webhook</span>
                <code className="mono">{webhooks[activeProvider.id][0]}</code>
                <button type="button" className="btn" onClick={() => copyText(webhooks[activeProvider.id][0], 'Webhook')}>
                  <Copy size={13} /> نسخ
                </button>
              </div>
            )}
          </section>

          {/* Collapsible credentials form (closed by default) */}
          {activeProvider.campos.length > 0 && (
            <section className={`sys-expand ${configOpen ? 'open' : ''}`}>
              <button type="button" className="sys-expand-head" onClick={() => setConfigOpen((v) => !v)}>
                <span className="sys-expand-left">
                  <span className="sys-icon-chip sm"><Lock size={15} /></span>
                  <span>
                    <strong>{savedCurrent ? 'تغيير المفاتيح' : `Configurar ${activeProvider.nome}`}</strong>
                    <small>
                      {savedCurrent
                        ? `${activeProvider.campos.filter((c) => savedCurrent[c.id]?.preenchido).length} من ${activeProvider.campos.length} حقول معبّأة · مشفّرة في القاعدة`
                        : `${activeProvider.campos.filter((c) => !c.opcional).length} حقل مطلوب`}
                    </small>
                  </span>
                </span>
                <span className="sys-expand-right">
                  <span>{configOpen ? 'إغلاق' : savedCurrent ? 'Editar' : 'ضبط'}</span>
                  <ChevronRight size={16} className="sys-chev" />
                </span>
              </button>

              {configOpen && (
                <div className="sys-expand-body">
                  <form onSubmit={saveProvider} className="sys-form">
                    <div className="sys-form-grid">
                      {activeProvider.campos.map((c) =>
                        c.tipo === 'booleano' ? (
                          <label key={c.id} className="sys-check-field">
                            <input
                              type="checkbox"
                              checked={Boolean(fieldValues[c.id])}
                              onChange={(e) => setFieldValues((prev) => ({ ...prev, [c.id]: e.target.checked }))}
                            />
                            <span>{c.rotulo}</span>
                          </label>
                        ) : (
                          <label key={c.id} className="sys-field">
                            <span>
                              {c.rotulo}
                              {c.opcional && <small> · اختياري</small>}
                            </span>
                            <input
                              type={c.secreto ? 'password' : c.tipo === 'url' ? 'url' : 'text'}
                              className={c.secreto ? 'mono' : ''}
                              value={String(fieldValues[c.id] ?? '')}
                              onChange={(e) => setFieldValues((prev) => ({ ...prev, [c.id]: e.target.value }))}
                              placeholder={c.secreto && savedCurrent?.[c.id]?.preenchido ? savedCurrent[c.id].mostra : c.exemplo || ''}
                              autoComplete="off"
                              spellCheck={false}
                              list={c.sugestoes ? `sug-${activeGroup.id}-${activeProvider.id}-${c.id}` : undefined}
                            />
                            {c.sugestoes && (
                              <datalist id={`sug-${activeGroup.id}-${activeProvider.id}-${c.id}`}>
                                {c.sugestoes.map((s) => <option key={s} value={s} />)}
                              </datalist>
                            )}
                            {(c.dica || (c.secreto && savedCurrent?.[c.id]?.preenchido)) && (
                              <small>
                                {c.secreto && savedCurrent?.[c.id]?.preenchido
                                  ? `Guardado (${savedCurrent[c.id].mostra}). اتركه فارغاً للإبقاء على الحالي.`
                                  : c.dica}
                              </small>
                            )}
                          </label>
                        )
                      )}
                    </div>
                    <div className="sys-form-foot">
                      <button type="submit" className="btn btn-acao" disabled={busy}>
                        {busy ? 'Salvando…' : isCurrentActive ? 'حفظ واختبار' : 'حفظ وتفعيل واختبار'}
                      </button>
                      {savedCurrent && (
                        <button type="button" className={`btn ${confirmRemoveProvider ? 'btn-perigo' : ''}`} disabled={busy} onClick={removeProvider}>
                          <Trash2 size={14} /> {confirmRemoveProvider ? 'تأكيد الحذف' : 'Apagar chaves'}
                        </button>
                      )}
                    </div>
                  </form>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* === SUB-ABA 2: API E CHAVES (Bento + Garimpo /chaves) === */}
      {subTab === 'chaves' && (
        <div className="sys-section">
          <div className="bento-grid-3">
            <article className="bento-card">
              <div className="bento-head">
                <div>
                  <div className="bento-title">المفاتيح النشطة</div>
                  <div className="bento-sub">مصادقة Bearer</div>
                </div>
                <span className="bento-arrow" onClick={() => { setCreatedKeyOnce(null); setNewKeyName(''); setNewKeyDrawer(true); setError(''); }} title="إنشاء مفتاح">
                  <Plus size={15} />
                </span>
              </div>
              <div className="bento-big">{activeKeysCount}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">إجمالي المُصدر</span>
                <span className="bento-meta-v">{keys.length}</span>
              </div>
            </article>

            <article className="bento-card">
              <div className="bento-head">
                <div>
                  <div className="bento-title">مسارات API v1</div>
                  <div className="bento-sub">{apiAreas.length} وحدات CRM</div>
                </div>
                <span className="selo selo-ok">متصل</span>
              </div>
              <div className="bento-big">{apiRoutes.length}</div>
              <SegmentBlocks filled={5} total={5} color="var(--azul-eletrico)" />
            </article>

            <article className="bento-card bento-dark-accent">
              <div className="bento-head">
                <div>
                  <div className="bento-title">مواصفة OpenAPI</div>
                  <div className="bento-sub">جاهزة للوكلاء وSDK</div>
                </div>
                <a href="/api/v1/openapi.json" target="_blank" rel="noreferrer" className="bento-arrow" title="فتح OpenAPI JSON">
                  <ArrowUpRight size={15} />
                </a>
              </div>
              <div className="bento-big">v3.1</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">خريطة نقاط النهاية</span>
                <span className="bento-meta-v">/api/v1</span>
              </div>
            </article>
          </div>

          <div className="sys-keys-grid">
            <section className="sys-col">
              <h3 className="sys-col-title">المفاتيح</h3>
              {keys.length > 0 ? (
                <ul className="sys-list">
                  {keys.map((k) => (
                    <li key={k.id} className={`sys-key-item ${k.active ? '' : 'revoked'}`}>
                      <span className="sys-icon-chip sm"><Bot size={16} /></span>
                      <div className="sys-key-meta">
                        <strong>{k.name}</strong>
                        <span className="mono">{k.prefix}•••• · {formatDateShort(k.last_used_at)}</span>
                      </div>
                      {k.active ? (
                        <button type="button" className={`btn ${confirmRevokeId === k.id ? 'btn-perigo' : ''}`} disabled={busy} onClick={() => revokeKey(k.id)}>
                          {confirmRevokeId === k.id ? 'تأكيد' : 'Revogar'}
                        </button>
                      ) : (
                        <span className="selo">ملغى</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="sys-empty-card">
                  <strong>لا يوجد وكيل متصل</strong>
                  <p>أنشئ مفتاحاً ليعمل Claude Code أو Codex أو n8n أو أي أتمتة خارجية على sud-ai.</p>
                </div>
              )}

              <h3 className="sys-col-title spaced">ما تصل إليه API (انقر للفحص)</h3>
              <ul className="sys-areas-grid">
                {apiAreas.map((area) => {
                  const sel = selectedApiArea === area;
                  return (
                    <li key={area}>
                      <button
                        type="button"
                        className={`sys-area-chip ${sel ? 'active' : ''}`}
                        onClick={() => setSelectedApiArea(sel ? null : area)}
                      >
                        <strong>{area}</strong>
                        <span className="mono">{apiRoutes.filter((r) => r.area === area).length} مسارات</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {selectedApiArea && (
                <ul className="sys-route-list">
                  {apiRoutes.filter((r) => r.area === selectedApiArea).map((r) => (
                    <li key={`${r.method}-${r.path}`}>
                      <span className={`sys-method ${r.method.toLowerCase()}`}>{r.method}</span>
                      <code className="mono">{r.path}</code>
                      <span>{r.summary}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="sys-col">
              <div className="sys-terminal">
                <div className="sys-terminal-head">
                  <span className="sys-terminal-dots" aria-hidden><i /><i /><i /></span>
                  <span>للصقها في وكيلك</span>
                  <button type="button" className="sys-terminal-copy" onClick={() => copyText(agentPrompt, 'توجيه الوكيل')}>
                    <Copy size={12} /> نسخ
                  </button>
                </div>
                <pre className="mono">{agentPrompt}</pre>
              </div>

              <div className="sys-terminal">
                <div className="sys-terminal-head">
                  <span>أول نداء</span>
                  <button
                    type="button"
                    className="sys-terminal-copy"
                    onClick={() => copyText(`curl ${apiBase}/api/v1 -H "Authorization: Bearer zf_..."`, 'Comando curl')}
                  >
                    <Copy size={12} /> نسخ
                  </button>
                </div>
                <pre className="mono">{`curl ${apiBase}/api/v1 \\\n  -H "Authorization: Bearer zf_..."`}</pre>
              </div>

              <p className="sys-doc-note">
                خريطة API الكاملة في <a href="/api/v1" target="_blank" rel="noreferrer" className="mono">/api/v1</a> ومواصفة OpenAPI في{' '}
                <a href="/api/v1/openapi.json" target="_blank" rel="noreferrer" className="mono">/api/v1/openapi.json</a>.
              </p>
            </section>
          </div>
        </div>
      )}

      {/* === SUB-ABA 3: CONTA E SISTEMA (Garimpo /conta) === */}
      {subTab === 'configuracoes' && sysConfig && (
        <div className="sys-account-wrap">
          <section className="sys-profile-card">
            <div className="sys-profile-left">
              {sysConfig.operatorAvatar ? (
                <img
                  src={sysConfig.operatorAvatar}
                  alt={sysConfig.operatorName}
                  width={56}
                  height={56}
                  className="sys-avatar-img"
                />
              ) : (
                <span className="sys-avatar">{initials(sysConfig.operatorName)}</span>
              )}
              <div>
                <h3>{sysConfig.operatorName}</h3>
                <p>
                  {sysConfig.operatorRole ? `${sysConfig.operatorRole} · ` : ''}
                  {sysConfig.operatorEmail}
                </p>
                {sysConfig.operatorBio && <small className="sys-profile-bio">{sysConfig.operatorBio}</small>}
              </div>
            </div>

            <div className="sys-profile-photo-actions">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAvatarFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn"
                disabled={avatarBusy}
                onClick={() => avatarInputRef.current?.click()}
              >
                <Camera size={14} /> {avatarBusy ? 'Enviando…' : sysConfig.operatorAvatar ? 'Alterar foto' : 'Adicionar foto'}
              </button>
              {sysConfig.operatorAvatar && (
                <button
                  type="button"
                  className="btn btn-quieto"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                >
                  <Trash2 size={14} /> إزالة الصورة
                </button>
              )}
            </div>
          </section>

          <h4 className="sys-label-caps">أنت</h4>
          <section className={`sys-expand ${openConfigSection === 'profile' ? 'open' : ''}`}>
            <button type="button" className="sys-expand-head" onClick={() => setOpenConfigSection((v) => (v === 'profile' ? null : 'profile'))}>
              <span className="sys-expand-left">
                <span className="sys-icon-chip sm"><User size={15} /></span>
                <span>
                  <strong>الملف الشخصي والمهني</strong>
                  <small>
                    {sysConfig.operatorName} · {sysConfig.operatorRole || 'المسؤول'} · {sysConfig.operatorEmail}
                  </small>
                </span>
              </span>
              <span className="sys-expand-right">
                <span>{openConfigSection === 'profile' ? 'إغلاق' : 'Editar'}</span>
                <ChevronRight size={16} className="sys-chev" />
              </span>
            </button>
            {openConfigSection === 'profile' && (
              <div className="sys-expand-body">
                <form onSubmit={saveConfig} className="sys-form">
                  <div className="sys-form-grid">
                    <label className="sys-field">
                      <span>الاسم</span>
                      <input value={cfgDraft.operatorName || ''} onChange={(e) => setCfgDraft((p) => ({ ...p, operatorName: e.target.value }))} />
                    </label>
                    <label className="sys-field">
                      <span>بريد الدخول</span>
                      <input type="email" value={cfgDraft.operatorEmail || ''} onChange={(e) => setCfgDraft((p) => ({ ...p, operatorEmail: e.target.value }))} />
                    </label>
                    <label className="sys-field">
                      <span>المنصب أو الوظيفة</span>
                      <input placeholder="مثال: مؤسس، مدير مبيعات" value={cfgDraft.operatorRole || ''} onChange={(e) => setCfgDraft((p) => ({ ...p, operatorRole: e.target.value }))} />
                    </label>
                    <label className="sys-field">
                      <span>الهاتف / WhatsApp</span>
                      <input placeholder="مثال: ‎+249 9x xxx xxxx" value={cfgDraft.operatorPhone || ''} onChange={(e) => setCfgDraft((p) => ({ ...p, operatorPhone: e.target.value }))} />
                    </label>
                  </div>
                  <label className="sys-field" style={{ marginTop: 10 }}>
                    <span>نبذة مهنية / توقيع قصير</span>
                    <input placeholder="مثال: عمليات مبيعات ودعم استشاري" maxLength={240} value={cfgDraft.operatorBio || ''} onChange={(e) => setCfgDraft((p) => ({ ...p, operatorBio: e.target.value }))} />
                  </label>
                  <div className="sys-form-foot">
                    <button type="submit" className="btn btn-acao" disabled={busy}>حفظ الملف الشخصي</button>
                  </div>
                </form>
              </div>
            )}
          </section>

          <h4 className="sys-label-caps">النظام</h4>
          <section className={`sys-expand ${openConfigSection === 'system' ? 'open' : ''}`}>
            <button type="button" className="sys-expand-head" onClick={() => setOpenConfigSection((v) => (v === 'system' ? null : 'system'))}>
              <span className="sys-expand-left">
                <span className="sys-icon-chip sm"><Sparkles size={15} /></span>
                <span>
                  <strong>الاسم والعنوان والعروض</strong>
                  <small>{sysConfig.systemName} · {sysConfig.appUrl || 'عنوان محلي تلقائي'} · صلاحية العروض {sysConfig.proposalValidityDays} أيام</small>
                </span>
              </span>
              <span className="sys-expand-right">
                <span>{openConfigSection === 'system' ? 'إغلاق' : 'تعديل'}</span>
                <ChevronRight size={16} className="sys-chev" />
              </span>
            </button>
            {openConfigSection === 'system' && (
              <div className="sys-expand-body">
                <form onSubmit={saveConfig} className="sys-form">
                  <div className="sys-form-grid">
                    <label className="sys-field">
                      <span>اسم النظام</span>
                      <input value={cfgDraft.systemName || ''} onChange={(e) => setCfgDraft((p) => ({ ...p, systemName: e.target.value }))} />
                    </label>
                    <label className="sys-field">
                      <span>العنوان العام (Webhooks والروابط)</span>
                      <input className="mono" placeholder="https://crm.seudominio.com" value={cfgDraft.appUrl || ''} onChange={(e) => setCfgDraft((p) => ({ ...p, appUrl: e.target.value }))} />
                    </label>
                    <label className="sys-field">
                      <span>صلاحية العروض الافتراضية (أيام)</span>
                      <input type="number" min={1} max={365} className="mono" value={cfgDraft.proposalValidityDays ?? 7} onChange={(e) => setCfgDraft((p) => ({ ...p, proposalValidityDays: Number(e.target.value) }))} />
                    </label>
                    <label className="sys-field">
                      <span>المجال الافتراضي</span>
                      <input value={cfgDraft.defaultNiche || 'geral'} onChange={(e) => setCfgDraft((p) => ({ ...p, defaultNiche: e.target.value }))} />
                    </label>
                  </div>
                  <div className="sys-form-foot">
                    <button type="submit" className="btn btn-acao" disabled={busy}>حفظ</button>
                  </div>
                </form>
              </div>
            )}
          </section>

          <div className="sys-info-row">
            <span className="sys-icon-chip sm"><Database size={15} /></span>
            <div>
              <strong>قاعدة البيانات</strong>
              <p>{dbInfo.engine} على <code className="mono">{dbInfo.path}</code>.</p>
            </div>
          </div>

          <section className="folha" style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="folha-titulo">
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Database size={15} /> النسخ الاحتياطي
              </span>
              <span className={`selo ${backup?.configured ? 'selo-ok' : ''}`}>
                {backup ? (backup.configured ? 'مفعّل' : 'غير مضبوط') : 'جارٍ الفحص...'}
              </span>
            </div>

            {!backup && <p style={{ margin: 0, color: 'var(--tinta-2)', fontSize: 13.5 }}>جارٍ قراءة حالة النسخ...</p>}

            {backup && !backup.configured && (
              <p style={{ margin: 0, color: 'var(--tinta-2)', fontSize: 13.5 }}>
                النسخ الاحتياطي غير مضبوط. لازم تضبط بيانات الريبو وكلمة السر في إعدادات الخادم.
              </p>
            )}

            {backup && backup.configured && (
              <div style={{ display: 'grid', gap: 6, fontSize: 13.5, color: 'var(--tinta-2)' }}>
                <span>آخر نسخة مرفوعة: {backup.lastSuccessAt ? new Date(backup.lastSuccessAt).toLocaleString('ar') : 'ما في بعد'}</span>
                <span>آخر استعادة: {backup.lastRestoreAt ? new Date(backup.lastRestoreAt).toLocaleString('ar') : 'ما حصلت بعد'}</span>
                <span>ملفات استُعيدت في آخر مرة: {backup.lastRestoreCount}</span>
                <span>ملفات محلية: {backup.localFileCount ?? 0} · نسخ في GitHub: {backup.remoteSnapshotCount ?? 0}</span>
                {typeof backup.authFileCount === 'number' && backup.authFileCount > 0 && (
                  <span>ملفات جلسة واتساب محفوظة: {backup.authFileCount}</span>
                )}
                {backup.lastRestoreAt &&
                  (backup.restartRequired ? (
                    <span role="alert" style={{ color: '#b45309' }}>
                      الاستعادة تحتاج إعادة تشغيل: الاتصالات المفتوحة لم تتحدث{backup.lastReloadError ? ` (${backup.lastReloadError})` : ''}.
                    </span>
                  ) : (
                    <span style={{ color: '#15803d' }}>آخر استعادة اتعملت من غير إعادة تشغيل.</span>
                  ))}
                {backup.lastRestoreError && (
                  <span role="alert" style={{ color: '#dc2626' }}>خطأ الاستعادة: {backup.lastRestoreError}</span>
                )}
                {backup.lastError && (
                  <span role="alert" style={{ color: '#dc2626' }}>خطأ الرفع: {backup.lastError}</span>
                )}
                {backup.uploadBlocked && (
                  <span role="alert" style={{ color: '#dc2626' }}>
                    الرفع متوقف لحماية النسخ القديمة: {backup.uploadBlockedReason || 'فشلت الاستعادة'}
                  </span>
                )}
              </div>
            )}

            {backup?.configured && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <button
                  type="button"
                  className={`btn ${confirmRestore ? 'btn-perigo' : ''}`}
                  disabled={backupBusy}
                  onClick={() => (confirmRestore ? restoreNow() : setConfirmRestore(true))}
                >
                  {backupBusy ? 'جارٍ الاستعادة...' : confirmRestore ? 'تأكيد الاستعادة' : 'استعادة الآن'}
                </button>
                <button type="button" className="btn" disabled={backupBusy} onClick={() => { setConfirmRestore(false); loadBackup(); }}>
                  تحديث الحالة
                </button>
              </div>
            )}

            {confirmRestore && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--tinta-2)' }}>
                الاستعادة بتجيب أحدث نسخة من GitHub. قواعد البيانات المفتوحة بتتقفل وتتفتح من الملفات الجديدة في نفس العملية. الملفات القديمة بتتحفظ جنب الجديدة.
              </p>
            )}
            {restoreNote && <p style={{ margin: 0, fontSize: 13, color: 'var(--tinta-2)' }}>{restoreNote}</p>}
          </section>

          <div className="sys-team-head">
            <h4 className="sys-label-caps">من يدخل لوحة التحكم</h4>
            <button type="button" className="btn" onClick={() => { setNewOpDrawer(true); setError(''); }}>
              <Users size={14} /> إضافة شخص
            </button>
          </div>
          <ul className="sys-team-list">
            {sysConfig.operators.map((op) => {
              const avatarSrc = op.id === 'op_owner' ? (sysConfig.operatorAvatar || op.avatar) : op.avatar;
              return (
              <li key={op.id}>
                {avatarSrc ? (
                  <img src={avatarSrc} alt={op.name} width={32} height={32} className="sys-avatar-img sm" />
                ) : (
                  <span className="sys-avatar sm">{initials(op.name)}</span>
                )}
                <span className="sys-team-info">
                  <strong>{op.name}</strong>
                  <small>{op.email}</small>
                </span>
                {op.id === 'op_owner' ? (
                  <span className="selo">أنت</span>
                ) : (
                  <button type="button" className={`btn ${confirmRemoveOpId === op.id ? 'btn-perigo' : ''}`} onClick={() => removeOperator(op.id)}>
                    {confirmRemoveOpId === op.id ? 'تأكيد' : 'إزالة'}
                  </button>
                )}
              </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* === SUB-ABA 4: TRAVAS (Bento Energy + Garimpo /travas) === */}
      {subTab === 'travas' && guardrails && (
        <div className="sys-guards">
          <div className="bento-grid-3">
            <article className="bento-card bento-dark-accent">
              <div className="bento-head">
                <div>
                  <div className="bento-title">الحماية مفعّلة</div>
                  <div className="bento-sub">{guardrails.pausa.ligado ? 'الروبوتات متوقفة تماماً' : 'تشغيل بمساعدة'}</div>
                </div>
                <span className={`selo ${guardrails.pausa.ligado ? 'selo-alerta' : 'selo-ok'}`}>
                  {guardrails.pausa.ligado ? 'متوقف مؤقتاً' : 'Ativo'}
                </span>
              </div>
              <div className="bento-big">{activeGuardCount}/{Object.keys(guardrails).length}</div>
              <div className="bento-meta-row">
                <span className="bento-meta-k">ساعات العمل</span>
                <span className="bento-meta-v">{guardrails.horario.inicio}–{guardrails.horario.fim}</span>
              </div>
            </article>

            <article className="bento-card">
              <div className="bento-head">
                <div>
                  <div className="bento-title">الإرسالات اليوم</div>
                  <div className="bento-sub">الحد اليومي المضبوط</div>
                </div>
                <span className="mono">{guardMetrics.sentToday}/{guardrails.limiteDia.valor}</span>
              </div>
              <div className="bento-big">{Math.round((guardMetrics.sentToday / Math.max(1, guardrails.limiteDia.valor)) * 100)}%</div>
              <EnergyBar percent={Math.min(100, Math.round((guardMetrics.sentToday / Math.max(1, guardrails.limiteDia.valor)) * 100))} color="var(--ok)" />
            </article>

            <article className="bento-card">
              <div className="bento-head">
                <div>
                  <div className="bento-title">ردود الذكاء الاصطناعي اليوم</div>
                  <div className="bento-sub">الاستهلاك التلقائي</div>
                </div>
                <span className="mono">{guardMetrics.aiToday}/{guardrails.iaPorDia.valor}</span>
              </div>
              <div className="bento-big">{Math.round((guardMetrics.aiToday / Math.max(1, guardrails.iaPorDia.valor)) * 100)}%</div>
              <EnergyBar percent={Math.min(100, Math.round((guardMetrics.aiToday / Math.max(1, guardrails.iaPorDia.valor)) * 100))} color="var(--azul-eletrico)" />
            </article>
          </div>

          <h3 className="sys-col-title">الإرسال</h3>
          <div className="sys-guard-grid">
            <GuardCard
              icon={<Shield size={16} />}
              title="إيقاف الروبوتات مؤقتاً"
              desc="الوكلاء والذكاء الاصطناعي لا يرسلون شيئاً تلقائياً. تصبح الردود مسودات للاعتماد."
              on={guardrails.pausa.ligado}
              status={guardrails.pausa.ligado ? 'Pausado: nada sai sozinho.' : 'Rodando normalmente.'}
              onToggle={() => toggleGuardrail('pausa')}
            />
            <GuardCard
              icon={<Target size={16} />}
              title="وضع الاختبار"
              desc="يرسل فقط إلى الأرقام المسموحة أدناه."
              on={guardrails.modoTeste.ligado}
              status={guardrails.modoTeste.ligado ? `${guardrails.modoTeste.numeros.length} رقم مسموح.` : 'معطّل: يُرسل إلى أي جهة اتصال.'}
              onToggle={() => toggleGuardrail('modoTeste')}
              editing={editingGuardId === 'modoTeste'}
              onEdit={() => {
                setEditingGuardId(editingGuardId === 'modoTeste' ? null : 'modoTeste');
                setGuardDraft({ numerosText: guardrails.modoTeste.numeros.join('\n') });
              }}
            >
              <label className="sys-field">
                <span>الأرقام المسموحة (رقم في كل سطر مع رمز المنطقة)</span>
                <textarea rows={3} className="mono" value={String(guardDraft.numerosText ?? '')} onChange={(e) => setGuardDraft({ numerosText: e.target.value })} />
              </label>
              <button
                type="button"
                className="btn btn-acao"
                onClick={() => saveGuardrailPatch('modoTeste', { numeros: String(guardDraft.numerosText || '').split('\n').map((x) => x.trim()).filter(Boolean) })}
              >
                Salvar
              </button>
            </GuardCard>

            <GuardCard
              icon={<Clock size={16} />}
              title="الحد اليومي"
              desc="عدد الرسائل التلقائية المسموح بها يومياً."
              on={guardrails.limiteDia.ligado}
              status={`${guardMetrics.sentToday} من ${guardrails.limiteDia.valor} hoje.`}
              onToggle={() => toggleGuardrail('limiteDia')}
              editing={editingGuardId === 'limiteDia'}
              onEdit={() => {
                setEditingGuardId(editingGuardId === 'limiteDia' ? null : 'limiteDia');
                setGuardDraft({ valor: guardrails.limiteDia.valor });
              }}
            >
              <label className="sys-field">
                <span>الرسائل يومياً</span>
                <input type="number" min={1} max={5000} className="mono" value={Number(guardDraft.valor ?? 120)} onChange={(e) => setGuardDraft({ valor: Number(e.target.value) })} />
              </label>
              <button type="button" className="btn btn-acao" onClick={() => saveGuardrailPatch('limiteDia', { valor: Number(guardDraft.valor) || 120 })}>حفظ</button>
            </GuardCard>

            <GuardCard
              icon={<Clock size={16} />}
              title="وقت الإرسال"
              desc="خارج هذا الوقت لا يُرسل شيء تلقائياً."
              on={guardrails.horario.ligado}
              status={guardrails.horario.ligado ? `${guardrails.horario.inicio} الساعة ${guardrails.horario.fim} · ${guardrails.horario.dias.map((d) => DAYS_PT[d]).join(', ')}` : 'معطّل: يُرسل في أي وقت.'}
              onToggle={() => toggleGuardrail('horario')}
              editing={editingGuardId === 'horario'}
              onEdit={() => {
                setEditingGuardId(editingGuardId === 'horario' ? null : 'horario');
                setGuardDraft({ inicio: guardrails.horario.inicio, fim: guardrails.horario.fim, dias: [...guardrails.horario.dias] });
              }}
            >
              <div className="sys-form-grid">
                <label className="sys-field">
                  <span>من</span>
                  <input type="time" className="mono" value={String(guardDraft.inicio ?? '08:00')} onChange={(e) => setGuardDraft((p) => ({ ...p, inicio: e.target.value }))} />
                </label>
                <label className="sys-field">
                  <span>إلى</span>
                  <input type="time" className="mono" value={String(guardDraft.fim ?? '20:00')} onChange={(e) => setGuardDraft((p) => ({ ...p, fim: e.target.value }))} />
                </label>
              </div>
              <div className="sys-days-row">
                {DAYS_PT.map((label, idx) => {
                  const arr = (guardDraft.dias as number[]) || [];
                  const active = arr.includes(idx);
                  return (
                    <button
                      key={label}
                      type="button"
                      className={`sys-day-pill ${active ? 'active' : ''}`}
                      onClick={() => setGuardDraft((p) => ({ ...p, dias: active ? arr.filter((d) => d !== idx) : [...arr, idx].sort() }))}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <button type="button" className="btn btn-acao" onClick={() => saveGuardrailPatch('horario', { inicio: guardDraft.inicio, fim: guardDraft.fim, dias: guardDraft.dias })}>حفظ</button>
            </GuardCard>
          </div>

          <h3 className="sys-col-title spaced">الذكاء الاصطناعي في المحادثات والمال</h3>
          <div className="sys-guard-grid">
            <GuardCard
              icon={<Bot size={16} />}
              title="رسائل الذكاء الاصطناعي يومياً"
              desc="إجمالي ردود الذكاء الاصطناعي التلقائية في كل المحادثات."
              on={guardrails.iaPorDia.ligado}
              status={`${guardMetrics.aiToday} من ${guardrails.iaPorDia.valor} hoje.`}
              onToggle={() => toggleGuardrail('iaPorDia')}
              editing={editingGuardId === 'iaPorDia'}
              onEdit={() => {
                setEditingGuardId(editingGuardId === 'iaPorDia' ? null : 'iaPorDia');
                setGuardDraft({ valor: guardrails.iaPorDia.valor });
              }}
            >
              <label className="sys-field">
                <span>الإجمالي اليومي</span>
                <input type="number" min={1} max={5000} className="mono" value={Number(guardDraft.valor ?? 300)} onChange={(e) => setGuardDraft({ valor: Number(e.target.value) })} />
              </label>
              <button type="button" className="btn btn-acao" onClick={() => saveGuardrailPatch('iaPorDia', { valor: Number(guardDraft.valor) || 300 })}>حفظ</button>
            </GuardCard>

            <GuardCard
              icon={<Clock size={16} />}
              title="الانتظار قبل الرد"
              desc="ينتظر الذكاء الاصطناعي فترة طبيعية قبل الإرسال."
              on={guardrails.iaAtraso.ligado}
              status={`Entre ${guardrails.iaAtraso.minSeg} e ${guardrails.iaAtraso.maxSeg} s.`}
              onToggle={() => toggleGuardrail('iaAtraso')}
              editing={editingGuardId === 'iaAtraso'}
              onEdit={() => {
                setEditingGuardId(editingGuardId === 'iaAtraso' ? null : 'iaAtraso');
                setGuardDraft({ minSeg: guardrails.iaAtraso.minSeg, maxSeg: guardrails.iaAtraso.maxSeg });
              }}
            >
              <div className="sys-form-grid">
                <label className="sys-field">
                  <span>الحد الأدنى (ثانية)</span>
                  <input type="number" min={1} className="mono" value={Number(guardDraft.minSeg ?? 6)} onChange={(e) => setGuardDraft((p) => ({ ...p, minSeg: Number(e.target.value) }))} />
                </label>
                <label className="sys-field">
                  <span>الحد الأعلى (ثانية)</span>
                  <input type="number" min={1} className="mono" value={Number(guardDraft.maxSeg ?? 18)} onChange={(e) => setGuardDraft((p) => ({ ...p, maxSeg: Number(e.target.value) }))} />
                </label>
              </div>
              <button type="button" className="btn btn-acao" onClick={() => saveGuardrailPatch('iaAtraso', { minSeg: Number(guardDraft.minSeg) || 6, maxSeg: Number(guardDraft.maxSeg) || 18 })}>حفظ</button>
            </GuardCard>

            <GuardCard
              icon={<Wallet size={16} />}
              title="سقف الإنفاق اليومي"
              desc="عند الوصول إلى المبلغ، يتوقف الذكاء الاصطناعي والصوت المدفوع حتى الغد. الصوت المجاني يبقى فعالاً."
              on={guardrails.teto.ligado}
              status={guardrails.teto.ligado ? `Teto em ج.س ${guardrails.teto.valorReais.toFixed(2)}/dia.` : 'معطّل: بلا سقف يومي.'}
              onToggle={() => toggleGuardrail('teto')}
              editing={editingGuardId === 'teto'}
              onEdit={() => {
                setEditingGuardId(editingGuardId === 'teto' ? null : 'teto');
                setGuardDraft({ valorReais: guardrails.teto.valorReais });
              }}
            >
              <label className="sys-field">
                <span>أقصى مبلغ يومي (ج.س)</span>
                <input type="number" min={1} step="1" className="mono" value={Number(guardDraft.valorReais ?? 25)} onChange={(e) => setGuardDraft({ valorReais: Number(e.target.value) })} />
              </label>
              <button type="button" className="btn btn-acao" onClick={() => saveGuardrailPatch('teto', { valorReais: Number(guardDraft.valorReais) || 25 })}>حفظ</button>
            </GuardCard>
          </div>
        </div>
      )}

      {/* === SUB-ABA 5: TEMA (Cores + Tipografia do PageCraft) === */}
      {subTab === 'tema' && <ThemeSettingsTab onToast={onToast} />}

      {/* Drawer: Nova chave de API */}
      {newKeyDrawer && (
        <div className="proposal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setNewKeyDrawer(false); }}>
          <div className="proposal-drawer">
            <div className="proposal-drawer-head">
              <div>
                <p className="proposal-kicker">API والمفاتيح</p>
                <h3>مفتاح API جديد</h3>
              </div>
              <button type="button" aria-label="إغلاق" onClick={() => setNewKeyDrawer(false)}><X size={20} /></button>
            </div>
            {createdKeyOnce ? (
              <div className="sys-key-created">
                <p>انسخه الآن — يظهر هذا المفتاح <strong>مرة واحدة فقط</strong>.</p>
                <div className="sys-webhook-bar">
                  <code className="mono">{createdKeyOnce}</code>
                  <button type="button" className="btn btn-acao" onClick={() => copyText(createdKeyOnce, 'مفتاح API')}>
                    <Copy size={14} /> نسخ
                  </button>
                </div>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => { setCreatedKeyOnce(null); setNewKeyDrawer(false); }}>إنهاء</button>
                </div>
              </div>
            ) : (
              <form onSubmit={createKey} className="proposal-fields">
                <label>
                  اسم الوكيل أو التكامل
                  <input required maxLength={80} value={newKeyName} onChange={(e) => setNewKeyName(e.target.value)} placeholder="مثال: Claude Code، n8n، OpenBot" />
                </label>
                <div className="proposal-drawer-actions">
                  <button type="button" className="btn" onClick={() => setNewKeyDrawer(false)}>إلغاء</button>
                  <button type="submit" className="btn btn-acao" disabled={busy}>{busy ? 'Gerando…' : 'إنشاء مفتاح'}</button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Drawer: Adicionar operador */}
      {newOpDrawer && (
        <div className="proposal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setNewOpDrawer(false); }}>
          <form className="proposal-drawer" onSubmit={addOperator}>
            <div className="proposal-drawer-head">
              <div>
                <p className="proposal-kicker">الفريق</p>
                <h3>إضافة شخص</h3>
              </div>
              <button type="button" aria-label="إغلاق" onClick={() => setNewOpDrawer(false)}><X size={20} /></button>
            </div>
            <div className="proposal-fields">
              <label>الاسم<input required value={newOp.name} onChange={(e) => setNewOp((p) => ({ ...p, name: e.target.value }))} placeholder="مثال: آمنة علي" /></label>
              <label>البريد الإلكتروني<input required type="email" value={newOp.email} onChange={(e) => setNewOp((p) => ({ ...p, email: e.target.value }))} placeholder="ana@empresa.com" /></label>
              <label>الدور
                <select value={newOp.role} onChange={(e) => setNewOp((p) => ({ ...p, role: e.target.value }))}>
                  <option value="مشغّل">مشغّل</option>
                  <option value="مبيعات">مبيعات</option>
                  <option value="admin">مدير</option>
                </select>
              </label>
            </div>
            <div className="proposal-drawer-actions">
              <button type="button" className="btn" onClick={() => setNewOpDrawer(false)}>إلغاء</button>
              <button type="submit" className="btn btn-acao" disabled={busy}>إضافة</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function GuardCard({
  icon,
  title,
  desc,
  on,
  status,
  onToggle,
  editing,
  onEdit,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  on: boolean;
  status: string;
  onToggle: () => void;
  editing?: boolean;
  onEdit?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <section className={`sys-guard-card ${on ? '' : 'off'}`}>
      <header className="sys-guard-head">
        <span className="sys-icon-chip sm">{icon}</span>
        <div className="sys-guard-title">
          <strong>{title}</strong>
          <p>{desc}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={`${on ? 'Desligar' : 'Ligar'} ${title}`}
          className={`sys-switch ${on ? 'on' : ''}`}
          onClick={onToggle}
        >
          <span />
        </button>
      </header>
      <div className="sys-guard-status-row">
        <p className="sys-guard-status">{status}</p>
        {onEdit && (
          <button type="button" className="sys-inline-btn" onClick={onEdit}>
            {editing ? 'إغلاق' : 'تعديل'}
          </button>
        )}
      </div>
      {editing && children && <div className="sys-guard-edit">{children}</div>}
    </section>
  );
}
