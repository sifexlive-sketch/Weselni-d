import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  Calendar,
  CalendarPlus,
  Clock,
  ExternalLink,
  LogOut,
  MapPin,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CalendarApiError,
  createCalendarEvent,
  deleteCalendarEvent,
  googleCalendarSignIn,
  googleCalendarSignOut,
  initGoogleCalendarAuth,
  listCalendarEvents,
  listCalendars,
  updateCalendarEvent,
  type CalendarEventInput,
  type GoogleCalendarEvent,
  type GoogleCalendarSummary,
} from '../../lib/googleCalendar';
import type { DeliveryOrder } from '../../types';

interface GoogleCalendarPanelProps {
  orders: DeliveryOrder[];
  onToast: (msg: string) => void;
}

type PendingConfirmation =
  | {
      kind: 'delete';
      event: GoogleCalendarEvent;
    }
  | {
      kind: 'update';
      eventId: string;
      eventTitle: string;
      payload: CalendarEventInput;
    };

function toLocalDateTimeInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function getDefaultRange(): { start: string; end: string } {
  const start = new Date(Date.now() + 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    start: toLocalDateTimeInput(start),
    end: toLocalDateTimeInput(end),
  };
}

function formatEventTime(ev: GoogleCalendarEvent): string {
  const startRaw = ev.start?.dateTime || ev.start?.date;
  const endRaw = ev.end?.dateTime || ev.end?.date;
  if (!startRaw) return 'وقت غير محدد';

  if (ev.start?.date && !ev.start?.dateTime) {
    return `${new Date(`${ev.start.date}T00:00:00`).toLocaleDateString('ar-DZ')} · طوال اليوم`;
  }

  const startDate = new Date(startRaw);
  const datePart = startDate.toLocaleDateString('ar-DZ', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const startTime = startDate.toLocaleTimeString('ar-DZ', {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (!endRaw) return `${datePart} · ${startTime}`;
  const endTime = new Date(endRaw).toLocaleTimeString('ar-DZ', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} · ${startTime} - ${endTime}`;
}

const GoogleLogo = () => (
  <svg
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    className="h-5 w-5 shrink-0"
    aria-hidden="true"
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

export const GoogleCalendarPanel: React.FC<GoogleCalendarPanelProps> = ({
  orders,
  onToast,
}) => {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [calendars, setCalendars] = useState<GoogleCalendarSummary[]>([]);
  const [selectedCalendarId, setSelectedCalendarId] = useState('primary');
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const defaults = useMemo(() => getDefaultRange(), []);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [startDateTime, setStartDateTime] = useState(defaults.start);
  const [endDateTime, setEndDateTime] = useState(defaults.end);
  const [submitting, setSubmitting] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);

  const handleAuthExpired = useCallback((message?: string) => {
    setToken(null);
    setFbUser(null);
    setNeedsAuth(true);
    setCalendars([]);
    setEvents([]);
    setAuthNotice(
      message || 'انتهت صلاحية الجلسة. يرجى إعادة تسجيل الدخول بحساب Google للمتابعة.'
    );
  }, []);

  const loadCalendarData = useCallback(
    async (activeToken: string, calendarId: string) => {
      setLoadingEvents(true);
      setApiError(null);
      try {
        const [calList, evList] = await Promise.all([
          listCalendars(activeToken),
          listCalendarEvents(activeToken, calendarId),
        ]);
        setCalendars(calList);
        setEvents(evList);
      } catch (err) {
        if (err instanceof CalendarApiError && err.status === 401) {
          handleAuthExpired(err.message);
          return;
        }
        setApiError(
          err instanceof Error
            ? err.message
            : 'تعذر تحميل بيانات تقويم Google. حاول مرة أخرى.'
        );
      } finally {
        setLoadingEvents(false);
      }
    },
    [handleAuthExpired]
  );

  useEffect(() => {
    const unsubscribe = initGoogleCalendarAuth(
      (signedInUser, accessToken) => {
        setFbUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setFbUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!token) return;
    void loadCalendarData(token, selectedCalendarId);
  }, [token, selectedCalendarId, loadCalendarData]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleCalendarSignIn();
      setToken(result.accessToken);
      setFbUser(result.user);
      setNeedsAuth(false);
      onToast('تم ربط حساب Google Calendar بنجاح.');
    } catch (err) {
      console.error('Google Calendar sign-in failed:', err);
      setAuthNotice(
        'تم إلغاء تسجيل الدخول أو منع النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة وإعادة المحاولة.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDisconnect = async () => {
    await googleCalendarSignOut();
    setToken(null);
    setFbUser(null);
    setNeedsAuth(true);
    setCalendars([]);
    setEvents([]);
    setApiError(null);
    onToast('تم فصل حساب Google Calendar.');
  };

  const resetForm = () => {
    const range = getDefaultRange();
    setEditingEventId(null);
    setTitle('');
    setLocation('');
    setDescription('');
    setStartDateTime(range.start);
    setEndDateTime(range.end);
    setFormOpen(false);
  };

  const openEditForm = (ev: GoogleCalendarEvent) => {
    const range = getDefaultRange();
    setEditingEventId(ev.id);
    setTitle(ev.summary || '');
    setLocation(ev.location || '');
    setDescription(ev.description || '');
    setStartDateTime(
      ev.start?.dateTime ? toLocalDateTimeInput(new Date(ev.start.dateTime)) : range.start
    );
    setEndDateTime(
      ev.end?.dateTime ? toLocalDateTimeInput(new Date(ev.end.dateTime)) : range.end
    );
    setFormOpen(true);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!title.trim()) {
      onToast('أدخل عنوان الموعد.');
      return;
    }
    const startMs = new Date(startDateTime).getTime();
    const endMs = new Date(endDateTime).getTime();
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      onToast('تأكد من أن وقت النهاية بعد وقت البداية.');
      return;
    }

    const payload: CalendarEventInput = {
      summary: title.trim(),
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      startDateTime,
      endDateTime,
    };

    if (editingEventId) {
      setPendingConfirm({
        kind: 'update',
        eventId: editingEventId,
        eventTitle: title.trim(),
        payload,
      });
      return;
    }

    setSubmitting(true);
    try {
      await createCalendarEvent(token, selectedCalendarId, payload);
      onToast('تمت إضافة الموعد إلى Google Calendar.');
      resetForm();
      await loadCalendarData(token, selectedCalendarId);
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired(err.message);
      } else {
        onToast(err instanceof Error ? err.message : 'تعذر إنشاء الموعد.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleExecuteConfirmed = async () => {
    if (!pendingConfirm || !token) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    setSubmitting(true);
    try {
      if (action.kind === 'delete') {
        await deleteCalendarEvent(token, selectedCalendarId, action.event.id);
        onToast('تم حذف الموعد من Google Calendar.');
      } else {
        await updateCalendarEvent(token, selectedCalendarId, action.eventId, action.payload);
        onToast('تم تحديث الموعد في Google Calendar.');
        resetForm();
      }
      await loadCalendarData(token, selectedCalendarId);
    } catch (err) {
      if (err instanceof CalendarApiError && err.status === 401) {
        handleAuthExpired(err.message);
      } else {
        onToast(err instanceof Error ? err.message : 'تعذر تنفيذ التعديل.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrefillFromOrder = (order: DeliveryOrder) => {
    const start = order.scheduled_at
      ? new Date(order.scheduled_at)
      : new Date(Date.now() + 2 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    setEditingEventId(null);
    setTitle(`طلب توصيل Weselni dz #${order.id.slice(-6)}`);
    setLocation(
      order.to_location?.address ||
        `${order.to_location?.commune || ''} ${order.to_location?.wilaya || ''}`.trim()
    );
    setDescription(
      `من: ${order.from_location?.address || order.from_location?.wilaya || '-'}\nالتفاصيل: ${
        order.details || '-'
      }`
    );
    setStartDateTime(toLocalDateTimeInput(start));
    setEndDateTime(toLocalDateTimeInput(end));
    setFormOpen(true);
  };

  const filteredEvents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return events;
    return events.filter((ev) =>
      [ev.summary, ev.location, ev.description]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    );
  }, [events, searchTerm]);

  const scheduledOrders = useMemo(
    () => orders.filter((o) => Boolean(o.scheduled_at)).slice(0, 5),
    [orders]
  );

  if (isCheckingAuth) {
    return (
      <div className="space-y-3 py-6">
        <div className="h-6 w-48 animate-pulse rounded-lg bg-white/10" />
        <div className="h-24 w-full animate-pulse rounded-2xl bg-white/5" />
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-bg)]/60 p-6 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)]">
          <Calendar className="h-7 w-7 text-[var(--dsae-accent)]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-black text-[var(--dsae-text)]">
            ربط Google Calendar بمواعيدك
          </h2>
          <p className="text-xs leading-relaxed text-[var(--dsae-muted)]">
            اربط حسابك في Google Calendar لعرض المواعيد القادمة، جدولة مواعيد الاستلام والتوصيل،
            وتعديل أو حذف الأحداث بإذنك المباشر. لا يتم حفظ أي بيانات وهمية أو رموز وصول في المتصفح.
          </p>
        </div>

        {authNotice && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            {authNotice}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={isLoggingIn}
          className="mx-auto inline-flex h-11 items-center justify-center gap-3 rounded-full border border-[#747775] bg-white px-6 text-sm font-semibold text-[#1F1F1F] shadow-sm transition hover:bg-[#F8F9FA] active:scale-[0.99] disabled:opacity-60"
        >
          <GoogleLogo />
          <span>{isLoggingIn ? 'جاري الاتصال…' : 'Sign in with Google'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Connected Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-bold text-emerald-400">متصل بـ Google Calendar</p>
          <p className="truncate text-sm font-bold text-[var(--dsae-text)]">
            {fbUser?.displayName || fbUser?.email || 'حساب Google'}
          </p>
          {fbUser?.email && (
            <p className="truncate text-[11px] text-[var(--dsae-muted)]" dir="ltr">
              {fbUser.email}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {calendars.length > 0 && (
            <select
              value={selectedCalendarId}
              onChange={(e) => setSelectedCalendarId(e.target.value)}
              aria-label="اختيار التقويم"
              className="glass-input !w-auto !min-w-[160px] !py-2 text-xs"
            >
              {calendars.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.summary} {c.primary ? '(الرئيسي)' : ''}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => token && void loadCalendarData(token, selectedCalendarId)}
            disabled={loadingEvents}
            className="btn-ghost !min-h-[38px] !px-3 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingEvents ? 'animate-spin' : ''}`} />
            تحديث
          </button>

          <button
            type="button"
            onClick={() => {
              if (formOpen && !editingEventId) {
                resetForm();
              } else {
                const range = getDefaultRange();
                setEditingEventId(null);
                setTitle('');
                setLocation('');
                setDescription('');
                setStartDateTime(range.start);
                setEndDateTime(range.end);
                setFormOpen(true);
              }
            }}
            className="btn-accent !min-h-[38px] !px-3.5 text-xs"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            موعد جديد
          </button>

          <button
            type="button"
            onClick={() => void handleDisconnect()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            فصل
          </button>
        </div>
      </div>

      {/* Scheduled Orders Quick Export */}
      {scheduledOrders.length > 0 && (
        <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/35 p-4 space-y-2.5">
          <p className="text-xs font-bold text-[var(--dsae-accent)]">
            أضف طلباتك المجدولة مباشرة إلى التقويم
          </p>
          <div className="flex flex-wrap gap-2">
            {scheduledOrders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => handlePrefillFromOrder(o)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--dsae-text)] hover:brightness-110"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                طلب #{o.id.slice(-6)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Event Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmitForm}
          className="space-y-3 rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-bg)]/60 p-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--dsae-text)]">
              {editingEventId ? 'تعديل الموعد' : 'إضافة موعد جديد إلى Google Calendar'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg p-1 text-[var(--dsae-muted)] hover:text-white"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان الموعد (مثال: استلام طرد من باب الزوار)"
              className="glass-input sm:col-span-2"
              required
            />
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="المكان أو العنوان (اختياري)"
              className="glass-input sm:col-span-2"
            />
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--dsae-muted)]">
                بداية الموعد
              </label>
              <input
                type="datetime-local"
                value={startDateTime}
                onChange={(e) => setStartDateTime(e.target.value)}
                className="glass-input tabular-nums"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--dsae-muted)]">
                نهاية الموعد
              </label>
              <input
                type="datetime-local"
                value={endDateTime}
                onChange={(e) => setEndDateTime(e.target.value)}
                className="glass-input tabular-nums"
                required
              />
            </div>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ملاحظات أو تفاصيل إضافية (اختياري)"
              className="glass-input sm:col-span-2"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={submitting} className="btn-accent !min-h-[40px] text-xs">
              {submitting
                ? 'جاري الحفظ…'
                : editingEventId
                ? 'مراجعة وتأكيد التعديل'
                : 'حفظ الموعد في التقويم'}
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="btn-ghost !min-h-[40px] text-xs"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dsae-muted)]" />
        <input
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="ابحث داخل مواعيدك القادمة…"
          className="glass-input !pr-10 text-xs"
        />
      </div>

      {/* API Error */}
      {apiError && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200">
          <span>{apiError}</span>
          <button
            type="button"
            onClick={() => token && void loadCalendarData(token, selectedCalendarId)}
            className="font-bold underline"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Events List */}
      {loadingEvents ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 w-full animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--dsae-line)] py-10 text-center">
          <Calendar className="mx-auto mb-2 h-8 w-8 text-[var(--dsae-muted)]" />
          <p className="text-sm font-bold text-[var(--dsae-text)]">
            {searchTerm.trim()
              ? 'لا توجد مواعيد مطابقة لبحثك.'
              : 'لا توجد مواعيد قادمة في هذا التقويم.'}
          </p>
          <p className="mt-1 text-xs text-[var(--dsae-muted)]">
            يمكنك إضافة موعد جديد من زر «موعد جديد» بالأعلى.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredEvents.map((ev) => (
            <article
              key={ev.id}
              className="flex flex-col gap-3 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <h4 className="text-sm font-bold text-[var(--dsae-text)]">
                  {ev.summary || '(بدون عنوان)'}
                </h4>
                <p className="flex items-center gap-1.5 text-xs text-[var(--dsae-accent)]">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>{formatEventTime(ev)}</span>
                </p>
                {ev.location && (
                  <p className="flex items-center gap-1.5 text-xs text-[var(--dsae-muted)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{ev.location}</span>
                  </p>
                )}
                {ev.description && (
                  <p className="whitespace-pre-line text-xs text-[var(--dsae-muted)] line-clamp-2">
                    {ev.description}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {ev.htmlLink && (
                  <a
                    href={ev.htmlLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--dsae-line)] text-[var(--dsae-muted)] hover:border-[var(--dsae-line-strong)] hover:text-white"
                    title="فتح في Google Calendar"
                    aria-label="فتح في Google Calendar"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => openEditForm(ev)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--dsae-line)] text-[var(--dsae-muted)] hover:border-[var(--dsae-line-strong)] hover:text-[var(--dsae-accent)]"
                  title="تعديل"
                  aria-label="تعديل الموعد"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingConfirm({ kind: 'delete', event: ev })}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                  title="حذف"
                  aria-label="حذف الموعد"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Explicit Confirmation Modal for Update / Delete */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-panel)] p-6 shadow-2xl">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                  pendingConfirm.kind === 'delete'
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-[var(--dsae-text)]">
                  {pendingConfirm.kind === 'delete'
                    ? 'تأكيد حذف الموعد'
                    : 'تأكيد تعديل الموعد'}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--dsae-muted)]">
                  {pendingConfirm.kind === 'delete' ? (
                    <>
                      هل أنت متأكد من حذف الموعد{' '}
                      <strong className="text-[var(--dsae-text)]">
                        «{pendingConfirm.event.summary || 'بدون عنوان'}»
                      </strong>{' '}
                      من تقويم Google Calendar الخاص بك؟ لا يمكن التراجع عن هذا الإجراء.
                    </>
                  ) : (
                    <>
                      هل تريد حفظ التعديلات على الموعد{' '}
                      <strong className="text-[var(--dsae-text)]">
                        «{pendingConfirm.eventTitle}»
                      </strong>{' '}
                      داخل تقويم Google Calendar الخاص بك؟
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="btn-ghost !min-h-[40px] text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleExecuteConfirmed()}
                className={
                  pendingConfirm.kind === 'delete'
                    ? 'inline-flex min-h-[40px] items-center justify-center rounded-xl bg-rose-500 px-4 text-xs font-bold text-white hover:bg-rose-600'
                    : 'btn-accent !min-h-[40px] text-xs'
                }
              >
                {pendingConfirm.kind === 'delete' ? 'تأكيد الحذف' : 'تأكيد التعديل'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
