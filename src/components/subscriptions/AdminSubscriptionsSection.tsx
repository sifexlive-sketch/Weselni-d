import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  evaluateMonthlyFeeStatus,
  MONTHLY_ACCOUNT_FEE_DZD,
  SUBSCRIPTION_PLANS,
} from '../../constants/subscriptions';
import {
  getAdminPlatformConfig,
  loadAllSubscriptionRequests,
  reviewSubscriptionRequest,
  saveAdminActivationMode,
} from '../../lib/subscriptions';
import {
  ROLE_LABELS,
  SUBSCRIPTION_STATUS_LABELS,
  type SubscriptionActivationMode,
  type SubscriptionRequest,
  type UserProfile,
} from '../../types';

interface AdminSubscriptionsSectionProps {
  adminUser: UserProfile;
  allProfiles: UserProfile[];
  onRefreshProfiles: () => Promise<void>;
  onToast: (msg: string) => void;
}

export const AdminSubscriptionsSection: React.FC<AdminSubscriptionsSectionProps> = ({
  adminUser,
  allProfiles,
  onRefreshProfiles,
  onToast,
}) => {
  const [ccpAccount, setCcpAccount] = useState('');
  const [activationMode, setActivationMode] = useState<SubscriptionActivationMode>('manual');
  const [requests, setRequests] = useState<SubscriptionRequest[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [modeBusy, setModeBusy] = useState(false);

  const loadData = useCallback(async () => {
    const [cfg, reqs] = await Promise.all([
      getAdminPlatformConfig(adminUser),
      loadAllSubscriptionRequests(adminUser),
    ]);
    if (cfg) {
      setCcpAccount(cfg.ccpAccount);
      setActivationMode(cfg.activationMode);
    }
    setRequests(reqs);
  }, [adminUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleMode = async (mode: SubscriptionActivationMode) => {
    setModeBusy(true);
    setActivationMode(mode);
    const res = await saveAdminActivationMode(adminUser, mode);
    setModeBusy(false);
    if (res.ok) {
      onToast(
        mode === 'auto'
          ? 'تم تفعيل وضع: تفعيل تلقائي عند إرسال طلب الدفع.'
          : 'تم تفعيل وضع: تفعيل يدوي بعد تأكيد وصول المال من الإدارة.'
      );
    } else {
      onToast(res.error || 'تعذر تحديث الإعداد.');
    }
  };

  const handleReview = async (req: SubscriptionRequest, approve: boolean) => {
    setBusyId(req.id);
    const target = allProfiles.find((p) => p.id === req.user_id) ?? null;
    const res = await reviewSubscriptionRequest({
      adminUser,
      request: req,
      approve,
      targetProfile: target,
    });
    setBusyId(null);
    if (res.ok) {
      onToast(
        approve
          ? 'تم تأكيد وصول المال وتفعيل الميزات للمستخدم فوراً!'
          : 'تم رفض طلب الاشتراك.'
      );
      await loadData();
      await onRefreshProfiles();
    } else {
      onToast(res.error || 'تعذر تنفيذ المراجعة.');
    }
  };

  const suspendedProfiles = allProfiles.filter((p) => evaluateMonthlyFeeStatus(p).isSuspended);
  const pendingRequests = requests.filter((r) => r.status === 'pending');

  return (
    <div className="space-y-6">
      {/* Internal CCP & Activation Mode Settings (Visible strictly to Admin/Staff) */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[var(--dsae-accent)]">
              إعدادات النظام الخاصة بالإدارة فقط
            </p>
            <h2 className="mt-0.5 flex items-center gap-2 text-lg font-black text-[var(--dsae-text)]">
              <CreditCard className="h-5 w-5 text-[var(--dsae-accent)]" />
              استقبال مدفوعات الاشتراكات (CCP / البطاقة الذهبية)
            </h2>
          </div>
          <div className="rounded-xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] px-4 py-2 text-right">
            <p className="text-[10px] text-[var(--dsae-muted)]">حساب CCP الداخلي (مخفي عن المستخدمين)</p>
            <p dir="ltr" className="tabular-nums text-base font-black text-[var(--dsae-accent)]">
              {ccpAccount}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={modeBusy}
            onClick={() => void handleToggleMode('manual')}
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-right transition ${
              activationMode === 'manual'
                ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)]'
                : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 hover:border-[var(--dsae-line-strong)]'
            }`}
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--dsae-accent)]" />
            <div>
              <p className="text-xs font-bold text-[var(--dsae-text)]">
                تفعيل يدوي بعد تأكيد وصول المال من الإدارة
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--dsae-muted)]">
                الطلب يبقى «بانتظار تأكيد وصول المال» حتى تضغط تأكيد الوصول.
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={modeBusy}
            onClick={() => void handleToggleMode('auto')}
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-right transition ${
              activationMode === 'auto'
                ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)]'
                : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 hover:border-[var(--dsae-line-strong)]'
            }`}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--dsae-accent)]" />
            <div>
              <p className="text-xs font-bold text-[var(--dsae-text)]">
                تفعيل تلقائي عند إرسال طلب الدفع
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--dsae-muted)]">
                يُفعّل الاشتراك مباشرة فور إرسال المستخدم لنموذج الدفع.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Subscription Payment Review Queue */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--dsae-text)]">
          مراجعة طلبات الاشتراك والرسوم الشهرية ({pendingRequests.length} معلّق)
        </h2>

        {requests.length === 0 ? (
          <div className="glass-card p-8 text-center text-xs text-[var(--dsae-muted)]">
            لا توجد طلبات اشتراك أو دفع مسجّلة حالياً.
          </div>
        ) : (
          requests.map((r) => {
            const label =
              r.kind === 'monthly_fee'
                ? `رسوم شهرية (${MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج)`
                : SUBSCRIPTION_PLANS.find((p) => p.id === r.plan_id)?.name || 'باقة اشتراك';
            return (
              <div
                key={r.id}
                className="glass-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[var(--dsae-text)]">
                      {r.user_name}
                    </span>
                    <span className="text-[var(--dsae-accent)] font-bold">
                      {ROLE_LABELS[r.user_role] || r.user_role}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold ${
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
                  <p className="text-[var(--dsae-muted)]">
                    {label} —{' '}
                    <span className="tabular-nums font-black text-[var(--dsae-accent)]">
                      {r.amount_dzd.toLocaleString('ar-DZ')} د.ج
                    </span>{' '}
                    · الهاتف: <span dir="ltr" className="tabular-nums">{r.user_phone || '—'}</span>
                  </p>
                  <p className="text-[var(--dsae-muted)]">
                    البطاقة: <span dir="ltr" className="tabular-nums">{r.card_masked}</span> · صاحب البطاقة:{' '}
                    <span className="text-[var(--dsae-text)]">{r.cardholder_name}</span> · المرجع:{' '}
                    <span dir="ltr" className="tabular-nums">{r.reference_code}</span> · {r.transfer_date}
                  </p>
                </div>

                {r.status === 'pending' && (
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void handleReview(r, true)}
                      className="btn-accent !min-h-[38px] text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      تأكيد وصول المال وتفعيل الميزات
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void handleReview(r, false)}
                      className="btn-ghost !min-h-[38px] text-xs text-rose-300"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      رفض
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Suspended Accounts due to Unpaid Monthly Fee (2,000 DZD after 6 free months) */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--dsae-text)]">
          <AlertTriangle className="h-5 w-5 text-rose-400" />
          الحسابات المعلّقة بسبب رسوم الشهر ({suspendedProfiles.length})
        </h2>
        {suspendedProfiles.length === 0 ? (
          <div className="glass-card p-6 text-center text-xs text-[var(--dsae-muted)]">
            لا توجد حسابات معلّقة حالياً بسبب رسوم الحساب الشهرية (2,000 د.ج بعد 6 أشهر مجانية).
          </div>
        ) : (
          suspendedProfiles.map((p) => (
            <div
              key={p.id}
              className="glass-card flex flex-wrap items-center justify-between gap-2 border-rose-500/35 p-4 text-xs"
            >
              <div>
                <p className="font-bold text-[var(--dsae-text)]">
                  {p.full_name} · <span className="text-rose-300">{ROLE_LABELS[p.role]}</span>
                </p>
                <p className="text-[var(--dsae-muted)]">
                  {p.wilaya} · {p.phone} · انتهت فترة الـ 6 أشهر المجانية ولم يُدفع مبلغ 2,000 د.ج
                </p>
              </div>
              <span className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-bold text-rose-200">
                معلّق
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
};
