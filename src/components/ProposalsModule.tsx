import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookTemplate,
  Check,
  CheckCheck,
  Copy,
  Eye,
  FileCheck2,
  Files,
  FileText,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Send,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Contact, ProductItem, ProposalItem } from '../types';
import { RingGauge, SegmentBlocks, SparkCurve } from './BentoWidgets';
import { ProposalA4Editor } from './ProposalA4Editor';
import { DEFAULT_PROPOSAL_MARGINS, type ProposalMarginsCm } from '../lib/proposal-a4';
import { getA4Theme, type A4ThemeId } from '../lib/a4-layout-themes';
import { copyToClipboard } from '../lib/clipboard';

type DocType = 'proposta' | 'contrato' | 'aviso';

type DocTemplate = {
  id: string;
  doc_type: DocType;
  name: string;
  description: string;
  header_html: string;
  body_html: string;
  footer_html: string;
  margins?: ProposalMarginsCm;
  theme?: A4ThemeId;
  is_default: number;
  source_filename?: string | null;
  updated_at: string;
};

type Props = {
  proposals: ProposalItem[];
  contacts: Contact[];
  products: ProductItem[];
  whatsappConnected: boolean;
  pixKey?: string;
  refresh: () => Promise<void>;
  openContact: (id: string) => void;
  openWhatsAppSetup?: () => void;
  onExportReport?: () => void;
};

type GenerateDraft = {
  mode: 'ai' | 'manual';
  id?: string;
  doc_type: DocType;
  template_id: string;
  contact_id: string;
  product_id: string;
  title: string;
  amount: string;
  instructions: string;
  content_md: string;
};

const STATUS_LABELS: Record<string, string> = {
  draft: 'مسودة',
  sent: 'Enviado',
  accepted: 'مقبول',
  rejected: 'مرفوض',
};

const DOC_TYPE_META: Record<DocType, { label: string; plural: string; icon: React.ReactNode }> = {
  proposta: { label: 'عرض سعر', plural: 'Propostas', icon: <FileText size={14} /> },
  contrato: { label: 'العقد', plural: 'Contratos', icon: <FileCheck2 size={14} /> },
  aviso: { label: 'تنبيه', plural: 'التنبيهات', icon: <Bell size={14} /> },
};

const money = (value: number) => Number(value || 0).toLocaleString('ar', { style: 'currency', currency: 'SDG' });
const date = (value: string) => new Date(value).toLocaleDateString('ar', { day: '2-digit', month: 'short', year: 'numeric' });
const initials = (name: string) => {
  const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || 'C') + (parts[1]?.[0] || parts[0]?.[1] || 'L')).toUpperCase();
};

export function ProposalsModule({
  proposals,
  contacts,
  products,
  whatsappConnected,
  pixKey,
  refresh,
  openContact,
  openWhatsAppSetup,
  onExportReport,
}: Props) {
  const [section, setSection] = useState<'docs' | 'templates'>('docs');
  const [typeFilter, setTypeFilter] = useState<'all' | DocType>('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'a4' | 'document' | 'whatsapp'>('a4');

  // Templates state
  const [templates, setTemplates] = useState<DocTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<DocTemplate | null>(null);
  const [importDrawer, setImportDrawer] = useState(false);
  const [importForm, setImportForm] = useState<{ doc_type: DocType; name: string; setDefault: boolean; file: File | null }>({
    doc_type: 'proposta',
    name: '',
    setDefault: true,
    file: null,
  });

  // Creation / AI Generation drawer
  const [draft, setDraft] = useState<GenerateDraft | null>(null);
  const [sendId, setSendId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadTemplates = useCallback(async () => {
    try {
      const r = await fetch('/api/doc-templates');
      const out = await r.json();
      if (out.ok) setTemplates(out.templates || []);
    } catch {
      // ignore network error
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const defaultTemplateIdFor = useCallback(
    (dt: DocType) => templates.find((t) => t.doc_type === dt && t.is_default)?.id || templates.find((t) => t.doc_type === dt)?.id || '',
    [templates]
  );

  const openNewDraft = (doc_type: DocType = 'proposta', mode: 'ai' | 'manual' = 'ai') => {
    setError('');
    setDraft({
      mode,
      doc_type,
      template_id: defaultTemplateIdFor(doc_type),
      contact_id: '',
      product_id: '',
      title: '',
      amount: doc_type === 'aviso' ? '0' : '',
      instructions: '',
      content_md: '',
    });
  };

  const shown = useMemo(
    () =>
      proposals.filter((p) => {
        const dt: DocType = p.doc_type || 'proposta';
        if (typeFilter !== 'all' && dt !== typeFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        const q = search.trim().toLocaleLowerCase('ar');
        return !q || `${p.title} ${p.contact_name || ''} ${p.content_md}`.toLocaleLowerCase('ar').includes(q);
      }),
    [proposals, typeFilter, statusFilter, search]
  );

  const shownTemplates = useMemo(
    () => templates.filter((t) => (typeFilter === 'all' ? true : t.doc_type === typeFilter)),
    [templates, typeFilter]
  );

  const opened = proposals.find((p) => p.id === openedId) || null;
  const sendProposal = proposals.find((p) => p.id === sendId) || null;
  const contact = contacts.find((c) => c.id === opened?.contact_id);

  const totals = useMemo(() => {
    const byType = {
      proposta: proposals.filter((p) => (p.doc_type || 'proposta') === 'proposta').length,
      contrato: proposals.filter((p) => p.doc_type === 'contrato').length,
      aviso: proposals.filter((p) => p.doc_type === 'aviso').length,
    };
    const draftCount = proposals.filter((p) => p.status === 'draft').length;
    const sentCount = proposals.filter((p) => p.status === 'sent').length;
    const acceptedCount = proposals.filter((p) => p.status === 'accepted').length;
    const rejectedCount = proposals.filter((p) => p.status === 'rejected').length;
    const openAmount = proposals.filter((p) => ['draft', 'sent'].includes(p.status)).reduce((s, p) => s + Number(p.amount || 0), 0);
    const acceptedAmount = proposals.filter((p) => p.status === 'accepted').reduce((s, p) => s + Number(p.amount || 0), 0);
    const closedTotal = acceptedCount + rejectedCount;
    const winRate = closedTotal > 0 ? Math.round((acceptedCount / closedTotal) * 100) : null;
    const avgTicket = proposals.length > 0 ? proposals.reduce((s, p) => s + Number(p.amount || 0), 0) / proposals.length : 0;
    return { all: proposals.length, byType, draft: draftCount, sent: sentCount, accepted: acceptedCount, rejected: rejectedCount, closedTotal, openAmount, acceptedAmount, winRate, avgTicket };
  }, [proposals]);

  // --- AI Generation using CRM data + selected Template ---
  const submitDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || busy) return;
    setBusy(true); setError('');
    try {
      if (draft.mode === 'ai' && !draft.id) {
        const response = await fetch('/api/documents/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contact_id: draft.contact_id,
            doc_type: draft.doc_type,
            template_id: draft.template_id || undefined,
            product_id: draft.product_id || undefined,
            title: draft.title || undefined,
            amount: draft.amount !== '' ? Number(draft.amount) : undefined,
            instructions: draft.instructions || undefined,
          }),
        });
        const out = await response.json();
        if (!response.ok || !out.ok) throw new Error(out.error || 'تعذّر إنشاء المستند.');
        setOpenedId(out.proposal.id);
        setPreviewMode('a4');
        setSection('docs');
        setDraft(null);
        await refresh();
        return;
      }

      const editing = Boolean(draft.id);
      const response = await fetch(editing ? `/api/proposals/${draft.id}` : '/api/proposals', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doc_type: draft.doc_type,
          contact_id: draft.contact_id,
          product_id: draft.product_id || null,
          title: draft.title,
          amount: draft.doc_type === 'aviso' && !draft.amount ? 0 : Number(draft.amount || 0),
          content_md: draft.content_md,
        }),
      });
      const out = await response.json();
      if (!response.ok) throw new Error(out.error || 'تعذّر الحفظ.');
      setOpenedId(out.proposal.id);
      setPreviewMode('a4');
      setSection('docs');
      setDraft(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao salvar.');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importForm.file || busy) return;
    setBusy(true); setError('');
    try {
      const buf = await importForm.file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      const contentBase64 = btoa(binary);
      const r = await fetch('/api/doc-templates/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: importForm.file.name,
          contentBase64,
          doc_type: importForm.doc_type,
          name: importForm.name.trim() || importForm.file.name.replace(/\.[^.]+$/, ''),
          setDefault: importForm.setDefault,
        }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'Falha ao importar arquivo.');
      setImportDrawer(false);
      setImportForm({ doc_type: 'proposta', name: '', setDefault: true, file: null });
      await loadTemplates();
      setEditingTemplate(out.template);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر استيراد القالب.');
    } finally {
      setBusy(false);
    }
  };

  const createBlankTemplate = async (doc_type: DocType) => {
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/doc-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doc_type,
          name: `قالب جديد · ${DOC_TYPE_META[doc_type].label}`,
          description: 'قالب مخصص في محرر A4.',
          body_html: `<h2>{{proposta.titulo}}</h2><p>Destinatário: <strong>{{cliente.nome}}</strong></p><div>{{ia.escopo}}</div>`,
          is_default: false,
        }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) throw new Error(out.error || 'Erro ao criar modelo.');
      await loadTemplates();
      setEditingTemplate(out.template);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao criar modelo.');
    } finally {
      setBusy(false);
    }
  };

  const setDefaultTemplate = async (id: string) => {
    await fetch(`/api/doc-templates/${id}/set-default`, { method: 'POST' });
    await loadTemplates();
  };

  const deleteTemplate = async (id: string) => {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    await fetch(`/api/doc-templates/${id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    await loadTemplates();
  };

  const changeStatus = async (next: 'accepted' | 'rejected' | 'draft') => {
    if (!opened || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/proposals/${opened.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      const out = await response.json();
      if (!response.ok) throw new Error(out.error || 'تعذّر تغيير الحالة.');
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Falha ao atualizar.'); }
    finally { setBusy(false); }
  };

  const send = async () => {
    if (!sendProposal || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/proposals/${sendProposal.id}/send`, { method: 'POST' });
      const out = await response.json();
      if (!response.ok) throw new Error(out.error || 'تعذّر الإرسال.');
      setSendId(null);
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'فشل الإرسال.'); }
    finally { setBusy(false); }
  };

  const startEdit = (item: ProposalItem) => {
    if (item.status !== 'draft') return;
    setDraft({
      mode: 'manual',
      id: item.id,
      doc_type: item.doc_type || 'proposta',
      template_id: item.template_id || '',
      contact_id: item.contact_id,
      product_id: item.product_id || '',
      title: item.title,
      amount: String(item.amount),
      instructions: '',
      content_md: item.content_md,
    });
  };

  const duplicate = async (item: ProposalItem) => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/proposals/${item.id}/duplicate`, { method: 'POST' });
      const out = await response.json();
      if (!response.ok) throw new Error(out.error || 'تعذّر التكرار.');
      setOpenedId(out.proposal.id);
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Falha ao duplicar.'); }
    finally { setBusy(false); }
  };

  const remove = async (item: ProposalItem) => {
    if (busy) return;
    if (confirmDeleteId !== item.id) {
      setConfirmDeleteId(item.id);
      return;
    }
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/proposals/${item.id}`, { method: 'DELETE' });
      const out = await response.json();
      if (!response.ok) throw new Error(out.error || 'تعذّر الحذف.');
      setConfirmDeleteId(null);
      if (openedId === item.id) setOpenedId(null);
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Falha ao excluir.'); }
    finally { setBusy(false); }
  };

  const copyContent = async (text: string) => {
    if (await copyToClipboard(text)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      setError('تعذّر النسخ.');
    }
  };

  // ============================================================================
  // ESTÚDIO DE EDIÇÃO DE MODELO (GUIA A4) — Full-Width
  // ============================================================================
  if (editingTemplate) {
    const fakeProp: ProposalItem = {
      id: editingTemplate.id,
      contact_id: contacts[0]?.id || '',
      contact_name: contacts[0]?.name || 'عميل تجريبي',
      doc_type: editingTemplate.doc_type,
      title: editingTemplate.name,
      amount: 1990,
      content_md: '',
      a4_json: JSON.stringify({
        cabecalho: editingTemplate.header_html,
        corpo: editingTemplate.body_html,
        rodape: editingTemplate.footer_html,
        margens: editingTemplate.margins || DEFAULT_PROPOSAL_MARGINS,
        theme: editingTemplate.theme || 'executivo',
      }),
      status: 'draft',
      created_at: editingTemplate.updated_at,
    };

    return (
      <div className="miolo proposal-studio-page">
        <div className="proposal-studio-bar">
          <div className="proposal-studio-left">
            <button type="button" className="btn" onClick={() => setEditingTemplate(null)}>
              <ArrowLeft size={15} /> رجوع إلى القوالب
            </button>
            <div className="proposal-studio-title">
              <div className="proposal-detail-badges">
                <span className={`doc-type-badge ${editingTemplate.doc_type}`}>
                  {DOC_TYPE_META[editingTemplate.doc_type].icon} القالب · {DOC_TYPE_META[editingTemplate.doc_type].label}
                </span>
                {editingTemplate.is_default ? <span className="selo selo-ok"><Star size={11} /> دليل الذكاء الاصطناعي الافتراضي</span> : null}
              </div>
              <h2>{editingTemplate.name}</h2>
              <p>عدّل الترويسة والنص والتذييل والمتغيرات. يستخدم الذكاء الاصطناعي هذا الهيكل لإنشاء المستندات في ثوانٍ.</p>
            </div>
          </div>
          <div className="proposal-studio-right">
            {!editingTemplate.is_default && (
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  await setDefaultTemplate(editingTemplate.id);
                  setEditingTemplate((prev) => (prev ? { ...prev, is_default: 1 } : prev));
                }}
              >
                <Star size={14} /> تعيين كافتراضي
              </button>
            )}
          </div>
        </div>

        <ProposalA4Editor
          proposal={fakeProp}
          contact={contacts[0]}
          pixKey={pixKey}
          templateMode
          onSaveTemplate={async (payload) => {
            const r = await fetch(`/api/doc-templates/${editingTemplate.id}`, {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload),
            });
            const out = await r.json();
            if (out.ok) {
              setEditingTemplate(out.template);
              await loadTemplates();
            }
          }}
        />
      </div>
    );
  }

  // ============================================================================
  // ESTÚDIO DE DOCUMENTO GERADO — Full-Width (ZERO dupla sidebar!)
  // ============================================================================
  if (opened) {
    const dt: DocType = opened.doc_type || 'proposta';
    const stageStep = opened.status === 'draft' ? 1 : opened.status === 'sent' ? 2 : 3;

    return (
      <div className="miolo proposal-studio-page">
        <div className="proposal-studio-bar">
          <div className="proposal-studio-left">
            <button type="button" className="btn" onClick={() => setOpenedId(null)}>
              <ArrowLeft size={15} /> رجوع
            </button>
            <div className="proposal-studio-title">
              <div className="proposal-detail-badges">
                <span className={`doc-type-badge ${dt}`}>{DOC_TYPE_META[dt].icon} {DOC_TYPE_META[dt].label}</span>
                <span className={`proposal-status ${opened.status}`}>{STATUS_LABELS[opened.status] || opened.status}</span>
                {dt !== 'aviso' && <strong className="mono proposal-studio-amount">{money(opened.amount)}</strong>}
              </div>
              <h2>{opened.title}</h2>
              <p>
                إلى{' '}
                <button type="button" className="proposal-inline-link" onClick={() => openContact(opened.contact_id)}>
                  {contact?.name || opened.contact_name || 'العميل'} <ArrowRight size={12} />
                </button>
                {contact?.phone && <span className="mono"> · {contact.phone}</span>}
                <span> · {date(opened.created_at)}</span>
              </p>
            </div>
          </div>

          <div className="proposal-studio-right">
            <div className="proposal-view-toggle" role="tablist" aria-label="وضع العرض">
              <button type="button" role="tab" aria-selected={previewMode === 'a4'} className={previewMode === 'a4' ? 'active' : ''} onClick={() => setPreviewMode('a4')}>
                <FileText size={14} /> ورقة A4
              </button>
              <button type="button" role="tab" aria-selected={previewMode === 'document'} className={previewMode === 'document' ? 'active' : ''} onClick={() => setPreviewMode('document')}>
                <Eye size={14} /> النص
              </button>
              <button type="button" role="tab" aria-selected={previewMode === 'whatsapp'} className={previewMode === 'whatsapp' ? 'active' : ''} onClick={() => setPreviewMode('whatsapp')}>
                <MessageSquare size={14} /> WhatsApp
              </button>
            </div>

            {opened.status === 'draft' && (
              <button type="button" className="btn btn-acao" disabled={!whatsappConnected} title={whatsappConnected ? '' : 'اربط WhatsApp قبل الإرسال'} onClick={() => setSendId(opened.id)}>
                <Send size={15} /> Enviar
              </button>
            )}
            {opened.status === 'draft' && <button type="button" className="btn" onClick={() => startEdit(opened)}>Editar</button>}
            {opened.status === 'sent' && (
              <>
                <button type="button" className="btn btn-acao" disabled={busy} onClick={() => changeStatus('accepted')}><Check size={15} /> مقبول</button>
                <button type="button" className="btn" disabled={busy} onClick={() => changeStatus('rejected')}>مرفوض</button>
              </>
            )}
            {opened.status === 'rejected' && (
              <button type="button" className="btn" disabled={busy} onClick={() => changeStatus('draft')}>إعادة فتح</button>
            )}
            <button type="button" className="btn" onClick={() => copyContent(opened.content_md)}>
              {copied ? <><Check size={14} /> تم النسخ</> : <><Copy size={14} /> نسخ</>}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => duplicate(opened)} title="تكرار">
              <Files size={14} />
            </button>
            {(opened.status === 'draft' || opened.status === 'rejected') && (
              <button type="button" className={`btn ${confirmDeleteId === opened.id ? 'btn-perigo' : ''}`} disabled={busy} onClick={() => remove(opened)} title="Excluir">
                <Trash2 size={14} /> {confirmDeleteId === opened.id ? 'تأكيد' : ''}
              </button>
            )}
          </div>
        </div>

        {error && <p className="proposal-error" role="alert">{error}</p>}

        {opened.status === 'draft' && !whatsappConnected && (
          <p className="proposal-connect-note">
            WhatsApp غير متصل. يمكنك تعديل ورقة A4 وتنزيل PDF عادةً؛ اربطه للإرسال مباشرة في المحادثة.
            {openWhatsAppSetup && (
              <> <button type="button" className="proposal-inline-link" onClick={openWhatsAppSetup}>ربط الآن →</button></>
            )}
          </p>
        )}

        <ol className="proposal-stepper" aria-label="قيد التنفيذ">
          <li className={stageStep >= 1 ? 'done' : ''}><span>1</span> مسودة</li>
          <li className={stageStep >= 2 ? 'done' : ''}><span>2</span> مُرسل في WhatsApp</li>
          <li className={opened.status === 'accepted' ? 'done ok' : opened.status === 'rejected' ? 'done err' : ''}>
            <span>3</span> {opened.status === 'rejected' ? 'مرفوض' : 'Concluído / Aceito'}
          </li>
        </ol>

        {previewMode === 'a4' ? (
          <ProposalA4Editor proposal={opened} contact={contact} pixKey={pixKey} />
        ) : previewMode === 'document' ? (
          <div className="proposal-document">
            <div className="proposal-document-label">
              <FileText size={15} /> {DOC_TYPE_META[dt].label.toUpperCase()} · {opened.title.toUpperCase()}
            </div>
            <pre>{opened.content_md}</pre>
          </div>
        ) : (
          <div className="proposal-wa-stage">
            <div className="proposal-wa-bubble">
              <div className="proposal-wa-sender">أنت → {contact?.name || opened.contact_name || 'العميل'}</div>
              <pre>{opened.content_md}</pre>
              <div className="proposal-wa-foot">
                <span>{dt === 'aviso' ? 'Comunicado' : money(opened.amount)}</span>
                <CheckCheck size={14} />
              </div>
            </div>
          </div>
        )}

        {draft && renderDraftDrawer()}
        {sendProposal && renderSendModal()}
      </div>
    );
  }

  function renderDraftDrawer() {
    if (!draft) return null;
    const typeTemplates = templates.filter((t) => t.doc_type === draft.doc_type);
    return (
      <div className="proposal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setDraft(null); }}>
        <form className="proposal-drawer" onSubmit={submitDraft}>
          <div className="proposal-drawer-head">
            <div>
              <p className="proposal-kicker">منشئ بالقالب + CRM</p>
              <h3>{draft.id ? 'Editar rascunho' : 'Gerar documento'}</h3>
            </div>
            <button type="button" aria-label="إغلاق" onClick={() => setDraft(null)}><X size={20} /></button>
          </div>

          {!draft.id && (
            <div className="doc-mode-toggle" role="tablist">
              <button type="button" className={draft.mode === 'ai' ? 'active' : ''} onClick={() => setDraft({ ...draft, mode: 'ai' })}>
                <Sparkles size={14} /> إنشاء بالذكاء الاصطناعي + القالب
              </button>
              <button type="button" className={draft.mode === 'manual' ? 'active' : ''} onClick={() => setDraft({ ...draft, mode: 'manual' })}>
                <FileText size={14} /> كتابة يدوية
              </button>
            </div>
          )}

          {/* Seletor de tipo: Proposta | Contrato | Aviso */}
          <div className="doc-type-picker" role="radiogroup" aria-label="نوع المستند">
            {(['proposta', 'contrato', 'aviso'] as DocType[]).map((t) => (
              <button
                key={t}
                type="button"
                className={draft.doc_type === t ? 'active' : ''}
                onClick={() =>
                  setDraft((prev) =>
                    prev
                      ? { ...prev, doc_type: t, template_id: defaultTemplateIdFor(t), amount: t === 'aviso' ? '0' : prev.amount }
                      : prev
                  )
                }
              >
                {DOC_TYPE_META[t].icon} {DOC_TYPE_META[t].label}
              </button>
            ))}
          </div>

          <div className="proposal-fields">
            <label>
              عميل CRM (يجلب الملف والمحادثات والطلبات وWhatsApp)
              <select required disabled={Boolean(draft.id)} value={draft.contact_id} onChange={(e) => setDraft({ ...draft, contact_id: e.target.value })}>
                <option value="">اختر عميلاً</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.stage} {c.deal_value ? `(${money(c.deal_value)})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {draft.mode === 'ai' && !draft.id && (
              <label>
                القالب (دليل A4)
                <select value={draft.template_id} onChange={(e) => setDraft({ ...draft, template_id: e.target.value })}>
                  {typeTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.is_default ? '★ افتراضي' : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {draft.doc_type !== 'aviso' && (
              <label>
                المنتج أو الخدمة (اختياري)
                <select
                  value={draft.product_id}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value);
                    setDraft({
                      ...draft,
                      product_id: e.target.value,
                      title: draft.title || (p ? `${DOC_TYPE_META[draft.doc_type].label} · ${p.name}` : ''),
                      amount: p ? String(p.price) : draft.amount,
                    });
                  }}
                >
                  <option value="">استخدام بيانات العميل / مخصص</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.price)}</option>)}
                </select>
              </label>
            )}

            <div className="sys-form-grid">
              <label className={draft.doc_type === 'aviso' ? 'span-2' : ''}>
                العنوان {draft.mode === 'ai' ? '(opcional)' : ''}
                <input
                  required={draft.mode === 'manual'}
                  maxLength={200}
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder={draft.mode === 'ai' ? 'تلقائي حسب العميل والمنتج' : 'مثال: عقد تقديم خدمات'}
                />
              </label>
              {draft.doc_type !== 'aviso' && (
                <label>
                  Valor (ج.س) {draft.mode === 'ai' ? '(auto)' : ''}
                  <input
                    required={draft.mode === 'manual'}
                    type="number"
                    min="0"
                    step="0.01"
                    className="mono"
                    value={draft.amount}
                    onChange={(e) => setDraft({ ...draft, amount: e.target.value })}
                    placeholder="تلقائي من CRM"
                  />
                </label>
              )}
            </div>

            {draft.mode === 'ai' && !draft.id ? (
              <label>
                توجيه إضافي للذكاء الاصطناعي (اختياري)
                <textarea
                  rows={4}
                  value={draft.instructions}
                  onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
                  placeholder="مثال: إضافة خصم 10% عند الدفع بـ Pix، تسليم خلال 10 أيام، أو التركيز على الدعم 24 ساعة."
                />
              </label>
            ) : (
              <label>
                محتوى المستند
                <textarea required rows={9} maxLength={20000} value={draft.content_md} onChange={(e) => setDraft({ ...draft, content_md: e.target.value })} />
              </label>
            )}
          </div>

          {error && <p className="proposal-error" role="alert">{error}</p>}
          <div className="proposal-drawer-actions">
            <button type="button" className="btn" onClick={() => setDraft(null)}>Cancelar</button>
            <button type="submit" className="btn btn-acao" disabled={busy}>
              {draft.mode === 'ai' && !draft.id ? (
                <><Sparkles size={15} /> {busy ? 'جارٍ الإنشاء من CRM…' : 'Gerar Folha A4 agora'}</>
              ) : (
                busy ? 'Salvando…' : 'حفظ وفتح ورقة A4'
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  function renderImportDrawer() {
    if (!importDrawer) return null;
    return (
      <div className="proposal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setImportDrawer(false); }}>
        <form className="proposal-drawer" onSubmit={handleImportFile}>
          <div className="proposal-drawer-head">
            <div>
              <p className="proposal-kicker">استيراد دليل</p>
              <h3>استيراد قالب (.docx أو .html أو .txt)</h3>
            </div>
            <button type="button" aria-label="إغلاق" onClick={() => setImportDrawer(false)}><X size={20} /></button>
          </div>

          <div className="doc-type-picker" role="radiogroup" aria-label="نوع القالب">
            {(['proposta', 'contrato', 'aviso'] as DocType[]).map((t) => (
              <button key={t} type="button" className={importForm.doc_type === t ? 'active' : ''} onClick={() => setImportForm((p) => ({ ...p, doc_type: t }))}>
                {DOC_TYPE_META[t].icon} {DOC_TYPE_META[t].label}
              </button>
            ))}
          </div>

          <div className="proposal-fields">
            <label>
              ملف القالب (Word .docx أو .html أو .md أو .txt)
              <input
                type="file"
                required
                accept=".docx,.html,.htm,.txt,.md"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setImportForm((p) => ({
                    ...p,
                    file,
                    name: p.name || (file ? file.name.replace(/\.[^.]+$/, '') : ''),
                  }));
                }}
              />
            </label>
            <label>
              اسم النموذج
              <input required value={importForm.name} onChange={(e) => setImportForm((p) => ({ ...p, name: e.target.value }))} placeholder="مثال: عقد الوكالة القياسي" />
            </label>
            <label className="sys-check-field">
              <input type="checkbox" checked={importForm.setDefault} onChange={(e) => setImportForm((p) => ({ ...p, setDefault: e.target.checked }))} />
              <span>تعيين كدليل افتراضي للذكاء الاصطناعي لـ {DOC_TYPE_META[importForm.doc_type].plural}</span>
            </label>
          </div>

          {error && <p className="proposal-error" role="alert">{error}</p>}
          <div className="proposal-drawer-actions">
            <button type="button" className="btn" onClick={() => setImportDrawer(false)}>Cancelar</button>
            <button type="submit" className="btn btn-acao" disabled={!importForm.file || busy}>
              <Upload size={15} /> {busy ? 'Importando…' : 'استيراد وتعديل A4'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  function renderSendModal() {
    if (!sendProposal) return null;
    return (
      <div className="proposal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setSendId(null); }}>
        <div className="proposal-send-confirm" role="dialog" aria-modal="true" aria-labelledby="proposal-send-title">
          <h3 id="proposal-send-title">إرسال هذا المستند في WhatsApp؟</h3>
          <p>إلى {contacts.find((c) => c.id === sendProposal.contact_id)?.name || sendProposal.contact_name} · {money(sendProposal.amount)}</p>
          <pre>{sendProposal.content_md}</pre>
          {error && <p className="proposal-error" role="alert">{error}</p>}
          <div className="proposal-drawer-actions">
            <button type="button" className="btn" onClick={() => setSendId(null)}>رجوع</button>
            <button type="button" className="btn btn-acao" disabled={busy} onClick={send}>
              <Send size={15} /> {busy ? 'Enviando…' : 'Confirmar envio'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // TELA PRINCIPAL FULL-WIDTH: DOCUMENTOS | MODELOS (GUIAS)
  // ============================================================================
  return (
    <div className="miolo proposal-module">
      <div className="bento-grid-4">
        <article className="bento-card bento-dark-accent">
          <div className="bento-head">
            <div>
              <div className="bento-title">المبلغ المفتوح</div>
              <div className="bento-sub">العروض والعقود النشطة</div>
            </div>
            <span className="selo selo-ok">{totals.draft + totals.sent} نشطة</span>
          </div>
          <div className="bento-big">{money(totals.openAmount)}</div>
          <div className="bento-meta-row">
            <span className="bento-meta-k">متوسط قيمة الطلب</span>
            <span className="bento-meta-v mono">{totals.all > 0 ? money(totals.avgTicket) : '—'}</span>
          </div>
        </article>

        <article className="bento-card">
          <div className="bento-head">
            <div>
              <div className="bento-title">معدل القبول</div>
              <div className="bento-sub">الإقفال التجاري</div>
            </div>
            <span className="bento-arrow" onClick={() => { setSection('docs'); setStatusFilter('accepted'); }} title="تصفية المقبولة">
              <ArrowUpRight size={15} />
            </span>
          </div>
          <div className="bento-main-row">
            <div>
              <div className="bento-big">{totals.accepted}</div>
              <div className="bento-sub">{money(totals.acceptedAmount)} مقبولة</div>
            </div>
            <RingGauge percent={totals.winRate ?? 0} label={totals.winRate !== null ? `${totals.winRate}%` : '—'} color="var(--ok)" />
          </div>
          <div className="bento-meta-row">
            <span className="bento-meta-k">المرفوضة</span>
            <span className="bento-meta-v">{totals.rejected}</span>
          </div>
        </article>

        <article className="bento-card sys-bento-click" onClick={() => setSection('templates')}>
          <div className="bento-head">
            <div>
              <div className="bento-title">القوالب (أدلة A4)</div>
              <div className="bento-sub">قاعدة الذكاء الاصطناعي + استيراد .docx</div>
            </div>
            <span className="bento-arrow"><ArrowUpRight size={15} /></span>
          </div>
          <div className="bento-big">{templates.length} <span className="proposal-big-unit">قوالب</span></div>
          <SegmentBlocks filled={Math.min(5, templates.length)} total={5} color="var(--azul-eletrico)" />
          <div className="bento-meta-row">
            <span className="bento-meta-k">الافتراضية النشطة</span>
            <span className="bento-meta-v">{templates.filter((t) => t.is_default).length}/3 أنواع</span>
          </div>
        </article>

        <article className="bento-card proposal-cta-card sys-bento-click" onClick={() => openNewDraft('proposta', 'ai')}>
          <div className="bento-head">
            <div>
              <div className="bento-title">إنشاء بالذكاء الاصطناعي</div>
              <div className="bento-sub">يجلب كل شيء من CRM وقالبك</div>
            </div>
            <span className="bento-arrow"><Sparkles size={16} /></span>
          </div>
          <div className="bento-big">إنشاء A4</div>
          <div className="bento-meta-row">
            <span className="bento-meta-k">عرض · عقد · تنبيه</span>
            <span className="bento-meta-v">{contacts.length} العملاء</span>
          </div>
        </article>
      </div>

      {/* Sub-abas: Documentos vs Modelos (Guias) + filtro de tipo */}
      <div className="toolbar-linha proposal-toolbar">
        <div className="proposal-toolbar-left">
          <div className="segmentado" role="tablist" aria-label="المنطقة">
            <button type="button" role="tab" aria-selected={section === 'docs'} className={section === 'docs' ? 'active' : ''} onClick={() => setSection('docs')}>
              المستندات <span className="proposal-tab-n">{totals.all}</span>
            </button>
            <button type="button" role="tab" aria-selected={section === 'templates'} className={section === 'templates' ? 'active' : ''} onClick={() => setSection('templates')}>
              القوالب (الأدلة) <span className="proposal-tab-n">{templates.length}</span>
            </button>
          </div>

          <div className="segmentado" role="tablist" aria-label="النوع">
            <button type="button" role="tab" aria-selected={typeFilter === 'all'} className={typeFilter === 'all' ? 'active' : ''} onClick={() => setTypeFilter('all')}>الكل</button>
            <button type="button" role="tab" aria-selected={typeFilter === 'proposta'} className={typeFilter === 'proposta' ? 'active' : ''} onClick={() => setTypeFilter('proposta')}>Propostas</button>
            <button type="button" role="tab" aria-selected={typeFilter === 'contrato'} className={typeFilter === 'contrato' ? 'active' : ''} onClick={() => setTypeFilter('contrato')}>Contratos</button>
            <button type="button" role="tab" aria-selected={typeFilter === 'aviso'} className={typeFilter === 'aviso' ? 'active' : ''} onClick={() => setTypeFilter('aviso')}>التنبيهات</button>
          </div>
        </div>

        <div className="proposal-toolbar-right">
          {section === 'docs' ? (
            <>
              <select className="proposal-status-select" aria-label="تصفية حسب الحالة" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">جميع الحالات</option>
                <option value="draft">مسودة ({totals.draft})</option>
                <option value="sent">مرسل ({totals.sent})</option>
                <option value="accepted">مقبول ({totals.accepted})</option>
                <option value="rejected">مرفوض ({totals.rejected})</option>
              </select>
              <label className="proposal-search">
                <Search size={15} />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث بالعنوان أو العميل" />
              </label>
              {onExportReport && (
                <button type="button" className="btn" onClick={onExportReport}>
                  <Printer size={15} /> تقرير PDF
                </button>
              )}
              <button type="button" className="btn btn-acao" onClick={() => openNewDraft(typeFilter === 'all' ? 'proposta' : typeFilter, 'ai')}>
                <Sparkles size={15} /> إنشاء بالذكاء الاصطناعي
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={() => { setError(''); setImportDrawer(true); }}>
                <Upload size={15} /> استيراد .docx / HTML
              </button>
              <button type="button" className="btn btn-acao" onClick={() => createBlankTemplate(typeFilter === 'all' ? 'proposta' : typeFilter)}>
                <Plus size={15} /> قالب جديد
              </button>
            </>
          )}
        </div>
      </div>

      {error && <p className="proposal-error" role="alert">{error}</p>}

      {/* === VISÃO 1: DOCUMENTOS GERADOS === */}
      {section === 'docs' && (
        <section className="proposal-table-card">
          {shown.length > 0 ? (
            <div className="proposal-table">
              {shown.map((p) => {
                const dt: DocType = p.doc_type || 'proposta';
                return (
                  <div key={p.id} className="proposal-table-row" onClick={() => { setOpenedId(p.id); setPreviewMode('a4'); }}>
                    <span className="proposal-row-avatar">{initials(p.contact_name || 'CL')}</span>
                    <div className="proposal-table-info">
                      <div className="proposal-table-top">
                        <span className={`doc-type-badge ${dt}`}>{DOC_TYPE_META[dt].icon} {DOC_TYPE_META[dt].label}</span>
                        <strong>{p.title}</strong>
                      </div>
                      <span className="proposal-row-meta">{p.contact_name || 'العميل'} · {date(p.created_at)}</span>
                    </div>
                    <span className={`proposal-status ${p.status}`}>{STATUS_LABELS[p.status] || p.status}</span>
                    <strong className="proposal-table-amount mono">{dt === 'aviso' && !p.amount ? 'Comunicado' : money(p.amount)}</strong>
                    <div className="proposal-table-actions" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className="btn" onClick={() => { setOpenedId(p.id); setPreviewMode('a4'); }}>
                        <FileText size={14} /> فتح A4
                      </button>
                      <button type="button" className="btn" onClick={() => duplicate(p)} title="تكرار"><Files size={14} /></button>
                      {(p.status === 'draft' || p.status === 'rejected') && (
                        <button type="button" className={`btn ${confirmDeleteId === p.id ? 'btn-perigo' : ''}`} onClick={() => remove(p)} title="Excluir"><Trash2 size={14} /></button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="proposal-empty-full">
              <span className="proposal-empty-ico lg"><Sparkles size={26} /></span>
              <h3>أنشئ عروضاً وعقوداً وتنبيهات في ثوانٍ</h3>
              <p>يجلب الذكاء الاصطناعي بيانات العميل الفعلية من CRM (الملف والمحادثات والمنتج وPix) ويملأ قالب A4 تلقائياً.</p>
              <div className="proposal-empty-ctas">
                <button type="button" className="btn btn-acao" onClick={() => openNewDraft('proposta', 'ai')}><FileText size={15} /> إنشاء عرض</button>
                <button type="button" className="btn" onClick={() => openNewDraft('contrato', 'ai')}><FileCheck2 size={15} /> إنشاء عقد</button>
                <button type="button" className="btn" onClick={() => openNewDraft('aviso', 'ai')}><Bell size={15} /> إنشاء تنبيه</button>
                <button type="button" className="btn" onClick={() => setSection('templates')}><BookTemplate size={15} /> عرض / استيراد القوالب</button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* === VISÃO 2: MODELOS (GUIAS A4) — Importar .docx / Editar / Definir Padrão === */}
      {section === 'templates' && (
        <div className="tpl-grid">
          {shownTemplates.map((tpl) => {
            const tplTheme = getA4Theme(tpl.theme);
            return (
              <article key={tpl.id} className={`tpl-card ${tpl.is_default ? 'default' : ''}`}>
                <div className="tpl-card-head">
                  <span className={`doc-type-badge ${tpl.doc_type}`}>
                    {DOC_TYPE_META[tpl.doc_type].icon} {DOC_TYPE_META[tpl.doc_type].label}
                  </span>
                  {tpl.is_default ? (
                    <span className="selo selo-ok"><Star size={11} /> افتراضي الذكاء الاصطناعي</span>
                  ) : (
                    <button type="button" className="sys-inline-btn" onClick={() => setDefaultTemplate(tpl.id)}>
                      تعيين كافتراضي
                    </button>
                  )}
                </div>

                {/* Miniatura visual estilo PowerPoint do layout A4 */}
                <button
                  type="button"
                  className="a4-mini-preview"
                  onClick={() => setEditingTemplate(tpl)}
                  title="انقر للفتح في محرر A4 وتغيير المظهر"
                >
                  <div className="a4-mini-sheet" style={{ background: tplTheme.swatchBg }}>
                    {tplTheme.sideBarColor && <span className="a4-thumb-side" style={{ background: tplTheme.sideBarColor }} />}
                    <div className="a4-mini-banner" style={{ background: tplTheme.swatchHeader, borderBottomColor: tplTheme.swatchAccent }}>
                      <span className="a4-mini-kicker" style={{ background: tplTheme.swatchAccent }} />
                      <span className="a4-mini-title" style={{ background: tplTheme.headerColor, opacity: 0.9 }} />
                    </div>
                    <div className="a4-mini-cards">
                      <span style={{ background: tplTheme.cardBg, borderColor: tplTheme.cardBorder }} />
                      <span style={{ background: tplTheme.cardBg, borderColor: tplTheme.cardBorder }} />
                      <span style={{ background: tplTheme.cardBg, borderColor: tplTheme.cardBorder }} />
                    </div>
                    <div className="a4-mini-lines">
                      <span style={{ background: tplTheme.swatchText, width: '68%', opacity: 0.65 }} />
                      <span style={{ background: tplTheme.swatchText, width: '90%', opacity: 0.24 }} />
                      <span style={{ background: tplTheme.swatchText, width: '78%', opacity: 0.24 }} />
                    </div>
                  </div>
                  <span className="a4-mini-theme-pill">المظهر: {tplTheme.name}</span>
                </button>

                <div className="tpl-card-body">
                  <h3>{tpl.name}</h3>
                  <p>{tpl.description || 'قالب A4 جاهز للإنشاء التلقائي بمتغيرات CRM.'}</p>
                  {tpl.source_filename && <span className="tpl-source mono">الملف: {tpl.source_filename}</span>}
                </div>
                <div className="tpl-card-foot">
                  <button type="button" className="btn" onClick={() => setEditingTemplate(tpl)}>
                    <FileText size={14} /> تعديل ورقة A4
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      setDraft({
                        mode: 'ai',
                        doc_type: tpl.doc_type,
                        template_id: tpl.id,
                        contact_id: '',
                        product_id: '',
                        title: '',
                        amount: tpl.doc_type === 'aviso' ? '0' : '',
                        instructions: '',
                        content_md: '',
                      });
                    }}
                  >
                    <Sparkles size={14} /> استخدام الآن
                  </button>
                  <button
                    type="button"
                    className={`btn ${confirmDeleteId === tpl.id ? 'btn-perigo' : ''}`}
                    onClick={() => deleteTemplate(tpl.id)}
                    title="حذف القالب"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {draft && renderDraftDrawer()}
      {importDrawer && renderImportDrawer()}
      {sendProposal && renderSendModal()}
    </div>
  );
}
