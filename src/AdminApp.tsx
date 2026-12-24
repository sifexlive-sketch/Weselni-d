import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Ban,
  Car,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  Package,
  Phone,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Users,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import {
  DEFAULT_PLATFORM_FEATURES,
  loadPlatformFeatures,
  PLATFORM_FEATURE_LIST,
  type PlatformFeatures,
} from './lib/features';
import { isStaffRole } from './constants/subscriptions';
import {
  ORDER_STATUS_LABELS,
  ORDER_TYPE_LABELS,
  RIDE_STATUS_LABELS,
  ROLE_LABELS,
  type AccountStatus,
  type DeliveryOrder,
  type OrderType,
  type RideRequest,
  type UserProfile,
  type UserRole,
} from './types';
import { AdminFeaturesSection } from './components/admin/AdminFeaturesSection';
import { AdminSubscriptionsSection } from './components/subscriptions/AdminSubscriptionsSection';

function mapAdminOrderRow(row: Record<string, unknown>): DeliveryOrder {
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
    created_at: String(row.created_at || new Date().toISOString()),
    order_data: data,
  };
}

type AdminTab = 'overview' | 'features' | 'users' | 'subscriptions' | 'operations';

const STATUS_BADGE: Record<AccountStatus, string> = {
  approved: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300',
  pending: 'border-amber-500/35 bg-amber-500/10 text-amber-200',
  rejected: 'border-rose-500/35 bg-rose-500/10 text-rose-300',
};

const STATUS_LABEL: Record<AccountStatus, string> = {
  approved: 'معتمد',
  pending: 'بانتظار الاعتماد',
  rejected: 'مرفوض',
};

export default function AdminApp() {
  const [adminUser, setAdminUser] = useState<UserProfile | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<AdminTab>('overview');

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Live control data
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [rides, setRides] = useState<RideRequest[]>([]);
  const [features, setFeatures] = useState<PlatformFeatures>(DEFAULT_PLATFORM_FEATURES);
  const [loadingData, setLoadingData] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const verifyAdminSession = useCallback(async (uid: string | undefined) => {
    if (!uid) {
      setAdminUser(null);
      setCheckingAuth(false);
      return;
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    const profile = data as UserProfile | null;
    if (error || !profile || !isStaffRole(profile.role) || profile.status !== 'approved') {
      setAdminUser(null);
      setAuthError('هذا الحساب لا يملك صلاحية دخول مركز التحكم الإداري (مؤسس / نائب / متحكم).');
      setCheckingAuth(false);
      return;
    }

    setAuthError(null);
    setAdminUser(profile);
    setCheckingAuth(false);
  }, []);

  // Capture both OAuth returns (#access_token / ?code=) and existing sessions
  useEffect(() => {
    document.documentElement.dataset.theme = 'obsidian';
    let alive = true;

    const bootstrap = async () => {
      try {
        const url = new URL(window.location.href);
        const hash = window.location.hash.startsWith('#')
          ? window.location.hash.slice(1)
          : '';
        const hashParams = new URLSearchParams(hash);
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const authCode = url.searchParams.get('code');

        if (accessToken && refreshToken) {
          const { data } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          window.history.replaceState({}, document.title, window.location.pathname);
          if (alive) await verifyAdminSession(data.session?.user?.id);
          return;
        }

        if (authCode) {
          const { data: existing } = await supabase.auth.getSession();
          if (existing.session?.user?.id) {
            window.history.replaceState({}, document.title, window.location.pathname);
            if (alive) await verifyAdminSession(existing.session.user.id);
            return;
          }
          const { data } = await supabase.auth.exchangeCodeForSession(authCode);
          window.history.replaceState({}, document.title, window.location.pathname);
          if (alive) await verifyAdminSession(data.session?.user?.id);
          return;
        }

        const { data } = await supabase.auth.getSession();
        if (alive) await verifyAdminSession(data.session?.user?.id);
      } catch {
        if (alive) setCheckingAuth(false);
      }
    };

    void bootstrap();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setAdminUser(null);
        setCheckingAuth(false);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') {
        if (session?.user?.id) {
          void verifyAdminSession(session.user.id);
        }
      }
    });

    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, [verifyAdminSession]);

  const loadAllAdminData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [pRes, oRes, rRes, loadedFeatures] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
        supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(200),
        supabase.from('rides').select('*').order('created_at', { ascending: false }).limit(200),
        loadPlatformFeatures(),
      ]);
      setProfiles((pRes.data as UserProfile[]) ?? []);
      setOrders(
        ((oRes.data as Array<Record<string, unknown>>) ?? []).map(mapAdminOrderRow)
      );
      setRides((rRes.data as RideRequest[]) ?? []);
      setFeatures(loadedFeatures);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!adminUser) return;
    void loadAllAdminData();

    const channel = supabase
      .channel('weselni-admin-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void loadAllAdminData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
        void loadAllAdminData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rides' }, () => {
        void loadAllAdminData();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [adminUser, loadAllAdminData]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!email.trim() || !password) {
      setAuthError('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }
    setAuthBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      setAuthBusy(false);
      setAuthError('بيانات الدخول غير صحيحة. إذا كنت مسجّلاً عبر Google استخدم زر الدخول بحساب Google.');
      return;
    }
    await verifyAdminSession(data.user.id);
    setPassword('');
    setAuthBusy(false);
  };

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: { access_type: 'offline', prompt: 'select_account' },
        },
      });
      if (error) {
        setAuthError(`تعذر بدء تسجيل الدخول عبر Google: ${error.message}`);
        setAuthBusy(false);
      }
    } catch {
      setAuthError('تعذر الاتصال بخدمة الدخول.');
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setAdminUser(null);
    setProfiles([]);
    setOrders([]);
    setRides([]);
    showToast('تم تسجيل الخروج من مركز التحكم الإداري.');
  };

  const handleUpdateUserStatus = async (target: UserProfile, status: AccountStatus) => {
    const { error } = await supabase
      .from('profiles')
      .update({ status })
      .eq('id', target.id);
    if (error) {
      showToast(`تعذر تحديث الحالة: ${error.message}`);
      return;
    }
    setProfiles((prev) => prev.map((p) => (p.id === target.id ? { ...p, status } : p)));
    showToast(`تم تحديث حالة ${target.full_name} إلى «${STATUS_LABEL[status]}».`);
  };

  const handleToggleSuspend = async (target: UserProfile) => {
    const next = !target.account_suspended;
    const { error } = await supabase
      .from('profiles')
      .update({ account_suspended: next })
      .eq('id', target.id);
    if (error) {
      showToast(`تعذر تنفيذ الإجراء: ${error.message}`);
      return;
    }
    setProfiles((prev) =>
      prev.map((p) => (p.id === target.id ? { ...p, account_suspended: next } : p))
    );
    showToast(next ? `تم تعليق حساب ${target.full_name}.` : `تم فك تعليق حساب ${target.full_name}.`);
  };

  const handleChangeRole = async (target: UserProfile, role: UserRole) => {
    if (adminUser?.role !== 'founder') {
      showToast('تعديل الصلاحيات متاح للمؤسس فقط.');
      return;
    }
    const { error } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', target.id);
    if (error) {
      showToast(`تعذر تغيير الدور: ${error.message}`);
      return;
    }
    setProfiles((prev) => prev.map((p) => (p.id === target.id ? { ...p, role } : p)));
    showToast(`تم تغيير دور ${target.full_name} إلى «${ROLE_LABELS[role]}».`);
  };

  const filteredProfiles = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return profiles.filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (p.full_name || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q) ||
        (p.phone || '').includes(q) ||
        (p.wilaya || '').toLowerCase().includes(q)
      );
    });
  }, [profiles, userSearch, roleFilter]);

  const kpis = useMemo(() => {
    const pendingApprovals = profiles.filter((p) => p.status === 'pending').length;
    const approvedCouriers = profiles.filter(
      (p) => p.role === 'courier' && p.status === 'approved'
    ).length;
    const activeOrders = orders.filter((o) => !['done', 'cancelled', 'rejected'].includes(o.status)).length;
    const activeRides = rides.filter((r) => !['completed', 'cancelled'].includes(r.status)).length;
    const enabledCount = PLATFORM_FEATURE_LIST.filter(
      (f) => !f.dangerWhenOn && features[f.key]
    ).length;
    return { pendingApprovals, approvedCouriers, activeOrders, activeRides, enabledCount };
  }, [profiles, orders, rides, features]);

  // Loading state
  if (checkingAuth) {
    return (
      <div className="dsae-canvas flex min-h-dvh items-center justify-center p-6 text-[var(--dsae-text)]">
        <div className="text-center space-y-3">
          <Shield className="mx-auto h-10 w-10 animate-pulse text-[var(--dsae-accent)]" />
          <p className="text-sm font-bold text-[var(--dsae-muted)]">
            جاري التحقق من صلاحية الإدارة…
          </p>
        </div>
      </div>
    );
  }

  // Dedicated Standalone Admin Login Site
  if (!adminUser) {
    return (
      <div className="dsae-canvas flex min-h-dvh flex-col items-center justify-center p-4 text-[var(--dsae-text)]">
        <div className="glass-card w-full max-w-md border border-[var(--dsae-line-strong)] p-7 shadow-2xl space-y-5">
          <div className="flex flex-col items-center text-center gap-3">
            <img
              src="/assets/aistudio/file_00000000b60891f48cbc21165557fe22_3e1ffb12.png"
              alt="Weselni dz Admin"
              className="h-16 w-16 rounded-2xl border border-[var(--dsae-line-strong)] bg-black object-cover shadow-xl"
            />
            <div>
              <p className="text-[11px] font-bold tracking-wide text-[var(--dsae-accent)]">
                WESELNI DZ · CONTROL CENTER
              </p>
              <h1 className="mt-1 text-xl font-black text-[var(--dsae-text)]">
                مركز التحكم الإداري المستقل
              </h1>
              <p className="mt-1 text-xs text-[var(--dsae-muted)]">
                موقع مخصّص للإدارة فقط (المؤسس · نائب المؤسس · المتحكم)
              </p>
            </div>
          </div>

          {authError && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-200 leading-relaxed">
              {authError}
            </div>
          )}

          <form onSubmit={handlePasswordLogin} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                البريد الإلكتروني الإداري
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@weselnidz.com"
                className="glass-input"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                كلمة المرور
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input !pl-11"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'إخفاء' : 'إظهار'}
                  className="absolute left-2.5 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--dsae-muted)] hover:text-white"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={authBusy} className="btn-accent w-full">
              {authBusy ? 'جاري التحقق…' : 'دخول إلى مركز التحكم'}
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] text-[var(--dsae-muted)]">
            <span className="h-px flex-1 bg-[var(--dsae-line)]" />
            <span>أو</span>
            <span className="h-px flex-1 bg-[var(--dsae-line)]" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleLogin()}
            className="btn-ghost w-full text-xs font-bold"
          >
            الدخول الإداري بحساب Google
          </button>

          <div className="border-t border-[var(--dsae-line)] pt-4 flex items-center justify-between text-[11px] text-[var(--dsae-muted)]">
            <span>SLANDER ELCY®</span>
            <a
              href="/"
              className="inline-flex items-center gap-1 font-bold text-[var(--dsae-accent)] hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              الذهاب لتطبيق Weselni dz
            </a>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'features', label: 'ميزات المنصة', icon: SlidersHorizontal },
    { id: 'users', label: `المستخدمون (${profiles.length})`, icon: Users },
    { id: 'subscriptions', label: 'الاشتراكات و CCP', icon: CreditCard },
    { id: 'operations', label: 'الطلبات والرحلات', icon: Activity },
  ];

  return (
    <div className="dsae-canvas flex min-h-dvh flex-col lg:flex-row text-[var(--dsae-text)]">
      {/* Desktop Executive Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:border-l lg:border-[var(--dsae-line)] lg:bg-[var(--dsae-panel)]/75 lg:p-5 lg:sticky lg:top-0 lg:h-dvh">
        <div className="flex items-center gap-3 pb-5 border-b border-[var(--dsae-line)]">
          <img
            src="/assets/aistudio/file_00000000b60891f48cbc21165557fe22_3e1ffb12.png"
            alt="Weselni dz Admin"
            className="h-10 w-10 rounded-xl border border-[var(--dsae-line-strong)] bg-black object-cover"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-black text-[var(--dsae-text)]">Weselni dz Admin</p>
            <p className="text-[10px] font-bold text-[var(--dsae-accent)]">مركز التحكم المستقل</p>
          </div>
        </div>

        <nav className="mt-5 flex-1 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-right text-xs font-bold transition ${
                  active
                    ? 'bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)] border border-[var(--dsae-line-strong)]'
                    : 'text-[var(--dsae-muted)] hover:bg-white/5 hover:text-[var(--dsae-text)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-[var(--dsae-line)] pt-4">
          <div className="rounded-xl bg-[var(--dsae-bg)]/60 p-3 text-xs">
            <p className="truncate font-black text-[var(--dsae-text)]">{adminUser.full_name}</p>
            <p className="text-[11px] text-[var(--dsae-accent)]">{ROLE_LABELS[adminUser.role]}</p>
          </div>
          <a
            href="/"
            className="btn-ghost w-full !min-h-[38px] text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
            فتح تطبيق المستخدمين
          </a>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="btn-ghost w-full !min-h-[38px] border-rose-500/35 text-xs text-rose-300 hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            تسجيل الخروج
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="glass-surface sticky top-0 z-30 border-x-0 border-t-0">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5 min-w-0">
              <Shield className="h-5 w-5 shrink-0 text-[var(--dsae-accent)]" />
              <div className="min-w-0">
                <h1 className="truncate text-sm font-black text-[var(--dsae-text)] sm:text-base">
                  لوحة التحكم المركزية — Weselni dz
                </h1>
                <p className="hidden text-[11px] text-[var(--dsae-muted)] sm:block">
                  متصلة لحظياً بنفس قاعدة البيانات للتحكم الكامل في تطبيق المستخدمين
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {features.maintenance_mode && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-rose-500/45 bg-rose-500/15 px-2.5 py-1 text-[10px] font-black text-rose-200">
                  <AlertTriangle className="h-3 w-3" />
                  وضع الصيانة مفعّل
                </span>
              )}
              <button
                type="button"
                disabled={loadingData}
                onClick={() => void loadAllAdminData()}
                className="btn-ghost !min-h-[36px] !px-3 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">تحديث</span>
              </button>
              <a
                href="/"
                className="lg:hidden btn-ghost !min-h-[36px] !px-2.5 text-xs"
                aria-label="فتح التطبيق"
              >
                <ExternalLink className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
              </a>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="lg:hidden btn-ghost !min-h-[36px] !px-2.5 text-xs text-rose-300"
                aria-label="خروج"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Tabs */}
          <div className="flex gap-1.5 overflow-x-auto px-4 pb-2.5 lg:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold ${
                    active
                      ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]'
                      : 'border-[var(--dsae-line)] text-[var(--dsae-muted)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 space-y-6">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <div className="glass-card p-4">
                  <p className="text-[11px] text-[var(--dsae-muted)]">إجمالي الحسابات</p>
                  <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-text)]">
                    {profiles.length}
                  </p>
                </div>
                <div className="glass-card p-4">
                  <p className="text-[11px] text-[var(--dsae-muted)]">بانتظار الاعتماد</p>
                  <p className="mt-1 tabular-nums text-2xl font-black text-amber-300">
                    {kpis.pendingApprovals}
                  </p>
                </div>
                <div className="glass-card p-4">
                  <p className="text-[11px] text-[var(--dsae-muted)]">موصّلون معتمدون</p>
                  <p className="mt-1 tabular-nums text-2xl font-black text-emerald-300">
                    {kpis.approvedCouriers}
                  </p>
                </div>
                <div className="glass-card p-4">
                  <p className="text-[11px] text-[var(--dsae-muted)]">طلبات نشطة</p>
                  <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-accent)]">
                    {kpis.activeOrders}
                  </p>
                </div>
                <div className="glass-card p-4">
                  <p className="text-[11px] text-[var(--dsae-muted)]">رحلات جارية</p>
                  <p className="mt-1 tabular-nums text-2xl font-black text-[var(--dsae-accent)]">
                    {kpis.activeRides}
                  </p>
                </div>
              </div>

              <AdminFeaturesSection
                adminUser={adminUser}
                features={features}
                onChangeFeatures={setFeatures}
                onToast={showToast}
              />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="glass-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black">أحدث الحسابات المسجّلة</h2>
                    <button
                      type="button"
                      onClick={() => setTab('users')}
                      className="text-xs font-bold text-[var(--dsae-accent)] hover:underline"
                    >
                      عرض الكل
                    </button>
                  </div>
                  <div className="space-y-2">
                    {profiles.slice(0, 5).map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-bold">{p.full_name || p.email}</p>
                          <p className="text-[11px] text-[var(--dsae-muted)]">
                            {ROLE_LABELS[p.role]} · {p.wilaya}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[p.status]}`}
                        >
                          {STATUS_LABEL[p.status]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-black">أحدث الطلبات والرحلات</h2>
                    <button
                      type="button"
                      onClick={() => setTab('operations')}
                      className="text-xs font-bold text-[var(--dsae-accent)] hover:underline"
                    >
                      عرض الكل
                    </button>
                  </div>
                  <div className="space-y-2">
                    {orders.slice(0, 3).map((o) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Package className="h-3.5 w-3.5 shrink-0 text-[var(--dsae-accent)]" />
                          <span className="truncate">{o.details || ORDER_TYPE_LABELS[o.type]}</span>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold text-[var(--dsae-accent)]">
                          {ORDER_STATUS_LABELS[o.status]}
                        </span>
                      </div>
                    ))}
                    {rides.slice(0, 2).map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <Car className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span className="truncate">
                            {r.pickup_address} ← {r.destination_address}
                          </span>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold text-emerald-300">
                          {RIDE_STATUS_LABELS[r.status]}
                        </span>
                      </div>
                    ))}
                    {orders.length === 0 && rides.length === 0 && (
                      <p className="py-4 text-center text-xs text-[var(--dsae-muted)]">
                        لا توجد طلبات أو رحلات بعد.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* FEATURES */}
          {tab === 'features' && (
            <AdminFeaturesSection
              adminUser={adminUser}
              features={features}
              onChangeFeatures={setFeatures}
              onToast={showToast}
            />
          )}

          {/* USERS & APPROVALS */}
          {tab === 'users' && (
            <section className="glass-card p-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-base font-black">إدارة المستخدمين والاعتمادات ({filteredProfiles.length})</h2>
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dsae-muted)]" />
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="بحث بالاسم، الهاتف، الولاية…"
                      className="glass-input !pr-9 !min-h-[38px] text-xs"
                    />
                  </div>
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                    className="glass-input !w-auto !min-h-[38px] text-xs"
                  >
                    <option value="all">جميع الأدوار</option>
                    <option value="customer">زبون</option>
                    <option value="courier">موصّل / سائق</option>
                    <option value="shop">صاحب متجر</option>
                    <option value="company">شركة توصيل</option>
                    <option value="founder">المؤسس</option>
                    <option value="deputy">نائب المؤسس</option>
                    <option value="controller">المتحكم</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                {filteredProfiles.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-4 text-xs md:flex-row md:items-center"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-[var(--dsae-text)]">
                          {p.full_name || 'بدون اسم'}
                        </span>
                        <span
                          className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold ${STATUS_BADGE[p.status]}`}
                        >
                          {STATUS_LABEL[p.status]}
                        </span>
                        {p.account_suspended && (
                          <span className="rounded-lg border border-rose-500/45 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                            معلّق
                          </span>
                        )}
                      </div>
                      <p className="text-[var(--dsae-muted)] truncate">
                        {ROLE_LABELS[p.role]} · {p.wilaya} {p.commune ? `- ${p.commune}` : ''} · {p.email}
                      </p>
                      {p.phone && (
                        <a
                          href={`tel:${p.phone}`}
                          className="inline-flex items-center gap-1 font-bold text-[var(--dsae-accent)] hover:underline"
                          dir="ltr"
                        >
                          <Phone className="h-3 w-3" />
                          {p.phone}
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {adminUser.role === 'founder' && p.id !== adminUser.id && (
                        <select
                          value={p.role}
                          onChange={(e) => void handleChangeRole(p, e.target.value as UserRole)}
                          className="glass-input !w-auto !min-h-[34px] !py-1 text-[11px]"
                        >
                          <option value="customer">زبون</option>
                          <option value="courier">موصّل / سائق</option>
                          <option value="shop">صاحب متجر</option>
                          <option value="company">شركة توصيل</option>
                          <option value="deputy">نائب المؤسس</option>
                          <option value="controller">المتحكم</option>
                        </select>
                      )}
                      {p.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateUserStatus(p, 'approved')}
                          className="btn-accent !min-h-[34px] !px-2.5 text-[11px]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          اعتماد
                        </button>
                      )}
                      {p.status !== 'rejected' && p.id !== adminUser.id && (
                        <button
                          type="button"
                          onClick={() => void handleUpdateUserStatus(p, 'rejected')}
                          className="btn-ghost !min-h-[34px] !px-2.5 text-[11px] text-rose-300 border-rose-500/35"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          رفض
                        </button>
                      )}
                      {p.id !== adminUser.id && (
                        <button
                          type="button"
                          onClick={() => void handleToggleSuspend(p)}
                          className="btn-ghost !min-h-[34px] !px-2.5 text-[11px]"
                        >
                          <Ban className="h-3.5 w-3.5 text-amber-300" />
                          {p.account_suspended ? 'إلغاء التعليق' : 'تعليق'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SUBSCRIPTIONS & HIDDEN INTERNAL CCP */}
          {tab === 'subscriptions' && (
            <AdminSubscriptionsSection
              adminUser={adminUser}
              allProfiles={profiles}
              onRefreshProfiles={loadAllAdminData}
              onToast={showToast}
            />
          )}

          {/* OPERATIONS: ORDERS & RIDES */}
          {tab === 'operations' && (
            <div className="space-y-6">
              <section className="glass-card p-5 space-y-3">
                <h2 className="text-base font-black flex items-center gap-2">
                  <Package className="h-5 w-5 text-[var(--dsae-accent)]" />
                  طلبات التوصيل والمتاجر ({orders.length})
                </h2>
                {orders.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--dsae-muted)]">لا توجد طلبات مسجّلة.</p>
                ) : (
                  <div className="space-y-2">
                    {orders.map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-3.5 text-xs sm:flex-row sm:items-center"
                      >
                        <div className="space-y-0.5">
                          <p className="font-bold text-[var(--dsae-text)]">
                            {o.details || ORDER_TYPE_LABELS[o.type]}
                          </p>
                          <p className="text-[11px] text-[var(--dsae-muted)]">
                            من: {o.from_location.address || o.from_location.wilaya || '—'} ← إلى:{' '}
                            {o.to_location.address || o.to_location.wilaya || '—'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="tabular-nums font-black text-[var(--dsae-accent)]">
                            {o.fee.toLocaleString('ar-DZ')} د.ج
                          </span>
                          <span className="rounded-lg border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] px-2.5 py-1 text-[10px] font-bold text-[var(--dsae-accent)]">
                            {ORDER_STATUS_LABELS[o.status]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="glass-card p-5 space-y-3">
                <h2 className="text-base font-black flex items-center gap-2">
                  <Car className="h-5 w-5 text-emerald-400" />
                  رحلات التنقّل المباشرة ({rides.length})
                </h2>
                {rides.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--dsae-muted)]">لا توجد رحلات مسجّلة.</p>
                ) : (
                  <div className="space-y-2">
                    {rides.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-3.5 text-xs sm:flex-row sm:items-center"
                      >
                        <div className="space-y-0.5">
                          <p className="font-bold text-[var(--dsae-text)]">
                            {r.pickup_address} ← {r.destination_address}
                          </p>
                          <p className="text-[11px] text-[var(--dsae-muted)] tabular-nums">
                            {r.distance_km} كم · السائق: {r.driver_name || 'لم يُقبل بعد'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="tabular-nums font-black text-[var(--dsae-accent)]">
                            {(r.agreed_fare ?? r.proposed_fare).toLocaleString('ar-DZ')} د.ج
                          </span>
                          <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                            {RIDE_STATUS_LABELS[r.status]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 inset-x-4 z-50 mx-auto max-w-md rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-panel)]/95 px-4 py-3 text-center text-xs font-bold text-[var(--dsae-text)] shadow-2xl backdrop-blur-xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
