import React from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import type { AppNotification } from '../../types';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

const KIND_LABELS: Record<AppNotification['kind'], string> = {
  order: 'طلب توصيل',
  ride: 'رحلة تنقّل',
  offer: 'عرض سعر',
  tracking: 'تحديث تتبّع',
  support: 'الدعم الفني',
  community: 'المجتمع',
  system: 'النظام',
};

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  onClose,
  notifications,
  onMarkRead,
  onMarkAllRead,
}) => {
  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start bg-black/65 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="glass-surface flex h-full w-full max-w-md flex-col border-y-0 border-r-0 border-l border-[var(--dsae-line-strong)] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-[var(--dsae-line)] pb-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[var(--dsae-accent)]" />
            <div>
              <h2 className="text-base font-black text-[var(--dsae-text)]">
                الإشعارات
              </h2>
              <p className="text-[11px] text-[var(--dsae-muted)] tabular-nums">
                {unreadCount > 0 ? `${unreadCount} غير مقروء` : 'كل الإشعارات مقروءة'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--dsae-line)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--dsae-accent)] hover:bg-[var(--dsae-accent-soft)]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                قراءة الكل
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--dsae-line)] text-[var(--dsae-muted)] hover:text-white"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto no-scrollbar">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center text-[var(--dsae-muted)]">
              <Bell className="mb-3 h-10 w-10 opacity-35" />
              <p className="text-sm font-bold text-[var(--dsae-text)]">
                لا توجد إشعارات بعد
              </p>
              <p className="mt-1 max-w-xs text-xs">
                ستصلك هنا تنبيهات فورية عند إنشاء طلب، وصول عرض سعر، قبول رحلة، أو تحديث حالة التتبع.
              </p>
            </div>
          ) : (
            notifications.map((n) => {
              const unread = !n.read_at;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => unread && onMarkRead(n.id)}
                  className={`w-full rounded-2xl border p-4 text-right transition ${
                    unread
                      ? 'border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)]'
                      : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/40 opacity-80'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-[var(--dsae-accent)]">
                      {KIND_LABELS[n.kind] ?? 'تنبيه'}
                    </span>
                    <span className="text-[var(--dsae-muted)] tabular-nums">
                      {new Date(n.created_at).toLocaleString('ar-DZ')}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[var(--dsae-text)]">
                    {n.title}
                  </p>
                  {n.body && (
                    <p className="mt-1 text-xs leading-relaxed text-[var(--dsae-muted)]">
                      {n.body}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
