import React, { useState } from 'react';
import {
  User,
  Bike,
  Building2,
  Store,
  Upload,
} from 'lucide-react';
import { supabase, uploadIdentityDocument } from '../../lib/supabase';
import { WILAYAS, isValidAlgerianPhone, normalizeAlgerianPhone } from '../../constants/algeria';
import type { UserProfile, UserRole } from '../../types';

interface OnboardingViewProps {
  authUserId: string;
  authEmail: string;
  isGoogleAuth?: boolean;
  initialName?: string;
  initialPhone?: string;
  initialRole?: Extract<UserRole, 'customer' | 'courier' | 'company' | 'shop'>;
  initialWilaya?: string;
  initialCommune?: string;
  initialAddress?: string;
  initialCompanyName?: string;
  initialShopName?: string;
  initialVehicle?: string;
  initialPlateNumber?: string;
  currentTheme?: UserProfile['theme'];
  onComplete: (profile: UserProfile) => void;
  onToast: (msg: string) => void;
}

const ROLE_CARDS: Array<{
  role: Extract<UserRole, 'customer' | 'courier' | 'company' | 'shop'>;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'customer',
    title: 'زبون',
    desc: 'اطلب رحلات تنقّل وتوصيل طرود ومنتجات من المتاجر.',
    icon: User,
  },
  {
    role: 'courier',
    title: 'موصّل / سائق',
    desc: 'استقبل طلبات التوصيل والرحلات وقدّم عروضك المباشرة.',
    icon: Bike,
  },
  {
    role: 'company',
    title: 'شركة توصيل',
    desc: 'أدر أسطولك وموصّليك وحدّد أسعار التوصيل.',
    icon: Building2,
  },
  {
    role: 'shop',
    title: 'صاحب متجر',
    desc: 'اعرض منتجاتك واستقبل طلبات الزبائن في ولايتك.',
    icon: Store,
  },
];

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  authUserId,
  authEmail,
  isGoogleAuth = false,
  initialName = '',
  initialPhone = '',
  initialRole = 'customer',
  initialWilaya = 'الجزائر',
  initialCommune = '',
  initialAddress = '',
  initialCompanyName = '',
  initialShopName = '',
  initialVehicle = 'سيارة',
  initialPlateNumber = '',
  currentTheme = 'royal',
  onComplete,
  onToast,
}) => {
  const [selectedRole, setSelectedRole] =
    useState<Extract<UserRole, 'customer' | 'courier' | 'company' | 'shop'>>(initialRole);

  const [fullName, setFullName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [wilaya, setWilaya] = useState(initialWilaya || 'الجزائر');
  const [commune, setCommune] = useState(initialCommune);
  const [address, setAddress] = useState(initialAddress);

  // Role-specific fields
  const [vehicle, setVehicle] = useState(initialVehicle || 'سيارة');
  const [plateNumber, setPlateNumber] = useState(initialPlateNumber);
  const [companyName, setCompanyName] = useState(initialCompanyName);
  const [driversCount, setDriversCount] = useState('5');
  const [monthlyShipments, setMonthlyShipments] = useState('200');
  const [shopName, setShopName] = useState(initialShopName);
  const [commercialRegister, setCommercialRegister] = useState('');

  // Documents for Supabase Storage
  const [docPrimary, setDocPrimary] = useState<File | null>(null);
  const [docSecondary, setDocSecondary] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanPhone = normalizeAlgerianPhone(phone);

    if (!fullName.trim()) return setErrorMsg('أدخل الاسم الكامل.');
    if (!isValidAlgerianPhone(cleanPhone)) {
      return setErrorMsg('أدخل رقم هاتف جزائري صحيح يبدأ بـ 05 أو 06 أو 07 (10 أرقام).');
    }
    if (!wilaya || !address.trim()) {
      return setErrorMsg('اختر الولاية وأدخل العنوان.');
    }
    if (selectedRole === 'company' && !companyName.trim()) {
      return setErrorMsg('أدخل اسم شركة التوصيل.');
    }
    if (selectedRole === 'shop' && !shopName.trim()) {
      return setErrorMsg('أدخل اسم المتجر.');
    }

    setBusy(true);

    // Upload verification documents to Supabase Storage if provided (non-blocking)
    if (docPrimary && !authUserId.startsWith('local_')) {
      const docType =
        selectedRole === 'courier'
          ? 'driving_license'
          : selectedRole === 'company'
          ? 'ownership_cert'
          : 'commercial_register';
      try {
        const up = await uploadIdentityDocument(authUserId, docPrimary, docType);
        if (!up.error && up.path) {
          await supabase.from('identity_verification_requests').insert({
            user_id: authUserId,
            document_type: docType,
            document_path: up.path,
          });
        }
      } catch {
        // Non-blocking upload error
      }
    }

    if (docSecondary && selectedRole === 'shop' && !authUserId.startsWith('local_')) {
      try {
        const up = await uploadIdentityDocument(authUserId, docSecondary, 'national_id');
        if (!up.error && up.path) {
          await supabase.from('identity_verification_requests').insert({
            user_id: authUserId,
            document_type: 'national_id',
            document_path: up.path,
          });
        }
      } catch {
        // Non-blocking upload error
      }
    }

    const payload = {
      id: authUserId,
      email: authEmail,
      role: selectedRole,
      full_name: fullName.trim(),
      phone: cleanPhone,
      wilaya,
      commune: commune.trim(),
      address: address.trim(),
      status: 'approved' as const,
      vehicle: selectedRole === 'courier' ? vehicle : null,
      plate_number: selectedRole === 'courier' ? plateNumber.trim() || null : null,
      company_name: selectedRole === 'company' ? companyName.trim() : null,
      drivers_count: selectedRole === 'company' ? Number(driversCount) || 0 : 0,
      monthly_shipments: selectedRole === 'company' ? Number(monthlyShipments) || 0 : 0,
      shop_name: selectedRole === 'shop' ? shopName.trim() : null,
      commercial_register: selectedRole === 'shop' ? commercialRegister.trim() || null : null,
      onboarding_completed: true,
      theme: currentTheme || 'royal',
      updated_at: new Date().toISOString(),
    };

    let finalProfile: UserProfile;
    let savedLocally = false;

    if (authUserId.startsWith('local_')) {
      finalProfile = {
        ...payload,
        phone_verified: false,
        created_at: new Date().toISOString(),
      };
      savedLocally = true;
    } else {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .upsert(payload, { onConflict: 'id' })
          .select('*')
          .single();

        if (error) {
          finalProfile = {
            ...payload,
            phone_verified: false,
            created_at: new Date().toISOString(),
          };
          savedLocally = true;
        } else {
          finalProfile = {
            ...(data as UserProfile),
            status: 'approved',
            onboarding_completed: true,
          };
        }
      } catch {
        finalProfile = {
          ...payload,
          phone_verified: false,
          created_at: new Date().toISOString(),
        };
        savedLocally = true;
      }
    }

    setBusy(false);

    if (savedLocally) {
      try {
        window.localStorage.setItem(
          `dsae_profile_fallback_${authUserId}`,
          JSON.stringify(finalProfile)
        );
        window.localStorage.setItem('dsae_active_local_profile', JSON.stringify(finalProfile));
      } catch {
        // Ignore storage quota errors
      }
    } else {
      try {
        window.localStorage.removeItem(`dsae_profile_fallback_${authUserId}`);
        window.localStorage.removeItem('dsae_active_local_profile');
      } catch {
        // Ignore storage errors
      }
    }

    onToast(
      savedLocally
        ? 'تم حفظ الحساب محلياً والدخول مباشرة (سيتزامن تلقائياً مع الخادم عند جاهزيته).'
        : 'تم حفظ حسابك وتفعيله بنجاح! مرحباً بك في Weselni dz.'
    );
    onComplete(finalProfile);
  };

  return (
    <div className="mx-auto max-w-2xl pt-4 pb-24 sm:pb-12">
      <div className="glass-card p-6 pb-8 sm:p-8">
        <div className="mb-6">
          <p className="text-xs font-bold text-[var(--dsae-accent)]">
            {isGoogleAuth ? 'تم تسجيل الدخول بحساب Google' : 'إعداد الحساب وتفعيل الدخول'}
          </p>
          <h1 className="mt-1 text-2xl font-black text-[var(--dsae-text)]">
            تأكيد الاسم ومعلوماتي
          </h1>
          <p className="mt-1.5 text-xs text-[var(--dsae-muted)]">
            أكمل بياناتك الأساسية وسيتم تفعيل حسابك والدخول مباشرة بدون انتظار SMS أو موافقة الإدارة.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-[var(--dsae-muted)]">
              نوع الحساب *
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {ROLE_CARDS.map((card) => {
                const Icon = card.icon;
                const active = selectedRole === card.role;
                return (
                  <button
                    key={card.role}
                    type="button"
                    onClick={() => setSelectedRole(card.role)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                      active
                        ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-text)]'
                        : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 text-[var(--dsae-muted)] hover:border-[var(--dsae-line-strong)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 text-[var(--dsae-accent)]" />
                    <span className="text-xs font-bold">{card.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                  الاسم الكامل *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="glass-input"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                  رقم الهاتف الجزائري (05/06/07) *
                </label>
                <input
                  required
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0550123456"
                  className="glass-input tabular-nums"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                  الولاية (69 ولاية) *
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
                  placeholder="مثال: باب الوادي"
                  className="glass-input"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                العنوان / موقع النشاط *
              </label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الحي، الشارع، رقم العمارة"
                className="glass-input"
              />
            </div>

            {selectedRole === 'courier' && (
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--dsae-line)] bg-white/[0.02] p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    نوع المركبة
                  </label>
                  <select
                    value={vehicle}
                    onChange={(e) => setVehicle(e.target.value)}
                    className="glass-input"
                  >
                    <option value="سيارة">سيارة (اقتصادي / مريح)</option>
                    <option value="دراجة نارية">دراجة نارية</option>
                    <option value="دراجة هوائية">دراجة هوائية</option>
                    <option value="شاحنة صغيرة">شاحنة صغيرة</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    رقم لوحة المركبة
                  </label>
                  <input
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value)}
                    placeholder="01234-116-16"
                    className="glass-input tabular-nums"
                    dir="ltr"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--dsae-muted)]">
                    <Upload className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                    رخصة السياقة (تُحفظ في Supabase Storage الخاص)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setDocPrimary(e.target.files?.[0] ?? null)}
                    className="glass-input text-xs"
                  />
                </div>
              </div>
            )}

            {selectedRole === 'company' && (
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--dsae-line)] bg-white/[0.02] p-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    اسم شركة التوصيل *
                  </label>
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    عدد السائقين
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={driversCount}
                    onChange={(e) => setDriversCount(e.target.value)}
                    className="glass-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    الشحنات الشهرية التقديرية
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyShipments}
                    onChange={(e) => setMonthlyShipments(e.target.value)}
                    className="glass-input tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--dsae-muted)]">
                    <Upload className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                    شهادة الملكية / السجل التجاري (Supabase Storage)
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setDocPrimary(e.target.files?.[0] ?? null)}
                    className="glass-input text-xs"
                  />
                </div>
              </div>
            )}

            {selectedRole === 'shop' && (
              <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--dsae-line)] bg-white/[0.02] p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    اسم المتجر *
                  </label>
                  <input
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="glass-input"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    رقم السجل التجاري
                  </label>
                  <input
                    value={commercialRegister}
                    onChange={(e) => setCommercialRegister(e.target.value)}
                    className="glass-input tabular-nums"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--dsae-muted)]">
                    <Upload className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                    صورة السجل التجاري
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setDocPrimary(e.target.files?.[0] ?? null)}
                    className="glass-input text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--dsae-muted)]">
                    <Upload className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                    بطاقة التعريف الوطنية
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setDocSecondary(e.target.files?.[0] ?? null)}
                    className="glass-input text-xs"
                  />
                </div>
              </div>
            )}

          <button type="submit" disabled={busy} className="btn-accent mb-2 w-full">
            {busy ? 'جاري الحفظ…' : 'حفظ الحساب والدخول مباشرة'}
          </button>
        </form>
      </div>
    </div>
  );
};
