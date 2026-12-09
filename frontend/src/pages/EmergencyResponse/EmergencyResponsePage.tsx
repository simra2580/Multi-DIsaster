import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileWarning,
  Navigation,
  ShieldCheck,
  Siren,
  Activity,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { alertsService } from '@/services/alerts/alertsService';
import { hospitalsService } from '@/services/hospitals/hospitalsService';
import { seismicService, type USGSEvent } from '@/services/seismic/seismicService';
import { ApiErrorBanner, DisclaimerBanner, EmptyState } from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { RiskBadge } from '@/components/common/RiskBadge';
import { formatCoords, formatRelativeTime } from '@/utils/formatters';
import type { HospitalFacility, RecommendationResponse } from '@/types';

export const EmergencyResponsePage: React.FC = () => {
  const {
    user,
    locations,
    selectedLocation,
    setSelectedLocationById,
    observations,
    assessments,
    alerts,
    incidents,
    apiError,
    refreshAll,
    acknowledgeAlert,
  } = useAppData();

  const canAck = user?.role === 'admin' || user?.role === 'operator';
  const [recommendations, setRecommendations] = useState<RecommendationResponse | null>(null);
  const [nearbyHospitals, setNearbyHospitals] = useState<HospitalFacility[]>([]);
  const [hospUnavailableMsg, setHospUnavailableMsg] = useState<string | null>(null);
  const [earthquakes, setEarthquakes] = useState<USGSEvent[]>([]);
  const [seismicError, setSeismicError] = useState<string | null>(null);
  const [seismicLoading, setSeismicLoading] = useState(false);
  const [seismicProvider, setSeismicProvider] = useState('USGS ComCat');

  const criticalAndHighLocations = useMemo(
    () =>
      locations.filter(
        (l) => l.current_risk_level === 'critical' || l.current_risk_level === 'high'
      ),
    [locations]
  );

  const locationObs = observations.find(
    (o) => o.region.toLowerCase() === selectedLocation.region.toLowerCase()
  );
  const locationAssessment = assessments.find(
    (a) => a.region.toLowerCase() === selectedLocation.region.toLowerCase()
  );
  const locationAlerts = alerts.filter(
    (a) => a.region.toLowerCase() === selectedLocation.region.toLowerCase()
  );

  useEffect(() => {
    let active = true;
    const primaryHazard = locationAssessment?.hazard_type || selectedLocation.primary_hazards[0] || 'flood';
    alertsService
      .getRecommendations(primaryHazard, selectedLocation.current_risk_level, selectedLocation.region)
      .then((res) => {
        if (active) setRecommendations(res);
      })
      .catch(() => {
        if (active) setRecommendations(null);
      });

    hospitalsService
      .findNearbyHospitals({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radius_m: 10000,
      })
      .then((res) => {
        if (!active) return;
        setNearbyHospitals(res.facilities.slice(0, 3));
        setHospUnavailableMsg(res.provider_available ? null : res.message || 'Overpass unavailable.');
      })
      .catch(() => {
        if (active) {
          setNearbyHospitals([]);
          setHospUnavailableMsg('Unable to query nearby hospitals.');
        }
      });

    setSeismicLoading(true);
    setSeismicError(null);
    seismicService
      .findNearbyEvents({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radius_km: 500,
      })
      .then((res) => {
        if (!active) return;
        setEarthquakes(res.events);
        setSeismicProvider(res.provider);
      })
      .catch((err) => {
        if (!active) return;
        setEarthquakes([]);
        setSeismicError(
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'USGS earthquake feed is currently unavailable.'
        );
      })
      .finally(() => {
        if (active) setSeismicLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedLocation, locationAssessment?.hazard_type]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-red-500">
              Operational Coordination View
            </span>
            <ProvenanceBadge provenance="STORED DATA" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Emergency Response Centre
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select coordination location"
            value={selectedLocation.id}
            onChange={(e) => setSelectedLocationById(e.target.value)}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border"
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.region} ({l.current_risk_level.toUpperCase()})
              </option>
            ))}
          </select>
          <Link
            to="/routes"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
          >
            <Navigation className="w-4 h-4" /> Plan Route
          </Link>
        </div>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      <DisclaimerBanner
        variant="warning"
        title="Decision-Support Guidance Notice"
        description="Preparedness recommendations are documented rule-based guidance and NEVER replace official evacuation or emergency dispatch directives from local disaster management authorities."
      />

      <section className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <Activity className="w-4 h-4 text-cyan-500" />
            Recent Earthquakes Near {selectedLocation.region}
          </div>
          <span className="text-[10px] font-mono uppercase text-slate-400">{seismicProvider} • past 24 hours</span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live post-event earthquake observations within 500 km, sourced from USGS ComCat. This is event monitoring, not earthquake prediction.
        </p>
        {seismicLoading ? (
          <p className="text-xs text-slate-400 py-3">Loading recent USGS earthquake events…</p>
        ) : seismicError ? (
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300">
            USGS feed unavailable: {seismicError}
          </div>
        ) : earthquakes.length === 0 ? (
          <p className="text-xs text-slate-400 py-3">No events returned by the USGS past-24-hour feed within 500 km of this location. This does not mean earthquake risk is zero.</p>
        ) : (
          <div className="grid md:grid-cols-2 gap-2.5">
            {earthquakes.slice(0, 6).map((event) => (
              <div key={event.id} className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">M{event.magnitude ?? 'N/A'} • {event.place}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {event.distance_km.toFixed(1)} km away • Depth {event.depth_km.toFixed(1)} km
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">{formatRelativeTime(event.occurred_at)}</div>
                </div>
                {event.url && (
                  <a href={event.url} target="_blank" rel="noreferrer" className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline shrink-0">
                    USGS details
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-5">
          <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <Siren className="w-4 h-4 text-red-500" />
                High & Critical Risk Corridors
              </div>
              <span className="text-xs font-mono text-slate-400">{criticalAndHighLocations.length} zones</span>
            </div>
            {criticalAndHighLocations.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No corridors currently rated High or Critical in stored assessments.
              </p>
            ) : (
              <div className="space-y-2">
                {criticalAndHighLocations.map((loc) => (
                  <button
                    type="button"
                    key={loc.id}
                    onClick={() => setSelectedLocationById(loc.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center justify-between ${
                      loc.id === selectedLocation.id
                        ? 'bg-cyan-500/10 border-cyan-500/50'
                        : 'bg-slate-100/70 dark:bg-slate-900/70 hairline-border hover:border-cyan-500/35'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{loc.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {loc.state} • Score {loc.composite_score ?? '--'}
                      </div>
                    </div>
                    <RiskBadge level={loc.current_risk_level} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                Active Persisted Alerts
              </div>
              <Link to="/alerts" className="text-xs text-cyan-500 hover:underline">Manage All</Link>
            </div>
            {alerts.filter((a) => !a.acknowledged).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                No unacknowledged alerts in MongoDB.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto">
                {alerts.filter((a) => !a.acknowledged).map((alt) => (
                  <div key={alt.id} className="p-3 rounded-xl bg-red-500/8 border border-red-500/25 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono uppercase font-bold text-red-500">
                        {alt.region} • {alt.hazard_type}
                      </span>
                      <span className="text-[11px] text-slate-400">{formatRelativeTime(alt.created_at)}</span>
                    </div>
                    <div className="text-xs font-semibold">{alt.title}</div>
                    {canAck && (
                      <button
                        type="button"
                        onClick={() => void acknowledgeAlert(alt.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30"
                      >
                        <CheckCircle2 className="w-3 h-3" /> Acknowledge Alert
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b hairline-border">
              <div>
                <div className="text-xs font-mono uppercase text-cyan-500">Situation Brief</div>
                <h2 className="font-display text-xl font-bold">{selectedLocation.name}</h2>
                <p className="text-xs font-mono text-slate-400">
                  {formatCoords(selectedLocation.latitude, selectedLocation.longitude)}
                </p>
              </div>
              <RiskBadge level={selectedLocation.current_risk_level} size="md" />
            </div>

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                <span className="text-slate-400 font-mono text-[10px] block">ENVIRONMENTAL SNAPSHOT</span>
                <span className="font-semibold mt-0.5 block">
                  {locationObs
                    ? `${locationObs.temperature_c ?? '--'}°C • ${locationObs.rainfall_mm ?? '--'}mm rain`
                    : 'No observation stored'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                <span className="text-slate-400 font-mono text-[10px] block">PRIMARY HAZARD</span>
                <span className="font-semibold capitalize mt-0.5 block">
                  {locationAssessment?.hazard_type || selectedLocation.primary_hazards[0]}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                <span className="text-slate-400 font-mono text-[10px] block">CORRIDOR ALERTS</span>
                <span className="font-semibold mt-0.5 block">{locationAlerts.length} persisted</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Documented Preparedness Guidance
                </div>
                <ProvenanceBadge provenance="STORED DATA" />
              </div>
              <div className="grid gap-2">
                {(recommendations?.actions || []).map((action, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/20 text-xs flex items-start gap-2.5"
                  >
                    <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 font-mono font-bold flex items-center justify-center shrink-0 text-[10px]">
                      {i + 1}
                    </span>
                    <span>{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <Building2 className="w-4 h-4 text-teal-500" />
                  Nearby OSM Medical Facilities
                </div>
                <Link to="/hospitals" className="text-xs text-cyan-500 hover:underline">Explore</Link>
              </div>
              {hospUnavailableMsg ? (
                <p className="text-xs text-amber-500">{hospUnavailableMsg}</p>
              ) : nearbyHospitals.length === 0 ? (
                <p className="text-xs text-slate-400">No OSM facilities returned within 10km.</p>
              ) : (
                <div className="space-y-2">
                  {nearbyHospitals.map((h) => (
                    <div key={h.id} className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border text-xs">
                      <div className="font-semibold line-clamp-1">{h.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {h.distance_km} km • Capacity unverified
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <FileWarning className="w-4 h-4 text-amber-500" />
                  Recent Incidents
                </div>
                <Link to="/incidents" className="text-xs text-cyan-500 hover:underline">Open</Link>
              </div>
              {incidents.length === 0 ? (
                <EmptyState
                  icon={<FileWarning className="w-5 h-5" />}
                  title="No Incidents"
                  description="No incident reports in database."
                />
              ) : (
                <div className="space-y-2">
                  {incidents.slice(0, 3).map((inc) => (
                    <div key={inc.id} className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold capitalize">{inc.hazard_type} ({inc.region})</span>
                        <span className="text-[10px] font-mono text-amber-500 uppercase">
                          {inc.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{inc.description}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
