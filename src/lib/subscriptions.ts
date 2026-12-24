import { supabase, pushNotification } from './supabase';
import {
  isStaffRole,
  MONTHLY_ACCOUNT_FEE_DZD,
  SUBSCRIPTION_PLANS,
} from '../constants/subscriptions';
import type {
  SubscriptionActivationMode,
  SubscriptionPlanId,
  SubscriptionRequest,
  SubscriptionRequestKind,
  UserProfile,
} from '../types';

// Internal system settings (CCP number is strictly for admin/staff verification and never exposed in user-facing UI)
const DEFAULT_INTERNAL_CCP = '0045527242';
const SETTINGS_KEY = 'dsae_subscription_settings';
const REQUESTS_KEY = 'dsae_subscription_requests';

function readLocalMode(): SubscriptionActivationMode {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return 'manual';
    const parsed = JSON.parse(raw) as { activation_mode?: string };
    return parsed.activation_mode === 'auto' ? 'auto' : 'manual';
  } catch {
    return 'manual';
  }
}

function writeLocalMode(mode: SubscriptionActivationMode): void {
  try {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ activation_mode: mode })
    );
  } catch {
    // Ignore storage errors
  }
}

function readLocalRequests(): SubscriptionRequest[] {
  try {
    const raw = window.localStorage.getItem(REQUESTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SubscriptionRequest[]) : [];
  } catch {
    return [];
  }
}

function writeLocalRequests(items: SubscriptionRequest[]): void {
  try {
    window.localStorage.setItem(REQUESTS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

function calcSubscriptionExpiry(planId: SubscriptionPlanId): string {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === planId) ?? SUBSCRIPTION_PLANS[0];
  const d = new Date();
  d.setDate(d.getDate() + plan.durationDays);
  return d.toISOString();
}

function calcNextMonthExpiry(currentIso?: string | null): string {
  const now = Date.now();
  const baseMs = currentIso ? Math.max(now, new Date(currentIso).getTime()) : now;
  const d = new Date(baseMs);
  d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

export async function getActivationMode(): Promise<SubscriptionActivationMode> {
  try {
    const { data, error } = await supabase.rpc('get_activation_mode');
    if (!error && typeof data === 'string') {
      const mode: SubscriptionActivationMode = data === 'auto' ? 'auto' : 'manual';
      writeLocalMode(mode);
      return mode;
    }
  } catch {
    // Fall back to local mode
  }
  return readLocalMode();
}

export async function getAdminPlatformConfig(
  user: UserProfile
): Promise<{ ccpAccount: string; activationMode: SubscriptionActivationMode } | null> {
  if (!isStaffRole(user.role)) return null;
  try {
    const { data, error } = await supabase
      .from('platform_settings')
      .select('ccp_account, activation_mode')
      .eq('id', 'main')
      .maybeSingle();
    if (!error && data) {
      const mode: SubscriptionActivationMode =
        data.activation_mode === 'auto' ? 'auto' : 'manual';
      writeLocalMode(mode);
      return {
        ccpAccount: data.ccp_account || DEFAULT_INTERNAL_CCP,
        activationMode: mode,
      };
    }
  } catch {
    // Fall back to internal defaults
  }
  return {
    ccpAccount: DEFAULT_INTERNAL_CCP,
    activationMode: readLocalMode(),
  };
}

export async function saveAdminActivationMode(
  user: UserProfile,
  mode: SubscriptionActivationMode
): Promise<{ ok: boolean; error?: string }> {
  if (!isStaffRole(user.role)) {
    return { ok: false, error: 'غير مصرح.' };
  }
  writeLocalMode(mode);
  try {
    const { error } = await supabase
      .from('platform_settings')
      .upsert(
        {
          id: 'main',
          ccp_account: DEFAULT_INTERNAL_CCP,
          activation_mode: mode,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    if (error) {
      return { ok: true }; // Persisted locally until schema.sql is applied
    }
  } catch {
    return { ok: true };
  }
  return { ok: true };
}

export async function loadMySubscriptionRequests(
  userId: string
): Promise<SubscriptionRequest[]> {
  if (!userId.startsWith('local_')) {
    try {
      const { data, error } = await supabase
        .from('edahabia_subscriptions')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(30);
      if (!error && data) {
        return data as SubscriptionRequest[];
      }
    } catch {
      // Fallback below
    }
  }
  return readLocalRequests().filter((r) => r.user_id === userId);
}

export async function loadAllSubscriptionRequests(
  adminUser: UserProfile
): Promise<SubscriptionRequest[]> {
  if (!isStaffRole(adminUser.role)) return [];
  try {
    const { data, error } = await supabase
      .from('edahabia_subscriptions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    if (!error && data) {
      const serverIds = new Set(data.map((r) => String(r.id)));
      const localOnly = readLocalRequests().filter((r) => !serverIds.has(r.id));
      return [...(data as SubscriptionRequest[]), ...localOnly];
    }
  } catch {
    // Fallback below
  }
  return readLocalRequests();
}

export async function submitEdahabiaRequest(params: {
  user: UserProfile;
  kind: SubscriptionRequestKind;
  planId?: SubscriptionPlanId;
  cardLast4: string;
  cardMasked: string;
  cardholderName: string;
  referenceCode: string;
  transferDate: string;
}): Promise<{
  request: SubscriptionRequest;
  autoActivated: boolean;
  updatedProfile?: UserProfile;
  savedLocally: boolean;
}> {
  const { user, kind, planId, cardLast4, cardMasked, cardholderName, referenceCode, transferDate } = params;
  const mode = await getActivationMode();
  const autoActivated = mode === 'auto';

  const plan =
    kind === 'subscription'
      ? SUBSCRIPTION_PLANS.find((p) => p.id === planId) ?? SUBSCRIPTION_PLANS[0]
      : null;

  const amountDzd = kind === 'monthly_fee' ? MONTHLY_ACCOUNT_FEE_DZD : plan!.priceDzd;
  const nowIso = new Date().toISOString();

  const request: SubscriptionRequest = {
    id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    user_id: user.id,
    user_name: user.full_name || user.email,
    user_role: user.role,
    user_phone: user.phone || '',
    kind,
    plan_id: kind === 'subscription' ? plan!.id : null,
    amount_dzd: amountDzd,
    card_last4: cardLast4,
    card_masked: cardMasked,
    cardholder_name: cardholderName.trim(),
    reference_code: referenceCode.trim(),
    transfer_date: transferDate,
    status: autoActivated ? 'approved' : 'pending',
    activation_mode: mode,
    created_at: nowIso,
    reviewed_at: autoActivated ? nowIso : null,
    reviewed_by: autoActivated ? 'auto_system' : null,
  };

  let savedLocally = false;
  if (user.id.startsWith('local_')) {
    savedLocally = true;
  } else {
    try {
      const { error } = await supabase
        .from('edahabia_subscriptions')
        .insert(request);
      if (error) savedLocally = true;
    } catch {
      savedLocally = true;
    }
  }

  // Always keep a copy in localStorage when server tables aren't ready yet
  if (savedLocally) {
    const existing = readLocalRequests();
    writeLocalRequests([request, ...existing]);
  }

  let updatedProfile: UserProfile | undefined;
  if (autoActivated) {
    const profilePatch: Partial<UserProfile> =
      kind === 'monthly_fee'
        ? {
            monthly_fee_paid_until: calcNextMonthExpiry(user.monthly_fee_paid_until),
            account_suspended: false,
          }
        : {
            subscription_plan: plan!.id,
            subscription_active: true,
            subscription_expires_at: calcSubscriptionExpiry(plan!.id),
            monthly_fee_paid_until: calcNextMonthExpiry(user.monthly_fee_paid_until),
            account_suspended: false,
          };

    updatedProfile = { ...user, ...profilePatch };
    if (!user.id.startsWith('local_')) {
      try {
        await supabase.from('profiles').update(profilePatch).eq('id', user.id);
      } catch {
        // Non-blocking fallback
      }
    } else {
      try {
        window.localStorage.setItem(
          `dsae_profile_fallback_${user.id}`,
          JSON.stringify(updatedProfile)
        );
        window.localStorage.setItem(
          'dsae_active_local_profile',
          JSON.stringify(updatedProfile)
        );
      } catch {
        // Ignore storage errors
      }
    }
  }

  await pushNotification({
    user_id: user.id,
    title: autoActivated
      ? kind === 'monthly_fee'
        ? 'تم تفعيل رسوم الحساب الشهرية'
        : 'تم تفعيل اشتراكك بنجاح'
      : 'تم استلام طلب الاشتراك',
    body: autoActivated
      ? `تم تفعيل الميزات تلقائياً بمبلغ ${amountDzd.toLocaleString('ar-DZ')} د.ج.`
      : `طلبك بقيمة ${amountDzd.toLocaleString('ar-DZ')} د.ج بانتظار تأكيد وصول المال من الإدارة.`,
    kind: 'system',
  });

  return { request, autoActivated, updatedProfile, savedLocally };
}

export async function reviewSubscriptionRequest(params: {
  adminUser: UserProfile;
  request: SubscriptionRequest;
  approve: boolean;
  targetProfile?: UserProfile | null;
}): Promise<{ ok: boolean; error?: string }> {
  const { adminUser, request, approve, targetProfile } = params;
  if (!isStaffRole(adminUser.role)) {
    return { ok: false, error: 'غير مصرح.' };
  }

  const nowIso = new Date().toISOString();
  const nextStatus = approve ? 'approved' : 'rejected';

  // Update local cache copy if present
  const local = readLocalRequests();
  if (local.some((r) => r.id === request.id)) {
    writeLocalRequests(
      local.map((r) =>
        r.id === request.id
          ? { ...r, status: nextStatus, reviewed_at: nowIso, reviewed_by: adminUser.id }
          : r
      )
    );
  }

  if (!request.user_id.startsWith('local_')) {
    try {
      await supabase
        .from('edahabia_subscriptions')
        .update({
          status: nextStatus,
          reviewed_at: nowIso,
          reviewed_by: adminUser.id,
        })
        .eq('id', request.id);
    } catch {
      // Non-blocking fallback
    }

    if (approve) {
      const profilePatch: Partial<UserProfile> =
        request.kind === 'monthly_fee'
          ? {
              monthly_fee_paid_until: calcNextMonthExpiry(
                targetProfile?.monthly_fee_paid_until
              ),
              account_suspended: false,
            }
          : {
              subscription_plan: request.plan_id ?? 'monthly',
              subscription_active: true,
              subscription_expires_at: calcSubscriptionExpiry(request.plan_id ?? 'monthly'),
              monthly_fee_paid_until: calcNextMonthExpiry(
                targetProfile?.monthly_fee_paid_until
              ),
              account_suspended: false,
            };
      try {
        await supabase.from('profiles').update(profilePatch).eq('id', request.user_id);
      } catch {
        // Non-blocking fallback
      }
    }

    await pushNotification({
      user_id: request.user_id,
      title: approve
        ? request.kind === 'monthly_fee'
          ? 'تم تأكيد دفع رسوم الشهر وتفعيل حسابك'
          : 'تم تأكيد وصول المال وتفعيل اشتراكك'
        : 'تم رفض طلب الاشتراك',
      body: approve
        ? `تم تأكيد دفعتك بقيمة ${request.amount_dzd.toLocaleString('ar-DZ')} د.ج وتفعيل جميع الميزات.`
        : 'يرجى مراجعة بيانات التحويل أو التواصل مع الدعم الفني.',
      kind: 'system',
    });
  }

  return { ok: true };
}
