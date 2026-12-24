import React, { useEffect, useState } from 'react';
import { Check, Clock, MapPin, Navigation, Package, Phone, Truck, User } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { haversineDistanceKm } from '../../constants/algeria';
import {
  ORDER_STATUS_LABELS,
  TRACKING_STAGES,
  type DeliveryOrder,
  type UserProfile,
} from '../../types';
import { DsaeMapCanvas } from '../maps/DsaeMapCanvas';
import type { RouteSummary } from '../maps/RoutePolylineLayer';

interface LiveTrackingViewProps {
  user: UserProfile | null;
  orders: DeliveryOrder[];
  accentColor: string;
  hasMapsKey: boolean;
  onGoAuth: () => void;
  onToast: (msg: string) => void;
}

export const LiveTrackingView: React.FC<LiveTrackingViewProps> = ({
  user,
  orders,
  accentColor,
  hasMapsKey,
  onGoAuth,
  onToast,
}) => {
  const activeOrders = orders.filter((o) =>
    ['accepted', 'picked', 'new', 'shop_pending'].includes(o.status)
  );
  const [selectedId, setSelectedId] = useState<string | null>(
    activeOrders[0]?.id ?? null
  );
  const [liveOrder, setLiveOrder] = useState<DeliveryOrder | null>(
    activeOrders[0] ?? null
  );
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [myLocation, setMyLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      onToast('تحديد الموقع عبر GPS غير مدعوم على هذا الجهاز.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setMyLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        onToast('تم تحديد موقعك الحالي على الخريطة.');
      },
      () => {
        setLocating(false);
        onToast('يرجى السماح بالوصول إلى الموقع من إعدادات المتصفح.');
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  };

  useEffect(() => {
    const found =
      orders.find((o) => o.id === selectedId) ?? activeOrders[0] ?? null;
    setLiveOrder(found);
    if (found && found.id !== selectedId) setSelectedId(found.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, selectedId]);

  useEffect(() => {
    if (!selectedId || !user || user.id.startsWith('local_')) return;
    const channel = supabase
      .channel(`dsae-track-order-${selectedId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'delivery_orders',
          filter: `id=eq.${selectedId}`,
        },
        (payload) => {
          const row = payload.new as {
            lat?: number | null;
            lng?: number | null;
            courier_id?: string | null;
            status: DeliveryOrder['status'];
            tracking_stage: DeliveryOrder['tracking_stage'];
            order_data?: Record<string, unknown>;
            updated_at?: string;
          };
          const data = row.order_data || {};
          setLiveOrder((prev) =>
            prev
              ? {
                  ...prev,
                  lat: row.lat ?? prev.lat,
                  lng: row.lng ?? prev.lng,
                  courier_id: row.courier_id !== undefined ? row.courier_id : prev.courier_id,
                  status: row.status,
                  tracking_stage: row.tracking_stage,
                  courier_name: data.courier_name ? String(data.courier_name) : prev.courier_name,
                  courier_phone: data.courier_phone ? String(data.courier_phone) : prev.courier_phone,
                  courier_vehicle: data.courier_vehicle ? String(data.courier_vehicle) : prev.courier_vehicle,
                  courier_plate: data.courier_plate ? String(data.courier_plate) : prev.courier_plate,
                  customer_name: data.customer_name ? String(data.customer_name) : prev.customer_name,
                  customer_phone: data.customer_phone ? String(data.customer_phone) : prev.customer_phone,
                  updated_at: row.updated_at ?? prev.updated_at,
                }
              : prev
          );
          if (row.status === 'done' || row.status === 'cancelled') {
            onToast('انتهت الرحلة وتم إيقاف التتبع المباشر تلقائياً.');
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [selectedId, user, onToast]);

  if (!user || !liveOrder) {
    return (
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold text-[var(--dsae-accent)]">
              التتبّع المباشر · Live Tracking
            </p>
            <h1 className="mt-1 text-2xl font-black text-[var(--dsae-text)]">
              خريطة التتبّع المباشر
            </h1>
          </div>
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="btn-accent !min-h-[40px] text-xs w-fit"
          >
            <Navigation className="h-3.5 w-3.5" />
            {locating ? 'جاري تحديد موقعك…' : 'تحديد موقعي الآن'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <DsaeMapCanvas
              pickup={myLocation}
              driverLocation={myLocation}
              driverLabel="موقعي الحالي"
              accentColor={accentColor}
              className="h-[420px] w-full lg:h-[500px]"
              zoom={myLocation ? 14 : 6}
              hasMapsKey={hasMapsKey}
            />
          </div>

          <div className="space-y-4 lg:col-span-4">
            <div className="glass-card flex flex-col items-center justify-center p-6 text-center">
              {!user ? (
                <>
                  <MapPin className="mb-3 h-9 w-9 text-[var(--dsae-accent)]" />
                  <h2 className="text-base font-bold text-[var(--dsae-text)]">
                    سجّل الدخول لتتبّع طلباتك مباشرة
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--dsae-muted)]">
                    بعد تسجيل الدخول، تابع حركة الموصّل والمسار المباشر والوقت المتوقع للوصول لحظة بلحظة.
                  </p>
                  <button type="button" onClick={onGoAuth} className="btn-accent mt-4 w-full text-xs">
                    تسجيل الدخول
                  </button>
                </>
              ) : (
                <>
                  <Package className="mb-3 h-9 w-9 text-[var(--dsae-accent)] opacity-80" />
                  <h2 className="text-base font-bold text-[var(--dsae-text)]">
                    لا توجد توصيلة جارية حالياً
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--dsae-muted)]">
                    بمجرد قبول موصّل لطلبك وتفعيل مشاركة GPS من لوحته، سيظهر موقعه ومساره المباشر على هذه الخريطة فوراً.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stageIdx = TRACKING_STAGES.findIndex(
    (s) => s.id === liveOrder.tracking_stage
  );
  const pickupCoords =
    liveOrder.from_location?.lat != null && liveOrder.from_location?.lng != null
      ? { lat: liveOrder.from_location.lat, lng: liveOrder.from_location.lng }
      : null;
  const destCoords =
    liveOrder.to_location?.lat != null && liveOrder.to_location?.lng != null
      ? { lat: liveOrder.to_location.lat, lng: liveOrder.to_location.lng }
      : null;
  const driverCoords =
    liveOrder.lat != null && liveOrder.lng != null
      ? { lat: liveOrder.lat, lng: liveOrder.lng }
      : null;

  const etaMins = routeSummary?.durationMillis
    ? Math.max(1, Math.round(routeSummary.durationMillis / 60000))
    : driverCoords && destCoords
    ? Math.max(2, Math.round(haversineDistanceKm(driverCoords, destCoords) * 2.5))
    : null;

  const distKm = routeSummary?.distanceMeters
    ? (routeSummary.distanceMeters / 1000).toFixed(1)
    : driverCoords && destCoords
    ? haversineDistanceKm(driverCoords, destCoords).toFixed(1)
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-[var(--dsae-accent)]">
            التتبّع المباشر · Realtime GPS
          </p>
          <h1 className="mt-1 text-2xl font-black text-[var(--dsae-text)]">
            تتبّع الطلب #{liveOrder.id.slice(-6)}
          </h1>
        </div>
        {activeOrders.length > 1 && (
          <select
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="glass-input sm:w-64"
          >
            {activeOrders.map((o) => (
              <option key={o.id} value={o.id}>
                طلب #{o.id.slice(-6)} — {ORDER_STATUS_LABELS[o.status]}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Stage Timeline */}
      <div className="glass-card p-5">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {TRACKING_STAGES.map((stage, idx) => {
            const reached = idx <= stageIdx;
            return (
              <div
                key={stage.id}
                className={`flex flex-col items-center gap-1.5 text-center ${
                  reached ? 'text-[var(--dsae-accent)]' : 'text-[var(--dsae-muted)]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold ${
                    reached
                      ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)]'
                      : 'border-[var(--dsae-line)]'
                  }`}
                >
                  {reached ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <span className="text-[11px] font-bold leading-tight">
                  {stage.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Map + Info */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <DsaeMapCanvas
            pickup={driverCoords ?? pickupCoords}
            destination={destCoords}
            driverLocation={driverCoords}
            driverLabel={liveOrder.courier_name || 'الموصّل الآن'}
            accentColor={accentColor}
            onRouteSummary={setRouteSummary}
            className="h-[420px] w-full lg:h-[500px]"
            hasMapsKey={hasMapsKey}
          />
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="glass-card space-y-3 p-5">
            <h2 className="text-base font-bold text-[var(--dsae-text)]">
              تفاصيل المسار
            </h2>
            <div className="space-y-2 text-xs">
              <p className="text-[var(--dsae-muted)]">
                <strong className="text-[var(--dsae-text)]">الاستلام:</strong>{' '}
                {liveOrder.from_location.wilaya} {liveOrder.from_location.commune}{' '}
                {liveOrder.from_location.address}
              </p>
              <p className="text-[var(--dsae-muted)]">
                <strong className="text-[var(--dsae-text)]">التسليم:</strong>{' '}
                {liveOrder.to_location.wilaya} {liveOrder.to_location.commune}{' '}
                {liveOrder.to_location.address}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-[var(--dsae-line)] pt-3 text-center">
              <div className="rounded-xl bg-[var(--dsae-bg)]/50 p-3">
                <Clock className="mx-auto mb-1 h-4 w-4 text-[var(--dsae-accent)]" />
                <p className="text-[11px] text-[var(--dsae-muted)]">الوقت المتوقع</p>
                <p className="tabular-nums text-sm font-black text-[var(--dsae-text)]">
                  {etaMins ? `${etaMins} د` : '—'}
                </p>
              </div>
              <div className="rounded-xl bg-[var(--dsae-bg)]/50 p-3">
                <Navigation className="mx-auto mb-1 h-4 w-4 text-[var(--dsae-accent)]" />
                <p className="text-[11px] text-[var(--dsae-muted)]">المسافة المتبقية</p>
                <p className="tabular-nums text-sm font-black text-[var(--dsae-text)]">
                  {distKm ? `${distKm} كم` : '—'}
                </p>
              </div>
            </div>

            <div className="border-t border-[var(--dsae-line)] pt-3 text-xs text-[var(--dsae-muted)]">
              {driverCoords ? (
                <p className="text-emerald-300 font-semibold">
                  يتم تحديث موقع الموصّل لحظياً عبر Supabase Realtime.
                </p>
              ) : (
                <p>في انتظار بدء الموصّل لمشاركة موقعه عبر GPS.</p>
              )}
            </div>
          </div>

          {(liveOrder.courier_name || liveOrder.courier_phone) && user.role !== 'courier' && (
            <div className="glass-card space-y-2.5 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--dsae-accent)]">
                <Truck className="h-4 w-4" />
                <span>الموصّل المسؤول</span>
              </div>
              <p className="text-sm font-black text-[var(--dsae-text)]">
                {liveOrder.courier_name || 'موصّل Weselni dz'}
              </p>
              {(liveOrder.courier_vehicle || liveOrder.courier_plate) && (
                <p className="text-xs text-[var(--dsae-muted)]">
                  {[liveOrder.courier_vehicle, liveOrder.courier_plate].filter(Boolean).join(' · ')}
                </p>
              )}
              {liveOrder.courier_phone && (
                <a
                  href={`tel:${liveOrder.courier_phone}`}
                  className="btn-accent !min-h-[38px] w-full text-xs"
                  dir="ltr"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{liveOrder.courier_phone}</span>
                </a>
              )}
            </div>
          )}

          {(liveOrder.customer_name || liveOrder.customer_phone) && user.role === 'courier' && (
            <div className="glass-card space-y-2.5 p-5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--dsae-accent)]">
                <User className="h-4 w-4" />
                <span>بيانات الزبون</span>
              </div>
              <p className="text-sm font-black text-[var(--dsae-text)]">
                {liveOrder.customer_name || 'زبون Weselni dz'}
              </p>
              {liveOrder.customer_phone && (
                <a
                  href={`tel:${liveOrder.customer_phone}`}
                  className="btn-accent !min-h-[38px] w-full text-xs"
                  dir="ltr"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>{liveOrder.customer_phone}</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
