import React, { useEffect, useState } from 'react';
import {
  Map as GoogleMap,
  AdvancedMarker,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { Navigation, MapPin, Car } from 'lucide-react';
import { ALGERIA_CENTER } from '../../constants/algeria';
import { RoutePolylineLayer, type RouteSummary } from './RoutePolylineLayer';

export interface NearbyDriverMarker {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

interface DsaeMapCanvasProps {
  pickup?: { lat: number; lng: number } | null;
  destination?: { lat: number; lng: number } | null;
  pickupLabel?: string;
  destinationLabel?: string;
  distanceKm?: number;
  etaMinutes?: number;
  driverLocation?: { lat: number; lng: number } | null;
  driverTarget?: { lat: number; lng: number } | null;
  driverLabel?: string;
  nearbyDrivers?: NearbyDriverMarker[];
  accentColor?: string;
  pickingMode?: 'pickup' | 'destination' | null;
  onMapPick?: (latLng: { lat: number; lng: number }) => void;
  onRouteSummary?: (summary: RouteSummary | null) => void;
  onRouteError?: (message: string | null) => void;
  className?: string;
  zoom?: number;
  hasMapsKey: boolean;
}

function MapAutoPan({
  target,
  zoom,
}: {
  target: { lat: number; lng: number } | null | undefined;
  zoom?: number;
}) {
  const map = useMap();
  const lat = target?.lat;
  const lng = target?.lng;

  useEffect(() => {
    if (!map || lat == null || lng == null) return;
    map.panTo({ lat, lng });
    if (zoom) map.setZoom(zoom);
  }, [map, lat, lng, zoom]);

  return null;
}

function useSmoothPosition(target: { lat: number; lng: number } | null | undefined) {
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(
    target ?? null
  );

  useEffect(() => {
    if (!target) {
      setPos(null);
      return;
    }
    setPos((prev) => {
      if (!prev) return target;
      return prev;
    });

    let frame = 0;
    const start = performance.now();
    const duration = 900;
    const from = pos ?? target;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setPos({
        lat: from.lat + (target.lat - from.lat) * eased,
        lng: from.lng + (target.lng - from.lng) * eased,
      });
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.lat, target?.lng]);

  return pos;
}

function SchematicRoutePreview({
  pickup,
  destination,
  pickupLabel,
  destinationLabel,
  distanceKm,
  etaMinutes,
  driverLocation,
  driverTarget,
  driverLabel,
  nearbyDrivers,
  accentColor,
  className,
}: {
  pickup: { lat: number; lng: number } | null;
  destination: { lat: number; lng: number } | null;
  pickupLabel?: string;
  destinationLabel?: string;
  distanceKm?: number;
  etaMinutes?: number;
  driverLocation: { lat: number; lng: number } | null;
  driverTarget: { lat: number; lng: number } | null;
  driverLabel: string;
  nearbyDrivers: NearbyDriverMarker[];
  accentColor: string;
  className: string;
}) {
  const points: Array<{ lat: number; lng: number }> = [];
  if (pickup) points.push(pickup);
  if (destination) points.push(destination);
  if (driverLocation) points.push(driverLocation);
  for (const d of nearbyDrivers) points.push({ lat: d.lat, lng: d.lng });

  const hasPoints = points.length > 0;
  const minLat = hasPoints ? Math.min(...points.map((p) => p.lat)) : 36.65;
  const maxLat = hasPoints ? Math.max(...points.map((p) => p.lat)) : 36.81;
  const minLng = hasPoints ? Math.min(...points.map((p) => p.lng)) : 2.98;
  const maxLng = hasPoints ? Math.max(...points.map((p) => p.lng)) : 3.22;

  const latSpan = Math.max(0.03, maxLat - minLat);
  const lngSpan = Math.max(0.03, maxLng - minLng);

  const project = (pt: { lat: number; lng: number }) => {
    const x = 14 + ((pt.lng - minLng) / lngSpan) * 72;
    const y = 78 - ((pt.lat - minLat) / latSpan) * 56;
    return { x, y };
  };

  const pStart = pickup ? project(pickup) : null;
  const pEnd = destination ? project(destination) : null;
  const pDriver = driverLocation ? project(driverLocation) : null;
  const pDriverGoal = driverTarget ? project(driverTarget) : pStart;

  const routePath =
    pStart && pEnd
      ? `M ${pStart.x} ${pStart.y} Q ${(pStart.x + pEnd.x) / 2 + 4} ${(pStart.y + pEnd.y) / 2 - 8} ${pEnd.x} ${pEnd.y}`
      : null;

  const driverPath =
    pDriver && pDriverGoal
      ? `M ${pDriver.x} ${pDriver.y} L ${pDriverGoal.x} ${pDriverGoal.y}`
      : null;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[var(--dsae-line)] bg-[#090B10] ${className}`}
    >
      {/* Subtle grid background */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <pattern id="weselni-grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke="rgba(255,255,255,0.045)"
              strokeWidth="0.3"
            />
          </pattern>
        </defs>
        <rect width="100" height="100" fill="url(#weselni-grid)" />

        {/* Full Trip Route Line */}
        {routePath && (
          <>
            <path
              d={routePath}
              fill="none"
              stroke={accentColor}
              strokeOpacity="0.22"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d={routePath}
              fill="none"
              stroke={accentColor}
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeDasharray="3 1.8"
            />
          </>
        )}

        {/* Live Driver Approaching Path */}
        {driverPath && (
          <path
            d={driverPath}
            fill="none"
            stroke="#10B981"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeDasharray="2 1.5"
          />
        )}
      </svg>

      {/* Nearby Drivers Pins */}
      {nearbyDrivers.map((d) => {
        const pos = project({ lat: d.lat, lng: d.lng });
        return (
          <div
            key={d.id}
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
            title={d.label}
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-[#121620] text-[var(--dsae-accent)] shadow-lg">
              <Car className="h-3.5 w-3.5" />
            </div>
            <span className="mt-0.5 max-w-[90px] truncate rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white/90">
              {d.label}
            </span>
          </div>
        );
      })}

      {/* Pickup Pin */}
      {pStart && (
        <div
          style={{ left: `${pStart.x}%`, top: `${pStart.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
        >
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-black shadow-xl"
            style={{ backgroundColor: accentColor }}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-black" />
          </div>
          <span className="mt-1 max-w-[130px] truncate rounded-md bg-black/85 px-2 py-0.5 text-[10px] font-bold text-[var(--dsae-accent)] border border-[var(--dsae-line)]">
            {pickupLabel || 'الانطلاق'}
          </span>
        </div>
      )}

      {/* Destination Pin */}
      {pEnd && (
        <div
          style={{ left: `${pEnd.x}%`, top: `${pEnd.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-black bg-emerald-500 shadow-xl">
            <MapPin className="h-4 w-4 text-black" />
          </div>
          <span className="mt-1 max-w-[130px] truncate rounded-md bg-black/85 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/35">
            {destinationLabel || 'الوجهة'}
          </span>
        </div>
      )}

      {/* Accepted Driver Live Marker */}
      {pDriver && (
        <div
          style={{ left: `${pDriver.x}%`, top: `${pDriver.y}%` }}
          className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white bg-emerald-500 shadow-2xl animate-pulse">
            <Navigation className="h-5 w-5 text-black" />
          </div>
          <span className="mt-1 rounded-md bg-emerald-950/95 px-2 py-0.5 text-[10px] font-black text-emerald-200 border border-emerald-400/50">
            {driverLabel}
          </span>
        </div>
      )}

      {/* Top Overlay Badge */}
      <div className="absolute top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-xl border border-[var(--dsae-line-strong)] bg-black/75 px-3 py-1.5 text-[11px] font-bold text-[var(--dsae-text)] backdrop-blur-md">
          {pStart && pEnd
            ? `المسار الكامل: ${distanceKm ? `${distanceKm} كم` : 'محسوب'} ${etaMinutes ? `· ${etaMinutes} د` : ''}`
            : 'معاينة المسار والسائقين القريبين'}
        </span>
        {nearbyDrivers.length > 0 && (
          <span className="rounded-xl border border-emerald-500/35 bg-emerald-950/75 px-3 py-1.5 text-[11px] font-bold text-emerald-300 backdrop-blur-md tabular-nums">
            {nearbyDrivers.length} سائق قريب متاح
          </span>
        )}
      </div>

      {/* Empty Hint when no pickup/destination selected */}
      {!hasPoints && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          <MapPin className="mb-2.5 h-9 w-9 text-[var(--dsae-accent)]" />
          <p className="text-sm font-black text-[var(--dsae-text)]">
            اختر نقطة الانطلاق والوجهة لعرض المسار الكامل
          </p>
          <p className="mt-1 max-w-xs text-xs text-[var(--dsae-muted)]">
            مثال: ابحث عن <strong className="text-[var(--dsae-accent)]">براقي</strong> ثم اختر{' '}
            <strong className="text-emerald-300">باب الواد</strong> لمشاهدة المسافة والوقت والسائقين القريبين.
          </p>
        </div>
      )}

      {/* Subtle Bottom Footnote */}
      <div className="absolute bottom-2.5 inset-x-3 flex justify-center">
        <p className="rounded-lg bg-black/70 px-3 py-1 text-[10px] text-[var(--dsae-muted)] backdrop-blur-sm">
          خريطة تخطيطية حسب الإحداثيات الحقيقية — لتفعيل شوارع Google Maps المباشرة أضف{' '}
          <code className="text-[var(--dsae-accent)]">VITE_GOOGLE_MAPS_API_KEY</code>
        </p>
      </div>
    </div>
  );
}

export const DsaeMapCanvas: React.FC<DsaeMapCanvasProps> = ({
  pickup = null,
  destination = null,
  pickupLabel,
  destinationLabel,
  distanceKm,
  etaMinutes,
  driverLocation = null,
  driverTarget = null,
  driverLabel = 'السائق الآن',
  nearbyDrivers = [],
  accentColor = '#D4AF37',
  pickingMode = null,
  onMapPick,
  onRouteSummary,
  onRouteError,
  className = 'h-[420px] w-full',
  zoom = 12,
  hasMapsKey,
}) => {
  const smoothDriver = useSmoothPosition(driverLocation);

  const handleClick = (e: MapMouseEvent) => {
    if (!pickingMode || !onMapPick || !e.detail.latLng) return;
    onMapPick({ lat: e.detail.latLng.lat, lng: e.detail.latLng.lng });
  };

  if (!hasMapsKey) {
    return (
      <SchematicRoutePreview
        pickup={pickup}
        destination={destination}
        pickupLabel={pickupLabel}
        destinationLabel={destinationLabel}
        distanceKm={distanceKm}
        etaMinutes={etaMinutes}
        driverLocation={smoothDriver}
        driverTarget={driverTarget ?? pickup}
        driverLabel={driverLabel}
        nearbyDrivers={nearbyDrivers}
        accentColor={accentColor}
        className={className}
      />
    );
  }

  const initialCenter =
    smoothDriver ?? pickup ?? destination ?? ALGERIA_CENTER;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[var(--dsae-line)] ${className}`}
    >
      <GoogleMap
        mapId="DEMO_MAP_ID"
        colorScheme="DARK"
        defaultCenter={initialCenter}
        defaultZoom={zoom}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        onClick={handleClick}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {!destination && !smoothDriver && pickup && (
          <MapAutoPan target={pickup} zoom={13} />
        )}
        {smoothDriver && <MapAutoPan target={smoothDriver} />}

        {/* Nearby Drivers */}
        {nearbyDrivers.map((d) => (
          <AdvancedMarker
            key={d.id}
            position={{ lat: d.lat, lng: d.lng }}
            title={d.label}
          >
            <div className="flex flex-col items-center">
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/40 bg-[#141720] text-[var(--dsae-accent)] shadow-lg">
                <Car className="h-3.5 w-3.5" />
              </div>
              <span className="mt-0.5 rounded bg-black/80 px-1.5 py-0.5 text-[9px] font-bold text-white shadow">
                {d.label}
              </span>
            </div>
          </AdvancedMarker>
        ))}

        {pickup && (
          <AdvancedMarker position={pickup} title={pickupLabel || 'نقطة الانطلاق'}>
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-black shadow-lg"
              style={{ backgroundColor: accentColor }}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-black" />
            </div>
          </AdvancedMarker>
        )}

        {destination && (
          <AdvancedMarker position={destination} title={destinationLabel || 'الوجهة'}>
            <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-black bg-emerald-500 shadow-lg">
              <MapPin className="h-4 w-4 text-black" />
            </div>
          </AdvancedMarker>
        )}

        {smoothDriver && (
          <AdvancedMarker position={smoothDriver} title={driverLabel}>
            <div className="flex flex-col items-center">
              <div
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white shadow-xl"
                style={{ backgroundColor: accentColor }}
              >
                <Navigation className="h-5 w-5 text-black" />
              </div>
              <span className="mt-1 rounded-md bg-black/85 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                {driverLabel}
              </span>
            </div>
          </AdvancedMarker>
        )}

        {/* Full Requested Route */}
        <RoutePolylineLayer
          origin={pickup}
          destination={destination}
          strokeColor={accentColor}
          onRouteSummary={onRouteSummary}
          onRouteError={onRouteError}
        />

        {/* Live Driver Approaching Path */}
        {smoothDriver && (driverTarget ?? pickup) && (
          <RoutePolylineLayer
            origin={smoothDriver}
            destination={driverTarget ?? pickup}
            strokeColor="#10B981"
          />
        )}
      </GoogleMap>

      {pickingMode && (
        <div className="pointer-events-none absolute top-3 inset-x-3 flex justify-center">
          <div className="rounded-xl border border-[var(--dsae-line-strong)] bg-black/80 px-4 py-2 text-xs font-bold text-[var(--dsae-accent)] backdrop-blur-md">
            {pickingMode === 'pickup'
              ? 'اضغط على الخريطة لتحديد نقطة الانطلاق'
              : 'اضغط على الخريطة لتحديد الوجهة'}
          </div>
        </div>
      )}
    </div>
  );
};
