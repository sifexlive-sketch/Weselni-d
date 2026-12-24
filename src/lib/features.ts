import { isStaffRole } from '../constants/subscriptions';
import { supabase } from './supabase';
import type { UserProfile } from '../types';

export interface PlatformFeatures {
  transport_enabled: boolean;
  delivery_enabled: boolean;
  shop_orders_enabled: boolean;
  community_enabled: boolean;
  live_tracking_enabled: boolean;
  subscriptions_enabled: boolean;
  monthly_fee_enforcement: boolean;
  courier_directory_enabled: boolean;
  new_signups_enabled: boolean;
  maintenance_mode: boolean;
}

export const DEFAULT_PLATFORM_FEATURES: PlatformFeatures = {
  transport_enabled: true,
  delivery_enabled: true,
  shop_orders_enabled: true,
  community_enabled: true,
  live_tracking_enabled: true,
  subscriptions_enabled: true,
  monthly_fee_enforcement: true,
  courier_directory_enabled: true,
  new_signups_enabled: true,
  maintenance_mode: false,
};

export interface FeatureMeta {
  key: keyof PlatformFeatures;
  label: string;
  description: string;
  dangerWhenOn?: boolean;
}

export const PLATFORM_FEATURE_LIST: FeatureMeta[] = [
  {
    key: 'delivery_enabled',
    label: 'توصيل الطرود و«اشترِ لي»',
    description: 'السماح للزبائن بإنشاء طلبات توصيل الطرود ومهام الشراء.',
  },
  {
    key: 'shop_orders_enabled',
    label: 'طلبات المتاجر والتسوق',
    description: 'إتاحة الطلب من المتاجر الموثّقة وإدارة منتجاتها.',
  },
  {
    key: 'courier_directory_enabled',
    label: 'دليل العمّال والموصّلين',
    description: 'عرض الموصّلين المتاحين والاتصال المباشر واختيار موصّل محدّد.',
  },
  {
    key: 'transport_enabled',
    label: 'خدمة التنقّل والرحلات',
    description: 'حجز الرحلات والتفاوض على الأسعار مع السائقين.',
  },
  {
    key: 'live_tracking_enabled',
    label: 'خرائط التتبّع المباشر (Live Tracking)',
    description: 'تفعيل صفحة التتبّع المباشر ومشاركة موقع GPS.',
  },
  {
    key: 'community_enabled',
    label: 'المجتمع والمجموعات والرسائل',
    description: 'إتاحة المنشورات والمجموعات والتواصل بين الأعضاء.',
  },
  {
    key: 'subscriptions_enabled',
    label: 'الاشتراكات والدفع (الذهبية)',
    description: 'إظهار باقات الاشتراك ونموذج الدفع عبر البطاقة الذهبية.',
  },
  {
    key: 'monthly_fee_enforcement',
    label: 'فرض رسوم الشهر (2,000 د.ج)',
    description: 'تعليق الحسابات التي تجاوزت 6 أشهر مجانية دون سداد رسوم الشهر.',
  },
  {
    key: 'new_signups_enabled',
    label: 'تسجيل حسابات جديدة',
    description: 'السماح بانضمام زبائن وموصّلين ومتاجر جديدة.',
  },
  {
    key: 'maintenance_mode',
    label: 'وضع الصيانة المؤقت',
    description: 'إيقاف واجهة المستخدمين العاديين مؤقتاً مع بقاء الإدارة تعمل.',
    dangerWhenOn: true,
  },
];

const FEATURES_STORAGE_KEY = 'weselni_platform_features';

function mergeFeatures(raw: unknown): PlatformFeatures {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PLATFORM_FEATURES };
  const obj = raw as Record<string, unknown>;
  const result: PlatformFeatures = { ...DEFAULT_PLATFORM_FEATURES };
  (Object.keys(DEFAULT_PLATFORM_FEATURES) as Array<keyof PlatformFeatures>).forEach((k) => {
    if (typeof obj[k] === 'boolean') {
      result[k] = obj[k] as boolean;
    }
  });
  return result;
}

function readLocalFeatures(): PlatformFeatures {
  try {
    const raw = window.localStorage.getItem(FEATURES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PLATFORM_FEATURES };
    return mergeFeatures(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PLATFORM_FEATURES };
  }
}

function writeLocalFeatures(features: PlatformFeatures): void {
  try {
    window.localStorage.setItem(FEATURES_STORAGE_KEY, JSON.stringify(features));
  } catch {
    // Ignore storage errors
  }
}

export async function loadPlatformFeatures(): Promise<PlatformFeatures> {
  try {
    const { data, error } = await supabase.rpc('get_platform_features');
    if (!error && data && typeof data === 'object') {
      const merged = mergeFeatures(data);
      writeLocalFeatures(merged);
      return merged;
    }
  } catch {
    // Fall back to local features
  }
  return readLocalFeatures();
}

export async function savePlatformFeatures(
  adminUser: UserProfile,
  features: PlatformFeatures
): Promise<{ ok: boolean; syncedRemote: boolean; error?: string }> {
  if (!isStaffRole(adminUser.role)) {
    return { ok: false, syncedRemote: false, error: 'غير مصرح لك بتعديل ميزات المنصة.' };
  }
  writeLocalFeatures(features);
  try {
    const { error } = await supabase
      .from('platform_settings')
      .update({
        features,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 'main');
    if (error) {
      return { ok: true, syncedRemote: false };
    }
    return { ok: true, syncedRemote: true };
  } catch {
    return { ok: true, syncedRemote: false };
  }
}
