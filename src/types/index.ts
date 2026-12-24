import type { ThemeId } from '../constants/themes';
import type { VehicleCategoryId } from '../constants/algeria';

export type UserRole =
  | 'customer'
  | 'courier'
  | 'company'
  | 'shop'
  | 'founder'
  | 'deputy'
  | 'controller';

export type AccountStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'shop_pending'
  | 'new'
  | 'accepted'
  | 'picked'
  | 'done'
  | 'rejected'
  | 'cancelled';

export type OrderType = 'package' | 'errand' | 'shop';

export type TrackingStage =
  | 'sent'
  | 'viewed'
  | 'approved'
  | 'preparing'
  | 'delivering'
  | 'delivered';

export type PaymentMethod = 'cash' | 'wallet';

export type AppPage =
  | 'home'
  | 'community'
  | 'transport'
  | 'services'
  | 'map'
  | 'dash'
  | 'settings'
  | 'auth'
  | 'onboarding';

export const ROLE_LABELS: Record<UserRole, string> = {
  customer: 'زبون',
  courier: 'موصّل / سائق',
  company: 'شركة توصيل',
  shop: 'صاحب متجر',
  founder: 'المؤسس',
  deputy: 'نائب المؤسس',
  controller: 'المتحكم',
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  shop_pending: 'بانتظار المتجر',
  new: 'بانتظار موصّل',
  accepted: 'قبله الموصّل',
  picked: 'قيد التوصيل',
  done: 'تم التسليم',
  rejected: 'مرفوض',
  cancelled: 'ملغى',
};

export const ORDER_TYPE_LABELS: Record<OrderType, string> = {
  package: 'توصيل طرد',
  errand: 'اشترِ لي',
  shop: 'طلب من متجر',
};

export const TRACKING_STAGES: Array<{ id: TrackingStage; label: string }> = [
  { id: 'sent', label: 'تم إرسال' },
  { id: 'viewed', label: 'تم مشاهدة' },
  { id: 'approved', label: 'تم موافقة' },
  { id: 'preparing', label: 'جار التجهيز' },
  { id: 'delivering', label: 'قيد التوصيل' },
  { id: 'delivered', label: 'وصل' },
];

export interface UserProfile {
  id: string;
  email: string;
  role: UserRole;
  full_name: string;
  phone: string;
  phone_verified?: boolean;
  wilaya: string;
  commune: string;
  address: string;
  status: AccountStatus;
  vehicle?: string | null;
  plate_number?: string | null;
  company_name?: string | null;
  shop_name?: string | null;
  company_id?: string | null;
  commercial_register?: string | null;
  drivers_count?: number | null;
  monthly_shipments?: number | null;
  delivery_rate?: number | null;
  rating_avg?: number | null;
  theme?: ThemeId | null;
  onboarding_completed?: boolean;
  subscription_plan?: SubscriptionPlanId | null;
  subscription_active?: boolean;
  subscription_expires_at?: string | null;
  monthly_fee_paid_until?: string | null;
  account_suspended?: boolean;
  created_at?: string;
}

export type SubscriptionPlanId = 'monthly' | 'quarterly' | 'yearly';
export type SubscriptionActivationMode = 'manual' | 'auto';
export type SubscriptionRequestKind = 'subscription' | 'monthly_fee';
export type SubscriptionRequestStatus = 'pending' | 'approved' | 'rejected';

export interface SubscriptionRequest {
  id: string;
  user_id: string;
  user_name: string;
  user_role: UserRole;
  user_phone: string;
  kind: SubscriptionRequestKind;
  plan_id?: SubscriptionPlanId | null;
  amount_dzd: number;
  card_last4: string;
  card_masked: string;
  cardholder_name: string;
  reference_code: string;
  transfer_date: string;
  status: SubscriptionRequestStatus;
  activation_mode: SubscriptionActivationMode;
  created_at: string;
  reviewed_at?: string | null;
  reviewed_by?: string | null;
}

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionRequestStatus, string> = {
  pending: 'بانتظار تأكيد وصول المال',
  approved: 'مفعّل — تم تأكيد الدفع',
  rejected: 'مرفوض',
};

export interface OrderAddress {
  wilaya: string;
  commune: string;
  address: string;
  lat?: number | null;
  lng?: number | null;
}

export interface OrderItem {
  id?: string;
  name: string;
  price: number;
  qty: number;
}

export interface DeliveryOrder {
  id: string;
  customer_id: string;
  courier_id?: string | null;
  shop_id?: string | null;
  type: OrderType;
  status: OrderStatus;
  tracking_stage: TrackingStage;
  details: string;
  items: OrderItem[];
  from_location: OrderAddress;
  to_location: OrderAddress;
  fee: number;
  payment_method: PaymentMethod;
  coupon_code?: string | null;
  scheduled_at?: string | null;
  delivered_at?: string | null;
  lat?: number | null;
  lng?: number | null;
  updated_at?: string | null;
  created_at: string;
  rejected_by?: string[];
  courier_name?: string | null;
  courier_phone?: string | null;
  courier_vehicle?: string | null;
  courier_plate?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  preferred_courier_id?: string | null;
  order_data?: Record<string, unknown>;
}

export interface ShopProduct {
  id: string;
  shop_id: string;
  name: string;
  description?: string | null;
  price: number;
  available: boolean;
  created_at: string;
}

export type RideStatus =
  | 'searching'
  | 'offered'
  | 'accepted'
  | 'arriving'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export const RIDE_STATUS_LABELS: Record<RideStatus, string> = {
  searching: 'جاري البحث عن سائق',
  offered: 'وصلت عروض أسعار',
  accepted: 'تم قبول الرحلة',
  arriving: 'السائق في الطريق إليك',
  in_progress: 'الرحلة جارية',
  completed: 'تم إكمال الرحلة',
  cancelled: 'ملغاة',
};

export interface RideRequest {
  id: string;
  customer_id: string;
  driver_id?: string | null;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  destination_address: string;
  destination_lat: number;
  destination_lng: number;
  vehicle_category: VehicleCategoryId;
  distance_km: number;
  eta_minutes: number;
  estimated_fare: number;
  proposed_fare: number;
  agreed_fare?: number | null;
  payment_method: PaymentMethod;
  scheduled_at?: string | null;
  status: RideStatus;
  driver_lat?: number | null;
  driver_lng?: number | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_vehicle?: string | null;
  driver_plate?: string | null;
  driver_rating?: number | null;
  updated_at?: string | null;
  created_at: string;
}

export interface RideOffer {
  id: string;
  ride_id: string;
  driver_id: string;
  driver_name: string;
  driver_phone?: string | null;
  driver_vehicle?: string | null;
  driver_plate?: string | null;
  driver_rating?: number | null;
  offered_fare: number;
  eta_minutes: number;
  note?: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  kind: 'order' | 'ride' | 'offer' | 'tracking' | 'support' | 'community' | 'system';
  read_at?: string | null;
  created_at: string;
}

export interface CommunityPost {
  id: string;
  author_id: string;
  author_name?: string;
  author_role?: UserRole;
  body: string;
  likes_count?: number;
  comments_count?: number;
  created_at: string;
}

export interface CommunityComment {
  id: string;
  post_id: string;
  author_id: string;
  author_name?: string;
  body: string;
  created_at: string;
}

export interface CommunityGroup {
  id: string;
  name: string;
  description?: string | null;
  created_by: string;
  created_at: string;
}

export interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  body: string;
  status: string;
  created_at: string;
}

export interface WalletSummary {
  balance: number;
  transactions: Array<{
    id: string;
    amount: number;
    description: string;
    created_at: string;
  }>;
}

export interface LocationPoint {
  address: string;
  lat: number;
  lng: number;
  wilaya?: string;
}
