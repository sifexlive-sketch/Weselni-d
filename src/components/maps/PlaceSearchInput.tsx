import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, Search, X, Crosshair } from 'lucide-react';
import {
  matchAlgeriaPlaces,
  WILAYAS,
  WILAYA_COORDS,
  type AlgeriaPlace,
} from '../../constants/algeria';
import type { LocationPoint } from '../../types';
import { useAutocompleteSuggestions } from '../../hooks/useAutocompleteSuggestions';

interface PlaceSearchInputProps {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  onSelectLocation: (point: LocationPoint) => void;
  onRequestMapPin?: () => void;
  isPickingOnMap?: boolean;
  markerColor?: 'accent' | 'emerald';
  hasMapsKey: boolean;
}

export const PlaceSearchInput: React.FC<PlaceSearchInputProps> = ({
  label,
  placeholder,
  value,
  onChangeText,
  onSelectLocation,
  onRequestMapPin,
  isPickingOnMap = false,
  markerColor = 'accent',
  hasMapsKey,
}) => {
  const [focused, setFocused] = useState(false);
  const [suppressFetch, setSuppressFetch] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const placeMatches = useMemo(() => matchAlgeriaPlaces(value, 6), [value]);

  const wilayaMatches = useMemo(() => {
    const q = value.trim();
    if (!q) return WILAYAS.slice(0, 5);
    return WILAYAS.filter((w) => w.includes(q)).slice(0, 5);
  }, [value]);

  const queryForPlaces = focused && !suppressFetch && hasMapsKey ? value : '';
  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(queryForPlaces, {
      includedRegionCodes: ['dz'],
      language: 'ar',
      region: 'dz',
    });

  const placesLib = useMapsLibrary('places');

  const handleSelectPrediction = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    const pred = suggestion.placePrediction;
    if (!pred || !placesLib) return;
    try {
      const place = pred.toPlace();
      await place.fetchFields({
        fields: ['location', 'formattedAddress', 'displayName'],
      });
      const loc = place.location;
      if (!loc) return;
      const address = place.formattedAddress || place.displayName || pred.text.text;
      setSuppressFetch(true);
      onChangeText(address);
      onSelectLocation({
        address,
        lat: loc.lat(),
        lng: loc.lng(),
      });
      resetSession();
      setFocused(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT') || msg.includes('429')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  };

  const handleSelectPlace = (place: AlgeriaPlace) => {
    const text = `${place.name}، ولاية ${place.wilaya}`;
    setSuppressFetch(true);
    onChangeText(text);
    onSelectLocation({
      address: text,
      lat: place.lat,
      lng: place.lng,
      wilaya: place.wilaya,
    });
    resetSession();
    setFocused(false);
  };

  const handleSelectWilaya = (w: string) => {
    const coords = WILAYA_COORDS[w] ?? { lat: 36.7538, lng: 3.0588 };
    const text = `ولاية ${w}، الجزائر`;
    setSuppressFetch(true);
    onChangeText(text);
    onSelectLocation({
      address: text,
      lat: coords.lat,
      lng: coords.lng,
      wilaya: w,
    });
    resetSession();
    setFocused(false);
  };

  const showDropdown =
    focused &&
    (suggestions.length > 0 ||
      placeMatches.length > 0 ||
      wilayaMatches.length > 0 ||
      isLoading ||
      error);

  return (
    <div ref={wrapRef} className="relative">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[var(--dsae-muted)] flex items-center gap-1.5">
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{
              backgroundColor:
                markerColor === 'emerald' ? '#10B981' : 'var(--dsae-accent)',
            }}
          />
          {label}
        </label>
        {onRequestMapPin && (
          <button
            type="button"
            onClick={onRequestMapPin}
            className={`inline-flex items-center gap-1 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
              isPickingOnMap
                ? 'text-[var(--dsae-accent)]'
                : 'text-[var(--dsae-muted)] hover:text-[var(--dsae-text)]'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            {isPickingOnMap ? 'اضغط على الخريطة…' : 'تحديد بالدبوس'}
          </button>
        )}
      </div>

      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute right-3.5 h-4 w-4 text-[var(--dsae-muted)]" />
        <input
          type="text"
          value={value}
          onFocus={() => {
            setFocused(true);
            setSuppressFetch(false);
          }}
          onChange={(e) => {
            setSuppressFetch(false);
            onChangeText(e.target.value);
          }}
          placeholder={placeholder}
          className="glass-input !pr-10 !pl-9"
          autoComplete="off"
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              onChangeText('');
              resetSession();
            }}
            aria-label="مسح"
            className="absolute left-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-[var(--dsae-muted)] hover:text-[var(--dsae-text)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          role="listbox"
          className="absolute inset-x-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-[var(--dsae-line-strong)] bg-[var(--dsae-panel)]/95 p-1.5 shadow-2xl backdrop-blur-xl"
        >
          {isLoading && (
            <div className="px-3 py-2 text-xs text-[var(--dsae-muted)]">
              جاري البحث في العناوين…
            </div>
          )}

          {error && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-amber-300">
              <span>تعذر جلب اقتراحات الخرائط</span>
              <button
                type="button"
                onClick={retry}
                className="underline font-bold"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          {suggestions.map((s) => {
            const pred = s.placePrediction;
            if (!pred) return null;
            return (
              <button
                key={pred.placeId || pred.text.text}
                type="button"
                onClick={() => void handleSelectPrediction(s)}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm text-[var(--dsae-text)] transition-colors hover:bg-[var(--dsae-accent-soft)]"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--dsae-accent)]" />
                <span className="line-clamp-2">{pred.text.text}</span>
              </button>
            );
          })}

          {placeMatches.length > 0 && (
            <div className={suggestions.length > 0 ? 'mt-1 border-t border-[var(--dsae-line)] pt-1' : ''}>
              <div className="px-3 py-1 text-[11px] font-semibold text-[var(--dsae-accent)]">
                البلديات والأحياء والمعالم
              </div>
              {placeMatches.map((p) => (
                <button
                  key={`${p.wilaya}-${p.name}`}
                  type="button"
                  onClick={() => handleSelectPlace(p)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-right text-sm text-[var(--dsae-text)] transition-colors hover:bg-[var(--dsae-accent-soft)]"
                >
                  <span className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--dsae-accent)]" />
                    <span className="font-semibold">{p.name}</span>
                  </span>
                  <span className="text-[11px] text-[var(--dsae-muted)]">{p.wilaya}</span>
                </button>
              ))}
            </div>
          )}

          {wilayaMatches.length > 0 && (
            <div
              className={
                suggestions.length > 0 || placeMatches.length > 0
                  ? 'mt-1 border-t border-[var(--dsae-line)] pt-1'
                  : ''
              }
            >
              <div className="px-3 py-1 text-[11px] font-semibold text-[var(--dsae-muted)]">
                الولايات (69 ولاية)
              </div>
              {wilayaMatches.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => handleSelectWilaya(w)}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-right text-sm text-[var(--dsae-text)] transition-colors hover:bg-white/5"
                >
                  <span>ولاية {w}</span>
                  <span className="text-[11px] text-[var(--dsae-muted)]">الجزائر</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
