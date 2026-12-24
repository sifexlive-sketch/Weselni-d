import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Lock,
  X,
} from 'lucide-react';
import {
  evaluateMonthlyFeeStatus,
  FREE_TRIAL_MONTHS,
  getUnlockedFeaturesCount,
  maskEdahabiaCard,
  MONTHLY_ACCOUNT_FEE_DZD,
  PLAN_FEATURES_20,
  planIncludes,
  SUBSCRIPTION_PLANS,
} from '../../constants/subscriptions';
import {
  loadMySubscriptionRequests,
  submitEdahabiaRequest,
} from '../../lib/subscriptions';
import {
  SUBSCRIPTION_STATUS_LABELS,
  type SubscriptionPlanId,
  type SubscriptionRequest,
  type SubscriptionRequestKind,
  type UserProfile,
} from '../../types';

interface SubscriptionsPanelProps {
  user: UserProfile | null;
  initialFocus?: 'plans' | 'monthly_fee';
  onProfileUpdated: (profile: UserProfile) => void;
  onGoAuth?: () => void;
  onToast: (msg: string) => void;
}

export const SubscriptionsPanel: React.FC<SubscriptionsPanelProps> = ({
  user,
  initialFocus = 'plans',
  onProfileUpdated,
  onGoAuth,
  onToast,
}) => {
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [selectedKind, setSelectedKind] = useState<SubscriptionRequestKind | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<SubscriptionPlanId>('monthly');
  const [featureFilter, setFeatureFilter] = useState<'all' | SubscriptionPlanId>('all');
  const paymentFormRef = useRef<HTMLFormElement | null>(null);

  // Edahabia payment form state (raw card is masked before persisting — only last 4 digits stored)
  const [cardNumber, setCardNumber] = useState('');
  const [cardholderName, setCardholderName] = useState(user?.full_name || '');
  const [referenceCode, setReferenceCode] = useState('');
  const [transferDate, setTransferDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [busy, setBusy] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const feeStatus = evaluateMonthlyFeeStatus(user);

  const refreshRequests = useCallback(async () => {
    if (!user) {
      setRequests([]);
      return;
    }
    const list = await loadMySubscriptionRequests(user.id);
    setRequests(list);
  }, [user]);

  useEffect(() => {
    void refreshRequests();
  }, [refreshRequests]);

  useEffect(() => {
    if (selectedKind) {
      window.setTimeout(() => {
        paymentFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  }, [selectedKind, selectedPlanId]);

  useEffect(() => {
    if (initialFocus === 'monthly_fee' && user) {
      setSelectedKind('monthly_fee');
      setSubmittedNotice(null);
    }
  }, [initialFocus, user]);

  const openPlanForm = (planId: SubscriptionPlanId) => {
    if (!user) {
      onToast('سجّل الدخول أولاً لإكمال الدفع والاشتراك عبر البطاقة الذهبية.');
      onGoAuth?.();
      return;
    }
    setSelectedKind('subscription');
    setSelectedPlanId(planId);
    setSubmittedNotice(null);
  };

  const openMonthlyFeeForm = () => {
    if (!user) {
      onToast('سجّل الدخول أولاً لسداد رسوم الحساب الشهرية.');
      onGoAuth?.();
      return;
    }
    setSelectedKind('monthly_fee');
    setSubmittedNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKind || !user) return;

    const masked = maskEdahabiaCard(cardNumber);
    if (!masked.valid) {
      onToast('أدخل رقم بطاقة ذهبية صحيح (12 إلى 19 رقماً).');
      return;
    }
    if (!cardholderName.trim()) {
      onToast('أدخل اسم صاحب البطاقة.');
      return;
    }
    if (!referenceCode.trim() && !transferDate) {
      onToast('أدخل مرجع العملية أو تاريخ التحويل.');
      return;
    }

    setBusy(true);
    try {
      const result = await submitEdahabiaRequest({
        user,
        kind: selectedKind,
        planId: selectedKind === 'subscription' ? selectedPlanId : undefined,
        cardLast4: masked.last4,
        cardMasked: masked.masked,
        cardholderName,
        referenceCode: referenceCode.trim() || `REF-${transferDate}`,
        transferDate,
      });

      setCardNumber('');
      setReferenceCode('');
      setSelectedKind(null);

      if (result.autoActivated && result.updatedProfile) {
        onProfileUpdated(result.updatedProfile);
        const msg =
          selectedKind === 'monthly_fee'
            ? 'تم تأكيد دفع رسوم الحساب الشهرية وتفعيل حسابك مباشرة!'
            : 'تم إرسال الطلب وتفعيل باقة الاشتراك بنجاح!';
        setSubmittedNotice(msg);
        onToast(msg);
      } else {
        const msg =
          'تم إرسال طلب الاشتراك بنجاح وهو الآن «بانتظار تأكيد وصول المال» من الإدارة.';
        setSubmittedNotice(msg);
        onToast(msg);
      }

      await refreshRequests();
    } catch {
      onToast('حدث خطأ أثناء إرسال الطلب، حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const activePlan = user?.subscription_plan
    ? SUBSCRIPTION_PLANS.find((p) => p.id === user.subscription_plan)
    : null;

  return (
    <div className="space-y-5">
      {/* Guest Monthly Fee / Tax Info Card */}
      {!user && (
        <div className="rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs leading-relaxed">
              <p className="text-sm font-black text-[var(--dsae-text)]">
                الضرائب / الرسوم الشهرية للحساب
              </p>
              <p className="mt-1 text-[var(--dsae-muted)]">
                أول <strong className="text-[var(--dsae-text)]">{FREE_TRIAL_MONTHS} أشهر مجانية</strong> لكل حساب جديد، وبعدها تُطبق رسوم شهرية بقيمة{' '}
                <strong className="tabular-nums text-[var(--dsae-accent)]">
                  {MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج / شهر
                </strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={openMonthlyFeeForm}
              className="btn-accent shrink-0 text-xs"
            >
              <CreditCard className="h-4 w-4" />
              دفع الضرائب الشهرية ({MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج)
            </button>
          </div>
        </div>
      )}

      {/* Monthly Fee & Free Trial Status */}
      {!feeStatus.isExempt && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 ${
            feeStatus.isSuspended
              ? 'border-rose-500/40 bg-rose-950/35 text-rose-100'
              : feeStatus.inFreeTrial
              ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-100'
              : 'border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-text)]'
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              {feeStatus.isSuspended ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
              ) : (
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
              )}
              <div className="text-xs leading-relaxed">
                <p className="text-sm font-black">
                  {feeStatus.isSuspended
                    ? 'تنبيه: الحساب معلّق بسبب انتهاء الفترة المجانية وعدم دفع الرسوم الشهرية'
                    : feeStatus.inFreeTrial
                    ? `أنت في الفترة المجانية (أول ${FREE_TRIAL_MONTHS} أشهر مجانية)`
                    : 'رسوم الحساب الشهرية مفعّلة'}
                </p>
                <p className="mt-1 opacity-90">
                  {feeStatus.isSuspended
                    ? `قيمة رسوم/ضرائب الحساب الشهرية ${MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج شهرياً. لا يمكن إرسال أو تلقي أي طلبات حتى يتم السداد.`
                    : feeStatus.inFreeTrial
                    ? `متبقي ${feeStatus.daysLeftInTrial} يوماً على نهاية الفترة المجانية (حتى ${new Date(feeStatus.trialEndsAt).toLocaleDateString('ar-DZ')}). بعدها تُطبق رسوم الحساب الشهرية بقيمة ${MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج شهرياً.`
                    : `حسابك مدفوع حتى ${new Date(feeStatus.feePaidUntil!).toLocaleDateString('ar-DZ')} (${MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج / شهر).`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openMonthlyFeeForm}
              className="btn-accent shrink-0 text-xs"
            >
              <CreditCard className="h-4 w-4" />
              دفع رسوم الشهر ({MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج)
            </button>
          </div>
        </div>
      )}

      {submittedNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs font-bold text-emerald-200"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{submittedNotice}</span>
        </div>
      )}

      {/* Active Subscription Banner */}
      {user?.subscription_active && activePlan && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--dsae-accent)]/40 bg-[var(--dsae-accent-soft)] p-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--dsae-accent)]">
            <Crown className="h-4 w-4" />
            اشتراكك الحالي مفعّل: {activePlan.name}
          </div>
          {user.subscription_expires_at && (
            <span className="tabular-nums text-[var(--dsae-muted)]">
              ينتهي في: {new Date(user.subscription_expires_at).toLocaleDateString('ar-DZ')}
            </span>
          )}
        </div>
      )}

      {/* 3 Subscription Plans */}
      <div>
        <h2 className="text-base font-black text-[var(--dsae-text)]">
          باقات الاشتراك عبر البطاقة الذهبية (Edahabia)
        </h2>
        <p className="mt-1 text-xs text-[var(--dsae-muted)]">
          اختر الباقة المناسبة لك وأرسل بيانات التحويل عبر البطاقة الذهبية لتفعيل الميزات.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {SUBSCRIPTION_PLANS.map((plan) => {
            const isActive = selectedKind === 'subscription' && selectedPlanId === plan.id;
            const isCurrentUserPlan = user?.subscription_active && user.subscription_plan === plan.id;
            const unlockedCount = getUnlockedFeaturesCount(plan.id);
            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between rounded-2xl border p-5 transition ${
                  plan.badge === 'الأكثر طلباً' || isActive || isCurrentUserPlan
                    ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)]/55'
                    : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-black text-[var(--dsae-text)]">
                      {plan.name}
                    </h3>
                    {isCurrentUserPlan ? (
                      <span className="rounded-lg bg-emerald-500/20 px-2 py-0.5 text-[10px] font-black text-emerald-300 border border-emerald-500/35">
                        باقتك الحالية
                      </span>
                    ) : plan.badge ? (
                      <span className="rounded-lg bg-[var(--dsae-accent)] px-2 py-0.5 text-[10px] font-black text-[var(--dsae-accent-ink)]">
                        {plan.badge}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-baseline justify-between gap-2">
                    <p className="tabular-nums text-2xl font-black text-[var(--dsae-accent)]">
                      {plan.priceDzd.toLocaleString('ar-DZ')} د.ج
                    </p>
                    <span className="tabular-nums text-[11px] font-bold text-[var(--dsae-muted)]">
                      {unlockedCount} / 20 ميزة
                    </span>
                  </div>
                  <ul className="mt-4 space-y-2 text-xs text-[var(--dsae-muted)]">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--dsae-accent)]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => openPlanForm(plan.id)}
                  className="btn-accent mt-5 w-full text-xs"
                >
                  {isCurrentUserPlan ? 'تجديد الباقة' : 'اشتراك'}
                </button>
              </div>
            );
          })}
        </div>

        {/* 20-Feature Comparison Matrix */}
        <div className="mt-6 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-black text-[var(--dsae-text)]">
                مقارنة الـ 20 ميزة عبر الباقات الثلاث
              </h3>
              <p className="mt-0.5 text-[11px] text-[var(--dsae-muted)]">
                كل ميزة مخصّصة تلقائياً حسب باقتك (الشهرية: 7 · الثلاثية: 14 · السنوية VIP: 20).
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: 'الكل (20)' },
                  { id: 'monthly', label: 'الشهرية (7)' },
                  { id: 'quarterly', label: 'الثلاثية (14)' },
                  { id: 'yearly', label: 'السنوية (20)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFeatureFilter(tab.id)}
                  className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                    featureFilter === tab.id
                      ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]'
                      : 'border-[var(--dsae-line)] text-[var(--dsae-muted)] hover:text-[var(--dsae-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] text-right text-xs">
              <thead>
                <tr className="border-b border-[var(--dsae-line)] text-[11px] text-[var(--dsae-muted)]">
                  <th className="py-2.5 pl-3 font-bold">#</th>
                  <th className="py-2.5 pl-3 font-bold">الميزة</th>
                  <th className="py-2.5 px-2 text-center font-bold">الشهرية</th>
                  <th className="py-2.5 px-2 text-center font-bold text-[var(--dsae-accent)]">
                    الثلاثية
                  </th>
                  <th className="py-2.5 px-2 text-center font-bold text-emerald-300">
                    السنوية VIP
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--dsae-line)]/70">
                {PLAN_FEATURES_20.filter((feat) =>
                  featureFilter === 'all' ? true : planIncludes(featureFilter, feat.minPlan)
                ).map((feat) => {
                  const hasMonthly = planIncludes('monthly', feat.minPlan);
                  const hasQuarterly = planIncludes('quarterly', feat.minPlan);
                  const hasYearly = planIncludes('yearly', feat.minPlan);
                  return (
                    <tr key={feat.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pl-3 tabular-nums font-bold text-[var(--dsae-muted)]">
                        {feat.id}
                      </td>
                      <td className="py-2.5 pl-3">
                        <p className="font-bold text-[var(--dsae-text)]">{feat.title}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--dsae-muted)]">
                          {feat.description}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {hasMonthly ? (
                          <Check className="mx-auto h-4 w-4 text-[var(--dsae-accent)]" />
                        ) : (
                          <Lock className="mx-auto h-3.5 w-3.5 text-[var(--dsae-muted)]/45" />
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {hasQuarterly ? (
                          <Check className="mx-auto h-4 w-4 text-[var(--dsae-accent)]" />
                        ) : (
                          <Lock className="mx-auto h-3.5 w-3.5 text-[var(--dsae-muted)]/45" />
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {hasYearly ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-400" />
                        ) : (
                          <Lock className="mx-auto h-3.5 w-3.5 text-[var(--dsae-muted)]/45" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edahabia Payment Form (CCP account intentionally hidden from user UI) */}
      {selectedKind && (
        <form
          ref={paymentFormRef}
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-panel)]/90 p-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--dsae-line)] pb-3">
            <div>
              <h3 className="text-sm font-black text-[var(--dsae-text)]">
                {selectedKind === 'monthly_fee'
                  ? `دفع رسوم الحساب الشهرية — ${MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج`
                  : `تأكيد الدفع عبر البطاقة الذهبية — ${
                      SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId)?.name
                    }`}
              </h3>
              <p className="mt-0.5 text-[11px] text-[var(--dsae-muted)]">
                {selectedKind === 'monthly_fee'
                  ? 'رسوم شهرية بعد انتهاء أول 6 أشهر مجانية.'
                  : `المبلغ المطلوب: ${SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId)?.priceDzd.toLocaleString('ar-DZ')} د.ج`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedKind(null)}
              aria-label="إغلاق"
              className="rounded-lg p-1.5 text-[var(--dsae-muted)] hover:bg-white/5 hover:text-[var(--dsae-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                رقم البطاقة الذهبية *
              </label>
              <input
                required
                inputMode="numeric"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="6280 0000 0000 0000"
                className="glass-input tabular-nums"
                dir="ltr"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                اسم صاحب البطاقة *
              </label>
              <input
                required
                value={cardholderName}
                onChange={(e) => setCardholderName(e.target.value)}
                placeholder="الاسم كما يظهر على البطاقة"
                className="glass-input"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                مرجع العملية / التحويل *
              </label>
              <input
                required
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="مثال: REF-20261223-..."
                className="glass-input tabular-nums"
                dir="ltr"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                تاريخ التحويل *
              </label>
              <input
                required
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="glass-input tabular-nums"
                dir="ltr"
              />
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-[var(--dsae-muted)]">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--dsae-accent)]" />
            لحماية بياناتك، يتم حفظ آخر 4 أرقام فقط من البطاقة الذهبية مع مرجع العملية.
          </p>

          <button type="submit" disabled={busy} className="btn-accent w-full sm:w-auto">
            {busy ? 'جاري الإرسال…' : 'إرسال'}
          </button>
        </form>
      )}

      {/* User's Subscription Requests History */}
      {user && (
        <div className="space-y-2.5 border-t border-[var(--dsae-line)] pt-4">
        <h3 className="text-xs font-bold text-[var(--dsae-muted)]">
          سجل طلبات الاشتراك والدفع ({requests.length})
        </h3>
        {requests.length === 0 ? (
          <p className="text-xs text-[var(--dsae-muted)]">لم ترسل أي طلب اشتراك بعد.</p>
        ) : (
          requests.map((r) => {
            const planLabel =
              r.kind === 'monthly_fee'
                ? 'رسوم الحساب الشهرية'
                : SUBSCRIPTION_PLANS.find((p) => p.id === r.plan_id)?.name || 'باقة اشتراك';
            return (
              <div
                key={r.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-3.5 text-xs sm:flex-row sm:items-center"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-[var(--dsae-text)]">
                    {planLabel} —{' '}
                    <span className="tabular-nums text-[var(--dsae-accent)]">
                      {r.amount_dzd.toLocaleString('ar-DZ')} د.ج
                    </span>
                  </p>
                  <p className="text-[var(--dsae-muted)]">
                    بطاقة: <span dir="ltr" className="tabular-nums">{r.card_masked}</span> · مرجع:{' '}
                    <span dir="ltr" className="tabular-nums">{r.reference_code}</span> ·{' '}
                    {r.transfer_date}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    r.status === 'approved'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : r.status === 'rejected'
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  {SUBSCRIPTION_STATUS_LABELS[r.status]}
                </span>
              </div>
            );
          })
        )}
        </div>
      )}
    </div>
  );
};
