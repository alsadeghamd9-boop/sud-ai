import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  History,
  Plus,
  RefreshCw,
  Settings,
  User,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import type { BootstrapData, MeetingItem } from '../types';
import { emitZapFlowSync } from '../lib/liveSync';

interface AvailabilitySlot {
  start: string;
  end: string;
  time: string;
  available: boolean;
  conflictSource: string | null;
  conflictTitle: string | null;
}

interface Props {
  data: BootstrapData;
  initialContactId?: string;
  initialShowNew?: boolean;
  onConsumedShowNew?: () => void;
  reloadBootstrap: () => Promise<void>;
  toast: (msg: string) => void;
  openGoogleSettings: () => void;
}

export function AgendaModule({
  data,
  initialContactId = '',
  initialShowNew = false,
  onConsumedShowNew,
  reloadBootstrap,
  toast,
  openGoogleSettings,
}: Props) {
  const [calMonth, setCalMonth] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [availLoading, setAvailLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Drawer de criar / editar reunião
  const [drawerMode, setDrawerMode] = useState<'none' | 'create' | 'detail'>('none');
  const [selectedMeeting, setSelectedMeeting] = useState<MeetingItem | null>(null);
  const [meetingHistory, setMeetingHistory] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  // Form criar
  const [formContactId, setFormContactId] = useState(initialContactId || data.contacts[0]?.id || '');
  const [formAgentId, setFormAgentId] = useState(data.agents[0]?.id || '');
  const [formDealId, setFormDealId] = useState('');
  const [formTitle, setFormTitle] = useState('اجتماع تنسيقي');
  const [formDate, setFormDate] = useState(() => `${new Date().toISOString().slice(0, 10)}T14:00`);
  const [formDuration, setFormDuration] = useState('30');
  const [formAttendees, setFormAttendees] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formCreateMeet, setFormCreateMeet] = useState(true);
  const [formManualMeet, setFormManualMeet] = useState('');
  const [formSendConfirm, setFormSendConfirm] = useState(true);

  // Form reagendar / cancelar
  const [reschedDate, setReschedDate] = useState('');
  const [reschedDuration, setReschedDuration] = useState('30');
  const [reschedTitle, setReschedTitle] = useState('');
  const [reschedNotes, setReschedNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    if (initialContactId) setFormContactId(initialContactId);
  }, [initialContactId]);

  useEffect(() => {
    if (initialShowNew) {
      setDrawerMode('create');
      onConsumedShowNew?.();
    }
  }, [initialShowNew, onConsumedShowNew]);

  useEffect(() => {
    if (drawerMode === 'none') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerMode('none');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerMode]);

  const gcal = data.googleCalendar;

  const loadAvailability = useCallback(async (dayIso: string, dur = 30) => {
    setAvailLoading(true);
    try {
      const r = await fetch(`/api/meetings/availability?date=${encodeURIComponent(dayIso)}&duration=${dur}`);
      const out = await r.json();
      if (out.ok) setAvailability(out.slots || []);
    } catch {
      setAvailability([]);
    } finally {
      setAvailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAvailability(selectedDay, Number(formDuration) || 30);
  }, [selectedDay, formDuration, data.meetings.length, loadAvailability]);

  const openMeetingDetail = async (m: MeetingItem) => {
    setSelectedMeeting(m);
    setReschedDate(m.scheduled_at.slice(0, 16));
    setReschedDuration(String(m.duration_minutes || 30));
    setReschedTitle(m.title);
    setReschedNotes(m.notes || '');
    setCancelReason('');
    setDrawerMode('detail');
    try {
      const r = await fetch(`/api/meetings/${m.id}/history`);
      const out = await r.json();
      if (out.ok) setMeetingHistory(out.history || []);
    } catch {
      setMeetingHistory([]);
    }
  };

  const handleSyncGoogle = async () => {
    setSyncing(true);
    try {
      const r = await fetch('/api/integrations/google-calendar/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const out = await r.json();
      if (!r.ok || !out.ok) {
        toast(out.error || 'فشلت المزامنة مع تقويم جوجل.');
      } else {
        await reloadBootstrap();
        await loadAvailability(selectedDay, Number(formDuration) || 30);
        emitZapFlowSync(['agenda', 'dashboard']);
        toast(`Google Calendar sincronizado: +${out.created} جديد، ${out.updated} atualizado(s), ${out.canceled} cancelado(s).`);
      }
    } catch {
      toast('خطأ في مزامنة تقويم جوجل.');
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formContactId) {
      toast('اختر عميلاً للجدولة.');
      return;
    }
    setSaving(true);
    try {
      const attendees = formAttendees
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter((s) => s.includes('@'));
      const r = await fetch('/api/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contact_id: formContactId,
          agent_id: formAgentId || null,
          deal_id: formDealId || null,
          title: formTitle.trim() || 'اجتماع',
          scheduled_at: formDate,
          duration_minutes: Number(formDuration) || 30,
          attendees,
          notes: formNotes,
          create_meet: formCreateMeet,
          meet_url: formManualMeet.trim(),
          send_confirmation: formSendConfirm,
        }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) {
        toast(out.error || 'تعذّر جدولة الاجتماع.');
        return;
      }
      setSelectedDay(formDate.slice(0, 10));
      setDrawerMode('none');
      setFormNotes('');
      setFormManualMeet('');
      await reloadBootstrap();
      emitZapFlowSync(['agenda', 'kanban', 'dashboard']);
      if (out.googleSyncWarning) {
        toast(out.googleSyncWarning);
      } else if (out.meeting?.meet_url) {
        toast('تم إنشاء الاجتماع برابط Google Meet الرسمي.');
      } else {
        toast('تم جدولة الاجتماع في المواعيد.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async () => {
    if (!selectedMeeting) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/meetings/${selectedMeeting.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: reschedTitle.trim() || selectedMeeting.title,
          scheduled_at: reschedDate,
          duration_minutes: Number(reschedDuration) || 30,
          notes: reschedNotes,
        }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) {
        toast(out.error || 'تعذّر إعادة الجدولة.');
        return;
      }
      setSelectedMeeting(out.meeting);
      setSelectedDay(reschedDate.slice(0, 10));
      await reloadBootstrap();
      emitZapFlowSync(['agenda', 'dashboard']);
      const hr = await fetch(`/api/meetings/${selectedMeeting.id}/history`);
      const ho = await hr.json();
      if (ho.ok) setMeetingHistory(ho.history || []);
      toast(out.linkChanged ? 'أُعيدت الجدولة وحُدّث رابط Google Meet.' : 'أُعيدت جدولة الاجتماع (الرابط محفوظ).');
    } finally {
      setSaving(false);
    }
  };

  const handleMarkDone = async () => {
    if (!selectedMeeting) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/meetings/${selectedMeeting.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'done', send_notification: false }),
      });
      const out = await r.json();
      if (out.ok) {
        setSelectedMeeting(out.meeting);
        await reloadBootstrap();
        emitZapFlowSync(['agenda', 'dashboard']);
        toast('تم تعليم الاجتماع كمنفّذ.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async () => {
    if (!selectedMeeting) return;
    setSaving(true);
    try {
      const r = await fetch(`/api/meetings/${selectedMeeting.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const out = await r.json();
      if (!r.ok || !out.ok) {
        toast(out.error || 'خطأ في إلغاء الاجتماع.');
        return;
      }
      setSelectedMeeting(out.meeting);
      await reloadBootstrap();
      emitZapFlowSync(['agenda', 'dashboard']);
      toast('تم إلغاء الاجتماع ومزامنته.');
    } finally {
      setSaving(false);
    }
  };

  // Cálculo do calendário mensal + grade semanal
  const year = calMonth.getFullYear();
  const month = calMonth.getMonth();
  const firstDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const cells: { iso: string; day: number; inMonth: boolean }[] = [];
  for (let i = firstDow - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const dt = new Date(year, month - 1, d);
    cells.push({ iso: dt.toISOString().slice(0, 10), day: d, inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    cells.push({ iso: dt.toISOString().slice(0, 10), day: d, inMonth: true });
  }
  while (cells.length % 7 !== 0) {
    const d = cells.length - firstDow - daysInMonth + 1;
    const dt = new Date(year, month + 1, d);
    cells.push({ iso: dt.toISOString().slice(0, 10), day: d, inMonth: false });
  }
  const monthLabel = calMonth.toLocaleDateString('ar', { month: 'long', year: 'numeric' });
  const activeMeetings = useMemo(() => data.meetings.filter((m) => m.status !== 'canceled'), [data.meetings]);
  const dayMeetings = useMemo(
    () => data.meetings.filter((m) => m.scheduled_at.startsWith(selectedDay)),
    [data.meetings, selectedDay]
  );

  const selDateObj = new Date(`${selectedDay}T12:00:00`);
  const startOfWeek = new Date(selDateObj);
  startOfWeek.setDate(selDateObj.getDate() - selDateObj.getDay());
  const weekDays = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + idx);
    return {
      iso: d.toISOString().slice(0, 10),
      label: `${d.getDate()} · ${['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][idx]}`,
    };
  });
  const hours = ['08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18'];

  return (
    <div className="miolo" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Faixa de status Google Calendar & Google Meet */}
      <div className="ag-status-bar">
        <div className="ag-status-left">
          <span className={`fin-status-dot tone-${gcal?.connected ? 'ok' : 'warn'}`}>
            {gcal?.connected
              ? `Google Calendar conectado · ${gcal.email || ''} (${gcal.selectedCalendarSummary})`
              : 'المواعيد في الوضع المحلي — اربط تقويم جوجل في التوصيلات لإنشاء روابط Google Meet الرسمية'}
          </span>
          {gcal?.lastSyncAt && (
            <span className="ag-sync-meta mono">
              آخر مزامنة: {new Date(gcal.lastSyncAt).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}
            </span>
          )}
        </div>
        <div className="ag-status-actions">
          {gcal?.connected && (
            <button type="button" className="btn" disabled={syncing} onClick={handleSyncGoogle}>
              <RefreshCw size={13} /> {syncing ? 'Sincronizando...' : 'Sincronizar Google'}
            </button>
          )}
          <button type="button" className="btn btn-quieto" onClick={openGoogleSettings}>
            <Settings size={13} /> {gcal?.connected ? 'Gerenciar Google Calendar' : 'Conectar Google Calendar'}
          </button>
        </div>
      </div>

      <div className="agenda-layout">
        {/* Esquerda: Grade Semanal Horária */}
        <section className="semana-wrap">
          <div className="semana-topo">
            <div>
              <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.025em' }}>
                {weekDays[0].label.split(' · ')[0]}–{weekDays[6].label.split(' · ')[0]} {monthLabel}
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--tinta-3)' }}>
                انقر على وقت متاح للجدولة، أو على موعد لإعادة جدولته وعرض سجله ورابط Meet.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  const prev = new Date(selDateObj);
                  prev.setDate(prev.getDate() - 7);
                  setSelectedDay(prev.toISOString().slice(0, 10));
                  setCalMonth(new Date(prev.getFullYear(), prev.getMonth(), 1));
                }}
                aria-label="الأسبوع السابق"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDay(now.toISOString().slice(0, 10));
                }}
              >
                Hoje
              </button>
              <button
                className="btn"
                type="button"
                onClick={() => {
                  const next = new Date(selDateObj);
                  next.setDate(next.getDate() + 7);
                  setSelectedDay(next.toISOString().slice(0, 10));
                  setCalMonth(new Date(next.getFullYear(), next.getMonth(), 1));
                }}
                aria-label="الأسبوع القادم"
              >
                <ChevronRight size={16} />
              </button>
              <button
                className="btn btn-acao"
                type="button"
                onClick={() => {
                  setFormDate(`${selectedDay}T14:00`);
                  setDrawerMode('create');
                }}
              >
                <Plus size={15} /> اجتماع جديد
              </button>
            </div>
          </div>

          <div className="semana-grade">
            <div className="semana-cab" style={{ cursor: 'default' }}>الساعة</div>
            {weekDays.map((wd) => (
              <button
                key={wd.iso}
                type="button"
                className={`semana-cab ${wd.iso === selectedDay ? 'hoje' : ''}`}
                onClick={() => setSelectedDay(wd.iso)}
              >
                {wd.label}
              </button>
            ))}

            {hours.map((hh) => (
              <React.Fragment key={hh}>
                <div className="semana-hora">{hh}:00</div>
                {weekDays.map((wd, dayIdx) => {
                  const slotMeetings = activeMeetings.filter(
                    (m) => m.scheduled_at.startsWith(wd.iso) && m.scheduled_at.slice(11, 13) === hh
                  );
                  return (
                    <section
                      key={`${wd.iso}-${hh}`}
                      className="semana-cel"
                      onClick={() => {
                        setSelectedDay(wd.iso);
                        setFormDate(`${wd.iso}T${hh}:00`);
                        setDrawerMode('create');
                      }}
                    >
                      {slotMeetings.map((m, evIdx) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`evento-bloco ev-${(dayIdx + evIdx) % 4} ${m.status === 'done' ? 'is-done' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openMeetingDetail(m);
                          }}
                        >
                          <strong style={{ lineHeight: 1.2 }}>{m.title}</strong>
                          <span style={{ fontSize: 11, opacity: 0.85 }}>{m.contact_name || 'بدون عميل'}</span>
                          <span className="evento-pill-ok">
                            <Video size={11} /> {m.meet_url ? 'Meet' : 'Agenda'} · {m.scheduled_at.slice(11, 16)}
                          </span>
                        </button>
                      ))}
                    </section>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </section>

        {/* Direita: Mini-Calendário + Disponibilidade + Compromissos do Dia */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="cal-active-card">
            <div className="cal-topo">
              <div className="cal-mes">{monthLabel}</div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="cal-nav-btn" type="button" onClick={() => setCalMonth(new Date(year, month - 1, 1))} aria-label="الشهر السابق">
                  <ChevronLeft size={16} />
                </button>
                <button className="cal-nav-btn" type="button" onClick={() => setCalMonth(new Date(year, month + 1, 1))} aria-label="الشهر القادم">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="cal-grade">
              {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((w, i) => (
                <div key={i} className="cal-semana">{w}</div>
              ))}
              {cells.map((c) => {
                const items = activeMeetings.filter((m) => m.scheduled_at.startsWith(c.iso));
                return (
                  <button
                    key={c.iso}
                    type="button"
                    className={`cal-dia ${c.inMonth ? '' : 'fora'} ${items.length > 0 ? 'tem-evento' : ''} ${selectedDay === c.iso ? 'selecionado' : ''}`}
                    onClick={() => setSelectedDay(c.iso)}
                  >
                    <span className="cal-dia-num">{c.day}</span>
                    {items.length > 0 && <span className="cal-dia-ponto" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Disponibilidade do dia */}
          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>الأوقات المتاحة ({selectedDay.slice(8, 10)}/{selectedDay.slice(5, 7)})</h3>
                <p>
                  {availLoading
                    ? 'Verificando disponibilidade...'
                    : `${availability.filter((s) => s.available).length} livre(s) · ${availability.filter((s) => !s.available).length} ocupado(s)`}
                </p>
              </div>
            </div>
            <div className="ag-slots-grid">
              {availability.slice(0, 16).map((slot) => (
                <button
                  key={slot.start}
                  type="button"
                  disabled={!slot.available}
                  className={`ag-slot-btn mono ${slot.available ? 'is-free' : 'is-busy'}`}
                  title={slot.available ? `الجدولة الساعة ${slot.time}` : `Ocupado: ${slot.conflictTitle || 'Compromisso'}`}
                  onClick={() => {
                    setFormDate(slot.start);
                    setDrawerMode('create');
                  }}
                >
                  {slot.time}
                </button>
              ))}
            </div>
          </section>

          {/* Compromissos do dia */}
          <section className="trk-panel">
            <div className="trk-panel-head">
              <div>
                <h3>اليوم {selectedDay.slice(8, 10)}/{selectedDay.slice(5, 7)}</h3>
                <p>{dayMeetings.length} موعد</p>
              </div>
            </div>
            {dayMeetings.length === 0 ? (
              <div className="raia-vazia">اليوم فارغ. انقر على وقت متاح للجدولة.</div>
            ) : (
              <div className="trk-flat-list">
                {dayMeetings.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="fin-ops-row"
                    onClick={() => openMeetingDetail(m)}
                  >
                    <div>
                      <strong>{m.title}</strong>
                      <span>
                        {m.contact_name || 'بدون عميل'} · {m.scheduled_at.slice(11, 16)} ({m.duration_minutes || 30} د)
                        {m.agent_name ? ` · ${m.agent_name}` : ''}
                      </span>
                    </div>
                    <span className={`fin-status-dot tone-${m.status === 'canceled' ? 'alerta' : m.status === 'done' ? 'ok' : 'warn'}`}>
                      {m.status === 'canceled' ? 'Cancelada' : m.status === 'done' ? 'Realizada' : m.meet_url ? 'Meet' : 'Agendada'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* DRAWER: CRIAR NOVA REUNIÃO */}
      {drawerMode === 'create' && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="جدولة اجتماع" onClick={() => setDrawerMode('none')}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">المواعيد وGOOGLE MEET</span>
                <h3>جدولة اجتماع</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawerMode('none')}>
                <X size={16} />
              </button>
            </div>

            <form className="proposal-fields" onSubmit={handleCreateMeeting}>
              <label>
                العميل
                <select required value={formContactId} onChange={(e) => setFormContactId(e.target.value)}>
                  <option value="">اختر عميلاً...</option>
                  {data.contacts.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
                  ))}
                </select>
              </label>

              <label>
                موضوع الاجتماع
                <input required value={formTitle} onChange={(e) => setFormTitle(e.target.value)} placeholder="مثال: تقديم عرض سعر" />
              </label>

              <div className="sys-form-grid">
                <label>
                  التاريخ والوقت
                  <input required type="datetime-local" className="mono" value={formDate} onChange={(e) => setFormDate(e.target.value)} />
                </label>
                <label>
                  المدة
                  <select value={formDuration} onChange={(e) => setFormDuration(e.target.value)}>
                    <option value="15">15 دقيقة</option>
                    <option value="30">30 دقيقة</option>
                    <option value="45">45 دقيقة</option>
                    <option value="60">ساعة واحدة</option>
                    <option value="90">1h30</option>
                  </select>
                </label>
              </div>

              <div className="sys-form-grid">
                <label>
                  الوكيل المسؤول
                  <select value={formAgentId} onChange={(e) => setFormAgentId(e.target.value)}>
                    <option value="">بدون وكيل مرتبط</option>
                    {data.agents.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  الطلب / الصفقة (اختياري)
                  <select value={formDealId} onChange={(e) => setFormDealId(e.target.value)}>
                    <option value="">لا شيء</option>
                    {data.orders.map((o) => (
                      <option key={o.id} value={o.id}>{o.customer_name} · {o.item_name}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                المدعوون (بريد إلكتروني مفصول بفاصلة)
                <input value={formAttendees} onChange={(e) => setFormAttendees(e.target.value)} placeholder="cliente@empresa.com, socio@empresa.com" />
              </label>

              <label>
                ملاحظات / جدول الأعمال
                <textarea rows={2} value={formNotes} onChange={(e) => setFormNotes(e.target.value)} placeholder="أهم نقاط المحادثة..." />
              </label>

              {gcal?.connected ? (
                <label className="trk-check-row">
                  <input type="checkbox" checked={formCreateMeet} onChange={(e) => setFormCreateMeet(e.target.checked)} />
                  إنشاء رابط Google Meet رسمي تلقائياً عبر تقويم جوجل
                </label>
              ) : (
                <div className="ag-info-note">
                  <span>تقويم جوجل غير متصل — لن يُنشأ رابط وهمي. اربطه من التوصيلات أو أدخل رابطاً يدوياً أدناه.</span>
                  <input value={formManualMeet} onChange={(e) => setFormManualMeet(e.target.value)} placeholder="رابط الفيديو (اختياري)" />
                </div>
              )}

              <label className="trk-check-row">
                <input type="checkbox" checked={formSendConfirm} onChange={(e) => setFormSendConfirm(e.target.checked)} />
                إرسال تأكيد تلقائي في WhatsApp ({data.whatsapp.status === 'connected' ? 'WhatsApp online' : 'WhatsApp desconectado'})
              </label>

              <div className="proposal-drawer-actions">
                <button type="button" className="btn" onClick={() => setDrawerMode('none')}>إلغاء</button>
                <button type="submit" className="btn btn-acao" disabled={saving}>
                  <Calendar size={14} /> {saving ? 'Agendando...' : 'Confirmar agendamento'}
                </button>
              </div>
            </form>
          </section>
        </aside>
      )}

      {/* DRAWER: DETALHES, REAGENDAMENTO, CANCELAMENTO E HISTÓRICO */}
      {drawerMode === 'detail' && selectedMeeting && (
        <aside className="proposal-drawer-backdrop" role="dialog" aria-modal="true" aria-label="تفاصيل الاجتماع" onClick={() => setDrawerMode('none')}>
          <section className="proposal-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="proposal-drawer-head">
              <div>
                <span className="proposal-kicker">
                  {selectedMeeting.google_event_id ? 'متزامن مع تقويم جوجل' : 'COMPROMISSO LOCAL'}
                </span>
                <h3>{selectedMeeting.title}</h3>
              </div>
              <button type="button" className="btn btn-quieto" aria-label="إغلاق" onClick={() => setDrawerMode('none')}>
                <X size={16} />
              </button>
            </div>

            <div className="proposal-fields">
              <ul className="trk-cov-list">
                <li>
                  <span><User size={12} /> العميل</span>
                  <strong>{selectedMeeting.contact_name || '—'}</strong>
                </li>
                <li>
                  <span><Clock size={12} /> الوقت</span>
                  <strong className="mono">
                    {selectedMeeting.scheduled_at.slice(8, 10)}/{selectedMeeting.scheduled_at.slice(5, 7)}/{selectedMeeting.scheduled_at.slice(0, 4)} الساعة {selectedMeeting.scheduled_at.slice(11, 16)} ({selectedMeeting.duration_minutes || 30} د)
                  </strong>
                </li>
                <li>
                  <span>الحالة</span>
                  <strong className={`fin-status-dot tone-${selectedMeeting.status === 'canceled' ? 'alerta' : selectedMeeting.status === 'done' ? 'ok' : 'warn'}`}>
                    {selectedMeeting.status === 'canceled' ? 'Cancelada' : selectedMeeting.status === 'done' ? 'Realizada' : 'Agendada'}
                  </strong>
                </li>
                {selectedMeeting.agent_name && (
                  <li><span>الوكيل</span><strong>{selectedMeeting.agent_name}</strong></li>
                )}
                <li>
                  <span><Video size={12} /> Google Meet</span>
                  {selectedMeeting.meet_url ? (
                    <a href={selectedMeeting.meet_url} target="_blank" rel="noreferrer" className="btn btn-quieto" style={{ minHeight: 28, padding: '2px 8px' }}>
                      فتح Meet <ExternalLink size={12} />
                    </a>
                  ) : (
                    <strong style={{ color: 'var(--tinta-3)' }}>غير متاح (لا يوجد رابط)</strong>
                  )}
                </li>
                {(selectedMeeting.attendees || []).length > 0 && (
                  <li>
                    <span><Users size={12} /> المشاركون</span>
                    <strong>{(selectedMeeting.attendees || []).map((a) => a.email).join(', ')}</strong>
                  </li>
                )}
              </ul>

              {selectedMeeting.status === 'scheduled' && (
                <>
                  <h4 className="fin-subhead">إعادة الجدولة أو التعديل</h4>
                  <label>
                    الموضوع
                    <input value={reschedTitle} onChange={(e) => setReschedTitle(e.target.value)} />
                  </label>
                  <div className="sys-form-grid">
                    <label>
                      التاريخ والوقت الجديد
                      <input type="datetime-local" className="mono" value={reschedDate} onChange={(e) => setReschedDate(e.target.value)} />
                    </label>
                    <label>
                      المدة (دقيقة)
                      <select value={reschedDuration} onChange={(e) => setReschedDuration(e.target.value)}>
                        <option value="15">15 دقيقة</option>
                        <option value="30">30 دقيقة</option>
                        <option value="45">45 دقيقة</option>
                        <option value="60">60 دقيقة</option>
                        <option value="90">90 دقيقة</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    ملاحظات
                    <textarea rows={2} value={reschedNotes} onChange={(e) => setReschedNotes(e.target.value)} />
                  </label>

                  <div className="proposal-drawer-actions">
                    <button type="button" className="btn btn-acao" disabled={saving} onClick={handleReschedule}>
                      حفظ / إعادة جدولة
                    </button>
                    <button type="button" className="btn" disabled={saving} onClick={handleMarkDone}>
                      <CheckCircle2 size={14} /> إنهاء
                    </button>
                  </div>

                  <h4 className="fin-subhead">إلغاء الموعد</h4>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      placeholder="سبب الإلغاء (اختياري)"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                    />
                    <button type="button" className="btn" disabled={saving} onClick={handleCancel}>
                      <XCircle size={14} /> Cancelar
                    </button>
                  </div>
                </>
              )}

              <h4 className="fin-subhead"><History size={12} /> سجل التغييرات</h4>
              {meetingHistory.length === 0 ? (
                <p className="cli-d-muted">لا توجد سجلات إضافية.</p>
              ) : (
                <div className="trk-flat-list">
                  {meetingHistory.map((h) => (
                    <div key={h.id} className="trk-flat-item">
                      <div className="trk-flat-main">
                        <strong>{h.summary || h.action}</strong>
                        <span>{h.actor} · {h.action}</span>
                      </div>
                      <span className="mono" style={{ fontSize: 11, color: 'var(--tinta-3)', whiteSpace: 'nowrap' }}>
                        {String(h.created_at || '').slice(0, 16).replace('T', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </aside>
      )}
    </div>
  );
}
