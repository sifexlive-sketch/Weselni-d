import { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import type { Session } from '@supabase/supabase-js';
import { applyTheme, DSAE_THEMES, type ThemeId } from './constants/themes';
import { isStaffRole } from './constants/subscriptions';
import {
  DEFAULT_PLATFORM_FEATURES,
  loadPlatformFeatures,
  type PlatformFeatures,
} from './lib/features';
import { isMissingTableError, supabase } from './lib/supabase';
import type {
  AppNotification,
  AppPage,
  DeliveryOrder,
  OrderType,
  ShopProduct,
  UserProfile,
} from './types';
import { AppShell } from './components/layout/AppShell';
import { HomeView } from './components/home/HomeView';
import { TransportView } from './components/transport/TransportView';
import { LiveTrackingView } from './components/tracking/LiveTrackingView';
import { DashboardView } from './components/dashboard/DashboardView';
import { CommunityView } from './components/community/CommunityView';
import { ServicesView } from './components/services/ServicesView';
import { SettingsView } from './components/settings/SettingsView';
import { AuthView } from './components/auth/AuthView';
import { OnboardingView } from './components/auth/OnboardingView';
import { NotificationsDrawer } from './components/notifications/NotificationsDrawer';
import { OfflineIndicator } from './components/pwa/PWAControls';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function mapOrderRow(row: Record<string, unknown>): DeliveryOrder {
  const data = (row.order_data as Record<string, unknown>) || {};
  const fromObj = (data.from as DeliveryOrder['from_location']) || {
    wilaya: '',
    commune: '',
    address: '',
  };
  const toObj = (data.to as DeliveryOrder['to_location']) || {
    wilaya: '',
    commune: '',
    address: '',
  };
  return {
    id: String(row.id),
    customer_id: String(row.customer_id),
    courier_id: row.courier_id ? String(row.courier_id) : null,
    shop_id: row.shop_id ? String(row.shop_id) : null,
    type: (data.type as OrderType) || 'package',
    status: (row.status as DeliveryOrder['status']) || 'new',
    tracking_stage: (row.tracking_stage as DeliveryOrder['tracking_stage']) || 'sent',
    details: String(data.details || ''),
    items: Array.isArray(data.items) ? (data.items as DeliveryOrder['items']) : [],
    from_location: fromObj,
    to_location: toObj,
    fee: Number(data.fee || 0),
    payment_method: (data.payment_method as DeliveryOrder['payment_method']) || 'cash',
    coupon_code: data.coupon_code ? String(data.coupon_code) : null,
    scheduled_at: row.scheduled_at ? String(row.scheduled_at) : null,
    delivered_at: row.delivered_at ? String(row.delivered_at) : null,
    lat: row.lat != null ? Number(row.lat) : null,
    lng: row.lng != null ? Number(row.lng) : null,
    updated_at: row.updated_at ? String(row.updated_at) : null,
    created_at: String(row.created_at || new Date().toISOString()),
    rejected_by: Array.isArray(row.rejected_by) ? (row.rejected_by as string[]) : [],
    courier_name: data.courier_name ? String(data.courier_name) : null,
    courier_phone: data.courier_phone ? String(data.courier_phone) : null,
    courier_vehicle: data.courier_vehicle ? String(data.courier_vehicle) : null,
    courier_plate: data.courier_plate ? String(data.courier_plate) : null,
    customer_name: data.customer_name ? String(data.customer_name) : null,
    customer_phone: data.customer_phone ? String(data.customer_phone) : null,
    preferred_courier_id: data.preferred_courier_id ? String(data.preferred_courier_id) : null,
    order_data: data,
  };
}

const LOCAL_PROFILE_FALLBACK_PREFIX = 'dsae_profile_fallback_';
const LOCAL_ACTIVE_PROFILE_KEY = 'dsae_active_local_profile';
const ALLOWED_PUBLIC_ROLES = new Set(['customer', 'courier', 'company', 'shop']);

interface LocalSignupDraft {
  id: string;
  email: string;
  fullName: string;
  phone: string;
}

function isGoogleSession(nextSession: Session | null): boolean {
  const user = nextSession?.user;
  if (!user) return false;
  if (user.app_metadata?.provider === 'google') return true;
  if (Array.isArray(user.app_metadata?.providers) && user.app_metadata.providers.includes('google')) {
    return true;
  }
  return Array.isArray(user.identities) && user.identities.some((i) => i.provider === 'google');
}

function sanitizeLocalProfile(parsed: unknown, expectedUid?: string): UserProfile | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const p = parsed as UserProfile;
  if (!p.id || (expectedUid && p.id !== expectedUid)) return null;
  const safeRole = ALLOWED_PUBLIC_ROLES.has(p.role) ? p.role : 'customer';
  return {
    ...p,
    role: safeRole,
    status: 'approved',
    onboarding_completed: Boolean(p.onboarding_completed),
  };
}

function readLocalFallbackProfile(uid: string): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_PROFILE_FALLBACK_PREFIX}${uid}`);
    if (!raw) return null;
    return sanitizeLocalProfile(JSON.parse(raw), uid);
  } catch {
    return null;
  }
}

function readActiveLocalProfile(): UserProfile | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACTIVE_PROFILE_KEY);
    if (!raw) return null;
    return sanitizeLocalProfile(JSON.parse(raw));
  } catch {
    return null;
  }
}

function clearLocalFallbackProfile(uid?: string): void {
  try {
    if (uid) window.localStorage.removeItem(`${LOCAL_PROFILE_FALLBACK_PREFIX}${uid}`);
    window.localStorage.removeItem(LOCAL_ACTIVE_PROFILE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function isProfileBasicComplete(profile: UserProfile | null): boolean {
  if (!profile || !profile.onboarding_completed) return false;
  return Boolean(
    profile.full_name?.trim() &&
      profile.phone?.trim() &&
      profile.wilaya?.trim() &&
      profile.address?.trim()
  );
}

export default function App() {
  const [page, setPage] = useState<AppPage>('home');
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [onboardingPrefill, setOnboardingPrefill] = useState<Partial<UserProfile> | null>(null);
  const [localDraft, setLocalDraft] = useState<LocalSignupDraft | null>(null);

  const [themeId, setThemeId] = useState<ThemeId>('royal');
  const [shops, setShops] = useState<UserProfile[]>([]);
  const [couriers, setCouriers] = useState<UserProfile[]>([]);
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [notifOpen, setNotifOpen] = useState(false);
  const [schemaNotice, setSchemaNotice] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [orderPreset, setOrderPreset] = useState<{ type: OrderType; shopId?: string }>({
    type: 'package',
  });
  const [serviceTab, setServiceTab] = useState<'subscriptions' | 'support' | 'calendar'>('subscriptions');
  const [serviceFocus, setServiceFocus] = useState<'plans' | 'monthly_fee'>('plans');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [features, setFeatures] = useState<PlatformFeatures>(DEFAULT_PLATFORM_FEATURES);
  const authSeqRef = useRef(0);
  const hasOAuthReturnRef = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // Apply active theme CSS custom properties
  const activeTheme = applyTheme(themeId);

  // Listen for Google Maps demo key quota exceeded events
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const refreshPublicCatalog = useCallback(async () => {
    try {
      const [shopsRes, couriersRes, prodsRes] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .eq('role', 'shop')
          .eq('status', 'approved'),
        supabase
          .from('profiles')
          .select('*')
          .eq('role', 'courier')
          .eq('status', 'approved'),
        supabase.from('shop_products').select('*').eq('available', true),
      ]);

      if (
        isMissingTableError(shopsRes.error) ||
        isMissingTableError(couriersRes.error) ||
        isMissingTableError(prodsRes.error)
      ) {
        setSchemaNotice(true);
        return;
      }
      setShops((shopsRes.data as UserProfile[]) ?? []);
      setCouriers((couriersRes.data as UserProfile[]) ?? []);
      setProducts((prodsRes.data as ShopProduct[]) ?? []);
    } catch {
      // Keep current catalog state on transient network failure
    }
  }, []);

  const refreshOrdersAndNotifications = useCallback(async (uid: string) => {
    if (uid.startsWith('local_')) return;
    try {
      const [ordRes, notifRes] = await Promise.all([
        supabase
          .from('delivery_orders')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('delevi_notifications')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      if (!ordRes.error && ordRes.data) {
        setOrders(ordRes.data.map((r) => mapOrderRow(r as Record<string, unknown>)));
      }
      if (!notifRes.error && notifRes.data) {
        setNotifications(notifRes.data as AppNotification[]);
      }
    } catch {
      // Non-blocking sync failure
    }
  }, []);

  const syncAuthSession = useCallback(
    async (nextSession: Session | null, event?: string) => {
      const seq = ++authSeqRef.current;

      if (!nextSession?.user) {
        if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setNeedsOnboarding(false);
          setOnboardingPrefill(null);
          setOrders([]);
          setNotifications([]);
          return;
        }
        // Ignore transient null events while an OAuth callback is still being processed
        if (hasOAuthReturnRef.current) {
          return;
        }
        setSession(null);
        const activeLocal = readActiveLocalProfile();
        if (activeLocal && isProfileBasicComplete(activeLocal)) {
          setUser(activeLocal);
          setNeedsOnboarding(false);
          if (activeLocal.theme && DSAE_THEMES.some((t) => t.id === activeLocal.theme)) {
            setThemeId(activeLocal.theme);
          }
          return;
        }
        setUser(null);
        setNeedsOnboarding(false);
        setOnboardingPrefill(null);
        setOrders([]);
        setNotifications([]);
        return;
      }

      hasOAuthReturnRef.current = false;
      setSession(nextSession);
      setLocalDraft(null);
      const authUser = nextSession.user;

      let profile: UserProfile | null = null;
      let fetchError: { code?: string; message?: string } | null = null;
      try {
        const res = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();
        profile = (res.data as UserProfile | null) ?? null;
        fetchError = res.error;
      } catch {
        fetchError = { message: 'network_error' };
      }

      // Discard stale async completion if a newer auth sync started
      if (seq !== authSeqRef.current) return;

      if (isMissingTableError(fetchError)) {
        setSchemaNotice(true);
      }

      if (fetchError) {
        const fallback = readLocalFallbackProfile(authUser.id);
        if (fallback && isProfileBasicComplete(fallback)) {
          setUser(fallback);
          setNeedsOnboarding(false);
          setOnboardingPrefill(null);
          if (fallback.theme && DSAE_THEMES.some((t) => t.id === fallback.theme)) {
            setThemeId(fallback.theme);
          }
          if (event === 'SIGNED_IN') {
            setPage('dash');
            showToast('تم تسجيل الدخول بنجاح!');
          }
          return;
        }
        setUser(null);
        setNeedsOnboarding(true);
        setOnboardingPrefill(fallback);
        setPage('onboarding');
        if (event === 'SIGNED_IN') {
          showToast('تم تسجيل الدخول بنجاح — أكمل بياناتك واضغط حفظ.');
        }
        return;
      }

      const localFallback = !profile ? readLocalFallbackProfile(authUser.id) : null;
      const resolvedProfile = profile || localFallback;

      if (profile) {
        clearLocalFallbackProfile(authUser.id);
      }

      if (!isProfileBasicComplete(resolvedProfile)) {
        setUser(null);
        setNeedsOnboarding(true);
        setOnboardingPrefill(resolvedProfile);
        setPage('onboarding');
        if (event === 'SIGNED_IN') {
          showToast('تم تسجيل الدخول بنجاح — أكمل بياناتك واضغط حفظ.');
        }
        return;
      }

      const prof: UserProfile = ALLOWED_PUBLIC_ROLES.has(resolvedProfile!.role)
        ? { ...resolvedProfile!, status: 'approved' }
        : resolvedProfile!;

      setUser(prof);
      setNeedsOnboarding(false);
      setOnboardingPrefill(null);
      if (prof.theme && DSAE_THEMES.some((t) => t.id === prof.theme)) {
        setThemeId(prof.theme);
      }
      if (event === 'SIGNED_IN') {
        setPage('dash');
        showToast(`مرحباً بك، ${prof.full_name || prof.email}!`);
      }
      await refreshOrdersAndNotifications(prof.id);
    },
    [refreshOrdersAndNotifications, showToast]
  );

  useEffect(() => {
    void refreshPublicCatalog();
    void loadPlatformFeatures().then((loaded) => setFeatures(loaded));

    // Parse both query (?code=...) and hash (#access_token=...) OAuth return payloads
    const urlParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const authCode = urlParams.get('code');
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    const oauthError =
      urlParams.get('error_description') ||
      hashParams.get('error_description') ||
      urlParams.get('error') ||
      hashParams.get('error');

    const cleanUrlBar = () => {
      if (window.location.search || window.location.hash) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    };

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (
        event === 'INITIAL_SESSION' ||
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'SIGNED_OUT'
      ) {
        if (event === 'SIGNED_IN' && nextSession?.user) {
          cleanUrlBar();
        }
        void syncAuthSession(nextSession, event);
      }
    });

    const initAuth = async () => {
      if (oauthError) {
        hasOAuthReturnRef.current = false;
        showToast(`تعذر إتمام تسجيل الدخول عبر Google: ${decodeURIComponent(oauthError)}`);
        cleanUrlBar();
        return;
      }

      if (accessToken && refreshToken) {
        hasOAuthReturnRef.current = true;
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          cleanUrlBar();
          if (error || !data.session) {
            hasOAuthReturnRef.current = false;
            showToast(
              `تم الرجوع من Google لكن تعذر حفظ الجلسة: ${error?.message || 'حاول مجدداً.'}`
            );
            return;
          }
          await syncAuthSession(data.session, 'SIGNED_IN');
        } catch {
          hasOAuthReturnRef.current = false;
          cleanUrlBar();
          showToast('تعذر الاتصال بخادم المصادقة بعد العودة من Google.');
        }
        return;
      }

      if (authCode) {
        hasOAuthReturnRef.current = true;
        try {
          const existing = await supabase.auth.getSession();
          if (existing.data.session) {
            cleanUrlBar();
            await syncAuthSession(existing.data.session, 'SIGNED_IN');
            return;
          }
          const { data, error } = await supabase.auth.exchangeCodeForSession(authCode);
          cleanUrlBar();
          if (error || !data.session) {
            hasOAuthReturnRef.current = false;
            showToast(
              `تم تسجيلك في Google لكن تعذر فتح الجلسة: ${error?.message || 'أعد المحاولة من نفس المتصفح.'}`
            );
            return;
          }
          await syncAuthSession(data.session, 'SIGNED_IN');
        } catch {
          hasOAuthReturnRef.current = false;
          cleanUrlBar();
          showToast('تعذر استبدال رمز الدخول من Google — يرجى إعادة المحاولة.');
        }
        return;
      }

      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          await syncAuthSession(data.session);
        } else if (authSeqRef.current === 0) {
          await syncAuthSession(null);
        }
      } catch {
        if (authSeqRef.current === 0) {
          await syncAuthSession(null);
        }
      }
    };

    void initAuth();

    return () => listener.subscription.unsubscribe();
  }, [refreshPublicCatalog, syncAuthSession, showToast]);

  // Realtime subscriptions for notifications & orders
  useEffect(() => {
    if (!user || user.id.startsWith('local_')) return;
    const channel = supabase
      .channel(`dsae-user-live-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'delevi_notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const item = payload.new as AppNotification;
          setNotifications((prev) => [item, ...prev]);
          showToast(item.title);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'delivery_orders' },
        () => {
          void refreshOrdersAndNotifications(user.id);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, refreshOrdersAndNotifications, showToast]);

  const handleSelectTheme = async (nextTheme: ThemeId) => {
    setThemeId(nextTheme);
    applyTheme(nextTheme);
    if (user) {
      const updatedUser = { ...user, theme: nextTheme };
      setUser(updatedUser);
      if (user.id.startsWith('local_')) {
        try {
          window.localStorage.setItem(
            `${LOCAL_PROFILE_FALLBACK_PREFIX}${user.id}`,
            JSON.stringify(updatedUser)
          );
          window.localStorage.setItem(LOCAL_ACTIVE_PROFILE_KEY, JSON.stringify(updatedUser));
        } catch {
          // Ignore storage errors
        }
        showToast('تم حفظ المظهر في حسابك المحلي.');
        return;
      }
      try {
        const { error } = await supabase
          .from('profiles')
          .update({ theme: nextTheme })
          .eq('id', user.id);
        if (error) {
          showToast('تم تطبيق المظهر مؤقتاً (تأكد من تشغيل supabase/schema.sql لحفظه).');
        } else {
          showToast('تم حفظ المظهر في حسابك.');
        }
      } catch {
        showToast('تم تطبيق المظهر مؤقتاً.');
      }
    } else {
      showToast('تم تطبيق المظهر. سجّل الدخول لحفظه في حسابك.');
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // Non-blocking sign-out
    }
    clearLocalFallbackProfile(user?.id);
    setLocalDraft(null);
    setUser(null);
    setNeedsOnboarding(false);
    setOnboardingPrefill(null);
    setOrders([]);
    setNotifications([]);
    setPage('home');
    showToast('تم تسجيل الخروج.');
  };

  const handleMarkRead = async (id: string) => {
    const now = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read_at: now } : n))
    );
    if (!user || user.id.startsWith('local_')) return;
    try {
      await supabase
        .from('delevi_notifications')
        .update({ read_at: now })
        .eq('id', id);
    } catch {
      // Non-blocking notification update
    }
  };

  const handleMarkAllRead = async () => {
    if (!user) return;
    const now = new Date().toISOString();
    setNotifications((prev) => prev.map((n) => ({ ...n, read_at: n.read_at || now })));
    if (user.id.startsWith('local_')) return;
    try {
      await supabase
        .from('delevi_notifications')
        .update({ read_at: now })
        .eq('user_id', user.id)
        .is('read_at', null);
    } catch {
      // Non-blocking notification update
    }
  };

  const handleNavigate = (target: AppPage) => {
    if (needsOnboarding && target !== 'onboarding') {
      setPage('onboarding');
      return;
    }
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSubscriptions = () => {
    setServiceTab('subscriptions');
    setServiceFocus('plans');
    handleNavigate('services');
  };

  const handleOpenMonthlyFee = () => {
    setServiceTab('subscriptions');
    setServiceFocus('monthly_fee');
    handleNavigate('services');
  };

  const handleOpenCalendar = () => {
    setServiceTab('calendar');
    handleNavigate('services');
  };

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  const content = (
    <>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <AppShell
        page={page}
        onNavigate={handleNavigate}
        user={user}
        unreadCount={unreadCount}
        onOpenNotifications={() => setNotifOpen(true)}
        onOpenSubscriptions={handleOpenSubscriptions}
        onOpenMonthlyFee={handleOpenMonthlyFee}
        onOpenCalendar={handleOpenCalendar}
        onSignOut={() => void handleSignOut()}
      >
        {schemaNotice && (
          <div className="mb-5 rounded-2xl border border-amber-500/35 bg-amber-950/40 px-4 py-3 text-xs leading-relaxed text-amber-200">
            تم الاتصال بمشروع Supabase بنجاح. لإكمال تشغيل الجداول وسياسات الحماية (RLS) وحاوية التخزين، نفّذ ملف{' '}
            <code className="font-bold text-[var(--dsae-accent)]">supabase/schema.sql</code>{' '}
            في SQL Editor داخل لوحة تحكم Supabase.
          </div>
        )}

        {page === 'onboarding' && (session?.user || localDraft) ? (
          <OnboardingView
            authUserId={session?.user?.id || localDraft!.id}
            authEmail={session?.user?.email || localDraft!.email}
            isGoogleAuth={isGoogleSession(session)}
            initialName={
              onboardingPrefill?.full_name ||
              localDraft?.fullName ||
              (session?.user?.user_metadata?.full_name as string | undefined) ||
              (session?.user?.user_metadata?.name as string | undefined) ||
              ''
            }
            initialPhone={
              onboardingPrefill?.phone ||
              localDraft?.phone ||
              (session?.user?.user_metadata?.phone as string | undefined) ||
              ''
            }
            initialRole={
              onboardingPrefill?.role && ALLOWED_PUBLIC_ROLES.has(onboardingPrefill.role)
                ? (onboardingPrefill.role as 'customer' | 'courier' | 'company' | 'shop')
                : undefined
            }
            initialWilaya={onboardingPrefill?.wilaya || undefined}
            initialCommune={onboardingPrefill?.commune || undefined}
            initialAddress={onboardingPrefill?.address || undefined}
            initialCompanyName={onboardingPrefill?.company_name || undefined}
            initialShopName={onboardingPrefill?.shop_name || undefined}
            initialVehicle={onboardingPrefill?.vehicle || undefined}
            initialPlateNumber={onboardingPrefill?.plate_number || undefined}
            currentTheme={themeId}
            onComplete={(profile) => {
              setLocalDraft(null);
              setUser(profile);
              setNeedsOnboarding(false);
              setOnboardingPrefill(null);
              if (profile.theme && DSAE_THEMES.some((t) => t.id === profile.theme)) {
                setThemeId(profile.theme);
              }
              setPage('dash');
              void refreshPublicCatalog();
              void refreshOrdersAndNotifications(profile.id);
            }}
            onToast={showToast}
          />
        ) : features.maintenance_mode && !isStaffRole(user?.role) ? (
          <div className="glass-card mx-auto max-w-lg p-8 text-center space-y-3">
            <h2 className="text-xl font-black text-[var(--dsae-text)]">
              المنصة في وضع الصيانة المؤقت
            </h2>
            <p className="text-sm leading-relaxed text-[var(--dsae-muted)]">
              تعمل الإدارة حالياً على تحديثات وتحسينات في <strong className="text-[var(--dsae-text)]">Weselni dz</strong>. نعود للعمل قريباً جداً.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <a href="tel:0795941534" className="btn-accent text-xs" dir="ltr">
                0795941534
              </a>
            </div>
          </div>
        ) : page === 'auth' ? (
          <AuthView
            onSuccess={() => {
              void supabase.auth.getSession().then(({ data }) => {
                void syncAuthSession(data.session, 'SIGNED_IN');
              });
            }}
            onLocalSignup={
              features.new_signups_enabled
                ? (draft) => {
                    setLocalDraft(draft);
                    setNeedsOnboarding(true);
                    setOnboardingPrefill({
                      full_name: draft.fullName,
                      phone: draft.phone,
                    });
                    setPage('onboarding');
                  }
                : undefined
            }
            onToast={showToast}
          />
        ) : page === 'home' ? (
          <HomeView
            user={user}
            shops={shops}
            products={products}
            onNavigate={handleNavigate}
            onStartOrder={(type, shopId) => {
              setOrderPreset({ type, shopId });
              handleNavigate(user ? 'dash' : 'auth');
            }}
            onGoSignupRole={() => handleNavigate('auth')}
            onOpenSubscriptions={handleOpenSubscriptions}
            onOpenMonthlyFee={handleOpenMonthlyFee}
            onToast={showToast}
          />
        ) : page === 'transport' ? (
          !features.transport_enabled && !isStaffRole(user?.role) ? (
            <div className="glass-card mx-auto max-w-lg p-8 text-center space-y-3">
              <h2 className="text-lg font-black text-[var(--dsae-text)]">
                خدمة التنقّل والرحلات متوقفة مؤقتاً من الإدارة
              </h2>
              <p className="text-xs text-[var(--dsae-muted)]">
                يمكنك متابعة استخدام باقي خدمات المنصة أو العودة لاحقاً.
              </p>
              <button type="button" onClick={() => handleNavigate('home')} className="btn-accent text-xs">
                العودة للرئيسية
              </button>
            </div>
          ) : (
            <TransportView
              user={user}
              couriers={couriers}
              accentColor={activeTheme.accent}
              hasMapsKey={Boolean(MAPS_API_KEY)}
              onGoAuth={() => handleNavigate('auth')}
              onOpenCommunity={() => handleNavigate('community')}
              onOpenSubscriptions={handleOpenMonthlyFee}
              onToast={showToast}
            />
          )
        ) : page === 'map' ? (
          !features.live_tracking_enabled && !isStaffRole(user?.role) ? (
            <div className="glass-card mx-auto max-w-lg p-8 text-center space-y-3">
              <h2 className="text-lg font-black text-[var(--dsae-text)]">
                خرائط التتبّع المباشر متوقفة مؤقتاً من الإدارة
              </h2>
              <button type="button" onClick={() => handleNavigate('home')} className="btn-accent text-xs">
                العودة للرئيسية
              </button>
            </div>
          ) : (
            <LiveTrackingView
              user={user}
              orders={orders}
              accentColor={activeTheme.accent}
              hasMapsKey={Boolean(MAPS_API_KEY)}
              onGoAuth={() => handleNavigate('auth')}
              onToast={showToast}
            />
          )
        ) : page === 'dash' ? (
          <DashboardView
            user={user}
            orders={orders}
            shops={shops}
            couriers={couriers}
            products={products}
            initialOrderType={orderPreset.type}
            initialShopId={orderPreset.shopId}
            features={features}
            onChangeFeatures={setFeatures}
            onRefreshData={async () => {
              await refreshPublicCatalog();
              if (user) await refreshOrdersAndNotifications(user.id);
            }}
            onOpenTracking={() => handleNavigate('map')}
            onOpenSubscriptions={handleOpenMonthlyFee}
            onGoAuth={() => handleNavigate('auth')}
            onToast={showToast}
          />
        ) : page === 'community' ? (
          !features.community_enabled && !isStaffRole(user?.role) ? (
            <div className="glass-card mx-auto max-w-lg p-8 text-center space-y-3">
              <h2 className="text-lg font-black text-[var(--dsae-text)]">
                المجتمع متوقف مؤقتاً من الإدارة
              </h2>
              <button type="button" onClick={() => handleNavigate('home')} className="btn-accent text-xs">
                العودة للرئيسية
              </button>
            </div>
          ) : (
            <CommunityView
              user={user}
              onGoAuth={() => handleNavigate('auth')}
              onToast={showToast}
            />
          )
        ) : page === 'services' ? (
          !features.subscriptions_enabled &&
          serviceTab === 'subscriptions' &&
          !isStaffRole(user?.role) ? (
            <div className="glass-card mx-auto max-w-lg p-8 text-center space-y-3">
              <h2 className="text-lg font-black text-[var(--dsae-text)]">
                الاشتراكات والدفع متوقفة مؤقتاً من الإدارة
              </h2>
              <button
                type="button"
                onClick={() => setServiceTab('support')}
                className="btn-accent text-xs"
              >
                فتح الدعم الفني
              </button>
            </div>
          ) : (
            <ServicesView
              user={user}
              orders={orders}
              initialTab={serviceTab}
              initialFocus={serviceFocus}
              onProfileUpdated={(p) => setUser(p)}
              onGoAuth={() => handleNavigate('auth')}
              onToast={showToast}
            />
          )
        ) : (
          <SettingsView
            user={user}
            currentTheme={themeId}
            onSelectTheme={(t) => void handleSelectTheme(t)}
            onProfileUpdated={(p) => setUser(p)}
            onGoAuth={() => handleNavigate('auth')}
            onToast={showToast}
          />
        )}
      </AppShell>

      <NotificationsDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkRead={(id) => void handleMarkRead(id)}
        onMarkAllRead={() => void handleMarkAllRead()}
      />

      <OfflineIndicator />

      {toastMsg && (
        <div
          role="status"
          className="fixed top-20 inset-x-4 z-50 mx-auto max-w-md rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-panel)]/95 px-4 py-3 text-center text-xs font-bold text-[var(--dsae-text)] shadow-2xl backdrop-blur-xl"
        >
          {toastMsg}
        </div>
      )}
    </>
  );

  if (MAPS_API_KEY) {
    return (
      <APIProvider apiKey={MAPS_API_KEY} language="ar" region="DZ">
        {content}
      </APIProvider>
    );
  }

  return content;
}
