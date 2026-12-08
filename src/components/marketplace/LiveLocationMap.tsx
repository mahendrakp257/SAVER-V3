import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, MapPin, Navigation, Route as RouteIcon } from 'lucide-react';
import {
  COMPARTMENTS,
  calculateDistanceKm,
  formatInr,
  getCompartmentMeta,
  getEffectiveUnitPrice,
  isListingAvailable,
} from '../../marketplace/logic';
import {
  Coordinates,
  MaterialListing,
} from '../../marketplace/types';

interface LiveLocationMapProps {
  listings: MaterialListing[];
  buyerLocation: Coordinates;
  onUpdateBuyerLocation: (coords: Coordinates, label?: string) => void;
  selectedListingId: string | null;
  onSelectListing: (id: string | null) => void;
  onReserveListing: (listing: MaterialListing) => void;
  mapPickMode: boolean;
  onPickOwnerCoords?: (coords: Coordinates) => void;
  onCancelPickMode?: () => void;
  buyerLocationLabel: string;
}

interface RouteOverlayProps {
  origin: Coordinates;
  destination: Coordinates | null;
  onRouteComputed: (info: { distanceText: string; durationText: string } | null) => void;
}

const RoutePathOverlay: React.FC<RouteOverlayProps> = ({
  origin,
  destination,
  onRouteComputed,
}) => {
  const map = useMap();
  const routesLibrary = useMapsLibrary('routes');
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const lastFetchedKeyRef = useRef<string>('');
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const onRouteRef = useRef(onRouteComputed);
  onRouteRef.current = onRouteComputed;

  const originKey = `${origin.lat.toFixed(5)},${origin.lng.toFixed(5)}`;
  const destKey = destination
    ? `${destination.lat.toFixed(5)},${destination.lng.toFixed(5)}`
    : '';
  const requestKey = destKey ? `${originKey}->${destKey}` : '';

  useEffect(() => {
    if (!map || !routesLibrary || !destination || !requestKey) {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
      }
      onRouteRef.current(null);
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;

    const run = async () => {
      if (inFlightRef.current?.key === requestKey) {
        await inFlightRef.current.promise;
        return;
      }

      const promise = (async () => {
        try {
          const routesLibAny = routesLibrary as unknown as {
            Route?: {
              computeRoutes: (req: unknown) => Promise<{
                routes?: Array<{
                  distanceMeters?: number;
                  localizedValues?: {
                    distance?: { text?: string };
                    duration?: { text?: string };
                  };
                  path?: google.maps.LatLngLiteral[];
                  createPolylines?: () => google.maps.Polyline[];
                }>;
              }>;
            };
          };

          if (!routesLibAny.Route?.computeRoutes) {
            return;
          }

          const result = await routesLibAny.Route.computeRoutes({
            origin: { lat: origin.lat, lng: origin.lng },
            destination: { lat: destination.lat, lng: destination.lng },
            travelMode: 'DRIVING',
            fields: ['path', 'distanceMeters', 'localizedValues'],
          });

          if (cancelled) return;
          lastFetchedKeyRef.current = requestKey;

          const firstRoute = result?.routes?.[0];
          if (!firstRoute) {
            onRouteRef.current(null);
            return;
          }

          if (polylineRef.current) {
            polylineRef.current.setMap(null);
            polylineRef.current = null;
          }

          if (typeof firstRoute.createPolylines === 'function') {
            const lines = firstRoute.createPolylines();
            if (lines.length > 0) {
              lines[0].setOptions({
                strokeColor: '#15803d',
                strokeOpacity: 0.92,
                strokeWeight: 4,
              });
              lines[0].setMap(map);
              polylineRef.current = lines[0];
            }
          } else if (Array.isArray(firstRoute.path) && firstRoute.path.length > 0) {
            const line = new google.maps.Polyline({
              path: firstRoute.path,
              strokeColor: '#60A5FA',
              strokeOpacity: 0.9,
              strokeWeight: 4,
              map,
            });
            polylineRef.current = line;
          }

          const distanceText =
            firstRoute.localizedValues?.distance?.text ??
            (typeof firstRoute.distanceMeters === 'number'
              ? `${(firstRoute.distanceMeters / 1000).toFixed(1)} km`
              : '');
          const durationText =
            firstRoute.localizedValues?.duration?.text ?? '';

          if (distanceText || durationText) {
            onRouteRef.current({ distanceText, durationText });
          } else {
            onRouteRef.current(null);
          }
        } catch (err: unknown) {
          if (cancelled) return;
          lastFetchedKeyRef.current = requestKey;
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes('RESOURCE_EXHAUSTED') ||
            msg.includes('OVER_QUERY_LIMIT') ||
            msg.includes('429')
          ) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          onRouteRef.current(null);
        } finally {
          if (inFlightRef.current?.key === requestKey) {
            inFlightRef.current = null;
          }
        }
      })();

      inFlightRef.current = { key: requestKey, promise };
      await promise;
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [map, routesLibrary, requestKey, origin.lat, origin.lng, destination?.lat, destination?.lng]);

  useEffect(() => {
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, []);

  return null;
};

export const LiveLocationMap: React.FC<LiveLocationMapProps> = ({
  listings,
  buyerLocation,
  onUpdateBuyerLocation,
  selectedListingId,
  onSelectListing,
  onReserveListing,
  mapPickMode,
  onPickOwnerCoords,
  onCancelPickMode,
  buyerLocationLabel,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [routeSummary, setRouteSummary] = useState<{
    distanceText: string;
    durationText: string;
  } | null>(null);
  const [cameraState, setCameraState] = useState<{
    center: Coordinates;
    zoom: number;
  }>({
    center: buyerLocation,
    zoom: 12,
  });

  const activeListings = listings.filter((item) => isListingAvailable(item));
  const selectedListing =
    activeListings.find((item) => item.id === selectedListingId) ??
    activeListings[0] ??
    null;

  useEffect(() => {
    if (selectedListing) {
      setCameraState((prev) => ({
        center: { lat: selectedListing.lat, lng: selectedListing.lng },
        zoom: Math.max(prev.zoom, 12),
      }));
    }
  }, [selectedListing?.id]);

  const handleLocateMe = () => {
    setGeoNotice(null);
    if (!navigator.geolocation) {
      setGeoNotice(
        'Browser geolocation is unavailable here. Choose a neighborhood preset or click directly on the map.'
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Math.round(pos.coords.latitude * 100000) / 100000,
          lng: Math.round(pos.coords.longitude * 100000) / 100000,
        };
        onUpdateBuyerLocation(coords, 'Your Live GPS Site');
        setCameraState({ center: coords, zoom: 13 });
        setLocating(false);
        setGeoNotice(
          `Centered on live coordinates (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}).`
        );
      },
      () => {
        setLocating(false);
        setGeoNotice(
          'Location permission was blocked. Select a hub or click the map to set your active site.'
        );
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const PRESET_HUBS: Array<{ label: string; coords: Coordinates }> = [
    { label: 'Central Bengaluru Hub', coords: { lat: 12.9716, lng: 77.5946 } },
    { label: 'Indiranagar East', coords: { lat: 12.9784, lng: 77.6408 } },
    { label: 'Koramangala South', coords: { lat: 12.9352, lng: 77.6245 } },
  ];

  const selectedMeta = selectedListing
    ? getCompartmentMeta(selectedListing.compartment)
    : null;
  const selectedDistanceKm = selectedListing
    ? calculateDistanceKm(buyerLocation, {
        lat: selectedListing.lat,
        lng: selectedListing.lng,
      })
    : 0;
  const selectedEffectivePrice = selectedListing
    ? getEffectiveUnitPrice(selectedListing)
    : 0;

  return (
    <section
      id="live-map"
      aria-label="Live site locations and surplus map"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#15803d]">
            Live Location Discovery
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Nearby Completed Build Drops
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Active buyer site: <span className="font-semibold text-slate-900">{buyerLocationLabel}</span>{' '}
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              ({buyerLocation.lat.toFixed(4)}, {buyerLocation.lng.toFixed(4)})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="inline-flex items-center gap-2 rounded-lg bg-[#15803d] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d] disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locating ? 'Locating...' : 'Use My Live GPS'}</span>
          </button>

          {PRESET_HUBS.map((hub) => (
            <button
              key={hub.label}
              type="button"
              onClick={() => {
                onUpdateBuyerLocation(hub.coords, hub.label);
                setCameraState({ center: hub.coords, zoom: 12 });
                setGeoNotice(null);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
            >
              {hub.label}
            </button>
          ))}
        </div>
      </div>

      {mapPickMode && (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-[#eef7f1] px-4 py-2.5 text-xs text-emerald-950"
        >
          <span>
            Click anywhere on the map below to set the exact live location for your surplus deployment.
          </span>
          {onCancelPickMode && (
            <button
              type="button"
              onClick={onCancelPickMode}
              className="rounded-md border border-emerald-300 bg-white px-2.5 py-1 font-semibold text-[#15803d] hover:bg-emerald-50"
            >
              Done Picking
            </button>
          )}
        </div>
      )}

      {geoNotice && (
        <p className="mt-3 text-xs font-medium text-[#15803d]" role="status">
          {geoNotice}
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {apiKey ? (
            <div className="h-[440px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <APIProvider apiKey={apiKey}>
                <GoogleMap
                  mapId="DEMO_MAP_ID"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  center={cameraState.center}
                  zoom={cameraState.zoom}
                  onCameraChanged={(ev) => setCameraState(ev.detail)}
                  onClick={(ev) => {
                    if (mapPickMode && ev.detail.latLng && onPickOwnerCoords) {
                      onPickOwnerCoords({
                        lat: Math.round(ev.detail.latLng.lat * 100000) / 100000,
                        lng: Math.round(ev.detail.latLng.lng * 100000) / 100000,
                      });
                    }
                  }}
                  gestureHandling="greedy"
                  disableDefaultUI={false}
                  style={{ width: '100%', height: '100%' }}
                >
                  <AdvancedMarker
                    position={buyerLocation}
                    title={`Active Site: ${buyerLocationLabel}`}
                  >
                    <Pin
                      background="#15803d"
                      borderColor="#FFFFFF"
                      glyphColor="#FFFFFF"
                      glyph="YOU"
                    />
                  </AdvancedMarker>

                  {activeListings.map((item) => {
                    const meta = getCompartmentMeta(item.compartment);
                    const isSelected = selectedListing?.id === item.id;
                    return (
                      <AdvancedMarker
                        key={item.id}
                        position={{ lat: item.lat, lng: item.lng }}
                        title={`${item.title} (${meta.label})`}
                        onClick={() => onSelectListing(item.id)}
                      >
                        <Pin
                          background={meta.pinColor}
                          borderColor={isSelected ? '#0f172a' : '#FFFFFF'}
                          glyphColor="#FFFFFF"
                          scale={isSelected ? 1.2 : 0.95}
                        />
                      </AdvancedMarker>
                    );
                  })}

                  {selectedListing && (
                    <InfoWindow
                      position={{ lat: selectedListing.lat, lng: selectedListing.lng }}
                      onCloseClick={() => onSelectListing(null)}
                    >
                      <div className="max-w-[230px] p-1 text-slate-900">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#15803d]">
                          {selectedMeta?.label}
                        </p>
                        <p className="mt-0.5 text-sm font-bold leading-snug">
                          {selectedListing.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-700 tabular-nums">
                          <span className="font-bold text-slate-950">
                            {formatInr(selectedEffectivePrice)}
                          </span>{' '}
                          / {selectedListing.unit} · {selectedListing.quantityAvailable} left
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          {selectedDistanceKm} km away · {selectedListing.siteName}
                        </p>
                      </div>
                    </InfoWindow>
                  )}

                  <RoutePathOverlay
                    origin={buyerLocation}
                    destination={
                      selectedListing
                        ? { lat: selectedListing.lat, lng: selectedListing.lng }
                        : null
                    }
                    onRouteComputed={setRouteSummary}
                  />
                </GoogleMap>
              </APIProvider>
            </div>
          ) : (
            <div className="flex h-[440px] w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
              <MapPin className="h-7 w-7 text-[#15803d]" aria-hidden="true" />
              <p className="mt-3 text-base font-semibold text-slate-900">
                Google Maps Key Pending
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-600">
                Enable Google Maps in the Secrets panel to render the interactive map pins and driving route overlay.
              </p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Compartment Pins:</span>
            {COMPARTMENTS.map((m) => (
              <span key={m.id} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: m.pinColor }}
                  aria-hidden="true"
                />
                <span>{m.shortLabel}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between border-t border-slate-200 pt-5 lg:col-span-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          {selectedListing && selectedMeta ? (
            <>
              <div>
                <p className="text-xs font-semibold text-[#15803d]">
                  {selectedMeta.label} · {selectedListing.conditionGrade}
                  {selectedListing.invoiceVerified ? ' · Invoice Verified' : ''}
                </p>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {selectedListing.title}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  {selectedListing.siteName} · {selectedListing.sellerRating.toFixed(1)} ★ ({selectedListing.sellerReviewCount})
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedListing.address}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 border-y border-slate-200 py-3 text-xs">
                  <div>
                    <p className="text-slate-500">Resale Price</p>
                    <p className="mt-0.5 text-lg font-bold text-slate-900 tabular-nums">
                      {formatInr(selectedEffectivePrice)}
                      <span className="text-xs font-normal text-slate-500">
                        /{selectedListing.unit}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Market Benchmark</p>
                    <p className="mt-0.5 text-sm font-medium text-slate-400 line-through tabular-nums">
                      {formatInr(selectedListing.marketPricePerUnit)}/{selectedListing.unit}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-700">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-slate-500">
                      <RouteIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Distance & ETA</span>
                    </span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {routeSummary?.distanceText
                        ? `${routeSummary.distanceText}${routeSummary.durationText ? ` · ${routeSummary.durationText}` : ''}`
                        : `${selectedDistanceKm} km straight-line`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Available Stock</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {selectedListing.quantityAvailable} {selectedListing.unit}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Pickup Window</span>
                    <span className="font-medium text-slate-900">
                      {selectedListing.pickupWindow}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => onReserveListing(selectedListing)}
                  className="w-full rounded-lg bg-[#15803d] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d]"
                >
                  Inspect &amp; Reserve Lot
                </button>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&origin=${buyerLocation.lat},${buyerLocation.lng}&destination=${selectedListing.lat},${selectedListing.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Route in Google Maps</span>
                </a>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center text-sm text-slate-500">
              <p>Select any pin on the map to inspect stock, live drive time, and reserve.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
