import type { SubscriptionPlanId, UserProfile } from '../types';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  durationMonths: number;
  durationDays: number;
  priceDzd: number;
  badge?: string;
  features: string[];
}

export const FREE_TRIAL_MONTHS = 6;
export const MONTHLY_ACCOUNT_FEE_DZD = 2000;

export type PlanFeatureCategory =
  | 'التنقّل والتوصيل'
  | 'الظهور والأولوية'
  | 'الأمان والتتبّع'
  | 'الأعمال والتقارير';

export interface PlanFeature {
  id: number;
  title: string;
  description: string;
  category: PlanFeatureCategory;
  minPlan: SubscriptionPlanId;
}

export const PLAN_ORDER: Record<SubscriptionPlanId, number> = {
  monthly: 1,
  quarterly: 2,
  yearly: 3,
};

export function planIncludes(
  planId: SubscriptionPlanId,
  minPlan: SubscriptionPlanId
): boolean {
  return PLAN_ORDER[planId] >= PLAN_ORDER[minPlan];
}

export const PLAN_FEATURES_20: PlanFeature[] = [
  // Monthly Plan — Core 7 features
  {
    id: 1,
    title: 'أولوية ظهور الطلبات والرحلات',
    description: 'رفع ترتيب طلباتك أو عروضك أمام السائقين والموصّلين.',
    category: 'الظهور والأولوية',
    minPlan: 'monthly',
  },
  {
    id: 2,
    title: 'تتبّع مباشر على الخريطة (Live Tracking)',
    description: 'متابعة مسار السائق أو الموصّل خطوة بخطوة حتى الوصول.',
    category: 'الأمان والتتبّع',
    minPlan: 'monthly',
  },
  {
    id: 3,
    title: 'دليل العمّال والموصّلين والاتصال المباشر',
    description: 'تصفّح الموصّلين المعتمدين حسب الولاية والاتصال بهم فوراً.',
    category: 'التنقّل والتوصيل',
    minPlan: 'monthly',
  },
  {
    id: 4,
    title: 'إشعارات فورية بتحديثات الطلب',
    description: 'تنبيهات لحظية عند قبول السائق، التجهيز، أو الوصول.',
    category: 'الأمان والتتبّع',
    minPlan: 'monthly',
  },
  {
    id: 5,
    title: 'اختيار سائق أو موصّل مفضّل',
    description: 'إمكانية توجيه طلبك مباشرة لموصّل تعاملت معه سابقاً.',
    category: 'التنقّل والتوصيل',
    minPlan: 'monthly',
  },
  {
    id: 6,
    title: 'إحصائيات وتقارير الحساب الأساسية',
    description: 'ملخص عدد الطلبات والرحلات المكتملة والإنفاق الشهري.',
    category: 'الأعمال والتقارير',
    minPlan: 'monthly',
  },
  {
    id: 7,
    title: 'دعم فني مباشر عبر مركز الخدمات',
    description: 'أولوية الرد على استفساراتك ومشاكل الطلبات.',
    category: 'الأعمال والتقارير',
    minPlan: 'monthly',
  },

  // Quarterly Plan — +7 features (Total: 14)
  {
    id: 8,
    title: 'توفير 500 د.ج كل 3 أشهر',
    description: 'سعر مخفّض مقارنة بتجديد الباقة الشهرية ثلاث مرات.',
    category: 'الأعمال والتقارير',
    minPlan: 'quarterly',
  },
  {
    id: 9,
    title: 'شارة حساب مميّز وموثّق',
    description: 'تعزيز ثقة الزبائن والمتاجر في حسابك داخل المنصة.',
    category: 'الظهور والأولوية',
    minPlan: 'quarterly',
  },
  {
    id: 10,
    title: 'التفاوض المتقدّم على تسعيرة الرحلات',
    description: 'مرونة كاملة في اقتراح ومقارنة عروض أسعار السائقين.',
    category: 'التنقّل والتوصيل',
    minPlan: 'quarterly',
  },
  {
    id: 11,
    title: 'جدولة الطلبات والرحلات مسبقاً',
    description: 'حجز رحلة أو توصيل لتاريخ ووقت محدّد بكل سهولة.',
    category: 'التنقّل والتوصيل',
    minPlan: 'quarterly',
  },
  {
    id: 12,
    title: 'حفظ العناوين والمسارات المفضّلة',
    description: 'الوصول السريع لمساراتك اليومية مثل البيت والعمل بلمسة واحدة.',
    category: 'التنقّل والتوصيل',
    minPlan: 'quarterly',
  },
  {
    id: 13,
    title: 'مشاركة رابط التتبّع الآمن',
    description: 'إرسال حالة ومسار الرحلة المباشر للعائلة أو الزبون.',
    category: 'الأمان والتتبّع',
    minPlan: 'quarterly',
  },
  {
    id: 14,
    title: 'إدارة خصومات وعروض خاصة',
    description: 'الاستفادة من عروض موسمية وخصومات حصرية للمشتركين.',
    category: 'الأعمال والتقارير',
    minPlan: 'quarterly',
  },

  // Yearly VIP Plan — +6 features (Total: 20)
  {
    id: 15,
    title: 'توفير 4,000 د.ج سنوياً',
    description: 'أكبر نسبة توفير ممكنة على مدار 12 شهراً كاملاً.',
    category: 'الأعمال والتقارير',
    minPlan: 'yearly',
  },
  {
    id: 16,
    title: 'أولوية VIP قصوى في توزيع الطلبات القريبة',
    description: 'استلام أقرب الطلبات والرحلات قبل غيرك في أوقات الذروة.',
    category: 'الظهور والأولوية',
    minPlan: 'yearly',
  },
  {
    id: 17,
    title: 'ظهور مثبّت أعلى نتائج البحث والمتاجر',
    description: 'صدارة الظهور للمتاجر والموصّلين وشركات التوصيل.',
    category: 'الظهور والأولوية',
    minPlan: 'yearly',
  },
  {
    id: 18,
    title: 'تحليلات أرباح وأداء متقدّمة',
    description: 'متابعة أوقات الذروة والولايات الأكثر طلباً وتوقعات الدخل.',
    category: 'الأعمال والتقارير',
    minPlan: 'yearly',
  },
  {
    id: 19,
    title: 'زر طوارئ ودعم فوري 24/7',
    description: 'خط مباشر للمساعدة الفورية أثناء الرحلات والتوصيلات الحساسة.',
    category: 'الأمان والتتبّع',
    minPlan: 'yearly',
  },
  {
    id: 20,
    title: 'وصول مبكّر لكل الميزات والتحديثات الجديدة',
    description: 'تجربة أحدث أدوات Weselni dz فور إطلاقها قبل الجميع.',
    category: 'الظهور والأولوية',
    minPlan: 'yearly',
  },
];

export function getUnlockedFeaturesCount(planId?: SubscriptionPlanId | null): number {
  if (!planId) return 0;
  return PLAN_FEATURES_20.filter((f) => planIncludes(planId, f.minPlan)).length;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'monthly',
    name: 'الباقة الشهرية',
    durationMonths: 1,
    durationDays: 30,
    priceDzd: 1500,
    features: [
      'تشمل 7 ميزات أساسية كاملة',
      'أولوية ظهور + تتبّع مباشر + دليل الموصّلين',
      'إشعارات فورية ودعم فني مباشر',
    ],
  },
  {
    id: 'quarterly',
    name: 'الباقة الثلاثية (3 أشهر)',
    durationMonths: 3,
    durationDays: 90,
    priceDzd: 4000,
    badge: 'الأكثر طلباً',
    features: [
      'تشمل 14 ميزة (الكل من الشهرية + 7 إضافية)',
      'توفير 500 د.ج + شارة موثّق + جدولة مسبقة',
      'حفظ المسارات + مشاركة رابط التتبّع الآمن',
    ],
  },
  {
    id: 'yearly',
    name: 'الباقة السنوية VIP (12 شهراً)',
    durationMonths: 12,
    durationDays: 365,
    priceDzd: 14000,
    badge: 'أفضل توفير',
    features: [
      'تشمل جميع الـ 20 ميزة بدون أي قيود',
      'توفير 4,000 د.ج + أولوية VIP قصوى',
      'تحليلات متقدّمة + دعم وطوارئ 24/7',
    ],
  },
];

export const STAFF_ROLES = new Set(['founder', 'deputy', 'controller']);

export function isStaffRole(role?: string | null): boolean {
  return Boolean(role && STAFF_ROLES.has(role));
}

export function maskEdahabiaCard(raw: string): {
  valid: boolean;
  last4: string;
  masked: string;
} {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 12 || digits.length > 19) {
    return { valid: false, last4: '', masked: '' };
  }
  const last4 = digits.slice(-4);
  return {
    valid: true,
    last4,
    masked: `•••• •••• •••• ${last4}`,
  };
}

export interface MonthlyFeeStatus {
  isExempt: boolean;
  inFreeTrial: boolean;
  isPaid: boolean;
  isSuspended: boolean;
  trialEndsAt: string;
  daysLeftInTrial: number;
  feePaidUntil: string | null;
}

export function evaluateMonthlyFeeStatus(user: UserProfile | null): MonthlyFeeStatus {
  const now = Date.now();
  if (!user || isStaffRole(user.role)) {
    return {
      isExempt: true,
      inFreeTrial: false,
      isPaid: true,
      isSuspended: false,
      trialEndsAt: new Date(now).toISOString(),
      daysLeftInTrial: 0,
      feePaidUntil: null,
    };
  }

  const createdMs = user.created_at ? new Date(user.created_at).getTime() : now;
  const safeCreatedMs = Number.isFinite(createdMs) ? createdMs : now;
  const trialEndDate = new Date(safeCreatedMs);
  trialEndDate.setMonth(trialEndDate.getMonth() + FREE_TRIAL_MONTHS);
  const trialEndMs = trialEndDate.getTime();

  const daysLeftInTrial = Math.max(0, Math.ceil((trialEndMs - now) / (1000 * 60 * 60 * 24)));
  const inFreeTrial = now < trialEndMs;

  const feePaidUntil = user.monthly_fee_paid_until ?? null;
  const feePaidMs = feePaidUntil ? new Date(feePaidUntil).getTime() : 0;
  const isPaid = Boolean(feePaidUntil && Number.isFinite(feePaidMs) && feePaidMs > now);

  const isSuspended = Boolean(user.account_suspended) || (!inFreeTrial && !isPaid);

  return {
    isExempt: false,
    inFreeTrial,
    isPaid,
    isSuspended,
    trialEndsAt: trialEndDate.toISOString(),
    daysLeftInTrial,
    feePaidUntil,
  };
}
