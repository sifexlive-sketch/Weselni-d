import React, { useState } from 'react';
import { Download, WifiOff, Share, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'btn-ghost !min-h-[38px] !px-3 !py-1.5 text-xs'
            : 'btn-accent text-sm'
        }
        title="تثبيت تطبيق Weselni dz"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>تثبيت التطبيق</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'btn-ghost !min-h-[38px] !px-3 !py-1.5 text-xs'
              : 'btn-ghost text-sm'
          }
        >
          <Share className="h-4 w-4 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>تثبيت</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="glass-card w-full max-w-sm p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--dsae-text)]">
                  تثبيت Weselni dz على iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--dsae-muted)] hover:text-white"
                  aria-label="إغلاق"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm leading-relaxed text-[var(--dsae-muted)]">
                <li>1. اضغط على زر <strong className="text-[var(--dsae-text)]">المشاركة</strong> في شريط Safari.</li>
                <li>2. اختر <strong className="text-[var(--dsae-text)]">إضافة إلى الشاشة الرئيسية</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn-accent mt-5 w-full"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-24 right-4 left-4 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-950/90 px-4 py-2.5 text-xs font-bold text-amber-200 shadow-xl backdrop-blur-md">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>أنت غير متصل بالإنترنت — يتم عرض البيانات المخزنة مؤقتاً.</span>
    </div>
  );
};
