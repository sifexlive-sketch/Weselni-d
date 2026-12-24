-- DSAE — Delivery Sam Algeria EFS
-- Supabase SQL Schema, RLS Policies, Storage Bucket & Realtime Setup
-- Run this script once in your Supabase project's SQL Editor:
-- https://supabase.com/dashboard/project/ziljgfllqaaedbqtqjgk/sql

create extension if not exists pgcrypto;

-- 1. Profiles & Roles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  phone text default '',
  phone_verified boolean not null default false,
  role text not null default 'customer' check (role in ('customer','courier','company','shop','founder','deputy','controller')),
  status text not null default 'approved' check (status in ('pending','approved','rejected')),
  wilaya text not null default '',
  commune text not null default '',
  address text not null default '',
  vehicle text,
  plate_number text,
  company_name text,
  shop_name text,
  company_id uuid references public.profiles(id) on delete set null,
  commercial_register text,
  drivers_count integer default 0,
  monthly_shipments integer default 0,
  delivery_rate integer default 300,
  rating_avg numeric(3,2) default 5.00,
  theme text default 'royal',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('founder','deputy','controller')
      and status = 'approved'
  );
$$;

drop policy if exists "profiles_read_own_or_public_shops" on public.profiles;
create policy "profiles_read_own_or_public_shops" on public.profiles
for select using (
  auth.uid() = id
  or status = 'approved' and role in ('shop','company','courier')
  or public.is_staff()
);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
for insert with check (
  auth.uid() = id
  and role in ('customer','courier','company','shop')
);

drop policy if exists "profiles_update_self_safe" on public.profiles;
create policy "profiles_update_self_safe" on public.profiles
for update using (auth.uid() = id or public.is_staff())
with check (
  public.is_staff()
  or (
    auth.uid() = id
    and role in ('customer','courier','company','shop')
  )
);

-- 2. Shop Products
create table if not exists public.shop_products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  price integer not null check (price > 0),
  available boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.shop_products enable row level security;

drop policy if exists "shop_products_read_all" on public.shop_products;
create policy "shop_products_read_all" on public.shop_products
for select using (true);

drop policy if exists "shop_products_manage_owner" on public.shop_products;
create policy "shop_products_manage_owner" on public.shop_products
for all using (auth.uid() = shop_id or public.is_staff())
with check (auth.uid() = shop_id or public.is_staff());

-- 3. Delivery Orders
create table if not exists public.delivery_orders (
  id text primary key default ('ord_' || substr(replace(gen_random_uuid()::text,'-',''),1,12)),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  courier_id uuid references public.profiles(id) on delete set null,
  shop_id uuid references public.profiles(id) on delete set null,
  status text not null default 'new' check (status in ('shop_pending','new','accepted','picked','done','rejected','cancelled')),
  tracking_stage text not null default 'sent' check (tracking_stage in ('sent','viewed','approved','preparing','delivering','delivered')),
  order_data jsonb not null default '{}'::jsonb,
  rejected_by uuid[] not null default '{}',
  lat double precision,
  lng double precision,
  accuracy double precision,
  scheduled_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.delivery_orders enable row level security;

drop policy if exists "orders_select_authorized" on public.delivery_orders;
create policy "orders_select_authorized" on public.delivery_orders
for select using (
  auth.uid() = customer_id
  or auth.uid() = courier_id
  or auth.uid() = shop_id
  or (status = 'new' and exists (select 1 from public.profiles where id = auth.uid() and role = 'courier' and status = 'approved'))
  or public.is_staff()
);

drop policy if exists "orders_insert_customer" on public.delivery_orders;
create policy "orders_insert_customer" on public.delivery_orders
for insert with check (auth.uid() = customer_id);

drop policy if exists "orders_update_participants" on public.delivery_orders;
create policy "orders_update_participants" on public.delivery_orders
for update using (
  auth.uid() = customer_id
  or auth.uid() = courier_id
  or auth.uid() = shop_id
  or (status = 'new' and exists (select 1 from public.profiles where id = auth.uid() and role = 'courier' and status = 'approved'))
  or public.is_staff()
);

-- 4. Ride-Hailing Requests & Offers
create table if not exists public.rides (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  driver_id uuid references public.profiles(id) on delete set null,
  pickup_address text not null,
  pickup_lat double precision not null,
  pickup_lng double precision not null,
  destination_address text not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  vehicle_category text not null check (vehicle_category in ('economy','comfort','moto','truck')),
  distance_km numeric(8,2) not null default 0,
  eta_minutes integer not null default 0,
  estimated_fare integer not null default 0,
  proposed_fare integer not null default 0,
  agreed_fare integer,
  payment_method text not null default 'cash' check (payment_method in ('cash','wallet')),
  scheduled_at timestamptz,
  status text not null default 'searching' check (status in ('searching','offered','accepted','arriving','in_progress','completed','cancelled')),
  driver_lat double precision,
  driver_lng double precision,
  driver_name text,
  driver_phone text,
  driver_vehicle text,
  driver_plate text,
  driver_rating numeric(3,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rides enable row level security;

drop policy if exists "rides_select" on public.rides;
create policy "rides_select" on public.rides
for select using (
  auth.uid() = customer_id
  or auth.uid() = driver_id
  or (status in ('searching','offered') and exists (select 1 from public.profiles where id = auth.uid() and role = 'courier' and status = 'approved'))
  or public.is_staff()
);

drop policy if exists "rides_insert" on public.rides;
create policy "rides_insert" on public.rides
for insert with check (auth.uid() = customer_id);

drop policy if exists "rides_update" on public.rides;
create policy "rides_update" on public.rides
for update using (
  auth.uid() = customer_id
  or auth.uid() = driver_id
  or (status in ('searching','offered') and exists (select 1 from public.profiles where id = auth.uid() and role = 'courier' and status = 'approved'))
  or public.is_staff()
);

create table if not exists public.ride_offers (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.rides(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  driver_name text not null,
  driver_phone text,
  driver_vehicle text,
  driver_plate text,
  driver_rating numeric(3,2) default 5.00,
  offered_fare integer not null check (offered_fare >= 50),
  eta_minutes integer not null default 5,
  note text,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz not null default now()
);

alter table public.ride_offers enable row level security;

drop policy if exists "ride_offers_select" on public.ride_offers;
create policy "ride_offers_select" on public.ride_offers
for select using (
  auth.uid() = driver_id
  or exists (select 1 from public.rides where id = ride_id and customer_id = auth.uid())
  or public.is_staff()
);

drop policy if exists "ride_offers_insert" on public.ride_offers;
create policy "ride_offers_insert" on public.ride_offers
for insert with check (auth.uid() = driver_id);

drop policy if exists "ride_offers_update" on public.ride_offers;
create policy "ride_offers_update" on public.ride_offers
for update using (
  auth.uid() = driver_id
  or exists (select 1 from public.rides where id = ride_id and customer_id = auth.uid())
  or public.is_staff()
);

-- 5. Notifications
create table if not exists public.delevi_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null default '',
  kind text not null default 'system',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.delevi_notifications enable row level security;

drop policy if exists "notifications_own_read_update" on public.delevi_notifications;
create policy "notifications_own_read_update" on public.delevi_notifications
for select using (auth.uid() = user_id or public.is_staff());

drop policy if exists "notifications_insert_auth" on public.delevi_notifications;
create policy "notifications_insert_auth" on public.delevi_notifications
for insert with check (auth.uid() is not null);

drop policy if exists "notifications_mark_read" on public.delevi_notifications;
create policy "notifications_mark_read" on public.delevi_notifications
for update using (auth.uid() = user_id);

-- 6. Community Tables
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.community_posts enable row level security;
drop policy if exists "community_posts_read" on public.community_posts;
create policy "community_posts_read" on public.community_posts for select using (auth.uid() is not null);
drop policy if exists "community_posts_insert" on public.community_posts;
create policy "community_posts_insert" on public.community_posts for insert with check (auth.uid() = author_id);
drop policy if exists "community_posts_delete" on public.community_posts;
create policy "community_posts_delete" on public.community_posts for delete using (auth.uid() = author_id or public.is_staff());

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
alter table public.community_likes enable row level security;
drop policy if exists "community_likes_all" on public.community_likes;
create policy "community_likes_all" on public.community_likes for all using (auth.uid() is not null) with check (auth.uid() = user_id);

create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.community_comments enable row level security;
drop policy if exists "community_comments_read" on public.community_comments;
create policy "community_comments_read" on public.community_comments for select using (auth.uid() is not null);
drop policy if exists "community_comments_insert" on public.community_comments;
create policy "community_comments_insert" on public.community_comments for insert with check (auth.uid() = author_id);

create table if not exists public.community_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.community_groups enable row level security;
drop policy if exists "community_groups_all" on public.community_groups;
create policy "community_groups_all" on public.community_groups for select using (auth.uid() is not null);
drop policy if exists "community_groups_insert" on public.community_groups;
create policy "community_groups_insert" on public.community_groups for insert with check (auth.uid() = created_by);

create table if not exists public.community_group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.community_groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.community_group_messages enable row level security;
drop policy if exists "community_group_messages_read" on public.community_group_messages;
create policy "community_group_messages_read" on public.community_group_messages for select using (auth.uid() is not null);
drop policy if exists "community_group_messages_insert" on public.community_group_messages;
create policy "community_group_messages_insert" on public.community_group_messages for insert with check (auth.uid() = user_id);

create table if not exists public.community_conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.community_conversations enable row level security;

create table if not exists public.community_conversation_members (
  conversation_id uuid not null references public.community_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (conversation_id, user_id)
);
alter table public.community_conversation_members enable row level security;

create table if not exists public.community_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.community_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.community_messages enable row level security;

drop policy if exists "dm_conv_read" on public.community_conversations;
create policy "dm_conv_read" on public.community_conversations for select using (
  exists (select 1 from public.community_conversation_members m where m.conversation_id = id and m.user_id = auth.uid())
);
drop policy if exists "dm_members_read" on public.community_conversation_members;
create policy "dm_members_read" on public.community_conversation_members for select using (auth.uid() = user_id or public.is_staff());
drop policy if exists "dm_messages_read" on public.community_messages;
create policy "dm_messages_read" on public.community_messages for select using (
  exists (select 1 from public.community_conversation_members m where m.conversation_id = community_messages.conversation_id and m.user_id = auth.uid())
);
drop policy if exists "dm_messages_insert" on public.community_messages;
create policy "dm_messages_insert" on public.community_messages for insert with check (auth.uid() = sender_id);

-- 7. Support, Coupons, Ratings, Wallet, Verification & Anti-Fraud
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null,
  body text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table public.support_tickets enable row level security;
drop policy if exists "support_own_or_staff" on public.support_tickets;
create policy "support_own_or_staff" on public.support_tickets for all using (auth.uid() = user_id or public.is_staff()) with check (auth.uid() = user_id or public.is_staff());

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
alter table public.support_ticket_messages enable row level security;
drop policy if exists "support_msgs_own_or_staff" on public.support_ticket_messages;
create policy "support_msgs_own_or_staff" on public.support_ticket_messages for all using (
  public.is_staff() or exists (select 1 from public.support_tickets t where t.id = ticket_id and t.user_id = auth.uid())
) with check (auth.uid() = sender_id);

create table if not exists public.delevi_coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  description text,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value integer not null check (discount_value > 0),
  max_uses integer not null default 100,
  uses_count integer not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.delevi_coupons enable row level security;
drop policy if exists "coupons_read" on public.delevi_coupons;
create policy "coupons_read" on public.delevi_coupons for select using (auth.uid() is not null);
drop policy if exists "coupons_manage_staff" on public.delevi_coupons;
create policy "coupons_manage_staff" on public.delevi_coupons for all using (public.is_staff()) with check (public.is_staff());

create table if not exists public.delivery_ratings (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.delivery_orders(id) on delete cascade,
  rater_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
alter table public.delivery_ratings enable row level security;
drop policy if exists "ratings_all_auth" on public.delivery_ratings;
create policy "ratings_all_auth" on public.delivery_ratings for select using (auth.uid() is not null);
drop policy if exists "ratings_insert" on public.delivery_ratings;
create policy "ratings_insert" on public.delivery_ratings for insert with check (auth.uid() = rater_id);

create table if not exists public.wallet_accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.wallet_accounts enable row level security;
drop policy if exists "wallet_own_or_staff" on public.wallet_accounts;
create policy "wallet_own_or_staff" on public.wallet_accounts for select using (auth.uid() = user_id or public.is_staff());

create table if not exists public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null,
  description text not null,
  created_at timestamptz not null default now()
);
alter table public.wallet_transactions enable row level security;
drop policy if exists "wallet_tx_own_or_staff" on public.wallet_transactions;
create policy "wallet_tx_own_or_staff" on public.wallet_transactions for select using (auth.uid() = user_id or public.is_staff());

create table if not exists public.wallet_topup_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount >= 100),
  note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.wallet_topup_requests enable row level security;
drop policy if exists "topup_own_or_staff" on public.wallet_topup_requests;
create policy "topup_own_or_staff" on public.wallet_topup_requests for all using (auth.uid() = user_id or public.is_staff()) with check (auth.uid() = user_id or public.is_staff());

create table if not exists public.identity_verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_type text not null,
  document_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.identity_verification_requests enable row level security;
drop policy if exists "identity_own_or_staff" on public.identity_verification_requests;
create policy "identity_own_or_staff" on public.identity_verification_requests for all using (auth.uid() = user_id or public.is_staff()) with check (auth.uid() = user_id or public.is_staff());

create table if not exists public.fraud_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  target_ref text,
  details text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
alter table public.fraud_reports enable row level security;
drop policy if exists "fraud_own_or_staff" on public.fraud_reports;
create policy "fraud_own_or_staff" on public.fraud_reports for all using (auth.uid() = reporter_id or public.is_staff()) with check (auth.uid() = reporter_id or public.is_staff());

-- 8. Storage Bucket for Identity Documents (Private)
insert into storage.buckets (id, name, public)
values ('identity-documents', 'identity-documents', false)
on conflict (id) do nothing;

drop policy if exists "identity_docs_upload_own" on storage.objects;
create policy "identity_docs_upload_own" on storage.objects
for insert with check (
  bucket_id = 'identity-documents'
  and auth.uid()::text = (storage.foldername(name))[1]
);

drop policy if exists "identity_docs_read_own_or_staff" on storage.objects;
create policy "identity_docs_read_own_or_staff" on storage.objects
for select using (
  bucket_id = 'identity-documents'
  and (auth.uid()::text = (storage.foldername(name))[1] or public.is_staff())
);

-- 9. Realtime Publications
do $$
begin
  alter publication supabase_realtime add table public.delivery_orders;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.rides;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ride_offers;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.delevi_notifications;
exception when duplicate_object then null;
end $$;

-- 10. RPC: Review Top-Up Request (Staff Only)
create or replace function public.delevi_review_topup(p_request_id uuid, p_approve boolean, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  req record;
begin
  if not public.is_staff() then
    raise exception 'Unauthorized';
  end if;
  select * into req from public.wallet_topup_requests where id = p_request_id and status = 'pending' for update;
  if not found then
    raise exception 'Request not found or already reviewed';
  end if;
  update public.wallet_topup_requests set status = case when p_approve then 'approved' else 'rejected' end where id = p_request_id;
  if p_approve then
    insert into public.wallet_accounts (user_id, balance)
    values (req.user_id, req.amount)
    on conflict (user_id) do update set balance = wallet_accounts.balance + excluded.balance, updated_at = now();
    insert into public.wallet_transactions (user_id, amount, description)
    values (req.user_id, req.amount, coalesce(nullif(p_note,''), 'اعتماد طلب شحن المحفظة'));
  end if;
  insert into public.delevi_notifications (user_id, title, body, kind)
  values (req.user_id, case when p_approve then 'تم اعتماد شحن المحفظة' else 'تم رفض طلب الشحن' end, coalesce(p_note,''), 'system');
end;
$$;

-- 11. Edahabia Subscriptions, Internal CCP Settings (Admin Only) & Monthly Fee Columns
alter table public.profiles add column if not exists subscription_plan text check (subscription_plan in ('monthly','quarterly','yearly'));
alter table public.profiles add column if not exists subscription_active boolean not null default false;
alter table public.profiles add column if not exists subscription_expires_at timestamptz;
alter table public.profiles add column if not exists monthly_fee_paid_until timestamptz;
alter table public.profiles add column if not exists account_suspended boolean not null default false;

create table if not exists public.platform_settings (
  id text primary key default 'main',
  ccp_account text not null default '0045527242',
  activation_mode text not null default 'manual' check (activation_mode in ('manual','auto')),
  monthly_fee_dzd integer not null default 2000,
  free_trial_months integer not null default 6,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

drop policy if exists "platform_settings_staff_only" on public.platform_settings;
create policy "platform_settings_staff_only" on public.platform_settings
for all using (public.is_staff()) with check (public.is_staff());

insert into public.platform_settings (id, ccp_account, activation_mode, monthly_fee_dzd, free_trial_months)
values ('main', '0045527242', 'manual', 2000, 6)
on conflict (id) do nothing;

create table if not exists public.edahabia_subscriptions (
  id text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text not null,
  user_role text not null,
  user_phone text default '',
  kind text not null check (kind in ('subscription','monthly_fee')),
  plan_id text check (plan_id in ('monthly','quarterly','yearly')),
  amount_dzd integer not null check (amount_dzd > 0),
  card_last4 text not null,
  card_masked text not null,
  cardholder_name text not null,
  reference_code text not null,
  transfer_date text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  activation_mode text not null default 'manual' check (activation_mode in ('manual','auto')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text
);

alter table public.edahabia_subscriptions enable row level security;

drop policy if exists "edahabia_subs_read" on public.edahabia_subscriptions;
create policy "edahabia_subs_read" on public.edahabia_subscriptions
for select using (auth.uid() = user_id or public.is_staff());

drop policy if exists "edahabia_subs_insert" on public.edahabia_subscriptions;
create policy "edahabia_subs_insert" on public.edahabia_subscriptions
for insert with check (auth.uid() = user_id);

drop policy if exists "edahabia_subs_staff_update" on public.edahabia_subscriptions;
create policy "edahabia_subs_staff_update" on public.edahabia_subscriptions
for update using (public.is_staff()) with check (public.is_staff());

create or replace function public.get_activation_mode()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select activation_mode from public.platform_settings where id = 'main'), 'manual');
$$;
grant execute on function public.get_activation_mode() to anon, authenticated;

-- 12. Admin Platform Feature Controls (publicly readable booleans via RPC; CCP stays staff-only)
alter table public.platform_settings add column if not exists features jsonb not null default '{}'::jsonb;

create or replace function public.get_platform_features()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select features from public.platform_settings where id = 'main'), '{}'::jsonb);
$$;
grant execute on function public.get_platform_features() to anon, authenticated;
