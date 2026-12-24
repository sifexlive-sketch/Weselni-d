import React, { useState } from 'react';
import {
  Mail,
  Lock,
  Phone,
  ArrowLeft,
  KeyRound,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { isValidAlgerianPhone, normalizeAlgerianPhone, toE164DZ } from '../../constants/algeria';

interface AuthViewProps {
  onSuccess: () => void;
  onLocalSignup?: (draft: { id: string; email: string; fullName: string; phone: string }) => void;
  onToast: (msg: string) => void;
  defaultTab?: 'signin' | 'signup';
}

export const AuthView: React.FC<AuthViewProps> = ({
  onSuccess,
  onLocalSignup,
  onToast,
  defaultTab = 'signin',
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'otp' | 'phone'>(defaultTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      setBusy(false);
      if (error) {
        if (/email not confirmed/i.test(error.message) && onLocalSignup) {
          onToast('تم التقاط حسابك مؤقتاً — أكمل معلوماتك للدخول مباشرة.');
          onLocalSignup({
            id: `local_${email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
            email: email.trim().toLowerCase(),
            fullName: fullName.trim() || email.trim().split('@')[0],
            phone: normalizeAlgerianPhone(phone),
          });
          return;
        }
        setErrorMsg(error.message);
        return;
      }
      onToast('تم تسجيل الدخول بنجاح');
      onSuccess();
    } catch (err) {
      setBusy(false);
      setErrorMsg(err instanceof Error ? err.message : 'تعذر الاتصال بالخادم.');
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    const cleanPhone = normalizeAlgerianPhone(phone);
    if (!cleanName || !cleanEmail || password.length < 8) {
      setErrorMsg('أدخل الاسم الكامل، البريد الإلكتروني، وكلمة مرور من 8 أحرف على الأقل.');
      return;
    }
    if (cleanPhone && !isValidAlgerianPhone(cleanPhone)) {
      setErrorMsg('رقم الهاتف يجب أن يكون جزائرياً صحيحاً (يبدأ بـ 05 أو 06 أو 07 ومن 10 أرقام).');
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: {
            full_name: cleanName,
            phone: cleanPhone,
          },
        },
      });
      setBusy(false);

      if (error) {
        if (/already registered|already exists/i.test(error.message)) {
          setErrorMsg('هذا البريد الإلكتروني مسجّل مسبقاً. انتقل إلى تبويب «دخول».');
          return;
        }
        if (onLocalSignup) {
          onToast('تم تجهيز حسابك محلياً مؤقتاً — أكمل معلوماتك للدخول مباشرة.');
          onLocalSignup({
            id: `local_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
            email: cleanEmail,
            fullName: cleanName,
            phone: cleanPhone,
          });
          return;
        }
        setErrorMsg(error.message);
        return;
      }

      if (data.session) {
        onToast('تم إنشاء الحساب! أكمل معلوماتك للدخول مباشرة.');
        onSuccess();
      } else if (data.user && onLocalSignup) {
        onToast('تم إنشاء الحساب! أكمل معلوماتك الآن للدخول مباشرة بدون انتظار.');
        onLocalSignup({
          id: data.user.id,
          email: cleanEmail,
          fullName: cleanName,
          phone: cleanPhone,
        });
      } else {
        onToast('تم إنشاء الحساب! أكمل تسجيل الدخول الآن.');
        setMode('signin');
      }
    } catch {
      setBusy(false);
      if (onLocalSignup) {
        onToast('تم تجهيز حسابك محلياً مؤقتاً — أكمل معلوماتك للدخول مباشرة.');
        onLocalSignup({
          id: `local_${cleanEmail.replace(/[^a-z0-9]/g, '_')}`,
          email: cleanEmail,
          fullName: cleanName,
          phone: cleanPhone,
        });
        return;
      }
      setErrorMsg('تعذر الاتصال بخادم المصادقة.');
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const redirectTo = `${window.location.origin}${window.location.pathname}`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        setBusy(false);
        setErrorMsg(`تعذر بدء تسجيل الدخول بحساب Google: ${error.message}`);
      }
      // On success browser redirects to Google OAuth consent screen
    } catch (err) {
      setBusy(false);
      setErrorMsg(
        err instanceof Error
          ? `تعذر بدء الدخول عبر Google: ${err.message}`
          : 'تعذر بدء الدخول عبر Google.'
      );
    }
  };

  const handleSendEmailOtp = async () => {
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg('أدخل البريد الإلكتروني أولاً.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: true },
    });
    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setOtpSent(true);
    onToast('تم إرسال رمز التحقق إلى بريدك الإلكتروني.');
  };

  const handleVerifyEmailOtp = async () => {
    setErrorMsg(null);
    if (!email.trim() || !otpCode.trim()) {
      setErrorMsg('أدخل البريد الإلكتروني ورمز التحقق.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otpCode.trim(),
      type: 'email',
    });
    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    onToast('تم تأكيد البريد الإلكتروني والدخول بنجاح.');
    onSuccess();
  };

  const handleSendPhoneOtp = async () => {
    setErrorMsg(null);
    const cleanPhone = normalizeAlgerianPhone(phone);
    if (!isValidAlgerianPhone(cleanPhone)) {
      setErrorMsg('أدخل رقم هاتف جزائري صحيح (05 / 06 / 07 + 8 أرقام).');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      phone: toE164DZ(cleanPhone),
    });
    setBusy(false);
    if (error) {
      setErrorMsg(`تعذر إرسال SMS (تأكد من تفعيل مزوّد SMS في Supabase): ${error.message}`);
      return;
    }
    setOtpSent(true);
    onToast('تم إرسال رمز SMS إلى رقمك.');
  };

  const handleVerifyPhoneOtp = async () => {
    setErrorMsg(null);
    const cleanPhone = normalizeAlgerianPhone(phone);
    if (!otpCode.trim()) {
      setErrorMsg('أدخل رمز SMS.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({
      phone: toE164DZ(cleanPhone),
      token: otpCode.trim(),
      type: 'sms',
    });
    setBusy(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    onToast('تم تأكيد رقم الهاتف والدخول بنجاح.');
    onSuccess();
  };

  return (
    <div className="mx-auto max-w-lg pt-4 pb-24 sm:pb-12">
      <div className="glass-card p-6 pb-8 sm:p-8">
        <div className="mb-6 text-center">
          <img
            src="/assets/aistudio/file_00000000b60891f48cbc21165557fe22_3e1ffb12.png"
            alt="Weselni dz"
            className="mx-auto mb-3 h-16 w-16 rounded-2xl border border-[var(--dsae-line-strong)] bg-black object-cover shadow-lg"
          />
          <h1 className="text-2xl font-black text-[var(--dsae-text)]">
            مرحباً بك في Weselni dz
          </h1>
          <p className="mt-1.5 text-sm text-[var(--dsae-muted)]">
            سجّل الدخول أو أنشئ حساباً جديداً — بعد أول دخول ستختار نوع حسابك مباشرة.
          </p>
        </div>

        {/* Mode Switch */}
        <div className="mb-5 grid grid-cols-4 gap-1 rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/60 p-1 text-xs font-bold">
          {(
            [
              ['signin', 'دخول'],
              ['signup', 'حساب جديد'],
              ['otp', 'رمز البريد'],
              ['phone', 'SMS'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setErrorMsg(null);
                setOtpSent(false);
                setOtpCode('');
              }}
              className={`min-h-[38px] rounded-lg px-2 transition whitespace-nowrap ${
                mode === id
                  ? 'bg-[var(--dsae-accent)] text-[var(--dsae-accent-ink)]'
                  : 'text-[var(--dsae-muted)] hover:text-[var(--dsae-text)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-200"
          >
            {errorMsg}
          </div>
        )}

        {mode === 'signin' && (
          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[var(--dsae-muted)]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="glass-input !pr-10"
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                كلمة المرور
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[var(--dsae-muted)]" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="glass-input !pr-10"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <button type="submit" disabled={busy} className="btn-accent w-full">
              {busy ? 'جاري الدخول…' : 'تسجيل الدخول'}
              <ArrowLeft className="h-4 w-4" />
            </button>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignUp} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                الاسم الكامل
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: محمد بن علي"
                className="glass-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="glass-input"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                رقم الهاتف الجزائري (05 / 06 / 07)
              </label>
              <input
                type="tel"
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
                كلمة المرور (8 أحرف على الأقل)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="glass-input"
                autoComplete="new-password"
              />
            </div>
            <button type="submit" disabled={busy} className="btn-accent w-full">
              {busy ? 'جاري إنشاء الحساب…' : 'إنشاء الحساب والمتابعة'}
            </button>
          </form>
        )}

        {mode === 'otp' && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[var(--dsae-muted)]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="glass-input !pr-10"
                />
              </div>
            </div>
            {otpSent && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                  رمز التحقق المرسل للبريد
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[var(--dsae-muted)]" />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    className="glass-input !pr-10 tabular-nums"
                    dir="ltr"
                  />
                </div>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void (otpSent ? handleVerifyEmailOtp() : handleSendEmailOtp())}
                className="btn-accent w-full"
              >
                {busy ? 'جاري المعالجة…' : otpSent ? 'تأكيد الرمز والدخول' : 'إرسال رمز إلى البريد'}
              </button>
              {otpSent && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSendEmailOtp()}
                  className="btn-ghost w-full"
                >
                  إعادة إرسال الرمز
                </button>
              )}
            </div>
          </div>
        )}

        {mode === 'phone' && (
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                رقم الهاتف الجزائري (05 / 06 / 07)
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[var(--dsae-muted)]" />
                <input
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0550123456"
                  className="glass-input !pr-10 tabular-nums"
                  dir="ltr"
                />
              </div>
            </div>
            {otpSent && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                  رمز SMS
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                  className="glass-input tabular-nums"
                  dir="ltr"
                />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void (otpSent ? handleVerifyPhoneOtp() : handleSendPhoneOtp())}
                className="btn-accent w-full"
              >
                {busy ? 'جاري المعالجة…' : otpSent ? 'تأكيد رمز SMS' : 'إرسال رمز SMS'}
              </button>
              {otpSent && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSendPhoneOtp()}
                  className="btn-ghost w-full"
                >
                  إعادة إرسال رمز SMS
                </button>
              )}
            </div>
          </div>
        )}

        <div className="my-5 flex items-center gap-3 text-xs text-[var(--dsae-muted)]">
          <div className="h-px flex-1 bg-[var(--dsae-line)]" />
          <span>أو</span>
          <div className="h-px flex-1 bg-[var(--dsae-line)]" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGoogleLogin()}
          className="btn-ghost mb-2 w-full"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          المتابعة عبر Google
        </button>
      </div>
    </div>
  );
};
