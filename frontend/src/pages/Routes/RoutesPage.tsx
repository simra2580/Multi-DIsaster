import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Compass, Navigation, Route as RouteIcon, ShieldAlert } from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { routesService } from '@/services/routes/routesService';
import { CommandMap } from '@/components/maps/CommandMap';
import { ApiErrorBanner, DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import type { RouteEstimate } from '@/types';

export const RoutesPage: React.FC = () => {
  const { locations, selectedLocation } = useAppData();
  const [searchParams] = useSearchParams();

  const [originLat, setOriginLat] = useState<number>(selectedLocation.latitude);
  const [originLon, setOriginLon] = useState<number>(selectedLocation.longitude);
  const [originLabel, setOriginLabel] = useState<string>(selectedLocation.name);

  const [destLat, setDestLat] = useState<number>(() => {
    const param = searchParams.get('destLat');
    return param ? Number(param) : selectedLocation.latitude + 0.025;
  });
  const [destLon, setDestLon] = useState<number>(() => {
    const param = searchParams.get('destLon');
    return param ? Number(param) : selectedLocation.longitude + 0.028;
  });
  const [destLabel, setDestLabel] = useState<string>(
    () => searchParams.get('destLabel') || 'Selected Destination'
  );

  const [hazardAvoidanceRequested, setHazardAvoidanceRequested] = useState(false);
  const [route, setRoute] = useState<RouteEstimate | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const computeRoute = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await routesService.estimateRoute({
        origin_lat: originLat,
        origin_lon: originLon,
        destination_lat: destLat,
        destination_lon: destLon,
        origin_label: originLabel,
        destination_label: destLabel,
      });
      setRoute(res);
    } catch (err) {
      setRoute(null);
      setErrorMsg(
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'OSRM routing request failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOriginPreset = (locId: string) => {
    const loc = locations.find((l) => l.id === locId);
    if (!loc) return;
    setOriginLat(loc.latitude);
    setOriginLon(loc.longitude);
    setOriginLabel(loc.name);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              OSRM Road Travel Estimator
            </span>
            <ProvenanceBadge provenance={route ? 'LIVE DATA' : 'SOURCE UNAVAILABLE'} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Route Estimation & Corridor Planning
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void computeRoute()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 shadow-cyan-glow disabled:opacity-60"
        >
          <Navigation className="w-4 h-4" />
          {loading ? 'Estimating via OSRM...' : 'Estimate Road Route'}
        </button>
      </div>

      <ApiErrorBanner error={errorMsg} onRetry={() => void computeRoute()} />

      <DisclaimerBanner
        variant="critical"
        title="OSRM Hazard-Avoidance Limitation"
        description="This route estimator queries the public OSRM routing adapter and does NOT avoid active flood zones, landslides, bridge damage, or live road closures. Never treat an estimated route as verified safe or hazard-free."
      />

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-5 surface-panel rounded-2xl p-5 border hairline-border space-y-4">
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Starting Corridor Preset</label>
              <select
                onChange={(e) => handleSelectOriginPreset(e.target.value)}
                defaultValue={selectedLocation.id}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Origin Lat</label>
                <input
                  type="number"
                  step="0.0001"
                  value={originLat}
                  onChange={(e) => setOriginLat(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-900 border hairline-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Origin Lon</label>
                <input
                  type="number"
                  step="0.0001"
                  value={originLon}
                  onChange={(e) => setOriginLon(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-900 border hairline-border"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Destination Label</label>
              <input
                type="text"
                value={destLabel}
                onChange={(e) => setDestLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Destination Lat</label>
                <input
                  type="number"
                  step="0.0001"
                  value={destLat}
                  onChange={(e) => setDestLat(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-900 border hairline-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">Destination Lon</label>
                <input
                  type="number"
                  step="0.0001"
                  value={destLon}
                  onChange={(e) => setDestLon(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-900 border hairline-border"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
                  Hazard-Aware Avoidance (avoid_points)
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Not yet enforced by the public OSRM adapter.
                </div>
                <ProvenanceBadge provenance="PLANNED INTEGRATION" className="mt-1.5" />
              </div>
              <input
                type="checkbox"
                checked={hazardAvoidanceRequested}
                onChange={(e) => setHazardAvoidanceRequested(e.target.checked)}
                className="mt-1 accent-cyan-500"
                aria-label="Future hazard avoidance toggle"
              />
            </div>
          </div>

          {route && (
            <div className="pt-3 border-t hairline-border space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/25">
                  <div className="text-[10px] font-mono text-cyan-500 flex items-center gap-1">
                    <Compass className="w-3 h-3" /> DISTANCE
                  </div>
                  <div className="text-xl font-bold font-display tabular-nums mt-0.5">
                    {route.distance_km} km
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/25">
                  <div className="text-[10px] font-mono text-teal-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> EST. DURATION
                  </div>
                  <div className="text-xl font-bold font-display tabular-nums mt-0.5">
                    {route.duration_minutes} min
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <RouteIcon className="w-3.5 h-3.5 text-cyan-500" /> OSRM Route Steps
                </div>
                {route.steps.map((s, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-slate-100/70 dark:bg-slate-900/70 text-xs">
                    {s.instruction}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 surface-panel rounded-2xl p-4 border hairline-border space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Click on the map to set destination coordinates, then click "Estimate Road Route".</span>
            <span className="font-mono">Hazard Avoidance: Inactive</span>
          </div>
          <CommandMap
            center={[(originLat + destLat) / 2, (originLon + destLon) / 2]}
            zoom={12}
            heightClass="h-[470px]"
            routeCoordinates={route?.coordinates}
            originPoint={{ latitude: originLat, longitude: originLon, label: originLabel }}
            destinationPoint={{ latitude: destLat, longitude: destLon, label: destLabel }}
            onMapClick={(lat, lon) => {
              setDestLat(lat);
              setDestLon(lon);
              setDestLabel(`Selected Point (${lat}, ${lon})`);
            }}
          />
        </div>
      </div>
    </div>
  );
};
