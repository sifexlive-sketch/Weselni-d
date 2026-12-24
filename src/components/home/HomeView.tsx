import React, { useMemo, useState } from 'react';
import {
  Car,
  CreditCard,
  Package,
  Receipt,
  ShoppingBag,
  Store,
  MapPin,
  Search,
  LocateFixed,
  ArrowLeft,
} from 'lucide-react';
import { WILAYAS } from '../../constants/algeria';
import type { AppPage, OrderType, ShopProduct, UserProfile } from '../../types';

interface HomeViewProps {
  user: UserProfile | null;
  shops: UserProfile[];
  products: ShopProduct[];
  onNavigate: (page: AppPage) => void;
  onStartOrder: (type: OrderType, shopId?: string) => void;
  onGoSignupRole: () => void;
  onOpenSubscriptions?: () => void;
  onOpenMonthlyFee?: () => void;
  onToast: (msg: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  user,
  shops,
  products,
  onNavigate,
  onStartOrder,
  onGoSignupRole,
  onOpenSubscriptions,
  onOpenMonthlyFee,
  onToast,
}) => {
  const [searchQ, setSearchQ] = useState('');
  const [selectedWilaya, setSelectedWilaya] = useState('');
  const [communeQ, setCommuneQ] = useState('');
  const [located, setLocated] = useState(false);

  const filteredShops = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    const c = communeQ.trim().toLowerCase();
    return shops.filter((s) => {
      const name = (s.shop_name || s.full_name || '').toLowerCase();
      return (
        (!q || name.includes(q)) &&
        (!selectedWilaya || s.wilaya === selectedWilaya) &&
        (!c || (s.commune || '').toLowerCase().includes(c))
      );
    });
  }, [shops, searchQ, selectedWilaya, communeQ]);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      onToast('تحديد الموقع عبر GPS غير مدعوم على هذا الجهاز.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocated(true);
        onToast('تم تحديد موقعك الحالي بنجاح.');
      },
      () => {
        onToast('يرجى السماح بالوصول إلى الموقع من إعدادات المتصفح.');
      }
    );
  };

  return (
    <div className="space-y-7">
      {/* Hero Banner */}
      <section className="glass-card relative overflow-hidden p-6 sm:p-9">
        <div
          className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: 'var(--dsae-accent)' }}
        />

        <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <p className="text-xs font-bold text-[var(--dsae-accent)]">
              منصة جزائرية · تغطية 69 ولاية
            </p>
            <h1 className="mt-2.5 max-w-2xl text-2xl font-black leading-[1.35] text-[var(--dsae-text)] text-balance sm:text-4xl">
              تنقّلك وتوصيل طلباتك عبر الجزائر، في تطبيق واحد
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--dsae-muted)] sm:text-[15px]">
              احجز رحلتك مع تفاوض شفاف على السعر، أو أرسل طرودك واطلب من المتاجر الموثّقة مع تتبّع لحظي عبر خرائط Google الداكنة.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('transport')}
                className="btn-accent"
              >
                <Car className="h-4 w-4" />
                احجز رحلة الآن
              </button>
              <button
                type="button"
                onClick={() => onStartOrder('package')}
                className="btn-ghost"
              >
                <Package className="h-4 w-4 text-[var(--dsae-accent)]" />
                اطلب توصيل / اشترِ لي
              </button>
              <button
                type="button"
                onClick={handleLocate}
                className="btn-ghost"
              >
                <LocateFixed className={`h-4 w-4 ${located ? 'text-emerald-400' : 'text-[var(--dsae-accent)]'}`} />
                {located ? 'تم تحديد موقعي' : 'موقعي'}
              </button>
              <button
                type="button"
                onClick={() => (onOpenSubscriptions ? onOpenSubscriptions() : onNavigate('services'))}
                className="btn-ghost border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]"
              >
                <CreditCard className="h-4 w-4" />
                الاشتراكات والدفع
              </button>
              <button
                type="button"
                onClick={() => (onOpenMonthlyFee ? onOpenMonthlyFee() : onNavigate('services'))}
                className="btn-ghost"
              >
                <Receipt className="h-4 w-4 text-[var(--dsae-accent)]" />
                الضرائب الشهرية
              </button>
            </div>
          </div>

          {/* Yassir-inspired Quick Service Grid */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <button
              type="button"
              onClick={() => onNavigate('transport')}
              className="group flex flex-col items-start rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/55 p-4 text-right transition hover:border-[var(--dsae-line-strong)]"
            >
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]">
                <Car className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-[var(--dsae-text)]">التنقّل الذكي</span>
              <span className="mt-0.5 text-xs text-[var(--dsae-muted)]">اقتصادي · مريح · دراجة</span>
            </button>

            <button
              type="button"
              onClick={() => onStartOrder('package')}
              className="group flex flex-col items-start rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/55 p-4 text-right transition hover:border-[var(--dsae-line-strong)]"
            >
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]">
                <Package className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-[var(--dsae-text)]">توصيل طرد</span>
              <span className="mt-0.5 text-xs text-[var(--dsae-muted)]">بين كل الولايات</span>
            </button>

            <button
              type="button"
              onClick={() => onStartOrder('errand')}
              className="group flex flex-col items-start rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/55 p-4 text-right transition hover:border-[var(--dsae-line-strong)]"
            >
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]">
                <ShoppingBag className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-[var(--dsae-text)]">اشترِ لي</span>
              <span className="mt-0.5 text-xs text-[var(--dsae-muted)]">من أي متجر أو صيدلية</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('map')}
              className="group flex flex-col items-start rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/55 p-4 text-right transition hover:border-[var(--dsae-line-strong)]"
            >
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]">
                <MapPin className="h-5 w-5" />
              </span>
              <span className="text-sm font-bold text-[var(--dsae-text)]">التتبّع المباشر</span>
              <span className="mt-0.5 text-xs text-[var(--dsae-muted)]">موقع السائق لحظياً</span>
            </button>
          </div>
        </div>
      </section>

      {/* Shops Directory & Search */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-black text-[var(--dsae-text)]">
              المتاجر المسجّلة والموثّقة
            </h2>
            <p className="mt-0.5 text-xs text-[var(--dsae-muted)]">
              ابحث حسب الاسم أو الولاية (69 ولاية) أو البلدية
            </p>
          </div>
          {!user && (
            <button
              type="button"
              onClick={onGoSignupRole}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--dsae-accent)] hover:underline whitespace-nowrap"
            >
              سجّل متجرك أو انضم كموصّل
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="glass-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[var(--dsae-muted)]" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="ابحث باسم المتجر…"
              className="glass-input !pr-10"
            />
          </div>
          <select
            value={selectedWilaya}
            onChange={(e) => setSelectedWilaya(e.target.value)}
            className="glass-input"
          >
            <option value="">كل الولايات (69 ولاية)</option>
            {WILAYAS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={communeQ}
            onChange={(e) => setCommuneQ(e.target.value)}
            placeholder="كل البلديات…"
            className="glass-input"
          />
        </div>

        {filteredShops.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center px-6 py-14 text-center">
            <Store className="mb-3 h-10 w-10 text-[var(--dsae-accent)] opacity-70" />
            <h3 className="text-base font-bold text-[var(--dsae-text)]">
              لا توجد متاجر معروضة في هذا النطاق حالياً
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--dsae-muted)]">
              يتم تحميل المتاجر مباشرة من قاعدة بيانات Supabase. سجّل متجرك الآن ليظهر للزبائن بعد اعتماد الإدارة.
            </p>
            {!user && (
              <button
                type="button"
                onClick={onGoSignupRole}
                className="btn-accent mt-5"
              >
                تسجيل متجر أو سائق جديد
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredShops.map((shop) => {
              const shopProducts = products.filter((p) => p.shop_id === shop.id && p.available);
              return (
                <article
                  key={shop.id}
                  className="glass-card flex flex-col justify-between p-5 transition hover:border-[var(--dsae-line-strong)]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-[var(--dsae-text)]">
                        {shop.shop_name || shop.full_name}
                      </h3>
                      <span className="text-[11px] font-bold text-[var(--dsae-accent)] whitespace-nowrap">
                        موثّق
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--dsae-muted)]">
                      {shop.wilaya}
                      {shop.commune ? ` · ${shop.commune}` : ''}
                    </p>
                    <div className="mt-3 space-y-1.5 border-t border-[var(--dsae-line)] pt-3 text-xs">
                      {shopProducts.length === 0 ? (
                        <p className="text-[var(--dsae-muted)]">لا توجد منتجات مضافة بعد</p>
                      ) : (
                        shopProducts.slice(0, 3).map((p) => (
                          <div key={p.id} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[var(--dsae-text)]">{p.name}</span>
                            <span className="tabular-nums font-bold text-[var(--dsae-accent)] whitespace-nowrap">
                              {p.price.toLocaleString('ar-DZ')} د.ج
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartOrder('shop', shop.id)}
                    className="btn-accent mt-4 w-full"
                  >
                    اطلب من هذا المتجر
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
