import React, { useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_PLATFORM_FEATURES,
  PLATFORM_FEATURE_LIST,
  savePlatformFeatures,
  type PlatformFeatures,
} from '../../lib/features';
import type { UserProfile } from '../../types';

interface AdminFeaturesSectionProps {
  adminUser: UserProfile;
  features: PlatformFeatures;
  onChangeFeatures: (next: PlatformFeatures) => void;
  onToast: (msg: string) => void;
}

export const AdminFeaturesSection: React.FC<AdminFeaturesSectionProps> = ({
  adminUser,
  features,
  onChangeFeatures,
  onToast,
}) => {
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const handleToggle = async (key: keyof PlatformFeatures) => {
    const next: PlatformFeatures = {
      ...features,
      [key]: !features[key],
    };
    setBusyKey(key);
    onChangeFeatures(next);
    const res = await savePlatformFeatures(adminUser, next);
    setBusyKey(null);
    if (!res.ok) {
      onChangeFeatures(features);
      onToast(res.error || 'تعذر حفظ الإعداد.');
      return;
    }
    const label = PLATFORM_FEATURE_LIST.find((f) => f.key === key)?.label || key;
    onToast(
      res.syncedRemote
        ? `تم ${next[key] ? 'تفعيل' : 'إيقاف'} «${label}» وحفظه في الخادم.`
        : `تم ${next[key] ? 'تفعيل' : 'إيقاف'} «${label}» محلياً (نفّذ التحديث الأخير لملف schema.sql للمزامنة الكاملة).`
    );
  };

  const handleReset = async () => {
    setBusyKey('reset');
    onChangeFeatures(DEFAULT_PLATFORM_FEATURES);
    const res = await savePlatformFeatures(adminUser, DEFAULT_PLATFORM_FEATURES);
    setBusyKey(null);
    if (res.ok) {
      onToast('تمت إعادة ضبط جميع الميزات إلى الوضع الافتراضي.');
    }
  };

  return (
    <section className="glass-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[var(--dsae-accent)]">
            التحكم المركزي · خاص بالإدارة فقط
          </p>
          <h2 className="mt-0.5 flex items-center gap-2 text-lg font-black text-[var(--dsae-text)]">
            <SlidersHorizontal className="h-5 w-5 text-[var(--dsae-accent)]" />
            إدارة وتشغيل ميزات المنصة
          </h2>
        </div>
        <button
          type="button"
          disabled={busyKey === 'reset'}
          onClick={() => void handleReset()}
          className="btn-ghost !min-h-[36px] text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          إعادة الضبط الافتراضي
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {PLATFORM_FEATURE_LIST.map((item) => {
          const enabled = features[item.key];
          const isDangerActive = Boolean(item.dangerWhenOn && enabled);
          return (
            <button
              key={item.key}
              type="button"
              disabled={busyKey === item.key}
              onClick={() => void handleToggle(item.key)}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-right transition ${
                isDangerActive
                  ? 'border-rose-500/55 bg-rose-950/35'
                  : enabled
                  ? 'border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)]/45'
                  : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 opacity-80'
              }`}
              aria-pressed={enabled}
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--dsae-text)]">
                  {item.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--dsae-muted)]">
                  {item.description}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-black ${
                  isDangerActive
                    ? 'bg-rose-500 text-white'
                    : enabled
                    ? 'bg-[var(--dsae-accent)] text-[var(--dsae-accent-ink)]'
                    : 'bg-white/10 text-[var(--dsae-muted)]'
                }`}
              >
                {enabled ? 'مفعّل' : 'موقف'}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
