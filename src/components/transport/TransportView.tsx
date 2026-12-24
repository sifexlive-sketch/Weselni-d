import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bike,
  Car,
  Clock,
  Phone,
  MessageSquare,
  Star,
  Truck,
  Wallet,
  Banknote,
  Navigation,
  X,
  Check,
  Loader2,
  ArrowUpDown,
  Bookmark,
  Share2,
  ShieldAlert,
  Crown,
  MapPin,
} from 'lucide-react';
import {
  POPULAR_QUICK_ROUTES,
  VEHICLE_CATEGORIES,
  estimateRideFare,
  haversineDistanceKm,
  resolvePlaceCoords,
  type AlgeriaPlace,
  type VehicleCategoryId,
} from '../../constants/algeria';
import {
  evaluateMonthlyFeeStatus,
  getUnlockedFeaturesCount,
  MONTHLY_ACCOUNT_FEE_DZD,
} from '../../constants/subscriptions';
import { supabase, pushNotification } from '../../lib/supabase';
import {
  RIDE_STATUS_LABELS,
  type LocationPoint,
  type PaymentMethod,
  type RideOffer,
  type RideRequest,
  type UserProfile,
} from '../../types';
import { DsaeMapCanvas, type NearbyDriverMarker } from '../maps/DsaeMapCanvas';
import { PlaceSearchInput } from '../maps/PlaceSearchInput';
import type { RouteSummary } from '../maps/RoutePolylineLayer';

interface FavoriteRoute {
  id: string;
  label: string;
  pickup: LocationPoint;
  destination: LocationPoint;
}

const FAV_ROUTES_STORAGE_KEY = 'dsae_favorite_routes';

interface TransportViewProps {
  user: UserProfile | null;
  couriers?: UserProfile[];
  accentColor: string;
  hasMapsKey: boolean;
  onGoAuth: () => void;
  onOpenCommunity: () => void;
  onOpenSubscriptions?: () => void;
  onToast: (msg: string) => void;
}

const VEHICLE_ICONS: Record<VehicleCategoryId, React.ComponentType<{ className?: string }>> = {
  economy: Car,
  comfort: Car,
  moto: Bike,
  truck: Truck,
};

export const TransportView: React.FC<TransportViewProps> = ({
  user,
  couriers = [],
  accentColor,
  hasMapsKey,
  onGoAuth,
  onOpenCommunity,
  onOpenSubscriptions,
  onToast,
}) => {
  const [pickupText, setPickupText] = useState('');
  const [destText, setDestText] = useState('');
  const [pickupPoint, setPickupPoint] = useState<LocationPoint | null>(null);
  const [destPoint, setDestPoint] = useState<LocationPoint | null>(null);
  const [pickingMode, setPickingMode] = useState<'pickup' | 'destination' | null>(null);

  const [vehicle, setVehicle] = useState<VehicleCategoryId>('economy');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [scheduledAt, setScheduledAt] = useState('');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [proposedFare, setProposedFare] = useState<string>('');

  const [activeRide, setActiveRide] = useState<RideRequest | null>(null);
  const [offers, setOffers] = useState<RideOffer[]>([]);
  const [availableRides, setAvailableRides] = useState<RideRequest[]>([]);
  const [driverOfferPrice, setDriverOfferPrice] = useState<Record<string, string>>({});
  const [sharingGps, setSharingGps] = useState(false);
  const [busy, setBusy] = useState(false);
  const [favoriteRoutes, setFavoriteRoutes] = useState<FavoriteRoute[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_ROUTES_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as FavoriteRoute[]) : [];
    } catch {
      return [];
    }
  });
  const watchIdRef = useRef<number | null>(null);
  const activeRideIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeRideIdRef.current = activeRide?.id ?? null;
  }, [activeRide?.id]);

  const isDriver = user?.role === 'courier' && user?.status === 'approved';

  const distanceKm = useMemo(() => {
    if (routeSummary?.distanceMeters) {
      return Math.max(0.5, Number((routeSummary.distanceMeters / 1000).toFixed(2)));
    }
    if (pickupPoint && destPoint) {
      return Math.max(0.8, Number((haversineDistanceKm(pickupPoint, destPoint) * 1.25).toFixed(2)));
    }
    return 0;
  }, [routeSummary, pickupPoint, destPoint]);

  const etaMinutes = useMemo(() => {
    const cat = VEHICLE_CATEGORIES.find((v) => v.id === vehicle) ?? VEHICLE_CATEGORIES[0];
    if (routeSummary?.durationMillis) {
      return Math.max(2, Math.round(routeSummary.durationMillis / 60000) + Math.max(0, cat.etaOffset));
    }
    if (distanceKm > 0) {
      return Math.max(3, Math.round(distanceKm * 2.4) + Math.max(0, cat.etaOffset));
    }
    return 0;
  }, [routeSummary, distanceKm, vehicle]);

  const estimatedFare = useMemo(() => {
    if (distanceKm <= 0) return 0;
    return estimateRideFare(distanceKm, vehicle);
  }, [distanceKm, vehicle]);

  useEffect(() => {
    if (estimatedFare > 0 && !proposedFare) {
      setProposedFare(String(estimatedFare));
    }
  }, [estimatedFare, proposedFare]);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setSharingGps(false);
  }, []);

  useEffect(() => {
    return () => stopGpsWatch();
  }, [stopGpsWatch]);

  // Load current active ride + driver queue from Supabase
  const loadRides = useCallback(async () => {
    if (!user) return;
    if (isDriver) {
      const { data: openData } = await supabase
        .from('rides')
        .select('*')
        .in('status', ['searching', 'offered'])
        .order('created_at', { ascending: false })
        .limit(20);
      setAvailableRides((openData as RideRequest[]) ?? []);

      const { data: mine } = await supabase
        .from('rides')
        .select('*')
        .eq('driver_id', user.id)
        .in('status', ['accepted', 'arriving', 'in_progress'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      setActiveRide((mine as RideRequest) ?? null);
      if (!mine || ['completed', 'cancelled'].includes(mine.status)) {
        stopGpsWatch();
      }
      return;
    }

    const { data: ride } = await supabase
      .from('rides')
      .select('*')
      .eq('customer_id', user.id)
      .in('status', ['searching', 'offered', 'accepted', 'arriving', 'in_progress'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    setActiveRide((ride as RideRequest) ?? null);

    if (ride) {
      const { data: off } = await supabase
        .from('ride_offers')
        .select('*')
        .eq('ride_id', ride.id)
        .order('offered_fare', { ascending: true });
      setOffers((off as RideOffer[]) ?? []);
    } else {
      setOffers([]);
    }
  }, [user, isDriver, stopGpsWatch]);

  useEffect(() => {
    void loadRides();
  }, [loadRides]);

  // Realtime subscription for rides & ride_offers
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`dsae-rides-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'rides' },
        (payload) => {
          const row = payload.new as RideRequest | undefined;
          if (!row?.id) return;
          if (activeRideIdRef.current && row.id === activeRideIdRef.current) {
            setActiveRide(row);
            if (row.status === 'completed' || row.status === 'cancelled') {
              stopGpsWatch();
              setOffers([]);
            }
          } else {
            void loadRides();
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ride_offers' },
        () => {
          void loadRides();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, loadRides, stopGpsWatch]);

  const handleMapPick = (latLng: { lat: number; lng: number }) => {
    const label = `${latLng.lat.toFixed(4)}, ${latLng.lng.toFixed(4)}`;
    if (pickingMode === 'pickup') {
      setPickupPoint({ address: `نقطة على الخريطة (${label})`, lat: latLng.lat, lng: latLng.lng });
      setPickupText(`نقطة محددة (${label})`);
      setProposedFare('');
    } else if (pickingMode === 'destination') {
      setDestPoint({ address: `نقطة على الخريطة (${label})`, lat: latLng.lat, lng: latLng.lng });
      setDestText(`نقطة محددة (${label})`);
      setProposedFare('');
    }
    setPickingMode(null);
  };

  const handleCreateRide = async () => {
    if (!user) {
      onToast('سجّل الدخول أولاً لحجز رحلتك.');
      onGoAuth();
      return;
    }
    if (evaluateMonthlyFeeStatus(user).isSuspended) {
      onToast(
        `حسابك معلّق لعدم دفع الرسوم الشهرية (${MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج بعد 6 أشهر مجانية).`
      );
      onOpenSubscriptions?.();
      return;
    }
    if (!pickupPoint || !destPoint) {
      onToast('حدد نقطة الانطلاق والوجهة أولاً.');
      return;
    }
    const fareNum = Number(proposedFare) || estimatedFare;
    if (!Number.isFinite(fareNum) || fareNum < 50) {
      onToast('أدخل سعراً مقترحاً لا يقل عن 50 د.ج.');
      return;
    }

    setBusy(true);
    const { data, error } = await supabase
      .from('rides')
      .insert({
        customer_id: user.id,
        pickup_address: pickupText || pickupPoint.address,
        pickup_lat: pickupPoint.lat,
        pickup_lng: pickupPoint.lng,
        destination_address: destText || destPoint.address,
        destination_lat: destPoint.lat,
        destination_lng: destPoint.lng,
        vehicle_category: vehicle,
        distance_km: distanceKm,
        eta_minutes: etaMinutes,
        estimated_fare: estimatedFare,
        proposed_fare: Math.round(fareNum),
        payment_method: paymentMethod,
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        status: 'searching',
      })
      .select('*')
      .single();
    setBusy(false);

    if (error) {
      onToast(`تعذر إنشاء طلب الرحلة: ${error.message}`);
      return;
    }

    setActiveRide(data as RideRequest);
    await pushNotification({
      user_id: user.id,
      title: 'تم إرسال طلب الرحلة',
      body: `جاري البحث عن أقرب سائق بسعر مقترح ${Math.round(fareNum)} د.ج.`,
      kind: 'ride',
    });
    onToast('تم إرسال طلبك! جاري البحث عن أقرب سائق.');
  };

  const handleAcceptOffer = async (offer: RideOffer) => {
    if (!activeRide || !user) return;
    setBusy(true);
    const { error } = await supabase
      .from('rides')
      .update({
        driver_id: offer.driver_id,
        driver_name: offer.driver_name,
        driver_phone: offer.driver_phone,
        driver_vehicle: offer.driver_vehicle,
        driver_plate: offer.driver_plate,
        driver_rating: offer.driver_rating ?? 4.9,
        agreed_fare: offer.offered_fare,
        eta_minutes: offer.eta_minutes,
        status: 'accepted',
        updated_at: new Date().toISOString(),
      })
      .eq('id', activeRide.id);

    await supabase.from('ride_offers').update({ status: 'accepted' }).eq('id', offer.id);
    setBusy(false);

    if (error) {
      onToast(error.message);
      return;
    }

    await pushNotification({
      user_id: offer.driver_id,
      title: 'تم قبول عرضك للرحلة',
      body: `تم تثبيت السعر عند ${offer.offered_fare} د.ج — توجه إلى نقطة الانطلاق.`,
      kind: 'offer',
    });
    onToast('تم قبول السائق! يمكنك تتبعه مباشرة على الخريطة.');
    void loadRides();
  };

  const handleCancelRide = async () => {
    if (!activeRide) return;
    stopGpsWatch();
    const { error } = await supabase
      .from('rides')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', activeRide.id);
    if (error) {
      onToast(error.message);
      return;
    }
    setActiveRide(null);
    setOffers([]);
    onToast('تم إلغاء الرحلة.');
  };

  // Driver Actions
  const handleDriverSendOffer = async (ride: RideRequest) => {
    if (!user) return;
    if (evaluateMonthlyFeeStatus(user).isSuspended) {
      onToast(
        `حسابك معلّق لعدم دفع الرسوم الشهرية (${MONTHLY_ACCOUNT_FEE_DZD.toLocaleString('ar-DZ')} د.ج بعد 6 أشهر مجانية).`
      );
      onOpenSubscriptions?.();
      return;
    }
    const raw = Number(driverOfferPrice[ride.id] || ride.proposed_fare || ride.estimated_fare);
    if (!Number.isFinite(raw) || raw < 50) {
      onToast('أدخل سعراً صالحاً (50 د.ج على الأقل).');
      return;
    }

    const { error } = await supabase.from('ride_offers').insert({
      ride_id: ride.id,
      driver_id: user.id,
      driver_name: user.full_name || 'سائق Weselni dz',
      driver_phone: user.phone || null,
      driver_vehicle: user.vehicle || 'سيارة',
      driver_plate: user.plate_number || 'DZ-WESELNI',
      driver_rating: user.rating_avg ?? 4.9,
      offered_fare: Math.round(raw),
      eta_minutes: 5,
      status: 'pending',
    });

    if (error) {
      onToast(`تعذر إرسال العرض: ${error.message}`);
      return;
    }

    await supabase.from('rides').update({ status: 'offered' }).eq('id', ride.id);
    await pushNotification({
      user_id: ride.customer_id,
      title: 'وصل عرض سعر لرحلتك',
      body: `${user.full_name} اقترح ${Math.round(raw)} د.ج (وصول خلال 5 دقائق).`,
      kind: 'offer',
    });
    onToast('تم إرسال عرض السعر للزبون!');
    void loadRides();
  };

  const handleToggleDriverGps = () => {
    if (!activeRide || !navigator.geolocation) {
      onToast('GPS غير مدعوم على هذا الجهاز.');
      return;
    }
    if (sharingGps) {
      stopGpsWatch();
      onToast('تم إيقاف مشاركة الموقع.');
      return;
    }
    setSharingGps(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        void supabase
          .from('rides')
          .update({
            driver_lat: pos.coords.latitude,
            driver_lng: pos.coords.longitude,
            updated_at: new Date().toISOString(),
          })
          .eq('id', activeRide.id);
      },
      () => {
        stopGpsWatch();
        onToast('اسمح بالوصول إلى GPS لمتابعة بث موقعك.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );
    onToast('بدأ بث موقعك المباشر للزبون.');
  };

  const handleDriverUpdateRideStatus = async (status: RideRequest['status']) => {
    if (!activeRide) return;
    if (status === 'completed' || status === 'cancelled') stopGpsWatch();
    const { error } = await supabase
      .from('rides')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', activeRide.id);
    if (error) {
      onToast(error.message);
      return;
    }
    await pushNotification({
      user_id: activeRide.customer_id,
      title: 'تحديث حالة الرحلة',
      body: RIDE_STATUS_LABELS[status],
      kind: 'tracking',
    });
    void loadRides();
  };

  const mapPickup = activeRide
    ? { lat: activeRide.pickup_lat, lng: activeRide.pickup_lng }
    : pickupPoint;
  const mapDest = activeRide
    ? { lat: activeRide.destination_lat, lng: activeRide.destination_lng }
    : destPoint;
  const mapDriver =
    activeRide?.driver_lat != null && activeRide?.driver_lng != null
      ? { lat: activeRide.driver_lat, lng: activeRide.driver_lng }
      : null;

  const isRideAccepted =
    activeRide && ['accepted', 'arriving', 'in_progress'].includes(activeRide.status);

  // Driver approaches pickup while accepted/arriving, then drives to destination while in_progress
  const driverTarget = isRideAccepted
    ? activeRide.status === 'in_progress'
      ? { lat: activeRide.destination_lat, lng: activeRide.destination_lng }
      : { lat: activeRide.pickup_lat, lng: activeRide.pickup_lng }
    : null;

  const driverRemainingKm = useMemo(() => {
    if (!mapDriver || !driverTarget) return null;
    return Number((haversineDistanceKm(mapDriver, driverTarget) * 1.2).toFixed(1));
  }, [mapDriver, driverTarget]);

  const driverRemainingEta = driverRemainingKm != null
    ? Math.max(1, Math.round(driverRemainingKm * 2.5))
    : activeRide?.eta_minutes ?? null;

  // Real nearby approved drivers from Supabase (zero mock/fake drivers)
  const nearbyDrivers = useMemo(() => {
    const refPoint = mapPickup;
    if (!refPoint || couriers.length === 0) return [];
    const list: Array<{
      courier: UserProfile;
      lat: number;
      lng: number;
      distanceKm: number;
      etaMinutes: number;
    }> = [];
    for (const c of couriers) {
      if (c.role !== 'courier' || c.status !== 'approved') continue;
      if (user && c.id === user.id) continue;
      const coords = resolvePlaceCoords(c.commune || c.address, c.wilaya);
      if (!coords) continue;
      const dist = Number(haversineDistanceKm(refPoint, coords).toFixed(1));
      list.push({
        courier: c,
        lat: coords.lat,
        lng: coords.lng,
        distanceKm: dist,
        etaMinutes: Math.max(2, Math.round(dist * 2.4) + 2),
      });
    }
    list.sort((a, b) => a.distanceKm - b.distanceKm);
    return list.slice(0, 8);
  }, [mapPickup, couriers, user]);

  const nearbyDriverMarkers: NearbyDriverMarker[] = useMemo(() => {
    if (isRideAccepted) return [];
    return nearbyDrivers.map((d) => ({
      id: d.courier.id,
      label: `${d.courier.full_name.split(' ')[0] || 'سائق'} · ${d.distanceKm} كم`,
      lat: d.lat,
      lng: d.lng,
    }));
  }, [nearbyDrivers, isRideAccepted]);

  const applyQuickRoute = (from: AlgeriaPlace, to: AlgeriaPlace) => {
    const fromText = `${from.name}، ولاية ${from.wilaya}`;
    const toText = `${to.name}، ولاية ${to.wilaya}`;
    setPickupText(fromText);
    setDestText(toText);
    setPickupPoint({ address: fromText, lat: from.lat, lng: from.lng, wilaya: from.wilaya });
    setDestPoint({ address: toText, lat: to.lat, lng: to.lng, wilaya: to.wilaya });
    setProposedFare('');
    setPickingMode(null);
  };

  const handleSwapEndpoints = () => {
    setPickupText(destText);
    setDestText(pickupText);
    setPickupPoint(destPoint);
    setDestPoint(pickupPoint);
    setProposedFare('');
  };

  const handleSaveFavoriteRoute = () => {
    if (!pickupPoint || !destPoint) {
      onToast('اختر نقطة الانطلاق والوجهة أولاً لحفظ المسار.');
      return;
    }
    const shortFrom = (pickupText || pickupPoint.address).split('،')[0];
    const shortTo = (destText || destPoint.address).split('،')[0];
    const label = `${shortFrom} ← ${shortTo}`;
    const next: FavoriteRoute[] = [
      {
        id: `${Date.now()}`,
        label,
        pickup: pickupPoint,
        destination: destPoint,
      },
      ...favoriteRoutes.filter((r) => r.label !== label),
    ].slice(0, 5);
    setFavoriteRoutes(next);
    try {
      localStorage.setItem(FAV_ROUTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
    onToast(`تم حفظ المسار: ${label}`);
  };

  const handleRemoveFavorite = (id: string) => {
    const next = favoriteRoutes.filter((r) => r.id !== id);
    setFavoriteRoutes(next);
    try {
      localStorage.setItem(FAV_ROUTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleShareTracking = async () => {
    if (!activeRide) return;
    const shareText = `أشاركك تفاصيل رحلتي على Weselni dz:\nمن: ${activeRide.pickup_address}\nإلى: ${activeRide.destination_address}\nالسائق: ${activeRide.driver_name || 'معتمد'}\nاللوحة: ${activeRide.driver_plate || '—'}\nالرابط: ${window.location.origin}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'تتبّع رحلتي — Weselni dz', text: shareText });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        onToast('تم نسخ تفاصيل التتبّع الآمن لمشاركتها.');
      }
    } catch {
      onToast('تم إلغاء المشاركة.');
    }
  };

  const unlockedFeaturesCount = user?.subscription_active
    ? getUnlockedFeaturesCount(user.subscription_plan)
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-[var(--dsae-accent)]">
            التنقّل الذكي · Weselni dz Ride
          </p>
          <h1 className="mt-1 text-2xl font-black text-[var(--dsae-text)]">
            {isDriver ? 'بوابة السائق للرحلات المباشرة' : 'احجز رحلتك في الجزائر'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unlockedFeaturesCount > 0 && (
            <button
              type="button"
              onClick={onOpenSubscriptions}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--dsae-accent)]/40 bg-[var(--dsae-accent-soft)] px-3 py-1 text-[11px] font-bold text-[var(--dsae-accent)]"
            >
              <Crown className="h-3.5 w-3.5" />
              {unlockedFeaturesCount} / 20 ميزة مفعّلة
            </button>
          )}
          {activeRide && (
            <span className="text-xs font-bold text-[var(--dsae-accent)]">
              {RIDE_STATUS_LABELS[activeRide.status]}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Control Panel */}
        <div className="space-y-4 lg:col-span-5">
          {isDriver ? (
            <>
              {activeRide ? (
                <div className="glass-card space-y-4 p-5">
                  <h2 className="text-base font-bold text-[var(--dsae-text)]">
                    رحلتك النشطة
                  </h2>
                  <div className="space-y-2 text-xs text-[var(--dsae-muted)]">
                    <p><strong className="text-[var(--dsae-text)]">من:</strong> {activeRide.pickup_address}</p>
                    <p><strong className="text-[var(--dsae-text)]">إلى:</strong> {activeRide.destination_address}</p>
                    <p className="tabular-nums">
                      <strong className="text-[var(--dsae-accent)]">الأجرة المتفق عليها:</strong>{' '}
                      {(activeRide.agreed_fare ?? activeRide.proposed_fare).toLocaleString('ar-DZ')} د.ج
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleDriverGps}
                    className={`w-full ${sharingGps ? 'btn-ghost border-emerald-500/50 text-emerald-300' : 'btn-accent'}`}
                  >
                    <Navigation className="h-4 w-4" />
                    {sharingGps ? 'إيقاف بث GPS المباشر' : 'بدء بث GPS المباشر'}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDriverUpdateRideStatus('in_progress')}
                      className="btn-ghost text-xs"
                    >
                      بدأت الرحلة
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDriverUpdateRideStatus('completed')}
                      className="btn-accent text-xs"
                    >
                      إتمام الرحلة
                    </button>
                  </div>
                </div>
              ) : (
                <div className="glass-card space-y-3 p-5">
                  <h2 className="text-base font-bold text-[var(--dsae-text)]">
                    طلبات رحلات قريبة ({availableRides.length})
                  </h2>
                  {availableRides.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--dsae-muted)]">
                      لا توجد طلبات تنقّل مفتوحة حالياً. ستظهر هنا فور إرسالها.
                    </p>
                  ) : (
                    availableRides.map((r) => (
                      <div
                        key={r.id}
                        className="space-y-3 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 p-4"
                      >
                        <div className="text-xs space-y-1">
                          <p className="font-bold text-[var(--dsae-text)]">{r.pickup_address}</p>
                          <p className="text-[var(--dsae-muted)]">إلى: {r.destination_address}</p>
                          <p className="tabular-nums text-[var(--dsae-accent)]">
                            {r.distance_km} كم · سعر الزبون: {r.proposed_fare.toLocaleString('ar-DZ')} د.ج
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={50}
                            placeholder={String(r.proposed_fare)}
                            value={driverOfferPrice[r.id] ?? ''}
                            onChange={(e) =>
                              setDriverOfferPrice((prev) => ({
                                ...prev,
                                [r.id]: e.target.value,
                              }))
                            }
                            className="glass-input tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => void handleDriverSendOffer(r)}
                            className="btn-accent shrink-0 text-xs"
                          >
                            إرسال عرض
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          ) : activeRide ? (
            <div className="glass-card space-y-4 p-5">
              {['searching', 'offered'].includes(activeRide.status) && (
                <div className="flex items-center gap-3 rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-accent-soft)] p-4">
                  <Loader2 className="h-6 w-6 animate-spin text-[var(--dsae-accent)] shrink-0" />
                  <div>
                    <p className="text-sm font-bold text-[var(--dsae-text)]">
                      {activeRide.status === 'offered'
                        ? `وصلت ${offers.length} عروض من السائقين`
                        : 'جاري البحث عن أقرب سائق…'}
                    </p>
                    <p className="text-xs text-[var(--dsae-muted)] tabular-nums">
                      السعر المقترح: {activeRide.proposed_fare.toLocaleString('ar-DZ')} د.ج · {activeRide.distance_km} كم
                    </p>
                  </div>
                </div>
              )}

              {/* Driver Card when Accepted */}
              {['accepted', 'arriving', 'in_progress'].includes(activeRide.status) && (
                <div className="space-y-4 rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-bg)]/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[var(--dsae-accent)] font-bold">
                        {RIDE_STATUS_LABELS[activeRide.status]}
                      </p>
                      <h3 className="text-lg font-black text-[var(--dsae-text)]">
                        {activeRide.driver_name || 'سائق Weselni dz'}
                      </h3>
                      <p className="text-xs text-[var(--dsae-muted)]">
                        {activeRide.driver_vehicle || 'سيارة'} · لوحة:{' '}
                        <span className="tabular-nums font-bold text-[var(--dsae-text)]" dir="ltr">
                          {activeRide.driver_plate || '—'}
                        </span>
                      </p>
                    </div>
                    <div className="text-left">
                      <div className="inline-flex items-center gap-1 text-sm font-bold text-[var(--dsae-accent)] tabular-nums">
                        <Star className="h-4 w-4 fill-current" />
                        {(activeRide.driver_rating ?? 4.9).toFixed(1)}
                      </div>
                      <p className="text-xs text-[var(--dsae-muted)] tabular-nums">
                        {activeRide.eta_minutes} د للوصول
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--dsae-line)] pt-3 text-sm">
                    <span className="text-[var(--dsae-muted)]">الأجرة المثبتة</span>
                    <span className="tabular-nums font-black text-[var(--dsae-accent)]">
                      {(activeRide.agreed_fare ?? activeRide.proposed_fare).toLocaleString('ar-DZ')} د.ج
                    </span>
                  </div>

                  {driverRemainingKm != null && (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
                      <span>
                        {activeRide.status === 'in_progress'
                          ? 'المسافة المتبقية للوجهة'
                          : 'مسار السائق نحوك الآن'}
                      </span>
                      <strong className="tabular-nums">
                        {driverRemainingKm} كم · ~{driverRemainingEta} د
                      </strong>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={activeRide.driver_phone ? `tel:${activeRide.driver_phone}` : undefined}
                      className="btn-accent text-xs"
                    >
                      <Phone className="h-4 w-4" />
                      اتصال
                    </a>
                    <button
                      type="button"
                      onClick={onOpenCommunity}
                      className="btn-ghost text-xs"
                    >
                      <MessageSquare className="h-4 w-4 text-[var(--dsae-accent)]" />
                      مراسلة
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleShareTracking()}
                      className="btn-ghost !min-h-[38px] text-[11px]"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                      مشاركة التتبّع الآمن
                    </button>
                    <a
                      href="tel:0795941534"
                      className="btn-ghost !min-h-[38px] border-amber-500/35 text-[11px] text-amber-200 hover:bg-amber-500/10"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" />
                      طوارئ ومساعدة
                    </a>
                  </div>
                </div>
              )}

              {/* Driver Price Offers */}
              {offers.length > 0 && ['searching', 'offered'].includes(activeRide.status) && (
                <div className="space-y-2.5">
                  <p className="text-xs font-bold text-[var(--dsae-muted)]">
                    عروض السائقين
                  </p>
                  {offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-3.5"
                    >
                      <div>
                        <p className="text-sm font-bold text-[var(--dsae-text)]">
                          {offer.driver_name}
                        </p>
                        <p className="text-[11px] text-[var(--dsae-muted)] tabular-nums">
                          {offer.driver_vehicle} · {offer.eta_minutes} د · ★ {(offer.driver_rating ?? 4.9).toFixed(1)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-sm font-black text-[var(--dsae-accent)]">
                          {offer.offered_fare} د.ج
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAcceptOffer(offer)}
                          className="btn-accent !min-h-[38px] !px-3 text-xs"
                        >
                          <Check className="h-3.5 w-3.5" />
                          قبول
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleCancelRide()}
                className="btn-ghost w-full border-rose-500/35 text-xs text-rose-300 hover:bg-rose-500/10"
              >
                <X className="h-4 w-4" />
                إلغاء الرحلة
              </button>
            </div>
          ) : (
            <div className="glass-card space-y-4 p-5">
              {/* Quick Popular Routes */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-[var(--dsae-muted)]">
                  مسارات سريعة شائعة:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {POPULAR_QUICK_ROUTES.map((route) => (
                    <button
                      key={route.label}
                      type="button"
                      onClick={() => applyQuickRoute(route.from, route.to)}
                      className="rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/55 px-2.5 py-1 text-[11px] font-bold text-[var(--dsae-text)] transition hover:border-[var(--dsae-accent)] hover:text-[var(--dsae-accent)]"
                    >
                      {route.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Saved Favorite Routes */}
              {favoriteRoutes.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[var(--dsae-accent)] flex items-center gap-1">
                    <Bookmark className="h-3 w-3" />
                    مساراتك المحفوظة:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {favoriteRoutes.map((fav) => (
                      <div
                        key={fav.id}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--dsae-accent)]/35 bg-[var(--dsae-accent-soft)] px-2.5 py-1 text-[11px]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setPickupText(fav.pickup.address);
                            setDestText(fav.destination.address);
                            setPickupPoint(fav.pickup);
                            setDestPoint(fav.destination);
                            setProposedFare('');
                          }}
                          className="font-bold text-[var(--dsae-text)] hover:text-[var(--dsae-accent)]"
                        >
                          {fav.label}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveFavorite(fav.id)}
                          aria-label="حذف المسار"
                          className="text-[var(--dsae-muted)] hover:text-rose-300"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <PlaceSearchInput
                label="نقطة الانطلاق"
                placeholder="مثال: براقي، القبة، الحراش…"
                value={pickupText}
                onChangeText={setPickupText}
                onSelectLocation={(pt) => {
                  setPickupPoint(pt);
                  setProposedFare('');
                }}
                onRequestMapPin={() => setPickingMode(pickingMode === 'pickup' ? null : 'pickup')}
                isPickingOnMap={pickingMode === 'pickup'}
                markerColor="accent"
                hasMapsKey={hasMapsKey}
              />

              <div className="flex items-center justify-end gap-2 -my-1">
                {pickupPoint && destPoint && (
                  <button
                    type="button"
                    onClick={handleSaveFavoriteRoute}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--dsae-line)] px-2.5 py-1 text-[11px] font-bold text-[var(--dsae-muted)] transition hover:border-[var(--dsae-accent)] hover:text-[var(--dsae-accent)]"
                  >
                    <Bookmark className="h-3 w-3" />
                    حفظ المسار
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSwapEndpoints}
                  aria-label="تبديل الانطلاق والوجهة"
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--dsae-line)] px-2.5 py-1 text-[11px] font-bold text-[var(--dsae-muted)] transition hover:border-[var(--dsae-accent)] hover:text-[var(--dsae-accent)]"
                >
                  <ArrowUpDown className="h-3 w-3" />
                  تبديل
                </button>
              </div>

              <PlaceSearchInput
                label="الوجهة"
                placeholder="مثال: باب الواد، حيدرة، باب الزوار…"
                value={destText}
                onChangeText={setDestText}
                onSelectLocation={(pt) => {
                  setDestPoint(pt);
                  setProposedFare('');
                }}
                onRequestMapPin={() =>
                  setPickingMode(pickingMode === 'destination' ? null : 'destination')
                }
                isPickingOnMap={pickingMode === 'destination'}
                markerColor="emerald"
                hasMapsKey={hasMapsKey}
              />

              {/* Vehicle Categories */}
              <div>
                <p className="mb-2 text-xs font-semibold text-[var(--dsae-muted)]">
                  اختر فئة المركبة
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {VEHICLE_CATEGORIES.map((v) => {
                    const Icon = VEHICLE_ICONS[v.id];
                    const active = vehicle === v.id;
                    const price = distanceKm > 0 ? estimateRideFare(distanceKm, v.id) : v.baseFare;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setVehicle(v.id);
                          if (distanceKm > 0) {
                            setProposedFare(String(estimateRideFare(distanceKm, v.id)));
                          }
                        }}
                        className={`flex flex-col items-start rounded-2xl border p-3 text-right transition ${
                          active
                            ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)]'
                            : 'border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 hover:border-[var(--dsae-line-strong)]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <Icon className="h-4 w-4 text-[var(--dsae-accent)]" />
                          <span className="tabular-nums text-xs font-black text-[var(--dsae-accent)]">
                            {price.toLocaleString('ar-DZ')} د.ج
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-[var(--dsae-text)]">
                          {v.label}
                        </p>
                        <p className="text-[11px] text-[var(--dsae-muted)]">{v.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Distance / ETA / Fare summary */}
              {distanceKm > 0 && (
                <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-3 text-center">
                  <div>
                    <p className="text-[11px] text-[var(--dsae-muted)]">المسافة</p>
                    <p className="tabular-nums text-sm font-black text-[var(--dsae-text)]">
                      {distanceKm} كم
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--dsae-muted)]">الوقت</p>
                    <p className="tabular-nums text-sm font-black text-[var(--dsae-text)]">
                      {etaMinutes} د
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--dsae-muted)]">التقدير</p>
                    <p className="tabular-nums text-sm font-black text-[var(--dsae-accent)]">
                      {estimatedFare.toLocaleString('ar-DZ')} د.ج
                    </p>
                  </div>
                </div>
              )}

              {routeError && (
                <p className="text-[11px] text-amber-300">{routeError}</p>
              )}

              {/* Proposed Fare Negotiation */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    اقتراح/تفاوض السعر (د.ج)
                  </label>
                  <input
                    type="number"
                    min={50}
                    value={proposedFare}
                    onChange={(e) => setProposedFare(e.target.value)}
                    placeholder={estimatedFare ? String(estimatedFare) : '250'}
                    className="glass-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--dsae-muted)]">
                    موعد الرحلة (اختياري)
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="glass-input text-xs"
                  />
                </div>
              </div>

              {/* Payment Method */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-xs font-bold transition ${
                    paymentMethod === 'cash'
                      ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]'
                      : 'border-[var(--dsae-line)] text-[var(--dsae-muted)]'
                  }`}
                >
                  <Banknote className="h-4 w-4" />
                  نقداً
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('wallet')}
                  className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-xs font-bold transition ${
                    paymentMethod === 'wallet'
                      ? 'border-[var(--dsae-accent)] bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)]'
                      : 'border-[var(--dsae-line)] text-[var(--dsae-muted)]'
                  }`}
                >
                  <Wallet className="h-4 w-4" />
                  المحفظة
                </button>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateRide()}
                className="btn-accent w-full"
              >
                {busy ? 'جاري إرسال الطلب…' : 'طلب الرحلة والبحث عن سائق'}
              </button>
            </div>
          )}
        </div>

        {/* Interactive Dark Map + Full Route & Real Nearby Drivers */}
        <div className="space-y-4 lg:col-span-7">
          <DsaeMapCanvas
            pickup={mapPickup}
            destination={mapDest}
            pickupLabel={activeRide?.pickup_address || pickupText || 'الانطلاق'}
            destinationLabel={activeRide?.destination_address || destText || 'الوجهة'}
            distanceKm={activeRide?.distance_km ?? distanceKm}
            etaMinutes={driverRemainingEta ?? etaMinutes}
            driverLocation={mapDriver}
            driverTarget={driverTarget}
            driverLabel={activeRide?.driver_name || 'السائق الآن'}
            nearbyDrivers={nearbyDriverMarkers}
            accentColor={accentColor}
            pickingMode={pickingMode}
            onMapPick={handleMapPick}
            onRouteSummary={setRouteSummary}
            onRouteError={setRouteError}
            className="h-[420px] w-full lg:h-[520px]"
            hasMapsKey={hasMapsKey}
          />

          {/* Full Route Summary Card */}
          {(distanceKm > 0 || activeRide) && (
            <div className="glass-card p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-black text-[var(--dsae-text)] flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[var(--dsae-accent)]" />
                  تفاصيل المسار الكامل
                </p>
                <span className="inline-flex items-center gap-1.5 text-xs text-[var(--dsae-muted)] tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[var(--dsae-accent)]" />
                  {activeRide?.distance_km ?? distanceKm} كم · ~{activeRide?.eta_minutes ?? etaMinutes} دقيقة
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/45 px-3 py-2">
                  <span className="text-[10px] text-[var(--dsae-accent)] font-bold">نقطة الانطلاق</span>
                  <p className="mt-0.5 truncate font-semibold text-[var(--dsae-text)]">
                    {activeRide?.pickup_address || pickupText}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-500/25 bg-[var(--dsae-bg)]/45 px-3 py-2">
                  <span className="text-[10px] text-emerald-300 font-bold">الوجهة</span>
                  <p className="mt-0.5 truncate font-semibold text-[var(--dsae-text)]">
                    {activeRide?.destination_address || destText}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Real Nearby Approved Drivers (from Supabase profiles) */}
          {!isDriver && !isRideAccepted && mapPickup && (
            <div className="glass-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[var(--dsae-text)] flex items-center gap-2">
                  <Car className="h-4 w-4 text-[var(--dsae-accent)]" />
                  السائقون القريبون المعتمدون ({nearbyDrivers.length})
                </h2>
                <span className="text-[11px] text-[var(--dsae-muted)]">
                  مرتّبون من الأقرب
                </span>
              </div>

              {nearbyDrivers.length === 0 ? (
                <p className="rounded-xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/40 p-4 text-center text-xs text-[var(--dsae-muted)]">
                  لا يوجد سائقون متاحون حالياً بالقرب من نقطة الانطلاق — أرسل طلبك ليصل فورياً لأول سائق متصل.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {nearbyDrivers.map(({ courier, distanceKm: dKm, etaMinutes: dEta }) => (
                    <div
                      key={courier.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--dsae-line)] bg-[var(--dsae-bg)]/50 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-black text-[var(--dsae-text)]">
                          {courier.full_name}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--dsae-muted)]">
                          {courier.vehicle || 'سيارة'} · {courier.commune || courier.wilaya}
                        </p>
                        <p className="mt-0.5 text-[11px] font-bold text-[var(--dsae-accent)] tabular-nums">
                          {dKm} كم · ~{dEta} د · ★ {(courier.rating_avg ?? 4.9).toFixed(1)}
                        </p>
                      </div>
                      {courier.phone && (
                        <a
                          href={`tel:${courier.phone}`}
                          aria-label={`اتصال بـ ${courier.full_name}`}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--dsae-accent)]/40 bg-[var(--dsae-accent-soft)] text-[var(--dsae-accent)] hover:bg-[var(--dsae-accent)] hover:text-black transition"
                        >
                          <Phone className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
