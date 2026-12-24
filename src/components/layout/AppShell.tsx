import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Car,
  CreditCard,
  Crown,
  Home,
  LayoutGrid,
  LogOut,
  MapPin,
  Package,
  Phone,
  Receipt,
  Settings,
  ShieldCheck,
  User,
  Users,
  LogIn,
} from 'lucide-react';
import type { AppPage, UserProfile } from '../../types';
import { ROLE_LABELS } from '../../types';
import { PWAInstallButton } from '../pwa/PWAControls';

interface AppShellProps {
  page: AppPage;
  onNavigate: (page: AppPage) => void;
  user: UserProfile | null;
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenSubscriptions?: () => void;
  onOpenMonthlyFee?: () => void;
  onOpenCalendar?: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  page,
  onNavigate,
  user,
  unreadCount,
  onOpenNotifications,
  onOpenSubscriptions,
  onOpenMonthlyFee,
  onOpenCalendar,
  onSignOut,
  children,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const navItems: Array<{
    id: AppPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'community', label: 'المجتمع', icon: Users },
    { id: 'transport', label: 'التنقّل', icon: Car },
    { id: 'services', label: 'الخدمات', icon: LayoutGrid },
    { id: 'map', label: 'التتبّع', icon: MapPin },
    {
      id: 'dash',
      label:
        user?.role === 'founder'
          ? 'الإدارة'
          : user?.role === 'courier' || user?.role === 'shop' || user?.role === 'company'
          ? 'لوحة التحكم'
          : 'طلباتي',
      icon: user?.role === 'founder' ? Crown : Package,
    },
  ];

  return (
    <div className="dsae-canvas flex min-h-dvh flex-col text-[var(--dsae-text)]">
      {/* Sticky Compact Top Bar (<= 60px) */}
      <header className="glass-surface sticky top-0 z-30 border-x-0 border-t-0">
        <div className="mx-auto flex h-[56px] max-w-6xl items-center justify-between gap-3 px-3.5 sm:px-6">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-right"
          >
            <img
              src="/assets/aistudio/file_00000000b60891f48cbc21165557fe22_3e1ffb12.png"
              alt="Weselni dz"
              className="h-9 w-9 shrink-0 rounded-xl border border-[var(--dsae-line-strong)] bg-black object-cover shadow-md"
            />
            <span className="text-lg font-black tracking-tight text-[var(--dsae-text)]">
              Weselni dz
            </span>
          </button>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <PWAInstallButton compact />

            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="الإشعارات"
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-panel)]/80 text-[var(--dsae-text)] transition hover:border-[var(--dsae-line-strong)]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="tabular-nums absolute -top-1 -left-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--dsae-accent)] px-1 text-[10px] font-black text-[var(--dsae-accent-ink)] shadow">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="الإعدادات"
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-panel)]/80 text-[var(--dsae-text)] transition hover:border-[var(--dsae-line-strong)] sm:flex"
            >
              <Settings className="h-4 w-4" />
            </button>

            {/* Account dropdown */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex h-10 max-w-[140px] items-center gap-2 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-panel)]/85 px-2.5 text-xs font-bold text-[var(--dsae-text)] transition hover:border-[var(--dsae-line-strong)] whitespace-nowrap shrink-0 sm:max-w-[170px] sm:px-3"
                aria-expanded={menuOpen}
              >
                <User className="h-4 w-4 shrink-0 text-[var(--dsae-accent)]" />
                <span className="truncate">
                  {user ? user.full_name || 'حسابي' : 'دخول'}
                </span>
              </button>

              {menuOpen && (
                <div className="glass-surface absolute left-0 top-[calc(100%+8px)] z-50 w-60 rounded-2xl border border-[var(--dsae-line-strong)] p-2 shadow-2xl">
                  <div className="mb-1.5 border-b border-[var(--dsae-line)] px-3 py-2">
                    <p className="truncate text-sm font-bold text-[var(--dsae-text)]">
                      {user ? user.full_name || user.email : 'زائر'}
                    </p>
                    <p className="text-[11px] text-[var(--dsae-muted)]">
                      {user ? ROLE_LABELS[user.role] : 'سجّل الدخول للوصول الكامل'}
                    </p>
                  </div>

                  {!user ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onNavigate('auth');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-[var(--dsae-text)] hover:bg-[var(--dsae-accent-soft)]"
                      >
                        <LogIn className="h-4 w-4 text-[var(--dsae-accent)]" />
                        تسجيل الدخول / إنشاء حساب
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenCalendar) onOpenCalendar();
                          else onNavigate('services');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-[var(--dsae-text)] hover:bg-[var(--dsae-accent-soft)]"
                      >
                        <Calendar className="h-4 w-4 text-[var(--dsae-accent)]" />
                        تقويم Google للمواعيد
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onNavigate('dash');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-[var(--dsae-text)] hover:bg-white/5"
                      >
                        <Package className="h-4 w-4 text-[var(--dsae-accent)]" />
                        طلباتي ولوحة التحكم
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenSubscriptions) onOpenSubscriptions();
                          else onNavigate('services');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-[var(--dsae-text)] hover:bg-[var(--dsae-accent-soft)]"
                      >
                        <CreditCard className="h-4 w-4 text-[var(--dsae-accent)]" />
                        الاشتراكات والدفع (الذهبية)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenMonthlyFee) onOpenMonthlyFee();
                          else onNavigate('services');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-[var(--dsae-text)] hover:bg-[var(--dsae-accent-soft)]"
                      >
                        <Receipt className="h-4 w-4 text-[var(--dsae-accent)]" />
                        الضرائب الشهرية (2,000 د.ج)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          if (onOpenCalendar) onOpenCalendar();
                          else onNavigate('services');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-[var(--dsae-text)] hover:bg-[var(--dsae-accent-soft)]"
                      >
                        <Calendar className="h-4 w-4 text-[var(--dsae-accent)]" />
                        تقويم Google للمواعيد
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onNavigate('settings');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm font-semibold text-[var(--dsae-text)] hover:bg-white/5"
                      >
                        <Settings className="h-4 w-4 text-[var(--dsae-accent)]" />
                        حسابي والمظهر (7 مظاهر)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onSignOut();
                        }}
                        className="mt-1 flex w-full items-center gap-2.5 rounded-xl border-t border-[var(--dsae-line)] px-3 py-2.5 pt-3 text-right text-sm font-semibold text-rose-400 hover:bg-rose-500/10"
                      >
                        <LogOut className="h-4 w-4" />
                        تسجيل الخروج
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 pt-5 pb-28 sm:px-6 sm:pt-7">
        {children}
      </main>

      {/* Comprehensive Bottom Footer */}
      <footer className="mt-6 border-t border-[var(--dsae-line)] bg-[var(--dsae-panel)]/55 px-4 pt-8 pb-32 text-xs text-[var(--dsae-muted)] backdrop-blur-md">
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="grid grid-cols-1 gap-5 text-right sm:grid-cols-3">
            {/* Company & Founder */}
            <div className="space-y-2">
              <p className="text-sm font-black text-[var(--dsae-text)]">
                Weselni dz
              </p>
              <p>
                الشركة:{' '}
                <strong className="font-bold text-[var(--dsae-accent)]">
                  SLANDER ELCY®
                </strong>
              </p>
              <p>
                المؤسس:{' '}
                <strong className="font-bold text-[var(--dsae-text)]">
                  سيف بودالي
                </strong>
              </p>
              <p>منصة التوصيل والتنقّل الذكية عبر 69 ولاية جزائرية.</p>
            </div>

            {/* Contact */}
            <div className="space-y-2">
              <p className="text-sm font-bold text-[var(--dsae-text)]">
                تواصل معنا
              </p>
              <a
                href="tel:0795941534"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] px-3 py-2 font-bold text-[var(--dsae-accent)] transition hover:brightness-110"
              >
                <Phone className="h-4 w-4 shrink-0" />
                <span>اتصل بنا:</span>
                <span dir="ltr" className="tabular-nums font-black">
                  0795941534
                </span>
              </a>
              <p>الدعم الفني وتذاكر المساعدة متاحة عبر مركز الخدمات داخل التطبيق.</p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => (onOpenSubscriptions ? onOpenSubscriptions() : onNavigate('services'))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--dsae-accent)] transition hover:brightness-110"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  الاشتراكات والدفع
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenMonthlyFee ? onOpenMonthlyFee() : onNavigate('services'))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 px-3 py-1.5 text-xs font-bold text-[var(--dsae-text)] transition hover:border-[var(--dsae-line-strong)]"
                >
                  <Receipt className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                  الضرائب الشهرية
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('services')}
                  className="text-xs font-bold text-[var(--dsae-accent)] underline-offset-4 hover:underline"
                >
                  فتح مركز الخدمات والدعم
                </button>
              </div>
            </div>

            {/* Important Info */}
            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-sm font-bold text-[var(--dsae-text)]">
                <ShieldCheck className="h-4 w-4 text-[var(--dsae-accent)]" />
                معلومات مهمة
              </p>
              <ul className="space-y-1.5 leading-relaxed">
                <li>• أول 6 أشهر مجانية لكل حساب جديد، ثم رسوم شهرية 2,000 د.ج.</li>
                <li>• الاشتراكات والدفع تتم بأمان عبر البطاقة الذهبية (Edahabia).</li>
                <li>• حماية البيانات وتوثيق الحسابات والوثائق عبر قنوات مشفّرة.</li>
              </ul>
            </div>
          </div>

          <div className="border-t border-[var(--dsae-line)] pt-4 text-center text-[11px] text-[var(--dsae-muted)]">
            <p className="font-semibold text-[var(--dsae-text)]">
              © {new Date().getFullYear()} SLANDER ELCY® — جميع الحقوق محفوظة لمنصة Weselni dz
            </p>
            <p className="mt-1">إدارة وتطوير: المؤسس سيف بودالي</p>
          </div>
        </div>
      </footer>

      {/* Floating Bottom Navigation */}
      <nav
        aria-label="التنقل الرئيسي"
        className="fixed inset-x-0 bottom-0 z-30 flex justify-center px-2.5 pb-safe pointer-events-none"
      >
        <div className="glass-surface pointer-events-auto mb-1 grid w-full max-w-2xl grid-cols-6 items-center gap-0.5 rounded-2xl border border-[var(--dsae-line-strong)]/60 p-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-all whitespace-nowrap ${
                  active
                    ? 'bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]'
                    : 'text-[var(--dsae-muted)] hover:bg-white/5 hover:text-[var(--dsae-text)]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span className="truncate max-w-full text-[10px] font-bold leading-tight sm:text-[11px]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
