import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CalendarClock,
  CreditCard,
  Headphones,
  Search,
  ShieldAlert,
  Star,
  Ticket,
  Upload,
  Wallet,
} from 'lucide-react';
import { supabase, uploadIdentityDocument } from '../../lib/supabase';
import type { DeliveryOrder, SupportTicket, UserProfile } from '../../types';
import { SubscriptionsPanel } from '../subscriptions/SubscriptionsPanel';
import { GoogleCalendarPanel } from '../calendar/GoogleCalendarPanel';

interface ServicesViewProps {
  user: UserProfile | null;
  orders: DeliveryOrder[];
  initialTab?: 'subscriptions' | 'support' | 'calendar';
  initialFocus?: 'plans' | 'monthly_fee';
  onProfileUpdated: (profile: UserProfile) => void;
  onGoAuth: () => void;
  onToast: (msg: string) => void;
}

type ServiceTab =
  | 'subscriptions'
  | 'calendar'
  | 'support'
  | 'wallet'
  | 'ratings'
  | 'verify'
  | 'coupons'
  | 'analytics'
  | 'fraud'
  | 'search'
  | 'scheduled';

const TABS: Array<{
  id: ServiceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'subscriptions', label: 'الاشتراكات', icon: CreditCard },
  { id: 'calendar', label: 'تقويم Google', icon: Calendar },
  { id: 'support', label: 'الدعم', icon: Headphones },
  { id: 'wallet', label: 'المحفظة', icon: Wallet },
  { id: 'ratings', label: 'التقييمات', icon: Star },
  { id: 'verify', label: 'توثيق الهوية', icon: Upload },
  { id: 'coupons', label: 'الكوبونات', icon: Ticket },
  { id: 'analytics', label: 'الإحصائيات', icon: BarChart3 },
  { id: 'fraud', label: 'الإبلاغ عن احتيال', icon: ShieldAlert },
  { id: 'search', label: 'البحث الذكي', icon: Search },
  { id: 'scheduled', label: 'المجدولة', icon: CalendarClock },
];

export const ServicesView: React.FC<ServicesViewProps> = ({
  user,
  orders,
  initialTab = 'subscriptions',
  initialFocus = 'plans',
  onProfileUpdated,
  onGoAuth,
  onToast,
}) => {
  const [tab, setTab] = useState<ServiceTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketBody, setTicketBody] = useState('');

  const [walletBalance, setWalletBalance] = useState(0);
  const [topupAmount, setTopupAmount] = useState('');
  const [topupNote, setTopupNote] = useState('');

  const [ratingVals, setRatingVals] = useState<Record<string, number>>({});
  const [ratingNotes, setRatingNotes] = useState<Record<string, string>>({});

  const [verifyType, setVerifyType] = useState('national_id');
  const [verifyFile, setVerifyFile] = useState<File | null>(null);

  const [fraudCat, setFraudCat] = useState('scam');
  const [fraudTarget, setFraudTarget] = useState('');
  const [fraudDetails, setFraudDetails] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [coupons, setCoupons] = useState<Array<{ code: string; description: string; discount_type: string; discount_value: number }>>([]);

  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ id: string; title: string; subtitle: string }>>([]);

  const loadTabData = useCallback(async () => {
    if (!user) return;
    if (tab === 'support') {
      const { data } = await supabase
        .from('support_tickets')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      setTickets((data as SupportTicket[]) ?? []);
    } else if (tab === 'wallet') {
      const { data } = await supabase
        .from('wallet_accounts')
        .select('balance')
        .eq('user_id', user.id)
        .maybeSingle();
      setWalletBalance(Number(data?.balance ?? 0));
    } else if (tab === 'coupons') {
      const { data } = await supabase
        .from('delevi_coupons')
        .select('code, description, discount_type, discount_value')
        .eq('active', true);
      setCoupons(data ?? []);
    }
  }, [user, tab]);

  useEffect(() => {
    void loadTabData();
  }, [loadTabData]);

  if (!user) {
    return (
      <div className="space-y-5">
        <div className="glass-card p-6">
          <h1 className="text-2xl font-black text-[var(--dsae-text)]">
            الاشتراكات ومركز الخدمات
          </h1>
          <p className="mt-1 text-xs text-[var(--dsae-muted)]">
            اختر باقتك عبر البطاقة الذهبية (Edahabia) أو اربط Google Calendar لجدولة مواعيدك مباشرة.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('subscriptions')}
              className={
                tab === 'calendar'
                  ? 'btn-ghost !min-h-[40px] text-xs'
                  : 'btn-accent !min-h-[40px] text-xs'
              }
            >
              <CreditCard className="h-3.5 w-3.5" />
              الاشتراكات
            </button>
            <button
              type="button"
              onClick={() => setTab('calendar')}
              className={
                tab === 'calendar'
                  ? 'btn-accent !min-h-[40px] text-xs'
                  : 'btn-ghost !min-h-[40px] text-xs'
              }
            >
              <Calendar className="h-3.5 w-3.5" />
              تقويم Google
            </button>
            <button type="button" onClick={onGoAuth} className="btn-ghost !min-h-[40px] text-xs">
              تسجيل الدخول / إنشاء حساب
            </button>
          </div>
        </div>

        <div className="glass-card p-6">
          {tab === 'calendar' ? (
            <GoogleCalendarPanel orders={orders} onToast={onToast} />
          ) : (
            <SubscriptionsPanel
              user={null}
              initialFocus={initialFocus}
              onProfileUpdated={onProfileUpdated}
              onGoAuth={onGoAuth}
              onToast={onToast}
            />
          )}
        </div>
      </div>
    );
  }

  const handleCreateTicket = async () => {
    if (ticketSubject.trim().length < 4 || ticketBody.trim().length < 8) {
      onToast('أدخل عنواناً ووصفاً كافياً للمشكلة.');
      return;
    }
    const { error } = await supabase.from('support_tickets').insert({
      user_id: user.id,
      subject: ticketSubject.trim(),
      body: ticketBody.trim(),
    });
    if (error) {
      onToast(error.message);
      return;
    }
    setTicketSubject('');
    setTicketBody('');
    onToast('تم إرسال تذكرة الدعم الفني.');
    void loadTabData();
  };

  const handleTopupRequest = async () => {
    const amount = Math.round(Number(topupAmount));
    if (!Number.isFinite(amount) || amount < 100) {
      onToast('الحد الأدنى لطلب الشحن هو 100 د.ج.');
      return;
    }
    const { error } = await supabase.from('wallet_topup_requests').insert({
      user_id: user.id,
      amount,
      note: topupNote.trim(),
    });
    if (error) onToast(error.message);
    else {
      setTopupAmount('');
      setTopupNote('');
      onToast('تم إرسال طلب شحن المحفظة لمراجعة الإدارة.');
    }
  };

  const handleVerifyUpload = async () => {
    if (!verifyFile) {
      onToast('اختر صورة أو ملف PDF.');
      return;
    }
    const up = await uploadIdentityDocument(user.id, verifyFile, verifyType);
    if (up.error || !up.path) {
      onToast(up.error || 'تعذر رفع الملف.');
      return;
    }
    const { error } = await supabase.from('identity_verification_requests').insert({
      user_id: user.id,
      document_type: verifyType,
      document_path: up.path,
    });
    if (error) onToast(error.message);
    else {
      setVerifyFile(null);
      onToast('تم رفع وثيقة الهوية بنجاح إلى Supabase Storage.');
    }
  };

  const handleSendRating = async (orderId: string) => {
    const rating = ratingVals[orderId] ?? 5;
    const { error } = await supabase.from('delivery_ratings').insert({
      order_id: orderId,
      rater_id: user.id,
      rating,
      comment: ratingNotes[orderId] || null,
    });
    if (error) onToast(error.message);
    else onToast('شكراً لتقييمك!');
  };

  const handleSubmitFraud = async () => {
    if (fraudDetails.trim().length < 10) {
      onToast('أضف تفاصيل أكثر للبلاغ.');
      return;
    }
    const { error } = await supabase.from('fraud_reports').insert({
      reporter_id: user.id,
      category: fraudCat,
      target_ref: fraudTarget.trim() || null,
      details: fraudDetails.trim(),
    });
    if (error) onToast(error.message);
    else {
      setFraudTarget('');
      setFraudDetails('');
      onToast('تم إرسال البلاغ بسرية تامة.');
    }
  };

  const handleSmartSearch = async () => {
    const q = searchQ.trim();
    if (q.length < 2) return;
    const [{ data: shops }, { data: prods }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, shop_name, full_name, wilaya')
        .or(`shop_name.ilike.%${q}%,full_name.ilike.%${q}%,wilaya.ilike.%${q}%`)
        .limit(10),
      supabase
        .from('shop_products')
        .select('id, name, price')
        .ilike('name', `%${q}%`)
        .limit(10),
    ]);
    const list: Array<{ id: string; title: string; subtitle: string }> = [];
    (shops ?? []).forEach((s) =>
      list.push({ id: `s-${s.id}`, title: s.shop_name || s.full_name, subtitle: s.wilaya })
    );
    (prods ?? []).forEach((p) =>
      list.push({ id: `p-${p.id}`, title: p.name, subtitle: `${p.price} د.ج` })
    );
    setSearchResults(list);
  };

  const completedOrders = orders.filter((o) => o.status === 'done');
  const scheduledOrders = orders.filter((o) => Boolean(o.scheduled_at));

  return (
    <div className="space-y-5">
      <div className="glass-card p-6">
        <h1 className="text-2xl font-black text-[var(--dsae-text)]">
          مركز الخدمات
        </h1>
        <p className="mt-1 text-xs text-[var(--dsae-muted)]">
          الدعم الفني، المحفظة، التقييمات، توثيق الهوية، الإحصائيات، والأمان
        </p>

        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition whitespace-nowrap ${
                  active
                    ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent)] text-[var(--dsae-accent-ink)]'
                    : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/40 text-[var(--dsae-muted)] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="glass-card p-6">
        {tab === 'subscriptions' && (
          <SubscriptionsPanel
            user={user}
            initialFocus={initialFocus}
            onProfileUpdated={onProfileUpdated}
            onToast={onToast}
          />
        )}

        {tab === 'calendar' && (
          <GoogleCalendarPanel orders={orders} onToast={onToast} />
        )}

        {tab === 'support' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">فتح تذكرة دعم فني</h2>
            <input
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder="عنوان المشكلة"
              className="glass-input"
            />
            <textarea
              rows={3}
              value={ticketBody}
              onChange={(e) => setTicketBody(e.target.value)}
              placeholder="اشرح مشكلتك وسيتواصل معك فريق الدعم…"
              className="glass-input"
            />
            <button type="button" onClick={() => void handleCreateTicket()} className="btn-accent text-xs">
              إرسال التذكرة
            </button>

            <div className="space-y-2 pt-3 border-t border-[var(--dsae-line)]">
              <h3 className="text-xs font-bold text-[var(--dsae-muted)]">تذاكرك السابقة</h3>
              {tickets.length === 0 ? (
                <p className="text-xs text-[var(--dsae-muted)]">لا توجد تذاكر حالياً.</p>
              ) : (
                tickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--dsae-text)]">{t.subject}</span>
                      <span className="text-[var(--dsae-accent)]">{t.status}</span>
                    </div>
                    <p className="mt-1 text-[var(--dsae-muted)]">{t.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'wallet' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] p-5">
              <p className="text-xs text-[var(--dsae-muted)]">رصيد المحفظة الحالي</p>
              <p className="mt-1 tabular-nums text-3xl font-black text-[var(--dsae-accent)]">
                {walletBalance.toLocaleString('ar-DZ')} د.ج
              </p>
            </div>
            <h3 className="text-sm font-bold">طلب شحن المحفظة</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="number"
                min={100}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="المبلغ (د.ج)"
                className="glass-input tabular-nums"
              />
              <input
                value={topupNote}
                onChange={(e) => setTopupNote(e.target.value)}
                placeholder="مرجع التحويل (CCP / BaridiMob)"
                className="glass-input"
              />
            </div>
            <button type="button" onClick={() => void handleTopupRequest()} className="btn-accent text-xs">
              إرسال طلب الشحن
            </button>
          </div>
        )}

        {tab === 'ratings' && (
          <div className="space-y-3">
            <h2 className="text-base font-bold">تقييم الطلبات المكتملة</h2>
            {completedOrders.length === 0 ? (
              <p className="text-xs text-[var(--dsae-muted)]">ستظهر طلباتك المكتملة هنا لتقييمها.</p>
            ) : (
              completedOrders.map((o) => (
                <div key={o.id} className="space-y-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-4 text-xs">
                  <p className="font-bold">طلب #{o.id.slice(-6)}</p>
                  <select
                    value={ratingVals[o.id] ?? 5}
                    onChange={(e) => setRatingVals((p) => ({ ...p, [o.id]: Number(e.target.value) }))}
                    className="glass-input"
                  >
                    <option value={5}>5 نجوم — ممتاز</option>
                    <option value={4}>4 نجوم — جيد جداً</option>
                    <option value={3}>3 نجوم — جيد</option>
                    <option value={2}>2 نجوم — مقبول</option>
                    <option value={1}>1 نجمة — سيئ</option>
                  </select>
                  <input
                    value={ratingNotes[o.id] ?? ''}
                    onChange={(e) => setRatingNotes((p) => ({ ...p, [o.id]: e.target.value }))}
                    placeholder="تعليق اختياري…"
                    className="glass-input"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSendRating(o.id)}
                    className="btn-accent !min-h-[38px] text-xs"
                  >
                    إرسال التقييم
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'verify' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">توثيق الهوية والوثائق</h2>
            <p className="text-xs text-[var(--dsae-muted)]">
              تُحفظ الوثائق في حاوية خاصة ومحمية عبر Supabase Storage ولا يمكن للعامة الوصول إليها.
            </p>
            <select
              value={verifyType}
              onChange={(e) => setVerifyType(e.target.value)}
              className="glass-input"
            >
              <option value="national_id">بطاقة التعريف الوطنية</option>
              <option value="driving_license">رخصة السياقة</option>
              <option value="business_register">السجل التجاري</option>
            </select>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setVerifyFile(e.target.files?.[0] ?? null)}
              className="glass-input text-xs"
            />
            <button type="button" onClick={() => void handleVerifyUpload()} className="btn-accent text-xs">
              <Upload className="h-4 w-4" />
              رفع الوثيقة للمراجعة
            </button>
          </div>
        )}

        {tab === 'coupons' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">الكوبونات والعروض</h2>
            <div className="flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="أدخل رمز الكوبون…"
                className="glass-input"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => {
                  const found = coupons.find((c) => c.code === couponInput.trim());
                  onToast(found ? `الكوبون صالح: خصم ${found.discount_value}${found.discount_type === 'percent' ? '%' : ' د.ج'}` : 'رمز الكوبون غير نشط حالياً.');
                }}
                className="btn-accent shrink-0 text-xs"
              >
                تحقق
              </button>
            </div>
            {coupons.map((c) => (
              <div key={c.code} className="rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-3.5 text-xs">
                <span className="font-black text-[var(--dsae-accent)]">{c.code}</span>
                <p className="mt-1 text-[var(--dsae-muted)]">{c.description}</p>
              </div>
            ))}
          </div>
        )}

        {tab === 'analytics' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4">
              <p className="text-xs text-[var(--dsae-muted)]">إجمالي طلباتك</p>
              <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-accent)]">{orders.length}</p>
            </div>
            <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4">
              <p className="text-xs text-[var(--dsae-muted)]">مكتملة</p>
              <p className="mt-1 tabular-nums text-2xl font-black text-emerald-400">{completedOrders.length}</p>
            </div>
            <div className="rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-4">
              <p className="text-xs text-[var(--dsae-muted)]">نشطة</p>
              <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-text)]">
                {orders.filter((o) => ['new', 'shop_pending', 'accepted', 'picked'].includes(o.status)).length}
              </p>
            </div>
          </div>
        )}

        {tab === 'fraud' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">الإبلاغ عن احتيال أو نشاط مشبوه</h2>
            <select value={fraudCat} onChange={(e) => setFraudCat(e.target.value)} className="glass-input">
              <option value="scam">احتيال أو طلب مشبوه</option>
              <option value="fake_account">حساب مزيف</option>
              <option value="harassment">إزعاج أو سوء معاملة</option>
              <option value="payment">طلب دفع مشبوه</option>
            </select>
            <input
              value={fraudTarget}
              onChange={(e) => setFraudTarget(e.target.value)}
              placeholder="رقم الطلب أو الحساب (اختياري)"
              className="glass-input"
            />
            <textarea
              rows={3}
              value={fraudDetails}
              onChange={(e) => setFraudDetails(e.target.value)}
              placeholder="اشرح ما حدث…"
              className="glass-input"
            />
            <button type="button" onClick={() => void handleSubmitFraud()} className="btn-accent text-xs">
              إرسال البلاغ بسرية
            </button>
          </div>
        )}

        {tab === 'search' && (
          <div className="space-y-4">
            <h2 className="text-base font-bold">البحث الذكي داخل المنصة</h2>
            <div className="flex gap-2">
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="ابحث عن متجر أو منتج أو ولاية…"
                className="glass-input"
              />
              <button type="button" onClick={() => void handleSmartSearch()} className="btn-accent shrink-0 text-xs">
                بحث
              </button>
            </div>
            <div className="space-y-2">
              {searchResults.map((r) => (
                <div key={r.id} className="rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-3 text-xs">
                  <p className="font-bold text-[var(--dsae-text)]">{r.title}</p>
                  <p className="text-[var(--dsae-muted)]">{r.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'scheduled' && (
          <div className="space-y-3">
            <h2 className="text-base font-bold">الطلبات المجدولة</h2>
            {scheduledOrders.length === 0 ? (
              <p className="text-xs text-[var(--dsae-muted)]">لا توجد طلبات مجدولة حالياً.</p>
            ) : (
              scheduledOrders.map((o) => (
                <div key={o.id} className="rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-4 text-xs">
                  <p className="font-bold">طلب #{o.id.slice(-6)}</p>
                  <p className="mt-1 tabular-nums text-[var(--dsae-accent)]">
                    الموعد: {o.scheduled_at ? new Date(o.scheduled_at).toLocaleString('ar-DZ') : ''}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
