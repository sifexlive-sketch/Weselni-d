import React, { useState } from 'react';
import { Palette, Check, UserCog, Crown, Database, Copy } from 'lucide-react';
import { DSAE_THEMES, type ThemeId } from '../../constants/themes';
import { WILAYAS, isValidAlgerianPhone, normalizeAlgerianPhone } from '../../constants/algeria';
import { supabase } from '../../lib/supabase';
import { ROLE_LABELS, type UserProfile } from '../../types';
import { PWAInstallButton } from '../pwa/PWAControls';

interface SettingsViewProps {
  user: UserProfile | null;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  onProfileUpdated: (profile: UserProfile) => void;
  onGoAuth: () => void;
  onToast: (msg: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  currentTheme,
  onSelectTheme,
  onProfileUpdated,
  onGoAuth,
  onToast,
}) => {
  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [wilaya, setWilaya] = useState(user?.wilaya || 'الجزائر');
  const [commune, setCommune] = useState(user?.commune ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [plateNumber, setPlateNumber] = useState(user?.plate_number ?? '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanPhone = normalizeAlgerianPhone(phone);
    if (!fullName.trim() || !isValidAlgerianPhone(cleanPhone) || !address.trim()) {
      onToast('تحقق من الاسم ورقم الهاتف الجزائري (05/06/07) والعنوان.');
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        phone: cleanPhone,
        wilaya,
        commune: commune.trim(),
        address: address.trim(),
        plate_number: plateNumber.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id)
      .select('*')
      .single();
    setSaving(false);
    if (error) {
      onToast(`تعذر حفظ التعديلات: ${error.message}`);
      return;
    }
    onProfileUpdated(data as UserProfile);
    onToast('تم تحديث بيانات حسابك بنجاح.');
  };

  return (
    <div className="space-y-6">
      <section className="glass-card p-6">
        <p className="text-xs font-bold text-[var(--dsae-accent)]">
          إعدادات الحساب والمظهر
        </p>
        <h1 className="mt-1 text-2xl font-black text-[var(--dsae-text)]">
          تخصيص تجربتك في Weselni dz
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[var(--dsae-muted)]">
          اختر مظهرك الخاص من بين 7 مظاهر فاخرة. يتم حفظ اختيارك في إعدادات حسابك على Supabase.
        </p>
        <div className="mt-4">
          <PWAInstallButton />
        </div>
      </section>

      {/* 7 Themes Selector */}
      <section className="glass-card p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-[var(--dsae-accent)]" />
          <h2 className="text-lg font-bold text-[var(--dsae-text)]">
            المظاهر المعتمدة (7 مظاهر)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {DSAE_THEMES.map((t) => {
            const active = currentTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTheme(t.id)}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-right transition ${
                  active
                    ? 'border-[var(--dsae-accent)] ring-1 ring-[var(--dsae-accent)]'
                    : 'border-[var(--dsae-line)] hover:border-[var(--dsae-line-strong)]'
                }`}
                style={{ backgroundColor: t.panel }}
              >
                <div
                  className="mb-3 flex h-12 w-full items-center gap-2 rounded-xl border px-3"
                  style={{ backgroundColor: t.bg, borderColor: t.line }}
                >
                  <span
                    className="h-5 w-5 rounded-full border border-white/25"
                    style={{ backgroundColor: t.accent }}
                  />
                  <span
                    className="h-5 w-5 rounded-full border border-white/20"
                    style={{ backgroundColor: t.panel }}
                  />
                  <span
                    className="h-5 w-5 rounded-full border border-white/20"
                    style={{ backgroundColor: t.text }}
                  />
                  {active && (
                    <span
                      className="mr-auto flex h-6 w-6 items-center justify-center rounded-full"
                      style={{ backgroundColor: t.accent, color: t.accentInk }}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold" style={{ color: t.text }}>
                  {t.name}
                </p>
                <p className="mt-0.5 text-xs" style={{ color: t.muted }}>
                  {t.labelAr}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Account Info */}
      {user ? (
        <section className="glass-card p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <UserCog className="h-5 w-5 text-[var(--dsae-accent)]" />
            <div>
              <h2 className="text-lg font-bold text-[var(--dsae-text)]">
                بيانات الحساب
              </h2>
              <p className="text-xs text-[var(--dsae-muted)]">
                {user.email} · {ROLE_LABELS[user.role]}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                الاسم الكامل
              </label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="glass-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                رقم الهاتف
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="glass-input tabular-nums"
                dir="ltr"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                الولاية
              </label>
              <select
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                className="glass-input"
              >
                {WILAYAS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                البلدية
              </label>
              <input
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="glass-input"
              />
            </div>
            <div className={user.role === 'courier' ? '' : 'sm:col-span-2'}>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                العنوان
              </label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="glass-input"
              />
            </div>
            {user.role === 'courier' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                  رقم لوحة المركبة
                </label>
                <input
                  value={plateNumber}
                  onChange={(e) => setPlateNumber(e.target.value)}
                  className="glass-input tabular-nums"
                  dir="ltr"
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <button type="submit" disabled={saving} className="btn-accent">
                {saving ? 'جاري الحفظ…' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="glass-card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[var(--dsae-text)]">
              احفظ مظهرك في حسابك
            </h2>
            <p className="mt-1 text-xs text-[var(--dsae-muted)]">
              سجّل الدخول لمزامنة المظهر وبياناتك عبر كل أجهزتك.
            </p>
          </div>
          <button type="button" onClick={onGoAuth} className="btn-accent">
            تسجيل الدخول
          </button>
        </section>
      )}

      {/* Founder Settings */}
      {user?.role === 'founder' && (
        <section className="glass-card p-6">
          <div className="mb-3 flex items-center gap-2.5">
            <Crown className="h-5 w-5 text-[var(--dsae-accent)]" />
            <h2 className="text-lg font-bold text-[var(--dsae-text)]">
              إعدادات المؤسس والمنصة
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--dsae-muted)]">
            تبقى إعدادات المظهر الشخصي لكل مستخدم مستقلة تماماً عن إعدادات المؤسس.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText('supabase/schema.sql');
                onToast('مسار ملف الجداول: supabase/schema.sql');
              }}
              className="btn-ghost text-xs"
            >
              <Database className="h-4 w-4 text-[var(--dsae-accent)]" />
              ملف تهيئة Supabase SQL
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
