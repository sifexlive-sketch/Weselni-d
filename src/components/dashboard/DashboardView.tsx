import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CreditCard,
  Navigation,
  Package,
  Plus,
  Store,
  Trash2,
  Wallet,
  Banknote,
  ShieldCheck,
  Users,
  MapPin,
  Phone,
  Star,
  Truck,
  User,
  X,
} from 'lucide-react';
import { WILAYAS, WILAYA_COORDS } from '../../constants/algeria';
import {
  evaluateMonthlyFeeStatus,
  MONTHLY_ACCOUNT_FEE_DZD,
} from '../../constants/subscriptions';
import { supabase, pushNotification } from '../../lib/supabase';
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  ROLE_LABELS,
  TRACKING_STAGES,
  type DeliveryOrder,
  type OrderItem,
  type OrderType,
  type PaymentMethod,
  type ShopProduct,
  type UserProfile,
} from '../../types';
import { AdminSubscriptionsSection } from '../subscriptions/AdminSubscriptionsSection';
import { AdminFeaturesSection } from '../admin/AdminFeaturesSection';
import { DEFAULT_PLATFORM_FEATURES, type PlatformFeatures } from '../../lib/features';

interface DashboardViewProps {
  user: UserProfile | null;
  orders: DeliveryOrder[];
  shops: UserProfile[];
  couriers: UserProfile[];
  products: ShopProduct[];
  initialOrderType?: OrderType;
  initialShopId?: string;
  onRefreshData: () => Promise<void>;
  onOpenTracking: () => void;
  onOpenSubscriptions: () => void;
  onGoAuth: () => void;
  onToast: (msg: string) => void;
  features?: PlatformFeatures;
  onChangeFeatures?: (next: PlatformFeatures) => void;
}

function TimelineBar({ stage }: { stage: DeliveryOrder['tracking_stage'] }) {
  const idx = TRACKING_STAGES.findIndex((s) => s.id === stage);
  return (
    <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-[var(--dsae-line)] pt-3 sm:grid-cols-6">
      {TRACKING_STAGES.map((s, i) => {
        const reached = i <= idx;
        return (
          <div
            key={s.id}
            className={`flex items-center gap-1 text-[10px] ${
              reached ? 'text-[var(--dsae-accent)] font-bold' : 'text-[var(--dsae-muted)]'
            }`}
          >
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[9px] ${
                reached
                  ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)]'
                  : 'border-[var(--dsae-line)]'
              }`}
            >
              {reached ? <Check className="h-2.5 w-2.5" /> : i + 1}
            </span>
            <span className="truncate">{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  orders,
  shops,
  couriers,
  products,
  initialOrderType = 'package',
  initialShopId = '',
  onRefreshData,
  onOpenTracking,
  onOpenSubscriptions,
  onGoAuth,
  onToast,
  features = DEFAULT_PLATFORM_FEATURES,
  onChangeFeatures,
}) => {
  // Customer form
  const [orderType, setOrderType] = useState<OrderType>(initialOrderType);
  const [shopId, setShopId] = useState(initialShopId);
  const [cartQty, setCartQty] = useState<Record<string, number>>({});
  const [details, setDetails] = useState('');
  const [fromW, setFromW] = useState(user?.wilaya || 'الجزائر');
  const [fromC, setFromC] = useState(user?.commune || '');
  const [fromA, setFromA] = useState('');
  const [toW, setToW] = useState(user?.wilaya || 'الجزائر');
  const [toC, setToC] = useState(user?.commune || '');
  const [toA, setToA] = useState(user?.address || '');
  const [fee, setFee] = useState('350');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [scheduledAt, setScheduledAt] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [preferredCourierId, setPreferredCourierId] = useState('');
  const [courierFilterWilaya, setCourierFilterWilaya] = useState('');
  const [courierSearch, setCourierSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const orderFormRef = useRef<HTMLDivElement | null>(null);

  // Courier GPS
  const [sharingOrderId, setSharingOrderId] = useState<string | null>(null);
  const [onlyMyWilaya, setOnlyMyWilaya] = useState(false);
  const [myRate, setMyRate] = useState(String(user?.delivery_rate ?? 350));
  const watchIdRef = useRef<number | null>(null);

  // Shop product form
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');

  // Admin accounts list
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);

  useEffect(() => {
    setOrderType(initialOrderType);
    if (initialShopId) setShopId(initialShopId);
  }, [initialOrderType, initialShopId]);

  useEffect(() => {
    if (!user || !['founder', 'deputy', 'controller', 'company'].includes(user.role)) return;
    void (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });
      setAllProfiles((data as UserProfile[]) ?? []);
    })();
  }, [user]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  if (!user) {
    return (
      <div className="glass-card flex flex-col items-center justify-center px-6 py-20 text-center">
        <Package className="mb-3 h-10 w-10 text-[var(--dsae-accent)]" />
        <h2 className="text-lg font-bold text-[var(--dsae-text)]">
          سجّل الدخول لإدارة طلباتك ولوحة التحكم
        </h2>
        <p className="mt-1.5 max-w-sm text-xs text-[var(--dsae-muted)]">
          أنشئ طلبات توصيل طرود، اشترِ لي، أو اطلب من المتاجر الموثّقة واحفظ كل شيء في حسابك.
        </p>
        <button type="button" onClick={onGoAuth} className="btn-accent mt-5">
          تسجيل الدخول
        </button>
      </div>
    );
  }

  const feeStatus = evaluateMonthlyFeeStatus(user);

  if (features.monthly_fee_enforcement && feeStatus.isSuspended) {
    return (
      <div className="glass-card border-rose-500/40 bg-rose-950/30 p-8 text-center">
        <AlertTriangle className="mx-auto mb-3 h-11 w-11 text-rose-400" />
        <h2 className="text-xl font-black text-rose-100">
          تم تعليق الحساب بسبب عدم دفع الرسوم الشهرية
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-rose-200/90">
          انتهت فترة الـ 6 أشهر المجانية منذ إنشاء حسابك. لتفعيل الحساب ومواصلة إرسال أو تلقي الطلبات، يرجى سداد رسوم/ضرائب الحساب الشهرية بقيمة{' '}
          <strong className="tabular-nums text-[var(--dsae-accent)]">
            {MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج
          </strong>{' '}
          شهرياً عبر البطاقة الذهبية.
        </p>
        <button
          type="button"
          onClick={onOpenSubscriptions}
          className="btn-accent mt-5"
        >
          <CreditCard className="h-4 w-4" />
          دفع رسوم الشهر ({MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج) وإعادة التفعيل
        </button>
      </div>
    );
  }

  if (user.status === 'pending' && user.role !== 'customer') {
    return (
      <div className="glass-card p-8 text-center">
        <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-[var(--dsae-accent)]" />
        <h2 className="text-xl font-black text-[var(--dsae-text)]">
          حسابك قيد المراجعة الإدارية
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[var(--dsae-muted)]">
          تم استلام تسجيلك بصفتك <strong className="text-[var(--dsae-text)]">{ROLE_LABELS[user.role]}</strong>. سيقوم فريق الإدارة بمراجعة وثائقك وتفعيل الحساب قريباً.
        </p>
      </div>
    );
  }

  const stopGps = () => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharingOrderId(null);
  };

  const handleToggleGps = (orderId: string) => {
    if (!navigator.geolocation) {
      onToast('GPS غير مدعوم على هذا الجهاز.');
      return;
    }
    if (sharingOrderId === orderId) {
      stopGps();
      onToast('تم إيقاف مشاركة الموقع.');
      return;
    }
    stopGps();
    setSharingOrderId(orderId);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void supabase
          .from('delivery_orders')
          .update({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            updated_at: new Date().toISOString(),
          })
          .eq('id', orderId);
      },
      () => {
        stopGps();
        onToast('يرجى السماح بالوصول إلى الموقع.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
    onToast('بدأ تحديث موقعك المباشر عبر Supabase Realtime.');
  };

  const notifyCouriersForOrder = async (
    orderId: string,
    fromWilaya: string,
    feeNum: number,
    typeLabel: string,
    targetCourierId?: string | null
  ) => {
    const validCouriers = couriers.filter((c) => c.id && !c.id.startsWith('local_'));
    if (targetCourierId && !targetCourierId.startsWith('local_')) {
      await pushNotification({
        user_id: targetCourierId,
        title: 'طلب توصيل موجّه لك خصيصاً',
        body: `${typeLabel} #${orderId.slice(-6)} من ${fromWilaya} بأجرة ${feeNum} د.ج.`,
        kind: 'order',
      });
      return;
    }
    const matching = validCouriers.filter((c) => c.wilaya === fromWilaya);
    const recipients = (matching.length > 0 ? matching : validCouriers).slice(0, 10);
    await Promise.allSettled(
      recipients.map((c) =>
        pushNotification({
          user_id: c.id,
          title: 'طلب توصيل جديد متاح',
          body: `${typeLabel} #${orderId.slice(-6)} من ${fromWilaya} بأجرة ${feeNum} د.ج.`,
          kind: 'order',
        })
      )
    );
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (orderType === 'shop' && !features.shop_orders_enabled) {
      onToast('طلبات المتاجر متوقفة مؤقتاً من الإدارة.');
      return;
    }
    if (orderType !== 'shop' && !features.delivery_enabled) {
      onToast('خدمة توصيل الطرود و«اشترِ لي» متوقفة مؤقتاً من الإدارة.');
      return;
    }
    if (user.id.startsWith('local_')) {
      onToast('حسابك محلي حالياً. سجّل الدخول عبر Google أو البريد لإرسال الطلبات للعمال والموصّلين.');
      return;
    }
    const selectedItems: OrderItem[] = Object.entries(cartQty)
      .filter(([, q]) => q > 0)
      .map(([id, qty]) => {
        const p = products.find((x) => x.id === id);
        return p ? { id: p.id, name: p.name, price: p.price, qty } : null;
      })
      .filter(Boolean) as OrderItem[];

    const feeNum = Math.round(Number(fee));
    if (!fromA.trim() || !toA.trim() || !Number.isFinite(feeNum) || feeNum < 100) {
      onToast('أكمل عناوين الاستلام والتسليم وأدخل سعراً لا يقل عن 100 د.ج.');
      return;
    }
    if (orderType === 'shop' && (!shopId || selectedItems.length === 0)) {
      onToast('اختر متجراً ومنتجاً واحداً على الأقل.');
      return;
    }

    const fromCoords = WILAYA_COORDS[fromW] ?? { lat: 36.7538, lng: 3.0588 };
    const toCoords = WILAYA_COORDS[toW] ?? { lat: 36.7538, lng: 3.0588 };

    setBusy(true);
    const { data, error } = await supabase
      .from('delivery_orders')
      .insert({
        customer_id: user.id,
        shop_id: orderType === 'shop' ? shopId : null,
        status: orderType === 'shop' ? 'shop_pending' : 'new',
        tracking_stage: 'sent',
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        order_data: {
          type: orderType,
          details: details.trim(),
          items: selectedItems,
          from: { wilaya: fromW, commune: fromC.trim(), address: fromA.trim(), ...fromCoords },
          to: { wilaya: toW, commune: toC.trim(), address: toA.trim(), ...toCoords },
          fee: feeNum,
          payment_method: paymentMethod,
          coupon_code: couponCode.trim().toUpperCase() || null,
          customer_name: user.full_name || user.email || 'زبون Weselni dz',
          customer_phone: user.phone || '',
          preferred_courier_id: preferredCourierId || null,
        },
      })
      .select('id')
      .single();
    setBusy(false);

    if (error) {
      onToast(`تعذر إنشاء الطلب: ${error.message}`);
      return;
    }

    if (orderType === 'shop' && shopId) {
      await pushNotification({
        user_id: shopId,
        title: 'طلب جديد لمتجرك',
        body: `طلب #${data.id.slice(-6)} من ${user.full_name || 'زبون'} بأجرة توصيل ${feeNum} د.ج.`,
        kind: 'order',
      });
    } else {
      await notifyCouriersForOrder(
        data.id,
        fromW,
        feeNum,
        ORDER_TYPE_LABELS[orderType],
        preferredCourierId || null
      );
    }
    await pushNotification({
      user_id: user.id,
      title: 'تم إرسال طلبك بنجاح',
      body: preferredCourierId
        ? `${ORDER_TYPE_LABELS[orderType]} — تم توجيهه للموصّل الذي اخترته.`
        : `${ORDER_TYPE_LABELS[orderType]} — تم إشعار الموصّلين المتاحين.`,
      kind: 'order',
    });

    setDetails('');
    setCartQty({});
    setCouponCode('');
    setScheduledAt('');
    setPreferredCourierId('');
    onToast(
      orderType === 'shop'
        ? 'تم إرسال طلبك إلى المتجر بنجاح!'
        : preferredCourierId
        ? 'تم إرسال طلبك وإشعار الموصّل المختار مباشرة!'
        : 'تم إرسال طلبك وإشعار الموصّلين المتاحين!'
    );
    await onRefreshData();
  };

  const handleUpdateOrder = async (
    order: DeliveryOrder,
    updates: Partial<{
      status: DeliveryOrder['status'];
      tracking_stage: DeliveryOrder['tracking_stage'];
      courier_id: string | null;
      delivered_at: string | null;
      rejected_by: string[];
    }>,
    notifyTarget?: string,
    notifyBody?: string,
    orderDataPatch?: Record<string, unknown>,
    successMsg?: string
  ) => {
    if (updates.status === 'done' || updates.status === 'cancelled') {
      if (sharingOrderId === order.id) stopGps();
    }
    const payload: Record<string, unknown> = {
      ...updates,
      updated_at: new Date().toISOString(),
    };
    if (orderDataPatch) {
      payload.order_data = {
        ...(order.order_data || {}),
        ...orderDataPatch,
      };
    }
    let query = supabase
      .from('delivery_orders')
      .update(payload)
      .eq('id', order.id);

    const isClaimingNewOrder = updates.status === 'accepted' && order.status === 'new';
    if (isClaimingNewOrder) {
      query = query.eq('status', 'new').is('courier_id', null);
    }

    const { data: updatedRows, error } = await query.select('id');

    if (error) {
      onToast(error.message);
      return false;
    }

    if (isClaimingNewOrder && (!updatedRows || updatedRows.length === 0)) {
      onToast('تم قبول هذا الطلب من موصّل آخر بالفعل.');
      await onRefreshData();
      return false;
    }

    if (notifyTarget && notifyBody && !notifyTarget.startsWith('local_')) {
      await pushNotification({
        user_id: notifyTarget,
        title: 'تحديث حالة الطلب',
        body: notifyBody,
        kind: 'tracking',
      });
    }

    await onRefreshData();
    onToast(successMsg || 'تم تحديث حالة الطلب.');
    return true;
  };

  const handleSaveRate = async () => {
    const val = Math.round(Number(myRate));
    if (!Number.isFinite(val) || val < 100) {
      onToast('أدخل سعراً لا يقل عن 100 د.ج.');
      return;
    }
    const { error } = await supabase
      .from('profiles')
      .update({ delivery_rate: val })
      .eq('id', user.id);
    if (error) onToast(error.message);
    else onToast('تم حفظ سعر التوصيل الافتراضي.');
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Math.round(Number(prodPrice));
    if (!prodName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      onToast('أدخل اسم المنتج وسعراً صحيحاً.');
      return;
    }
    const { error } = await supabase.from('shop_products').insert({
      shop_id: user.id,
      name: prodName.trim(),
      price: priceNum,
      available: true,
    });
    if (error) {
      onToast(error.message);
      return;
    }
    setProdName('');
    setProdPrice('');
    onToast('تمت إضافة المنتج إلى قاعدة البيانات.');
    await onRefreshData();
  };

  const handleDeleteProduct = async (id: string) => {
    const { error } = await supabase.from('shop_products').delete().eq('id', id);
    if (error) onToast(error.message);
    else {
      onToast('تم حذف المنتج.');
      await onRefreshData();
    }
  };

  const handleSetUserStatus = async (targetId: string, status: UserProfile['status']) => {
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', targetId);
    if (error) {
      onToast(error.message);
      return;
    }
    setAllProfiles((prev) =>
      prev.map((p) => (p.id === targetId ? { ...p, status } : p))
    );
    await pushNotification({
      user_id: targetId,
      title: status === 'approved' ? 'تم تفعيل حسابك' : 'تحديث حالة الحساب',
      body:
        status === 'approved'
          ? 'يمكنك الآن استخدام كل ميزات المنصة.'
          : 'يرجى التواصل مع الدعم لمزيد من التفاصيل.',
      kind: 'system',
    });
    onToast('تم تحديث حالة الحساب.');
  };

  // ---------------- CUSTOMER DASHBOARD ----------------
  if (user.role === 'customer') {
    const myOrders = orders.filter((o) => o.customer_id === user.id);
    const shopProducts = products.filter((p) => p.shop_id === shopId && p.available);
    const selectedCourier = couriers.find((c) => c.id === preferredCourierId) || null;
    const filteredCouriers = couriers
      .filter((c) => {
        if (courierFilterWilaya && c.wilaya !== courierFilterWilaya) return false;
        if (courierSearch.trim()) {
          const q = courierSearch.trim().toLowerCase();
          return (
            (c.full_name || '').toLowerCase().includes(q) ||
            (c.vehicle || '').toLowerCase().includes(q) ||
            (c.commune || '').toLowerCase().includes(q) ||
            (c.wilaya || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const aMatch = a.wilaya === user.wilaya ? 1 : 0;
        const bMatch = b.wilaya === user.wilaya ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
        return Number(b.rating_avg || 5) - Number(a.rating_avg || 5);
      });

    const handlePickCourierForOrder = (c: UserProfile) => {
      setPreferredCourierId(c.id);
      if (c.wilaya) setFromW(c.wilaya);
      if (c.delivery_rate && c.delivery_rate >= 100) setFee(String(c.delivery_rate));
      orderFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      onToast(`تم اختيار الموصّل ${c.full_name} — أكمل تفاصيل طلبك وأرسله.`);
    };

    return (
      <div className="space-y-6">
        <div ref={orderFormRef} className="glass-card p-6 scroll-mt-24">
          <h1 className="text-xl font-black text-[var(--dsae-text)]">
            إنشاء طلب توصيل جديد
          </h1>
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-1 text-xs font-bold">
            {(['package', 'errand', 'shop'] as OrderType[]).map((t) => {
              const disabledType =
                (t === 'shop' && !features.shop_orders_enabled) ||
                (t !== 'shop' && !features.delivery_enabled);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={disabledType}
                  onClick={() => setOrderType(t)}
                  className={`min-h-[40px] rounded-lg transition ${
                    disabledType
                      ? 'cursor-not-allowed opacity-40 text-[var(--dsae-muted)]'
                      : orderType === t
                      ? 'bg-[var(--dsae-accent)] text-[var(--dsae-accent-ink)]'
                      : 'text-[var(--dsae-muted)] hover:text-white'
                  }`}
                >
                  {ORDER_TYPE_LABELS[t]}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleCreateOrder} className="mt-4 space-y-4">
            {orderType === 'shop' && (
              <div className="space-y-3 rounded-2xl border border-[var(--dsae-line)] bg-white/[0.02] p-4">
                <label className="block text-xs font-semibold text-[var(--dsae-muted)]">
                  اختر المتجر
                </label>
                <select
                  value={shopId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setShopId(nextId);
                    setCartQty({});
                    const chosenShop = shops.find((s) => s.id === nextId);
                    if (chosenShop) {
                      if (chosenShop.wilaya) setFromW(chosenShop.wilaya);
                      if (chosenShop.commune) setFromC(chosenShop.commune);
                      if (chosenShop.address) setFromA(chosenShop.address);
                    }
                  }}
                  className="glass-input"
                >
                  <option value="">— اختر متجراً موثّقاً —</option>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shop_name || s.full_name} — {s.wilaya}
                    </option>
                  ))}
                </select>

                {shopProducts.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {shopProducts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[var(--dsae-bg)]/50 px-3 py-2"
                      >
                        <div className="text-xs">
                          <p className="font-bold text-[var(--dsae-text)]">{p.name}</p>
                          <p className="tabular-nums text-[var(--dsae-accent)]">
                            {p.price.toLocaleString('ar-DZ')} د.ج
                          </p>
                        </div>
                        <input
                          type="number"
                          min={0}
                          value={cartQty[p.id] ?? 0}
                          onChange={(e) =>
                            setCartQty((prev) => ({
                              ...prev,
                              [p.id]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                          className="glass-input !w-20 text-center tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                {orderType === 'errand' ? 'ماذا نشتري لك ومن أين؟' : 'تفاصيل الطرد أو الطلب'}
              </label>
              <textarea
                rows={2}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="glass-input"
                placeholder="اكتب الوصف والملاحظات المهمة للموصّل…"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">ولاية الاستلام</label>
                <select value={fromW} onChange={(e) => setFromW(e.target.value)} className="glass-input">
                  {WILAYAS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">بلدية الاستلام</label>
                <input value={fromC} onChange={(e) => setFromC(e.target.value)} className="glass-input" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">عنوان الاستلام *</label>
                <input required value={fromA} onChange={(e) => setFromA(e.target.value)} className="glass-input" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">ولاية التسليم</label>
                <select value={toW} onChange={(e) => setToW(e.target.value)} className="glass-input">
                  {WILAYAS.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">بلدية التسليم</label>
                <input value={toC} onChange={(e) => setToC(e.target.value)} className="glass-input" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">عنوان التسليم *</label>
                <input required value={toA} onChange={(e) => setToA(e.target.value)} className="glass-input" />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">أجرة التوصيل (د.ج)</label>
                <input
                  type="number"
                  min={100}
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  className="glass-input tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">موعد مجدول (اختياري)</label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="glass-input text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--dsae-muted)]">رمز الكوبون</label>
                <input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="WESELNI..."
                  className="glass-input"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--dsae-line)] bg-white/[0.02] p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[var(--dsae-muted)]">
                  توجيه الطلب لموصّل / عامل محدد (اختياري)
                </label>
                {preferredCourierId && (
                  <button
                    type="button"
                    onClick={() => setPreferredCourierId('')}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-300 hover:text-rose-200"
                  >
                    <X className="h-3 w-3" /> إلغاء التخصيص
                  </button>
                )}
              </div>
              <select
                value={preferredCourierId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setPreferredCourierId(cid);
                  const chosen = couriers.find((c) => c.id === cid);
                  if (chosen?.delivery_rate && chosen.delivery_rate >= 100) {
                    setFee(String(chosen.delivery_rate));
                  }
                }}
                className="glass-input"
              >
                <option value="">— متاح لكل الموصّلين والعمّال في الولاية —</option>
                {couriers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} · {c.wilaya || 'غير محدد'}
                    {c.vehicle ? ` · ${c.vehicle}` : ''}
                    {c.delivery_rate ? ` · ${c.delivery_rate} د.ج` : ''}
                  </option>
                ))}
              </select>
              {selectedCourier && (
                <p className="mt-2 text-[11px] text-[var(--dsae-accent)]">
                  سيُرسل إشعار مباشر إلى <strong>{selectedCourier.full_name}</strong>
                  {selectedCourier.vehicle ? ` (${selectedCourier.vehicle})` : ''} مع بقاء الطلب مرئياً إن تأخر القبول.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:w-72">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-xs font-bold ${
                  paymentMethod === 'cash'
                    ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]'
                    : 'border-[var(--dsae-line)] text-[var(--dsae-muted)]'
                }`}
              >
                <Banknote className="h-4 w-4" /> نقداً
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('wallet')}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-xs font-bold ${
                  paymentMethod === 'wallet'
                    ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]'
                    : 'border-[var(--dsae-line)] text-[var(--dsae-muted)]'
                }`}
              >
                <Wallet className="h-4 w-4" /> المحفظة
              </button>
            </div>

            <button type="submit" disabled={busy} className="btn-accent w-full sm:w-auto">
              {busy ? 'جاري الإرسال…' : 'إرسال الطلب الآن'}
            </button>
          </form>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-black text-[var(--dsae-text)]">
            طلباتي ({myOrders.length})
          </h2>
          {myOrders.length === 0 ? (
            <div className="glass-card p-10 text-center text-xs text-[var(--dsae-muted)]">
              لم ترسل أي طلب توصيل بعد.
            </div>
          ) : (
            myOrders.map((o) => {
              const assignedProfile = o.courier_id
                ? couriers.find((c) => c.id === o.courier_id)
                : undefined;
              const preferredProfile = o.preferred_courier_id
                ? couriers.find((c) => c.id === o.preferred_courier_id)
                : undefined;
              const cName = o.courier_name || assignedProfile?.full_name;
              const cPhone = o.courier_phone || assignedProfile?.phone;
              const cVehicle = o.courier_vehicle || assignedProfile?.vehicle;
              const cPlate = o.courier_plate || assignedProfile?.plate_number;

              return (
                <div key={o.id} className="glass-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-bold text-[var(--dsae-text)]">
                        {ORDER_TYPE_LABELS[o.type]} · #{o.id.slice(-6)}
                      </span>
                      <span className="mr-2 text-xs text-[var(--dsae-accent)] font-bold">
                        {ORDER_STATUS_LABELS[o.status]}
                      </span>
                    </div>
                    <span className="tabular-nums text-sm font-black text-[var(--dsae-accent)]">
                      {o.fee.toLocaleString('ar-DZ')} د.ج
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[var(--dsae-muted)]">
                    من {o.from_location.wilaya} {o.from_location.commune} ({o.from_location.address}) ← إلى {o.to_location.wilaya} {o.to_location.commune} ({o.to_location.address})
                  </p>
                  {o.details && <p className="mt-1 text-xs text-[var(--dsae-text)]">{o.details}</p>}
                  {o.items.length > 0 && (
                    <p className="mt-1 text-xs text-[var(--dsae-text)]">
                      المنتجات: {o.items.map((it) => `${it.name} × ${it.qty}`).join(' · ')}
                    </p>
                  )}

                  {o.status === 'new' && preferredProfile && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--dsae-accent)]/30 bg-[var(--dsae-accent-soft)] px-3 py-2 text-xs">
                      <span className="text-[var(--dsae-text)]">
                        موجّه للموصّل: <strong className="text-[var(--dsae-accent)]">{preferredProfile.full_name}</strong> (بانتظار قبوله)
                      </span>
                      {preferredProfile.phone && (
                        <a
                          href={`tel:${preferredProfile.phone}`}
                          className="inline-flex items-center gap-1 font-bold text-[var(--dsae-accent)] hover:underline"
                          dir="ltr"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {preferredProfile.phone}
                        </a>
                      )}
                    </div>
                  )}

                  {(o.courier_id || cName) && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3">
                      <div className="space-y-0.5 text-xs">
                        <p className="flex items-center gap-1.5 font-bold text-emerald-300">
                          <Truck className="h-3.5 w-3.5" />
                          الموصّل: {cName || 'موصّل Weselni dz'}
                        </p>
                        {(cVehicle || cPlate) && (
                          <p className="text-[var(--dsae-muted)]">
                            {[cVehicle, cPlate].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                      {cPhone && (
                        <a
                          href={`tel:${cPhone}`}
                          className="btn-accent !min-h-[36px] text-xs"
                          dir="ltr"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          <span>{cPhone}</span>
                        </a>
                      )}
                    </div>
                  )}

                  <TimelineBar stage={o.tracking_stage} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['accepted', 'picked'].includes(o.status) && (
                      <button type="button" onClick={onOpenTracking} className="btn-accent !min-h-[38px] text-xs">
                        <MapPin className="h-3.5 w-3.5" />
                        تتبّع مباشر على الخريطة
                      </button>
                    )}
                    {['new', 'shop_pending'].includes(o.status) && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateOrder(o, { status: 'cancelled' })
                        }
                        className="btn-ghost !min-h-[38px] text-xs text-rose-300 border-rose-500/35"
                      >
                        إلغاء الطلب
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>

        {features.courier_directory_enabled && (
        <section className="space-y-3">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-black text-[var(--dsae-text)]">
                <Truck className="h-5 w-5 text-[var(--dsae-accent)]" />
                العمّال والموصّلون المتاحون ({filteredCouriers.length})
              </h2>
              <p className="text-xs text-[var(--dsae-muted)]">
                تواصل مباشرة مع أي موصّل معتمد أو اختره لإنشاء طلب توصيل موجّه إليه.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                value={courierSearch}
                onChange={(e) => setCourierSearch(e.target.value)}
                placeholder="بحث بالاسم أو المركبة…"
                className="glass-input !w-44 text-xs"
              />
              <select
                value={courierFilterWilaya}
                onChange={(e) => setCourierFilterWilaya(e.target.value)}
                className="glass-input !w-44 text-xs"
              >
                <option value="">كل الولايات</option>
                {WILAYAS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
            </div>
          </div>

          {filteredCouriers.length === 0 ? (
            <div className="glass-card p-8 text-center text-xs text-[var(--dsae-muted)]">
              لا يوجد موصّلون مطابقون للبحث في هذه الولاية حالياً. يمكنك إرسال طلبك مباشرة وسيصل لجميع الموصّلين.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCouriers.map((c) => (
                <div
                  key={c.id}
                  className="glass-card flex flex-col justify-between gap-3 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-black text-[var(--dsae-text)]">
                          {c.full_name || 'موصّل Weselni dz'}
                        </p>
                        <p className="text-[11px] text-[var(--dsae-muted)]">
                          {[c.wilaya, c.commune].filter(Boolean).join(' · ') || 'الجزائر'}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--dsae-accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--dsae-accent)] tabular-nums">
                        <Star className="h-3 w-3" />
                        {Number(c.rating_avg || 5).toFixed(1)}
                      </span>
                    </div>
                    {(c.vehicle || c.plate_number) && (
                      <p className="text-xs text-[var(--dsae-text)]">
                        {[c.vehicle, c.plate_number].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <p className="text-xs font-bold text-[var(--dsae-accent)] tabular-nums">
                      التسعيرة المعتادة: {Number(c.delivery_rate || 350).toLocaleString('ar-DZ')} د.ج
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handlePickCourierForOrder(c)}
                      className="btn-accent !min-h-[36px] flex-1 text-xs"
                    >
                      اختيار للطلب
                    </button>
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        className="btn-ghost !min-h-[36px] px-3 text-xs"
                        aria-label={`اتصال بـ ${c.full_name}`}
                        dir="ltr"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}
      </div>
    );
  }

  // ---------------- COURIER DASHBOARD ----------------
  if (user.role === 'courier') {
    const mine = orders.filter(
      (o) => o.courier_id === user.id && !['done', 'cancelled'].includes(o.status)
    );
    const available = orders
      .filter(
        (o) =>
          o.status === 'new' &&
          !o.courier_id &&
          !(o.rejected_by || []).includes(user.id) &&
          (!onlyMyWilaya || o.from_location.wilaya === user.wilaya)
      )
      .sort((a, b) => {
        const aDirect = a.preferred_courier_id === user.id ? 1 : 0;
        const bDirect = b.preferred_courier_id === user.id ? 1 : 0;
        if (aDirect !== bDirect) return bDirect - aDirect;
        const aWilaya = a.from_location.wilaya === user.wilaya ? 1 : 0;
        const bWilaya = b.from_location.wilaya === user.wilaya ? 1 : 0;
        if (aWilaya !== bWilaya) return bWilaya - aWilaya;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });

    return (
      <div className="space-y-6">
        <div className="glass-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-black text-[var(--dsae-text)]">
              لوحة الموصّل · {user.full_name}
            </h1>
            <p className="text-xs text-[var(--dsae-muted)]">
              {[user.vehicle || 'مركبة', user.plate_number, user.wilaya].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={100}
              value={myRate}
              onChange={(e) => setMyRate(e.target.value)}
              className="glass-input !w-28 tabular-nums"
            />
            <button type="button" onClick={() => void handleSaveRate()} className="btn-ghost text-xs">
              حفظ سعري
            </button>
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--dsae-text)]">
            مهامي النشطة ({mine.length})
          </h2>
          {mine.length === 0 ? (
            <div className="glass-card p-8 text-center text-xs text-[var(--dsae-muted)]">
              لا توجد مهام مسندة حالياً.
            </div>
          ) : (
            mine.map((o) => (
              <div key={o.id} className="glass-card space-y-3 p-5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{ORDER_TYPE_LABELS[o.type]} · #{o.id.slice(-6)}</span>
                  <span className="tabular-nums text-sm font-black text-[var(--dsae-accent)]">
                    {o.fee.toLocaleString('ar-DZ')} د.ج
                  </span>
                </div>
                <p className="text-xs text-[var(--dsae-muted)]">
                  من {o.from_location.wilaya} {o.from_location.commune} ({o.from_location.address}) ← إلى {o.to_location.wilaya} {o.to_location.commune} ({o.to_location.address})
                </p>
                {o.details && <p className="text-xs text-[var(--dsae-text)]">{o.details}</p>}
                {o.items.length > 0 && (
                  <p className="text-xs text-[var(--dsae-text)]">
                    المنتجات: {o.items.map((it) => `${it.name} × ${it.qty}`).join(' · ')}
                  </p>
                )}

                {(o.customer_name || o.customer_phone) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 px-3 py-2.5">
                    <div className="flex items-center gap-2 text-xs">
                      <User className="h-4 w-4 text-[var(--dsae-accent)]" />
                      <span className="font-bold text-[var(--dsae-text)]">
                        الزبون: {o.customer_name || 'زبون Weselni dz'}
                      </span>
                    </div>
                    {o.customer_phone && (
                      <a
                        href={`tel:${o.customer_phone}`}
                        className="btn-accent !min-h-[34px] text-xs"
                        dir="ltr"
                      >
                        <Phone className="h-3.5 w-3.5" />
                        <span>{o.customer_phone}</span>
                      </a>
                    )}
                  </div>
                )}

                <TimelineBar stage={o.tracking_stage} />
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleToggleGps(o.id)}
                    className={sharingOrderId === o.id ? 'btn-ghost border-emerald-500/50 text-emerald-300 text-xs' : 'btn-accent text-xs'}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    {sharingOrderId === o.id ? 'إيقاف مشاركة GPS' : 'مشاركة GPS المباشر'}
                  </button>
                  {o.tracking_stage === 'approved' && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateOrder(
                          o,
                          { tracking_stage: 'preparing' },
                          o.customer_id,
                          `الموصّل ${user.full_name} يجهّز الطلب #${o.id.slice(-6)}.`
                        )
                      }
                      className="btn-ghost text-xs"
                    >
                      جار التجهيز
                    </button>
                  )}
                  {o.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateOrder(
                          o,
                          { status: 'picked', tracking_stage: 'delivering' },
                          o.customer_id,
                          `الطلب #${o.id.slice(-6)} قيد التوصيل الآن.`
                        )
                      }
                      className="btn-accent text-xs"
                    >
                      بدء التوصيل
                    </button>
                  )}
                  {o.status === 'picked' && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateOrder(
                          o,
                          {
                            status: 'done',
                            tracking_stage: 'delivered',
                            delivered_at: new Date().toISOString(),
                          },
                          o.customer_id,
                          `وصل الطلب #${o.id.slice(-6)} وتم التسليم.`
                        )
                      }
                      className="btn-accent text-xs"
                    >
                      تأكيد الوصول والتسليم
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[var(--dsae-text)]">
              طلبات متاحة ({available.length})
            </h2>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--dsae-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyMyWilaya}
                onChange={(e) => setOnlyMyWilaya(e.target.checked)}
                className="accent-[var(--dsae-accent)]"
              />
              ولايتي فقط ({user.wilaya})
            </label>
          </div>
          {available.length === 0 ? (
            <div className="glass-card p-8 text-center text-xs text-[var(--dsae-muted)]">
              لا توجد طلبات متاحة حالياً.
            </div>
          ) : (
            available.map((o) => {
              const isDirected = o.preferred_courier_id === user.id;
              return (
                <div
                  key={o.id}
                  className={`glass-card space-y-2 p-5 ${
                    isDirected ? 'border-[var(--dsae-accent)]/60 bg-[var(--dsae-accent-soft)]/30' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">
                        {ORDER_TYPE_LABELS[o.type]} · #{o.id.slice(-6)}
                      </span>
                      {isDirected && (
                        <span className="rounded-lg bg-[var(--dsae-accent)] px-2 py-0.5 text-[10px] font-black text-[var(--dsae-accent-ink)]">
                          طلب موجّه لك خصيصاً
                        </span>
                      )}
                    </div>
                    <span className="tabular-nums font-black text-[var(--dsae-accent)]">
                      {o.fee.toLocaleString('ar-DZ')} د.ج
                    </span>
                  </div>
                  <p className="text-xs text-[var(--dsae-muted)]">
                    من {o.from_location.wilaya} {o.from_location.commune} ({o.from_location.address}) ← إلى {o.to_location.wilaya} {o.to_location.commune} ({o.to_location.address})
                  </p>
                  {o.details && <p className="text-xs text-[var(--dsae-text)]">{o.details}</p>}
                  {o.items.length > 0 && (
                    <p className="text-xs text-[var(--dsae-text)]">
                      المنتجات: {o.items.map((it) => `${it.name} × ${it.qty}`).join(' · ')}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateOrder(
                          o,
                          {
                            courier_id: user.id,
                            status: 'accepted',
                            tracking_stage: 'approved',
                          },
                          o.customer_id,
                          `قبل الموصّل ${user.full_name}${user.phone ? ` (${user.phone})` : ''} طلبك #${o.id.slice(-6)}.`,
                          {
                            courier_name: user.full_name || 'موصّل Weselni dz',
                            courier_phone: user.phone || '',
                            courier_vehicle: user.vehicle || '',
                            courier_plate: user.plate_number || '',
                          },
                          'تم قبول المهمة وربطك مباشرة بالزبون.'
                        )
                      }
                      className="btn-accent !min-h-[38px] text-xs"
                    >
                      قبول المهمة
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleUpdateOrder(
                          o,
                          {
                            rejected_by: Array.from(new Set([...(o.rejected_by || []), user.id])),
                          },
                          undefined,
                          undefined,
                          undefined,
                          'تم تخطي الطلب من قائمتك.'
                        )
                      }
                      className="btn-ghost !min-h-[38px] text-xs text-rose-300 border-rose-500/30"
                    >
                      تخطي / رفض
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    );
  }

  // ---------------- SHOP DASHBOARD ----------------
  if (user.role === 'shop') {
    const myProducts = products.filter((p) => p.shop_id === user.id);
    const incoming = orders.filter((o) => o.shop_id === user.id);

    return (
      <div className="space-y-6">
        <div className="glass-card p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Store className="h-5 w-5 text-[var(--dsae-accent)]" />
            <h1 className="text-xl font-black text-[var(--dsae-text)]">
              إدارة متجر {user.shop_name || user.full_name}
            </h1>
          </div>
          <form onSubmit={handleAddProduct} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              placeholder="اسم المنتج…"
              className="glass-input"
            />
            <input
              type="number"
              min={1}
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
              placeholder="السعر (د.ج)"
              className="glass-input tabular-nums"
            />
            <button type="submit" className="btn-accent">
              <Plus className="h-4 w-4" />
              إضافة منتج
            </button>
          </form>

          <div className="mt-5 divide-y divide-[var(--dsae-line)]">
            {myProducts.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--dsae-muted)]">
                لم تضف منتجات بعد.
              </p>
            ) : (
              myProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                  <span className="font-semibold text-[var(--dsae-text)]">{p.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums font-bold text-[var(--dsae-accent)]">
                      {p.price.toLocaleString('ar-DZ')} د.ج
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteProduct(p.id)}
                      className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/10"
                      aria-label="حذف"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--dsae-text)]">
            الطلبات الواردة ({incoming.length})
          </h2>
          {incoming.length === 0 ? (
            <div className="glass-card p-8 text-center text-xs text-[var(--dsae-muted)]">
              لا توجد طلبات واردة حالياً.
            </div>
          ) : (
            incoming.map((o) => {
              const assignedProfile = o.courier_id
                ? couriers.find((c) => c.id === o.courier_id)
                : undefined;
              const cName = o.courier_name || assignedProfile?.full_name;
              const cPhone = o.courier_phone || assignedProfile?.phone;

              return (
                <div key={o.id} className="glass-card space-y-2 p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">طلب #{o.id.slice(-6)} · {ORDER_STATUS_LABELS[o.status]}</span>
                    <span className="tabular-nums font-black text-[var(--dsae-accent)]">{o.fee} د.ج</span>
                  </div>
                  {o.items.length > 0 && (
                    <p className="text-xs text-[var(--dsae-text)]">
                      {o.items.map((it) => `${it.name} × ${it.qty}`).join(' · ')}
                    </p>
                  )}
                  <p className="text-xs text-[var(--dsae-muted)]">
                    التسليم إلى: {o.to_location.wilaya} {o.to_location.commune} ({o.to_location.address})
                  </p>
                  {(o.customer_name || o.customer_phone) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/40 px-3 py-2 text-xs">
                      <span className="flex items-center gap-1.5 text-[var(--dsae-text)]">
                        <User className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                        الزبون: {o.customer_name || 'زبون Weselni dz'}
                      </span>
                      {o.customer_phone && (
                        <a
                          href={`tel:${o.customer_phone}`}
                          className="inline-flex items-center gap-1 font-bold text-[var(--dsae-accent)] hover:underline"
                          dir="ltr"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {o.customer_phone}
                        </a>
                      )}
                    </div>
                  )}
                  {(o.courier_id || cName) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 px-3 py-2 text-xs">
                      <span className="flex items-center gap-1.5 text-emerald-300 font-bold">
                        <Truck className="h-3.5 w-3.5" />
                        الموصّل: {cName || 'موصّل Weselni dz'}
                      </span>
                      {cPhone && (
                        <a
                          href={`tel:${cPhone}`}
                          className="inline-flex items-center gap-1 font-bold text-emerald-300 hover:underline"
                          dir="ltr"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {cPhone}
                        </a>
                      )}
                    </div>
                  )}
                  <TimelineBar stage={o.tracking_stage} />
                  <div className="flex flex-wrap gap-2 pt-2">
                    {o.status === 'shop_pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            void (async () => {
                              const ok = await handleUpdateOrder(
                                o,
                                { status: 'new', tracking_stage: 'approved' },
                                o.customer_id,
                                `وافق المتجر على طلبك #${o.id.slice(-6)} وتم إشعار الموصّلين.`,
                                undefined,
                                'تمت الموافقة وإرسال إشعار للموصّلين المتاحين.'
                              );
                              if (ok) {
                                await notifyCouriersForOrder(
                                  o.id,
                                  o.from_location.wilaya,
                                  o.fee,
                                  ORDER_TYPE_LABELS[o.type],
                                  o.preferred_courier_id
                                );
                              }
                            })();
                          }}
                          className="btn-accent !min-h-[38px] text-xs"
                        >
                          موافقة وإرسال للموصّلين
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleUpdateOrder(
                              o,
                              { status: 'rejected' },
                              o.customer_id,
                              `تعذر قبول طلبك #${o.id.slice(-6)} من المتجر.`
                            )
                          }
                          className="btn-ghost !min-h-[38px] text-xs text-rose-300"
                        >
                          رفض
                        </button>
                      </>
                    )}
                    {o.status === 'new' && o.tracking_stage === 'approved' && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleUpdateOrder(
                            o,
                            { tracking_stage: 'preparing' },
                            o.customer_id,
                            `المتجر يجهّز طلبك #${o.id.slice(-6)}.`
                          )
                        }
                        className="btn-ghost !min-h-[38px] text-xs"
                      >
                        بدء التجهيز
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    );
  }

  // ---------------- COMPANY / ADMIN DASHBOARDS ----------------
  const pendingAccounts = allProfiles.filter((p) => p.status === 'pending');

  return (
    <div className="space-y-6">
      <div className="glass-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[var(--dsae-accent)]">
              {ROLE_LABELS[user.role]}
            </p>
            <h1 className="mt-0.5 text-2xl font-black text-[var(--dsae-text)]">
              لوحة التحكم والمتابعة
            </h1>
          </div>
          {user.role === 'company' && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={100}
                value={myRate}
                onChange={(e) => setMyRate(e.target.value)}
                className="glass-input !w-28 tabular-nums"
              />
              <button type="button" onClick={() => void handleSaveRate()} className="btn-accent text-xs">
                حفظ سعر الشركة
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4">
            <p className="text-xs text-[var(--dsae-muted)]">الحسابات</p>
            <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-accent)]">
              {allProfiles.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4">
            <p className="text-xs text-[var(--dsae-muted)]">بانتظار الموافقة</p>
            <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-text)]">
              {pendingAccounts.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4">
            <p className="text-xs text-[var(--dsae-muted)]">إجمالي الطلبات</p>
            <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-text)]">
              {orders.length}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4">
            <p className="text-xs text-[var(--dsae-muted)]">طلبات مكتملة</p>
            <p className="mt-1 tabular-nums text-2xl font-black text-emerald-400">
              {orders.filter((o) => o.status === 'done').length}
            </p>
          </div>
        </div>
      </div>

      {['founder', 'deputy', 'controller'].includes(user.role) && (
        <>
          {onChangeFeatures && (
            <AdminFeaturesSection
              adminUser={user}
              features={features}
              onChangeFeatures={onChangeFeatures}
              onToast={onToast}
            />
          )}

          <AdminSubscriptionsSection
            adminUser={user}
            allProfiles={allProfiles}
            onRefreshProfiles={async () => {
              const { data } = await supabase
                .from('profiles')
                .select('*')
                .order('created_at', { ascending: false });
              setAllProfiles((data as UserProfile[]) ?? []);
              await onRefreshData();
            }}
            onToast={onToast}
          />

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--dsae-text)]">
              <Users className="h-5 w-5 text-[var(--dsae-accent)]" />
              مراجعة الحسابات الجديدة ({pendingAccounts.length})
            </h2>
            {pendingAccounts.length === 0 ? (
              <div className="glass-card p-8 text-center text-xs text-[var(--dsae-muted)]">
                لا توجد حسابات بانتظار المراجعة حالياً.
              </div>
            ) : (
              pendingAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="glass-card flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                >
                  <div className="text-xs space-y-0.5">
                    <p className="text-sm font-bold text-[var(--dsae-text)]">
                      {acc.full_name} · <span className="text-[var(--dsae-accent)]">{ROLE_LABELS[acc.role]}</span>
                    </p>
                    <p className="text-[var(--dsae-muted)]">
                      {acc.wilaya} {acc.commune} · {acc.phone}
                    </p>
                    {(acc.shop_name || acc.company_name || acc.vehicle) && (
                      <p className="text-[var(--dsae-text)]">
                        {acc.shop_name || acc.company_name || acc.vehicle}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleSetUserStatus(acc.id, 'approved')}
                      className="btn-accent !min-h-[38px] text-xs"
                    >
                      اعتماد
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSetUserStatus(acc.id, 'rejected')}
                      className="btn-ghost !min-h-[38px] text-xs text-rose-300"
                    >
                      رفض
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </div>
  );
};
