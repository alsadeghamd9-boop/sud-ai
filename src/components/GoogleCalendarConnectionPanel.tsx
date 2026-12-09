import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Copy, ExternalLink, RefreshCw, Unlink } from 'lucide-react';
import type { GoogleCalendarStatus } from '../types';
import { emitZapFlowSync } from '../lib/liveSync';
import { copyToClipboard } from '../lib/clipboard';

interface Props {
  initialStatus?: GoogleCalendarStatus;
  refreshBootstrap: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function GoogleCalendarConnectionPanel({ initialStatus, refreshBootstrap, onToast }: Props) {
  const [status, setStatus] = useState<GoogleCalendarStatus | null>(initialStatus || null);
  const [clientId, setClientId] = useState(initialStatus?.clientId || '');
  const [clientSecret, setClientSecret] = useState('');
  const [redirectUri, setRedirectUri] = useState(initialStatus?.redirectUri || '');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/integrations/google-calendar/status');
      const out = await r.json();
      if (out.ok) {
        setStatus(out);
        setClientId(out.clientId || '');
        setRedirectUri(out.redirectUri || '');
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadStatus();
    const params = new URLSearchParams(window.location.search);
    if (params.get('gcal') === 'connected') {
      onToast('تم ربط حساب تقويم جوجل بنجاح!');
      refreshBootstrap();
    } else if (params.get('gcal') === 'error') {
      onToast(`خطأ في اتصال Google: ${params.get('reason') || 'أُلغيت الموافقة'}`);
    }
  }, [loadStatus, onToast, refreshBootstrap]);

  const auto = status?.automation;

  const saveConfig = async (extraAutomation?: Partial<GoogleCalendarStatus['automation']>) => {
    setSaving(true);
    try {
      const r = await fetch('/api/integrations/google-calendar/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: clientId.trim(),
          clientSecret: clientSecret.trim() || undefined,
          redirectUri: redirectUri.trim(),
          automation: extraAutomation ? { ...(auto || {}), ...extraAutomation } : auto,
        }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) {
        onToast(out.error || 'خطأ في حفظ إعدادات تقويم جوجل.');
      } else {
        setStatus(out);
        setClientSecret('');
        await refreshBootstrap();
        emitZapFlowSync(['agenda', 'connections']);
        onToast('تم حفظ إعدادات تقويم جوجل.');
      }
    } finally {
      setSaving(false);
    }
  };

  const startOAuth = async () => {
    try {
      const r = await fetch('/api/integrations/google-calendar/auth-url');
      const out = await r.json();
      if (!r.ok || !out.ok || !out.url) {
        onToast(out.error || 'أدخل معرّف العميل وسره قبل الربط.');
        return;
      }
      window.open(out.url, '_self');
    } catch {
      onToast('تعذّر بدء تدفق OAuth2 من Google.');
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const r = await fetch('/api/integrations/google-calendar/test', { method: 'POST' });
      const out = await r.json();
      if (out.ok) {
        setTestResult({ ok: true, msg: `متصل بـ "${out.calendarSummary}" (${out.timeZone}) · ${out.ms}ms` });
        onToast('تم التحقق من تكامل تقويم جوجل!');
      } else {
        setTestResult({ ok: false, msg: out.error || 'فشل اختبار التكامل.' });
      }
    } finally {
      setTesting(false);
    }
  };

  const syncNow = async () => {
    setSyncing(true);
    try {
      const r = await fetch('/api/integrations/google-calendar/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      const out = await r.json();
      if (out.ok) {
        await Promise.all([loadStatus(), refreshBootstrap()]);
        emitZapFlowSync(['agenda']);
        onToast(`Sincronizado: +${out.created} جديد، ${out.updated} atualizado(s), ${out.canceled} cancelado(s).`);
      } else {
        onToast(out.error || 'Falha ao sincronizar Google Calendar.');
      }
    } finally {
      setSyncing(false);
    }
  };

  const disconnect = async () => {
    const r = await fetch('/api/integrations/google-calendar/disconnect', { method: 'POST' });
    const out = await r.json();
    if (out.ok) {
      setStatus(out);
      setTestResult(null);
      await refreshBootstrap();
      emitZapFlowSync(['agenda', 'connections']);
      onToast('تم فصل حساب تقويم جوجل. يمكنك إعادة الربط وقتما تريد.');
    }
  };

  const selectCal = async (calendarId: string) => {
    const r = await fetch('/api/integrations/google-calendar/select-calendar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ calendarId }),
    });
    const out = await r.json();
    if (out.ok) {
      setStatus(out);
      await refreshBootstrap();
      emitZapFlowSync(['agenda']);
      onToast(`تم تغيير التقويم النشط إلى ${out.selectedCalendarSummary}.`);
    }
  };

  return (
    <div className="sys-native-box" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="sys-native-row">
        <div>
          <strong>حالة تقويم جوجل وGoogle Meet</strong>
          <p>
            {status?.connected
              ? `متصل باسم ${status.email || 'حساب Google'} · التقويم النشط: ${status.selectedCalendarSummary}`
              : status?.configured
                ? 'تم حفظ بيانات OAuth — انقر على "ربط حساب Google" للسماح بالوصول إلى التقويم.'
                : 'أدخل معرّف العميل وسره من Google Cloud Console (مع تفعيل Google Calendar API).'}
          </p>
        </div>
        <div className="sys-detail-actions">
          {!status?.connected ? (
            <button type="button" className="btn btn-acao" disabled={!status?.configured} onClick={startOAuth}>
              <ExternalLink size={14} /> ربط حساب Google
            </button>
          ) : (
            <>
              <button type="button" className="btn" disabled={testing} onClick={testConnection}>
                <CheckCircle2 size={14} /> {testing ? 'Testando...' : 'اختبار التكامل'}
              </button>
              <button type="button" className="btn" disabled={syncing} onClick={syncNow}>
                <RefreshCw size={14} /> {syncing ? 'Sincronizando...' : 'مزامنة'}
              </button>
              <button type="button" className="btn" onClick={startOAuth}>
                <Calendar size={14} /> إعادة الربط
              </button>
              <button type="button" className="btn btn-perigo" onClick={disconnect}>
                <Unlink size={14} /> Desconectar
              </button>
            </>
          )}
        </div>
      </div>

      {testResult && (
        <div className={testResult.ok ? 'ag-test-ok' : 'proposal-error'}>
          {testResult.msg}
        </div>
      )}

      {/* Seleção de calendário quando conectado */}
      {status?.connected && (
        <div className="sys-form-grid">
          <div className="ag-field">
            <label className="rotulo">التقويم متزامن</label>
            <select
              className="select"
              value={status.selectedCalendarId}
              onChange={(e) => selectCal(e.target.value)}
            >
              {(status.calendars?.length
                ? status.calendars
                : [{ id: 'primary', summary: 'التقويم الرئيسي' }]
              ).map((cal) => (
                <option key={cal.id} value={cal.id}>
                  {cal.summary} {cal.primary ? '(Principal)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const r = await fetch('/api/integrations/google-calendar/calendars');
                const out = await r.json();
                if (out.ok) {
                  await loadStatus();
                  onToast(`${out.calendars.length} تقويم محمّل.`);
                } else {
                  onToast(out.error || 'فشل عرض التقاويم.');
                }
              }}
            >
              <RefreshCw size={13} /> تحديث التقاويم
            </button>
          </div>
        </div>
      )}

      {/* Credenciais OAuth2 oficiais */}
      <div className="sys-form-grid">
        <div className="ag-field">
          <label className="rotulo">معرّف عميل OAuth (Google Cloud)</label>
          <input
            className="input"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="xxxx.apps.googleusercontent.com"
          />
        </div>
        <div className="ag-field">
          <label className="rotulo">سر عميل OAuth {status?.hasClientSecret ? '(محفوظ ومشفّر)' : ''}</label>
          <input
            className="input"
            type="password"
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
            placeholder={status?.hasClientSecret ? '•••••••• (اتركه فارغاً للإبقاء)' : 'GOCSPX-...'}
          />
        </div>
      </div>

      <div className="sys-webhook-bar">
        <span>عنوان إعادة التوجيه (Google Cloud)</span>
        <code className="mono">{redirectUri || status?.redirectUri || 'http://127.0.0.1:4180/api/integrations/google-calendar/callback'}</code>
        <button
          type="button"
          className="btn btn-quieto"
          onClick={async () => {
            const ok = await copyToClipboard(redirectUri || status?.redirectUri || '');
            onToast(ok ? 'Redirect URI copiada' : 'تعذّر النسخ');
          }}
        >
          <Copy size={13} /> نسخ
        </button>
      </div>

      {/* Regras de automação e permissões de agentes */}
      {auto && (
        <div className="ag-auto-grid">
          <div className="ag-auto-col">
            <h4 className="fin-subhead">أتمتة المواعيد وWhatsApp</h4>
            <label className="trk-check-row">
              <input
                type="checkbox"
                checked={auto.autoCreateMeet}
                onChange={(e) => saveConfig({ autoCreateMeet: e.target.checked })}
              />
              إنشاء رابط Google Meet تلقائياً
            </label>
            <label className="trk-check-row">
              <input
                type="checkbox"
                checked={auto.autoSendConfirmation}
                onChange={(e) => saveConfig({ autoSendConfirmation: e.target.checked })}
              />
              إرسال تأكيد تلقائي في WhatsApp
            </label>
            <label className="trk-check-row">
              <input
                type="checkbox"
                checked={auto.autoSendReschedule}
                onChange={(e) => saveConfig({ autoSendReschedule: e.target.checked })}
              />
              إبلاغ إعادة الجدولة والرابط الجديد
            </label>
            <label className="trk-check-row">
              <input
                type="checkbox"
                checked={auto.autoSendCancel}
                onChange={(e) => saveConfig({ autoSendCancel: e.target.checked })}
              />
              إبلاغ العميل بالإلغاء
            </label>
          </div>

          <div className="ag-auto-col">
            <h4 className="fin-subhead">صلاحيات الوكلاء وساعات العمل</h4>
            <label className="trk-check-row">
              <input
                type="checkbox"
                checked={auto.allowAgentsReadAvailability}
                onChange={(e) => saveConfig({ allowAgentsReadAvailability: e.target.checked })}
              />
              يمكن للوكلاء التحقق من الأوقات المتاحة
            </label>
            <label className="trk-check-row">
              <input
                type="checkbox"
                checked={auto.allowAgentsSchedule}
                onChange={(e) => saveConfig({ allowAgentsSchedule: e.target.checked })}
              />
              يمكن للوكلاء إنشاء مواعيد
            </label>
            <label className="trk-check-row">
              <input
                type="checkbox"
                checked={auto.allowAgentsReschedule}
                onChange={(e) => saveConfig({ allowAgentsReschedule: e.target.checked })}
              />
              يمكن للوكلاء إعادة جدولة الاجتماعات
            </label>
            <div className="sys-form-grid" style={{ marginTop: 6 }}>
              <div className="ag-field">
                <label className="rotulo">بداية الدوام</label>
                <input
                  type="time"
                  className="input mono"
                  value={auto.workHoursStart}
                  onChange={(e) => saveConfig({ workHoursStart: e.target.value })}
                />
              </div>
              <div className="ag-field">
                <label className="rotulo">نهاية الدوام</label>
                <input
                  type="time"
                  className="input mono"
                  value={auto.workHoursEnd}
                  onChange={(e) => saveConfig({ workHoursEnd: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="sys-detail-actions">
        <button type="button" className="btn btn-acao" disabled={saving} onClick={() => saveConfig()}>
          {saving ? 'Salvando...' : 'Salvar credenciais OAuth'}
        </button>
      </div>
    </div>
  );
}
