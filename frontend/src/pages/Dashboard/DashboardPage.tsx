import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Building2,
  CloudSun,
  Compass,
  FileWarning,
  Layers,
  MapPin,
  Radio,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { HAZARDS } from '@/constants/hazards';
import { MetricCard } from '@/components/common/MetricCard';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { HazardIcon, RiskBadge } from '@/components/common/RiskBadge';
import { ApiErrorBanner, EmptyState, SkeletonBlock } from '@/components/common/DisclaimerBanner';
import { CommandMap } from '@/components/maps/CommandMap';
import { hospitalsService } from '@/services/hospitals/hospitalsService';
import { formatCoords, formatRelativeTime } from '@/utils/formatters';
import type { HazardType, HospitalFacility } from '@/types';

export const DashboardPage: React.FC = () => {
  const {
    user,
    locations,
    selectedLocation,
    setSelectedLocation,
    observations,
    assessments,
    alerts,
    incidents,
    analytics,
    dataLoading,
    apiError,
    refreshAll,
    collectWeather,
  } = useAppData();

  const [hazardFilter, setHazardFilter] = useState<HazardType | 'all'>('all');
  const [geoSearch, setGeoSearch] = useState('');
  const [layers, setLayers] = useState({
    showLocations: true,
    showAlerts: true,
    showIncidents: true,
    showHospitals: true,
  });
  const [nearbyHospitals, setNearbyHospitals] = useState<HospitalFacility[]>([]);
  const [activityTab, setActivityTab] = useState<'all' | 'assessments' | 'alerts' | 'incidents' | 'observations'>('all');
  const [collecting, setCollecting] = useState(false);

  const canCollect = user?.role === 'admin' || user?.role === 'environmental_officer';
  const canAssess = canCollect || user?.role === 'operator';

  useEffect(() => {
    let active = true;
    hospitalsService
      .findNearbyHospitals({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radius_m: 10000,
      })
      .then((res) => {
        if (active) setNearbyHospitals(res.facilities);
      })
      .catch(() => {
        if (active) setNearbyHospitals([]);
      });
    return () => {
      active = false;
    };
  }, [selectedLocation.latitude, selectedLocation.longitude]);

  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      const matchesHazard =
        hazardFilter === 'all' || loc.primary_hazards.includes(hazardFilter);
      const q = geoSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        loc.name.toLowerCase().includes(q) ||
        loc.region.toLowerCase().includes(q) ||
        loc.state.toLowerCase().includes(q);
      return matchesHazard && matchesSearch;
    });
  }, [locations, hazardFilter, geoSearch]);

  const selectedObservation = useMemo(
    () => observations.find((o) => o.region.toLowerCase() === selectedLocation.region.toLowerCase()),
    [observations, selectedLocation.region]
  );

  const selectedAssessments = useMemo(
    () => assessments.filter((a) => a.region.toLowerCase() === selectedLocation.region.toLowerCase()),
    [assessments, selectedLocation.region]
  );

  const selectedAlerts = useMemo(
    () => alerts.filter((a) => a.region.toLowerCase() === selectedLocation.region.toLowerCase()),
    [alerts, selectedLocation.region]
  );

  const criticalAlertCount = alerts.filter((a) => a.risk_level === 'critical' && !a.acknowledged).length;
  const highRiskLocCount = locations.filter(
    (l) => l.current_risk_level === 'high' || l.current_risk_level === 'critical'
  ).length;
  const openIncidentsCount = incidents.filter(
    (i) => i.status !== 'resolved' && i.status !== 'rejected'
  ).length;

  const handleQuickCollect = async () => {
    setCollecting(true);
    try {
      await collectWeather(selectedLocation);
    } finally {
      setCollecting(false);
    }
  };

  const hasAnyActivity =
    assessments.length > 0 || alerts.length > 0 || incidents.length > 0 || observations.length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-widest text-cyan-500">
              <Radio className="w-3.5 h-3.5 animate-pulse" /> MongoDB-Backed Situation Room
            </span>
            <ProvenanceBadge provenance="STORED DATA" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Disaster Intelligence Command Centre
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canCollect && (
            <button
              type="button"
              onClick={handleQuickCollect}
              disabled={collecting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border hairline-border surface-panel hover:border-cyan-500/50 transition-colors disabled:opacity-60"
            >
              <CloudSun className="w-4 h-4 text-cyan-500" />
              {collecting ? 'Collecting Open-Meteo...' : `Collect Weather (${selectedLocation.region})`}
            </button>
          )}
          {canAssess && (
            <Link
              to="/risk-assessment"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 shadow-cyan-glow hover:brightness-105 transition-all"
            >
              <Activity className="w-4 h-4" /> Run Multi-Hazard Assessment
            </Link>
          )}
        </div>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      {dataLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
          <MetricCard
            title="Corridors"
            value={locations.length}
            subtitle="Configured map regions"
            icon={<Compass className="w-4 h-4" />}
            provenance="STORED DATA"
          />
          <MetricCard
            title="Assessments"
            value={analytics.total_assessments}
            subtitle="Persisted in MongoDB"
            icon={<Activity className="w-4 h-4" />}
            accentClass="text-teal-500 bg-teal-500/10 border-teal-500/25"
            provenance="STORED DATA"
          />
          <MetricCard
            title="Critical Alerts"
            value={criticalAlertCount}
            subtitle="Unacknowledged critical"
            icon={<AlertTriangle className="w-4 h-4" />}
            accentClass="text-red-500 bg-red-500/10 border-red-500/25"
            provenance="STORED DATA"
          />
          <MetricCard
            title="High-Risk Zones"
            value={highRiskLocCount}
            subtitle="From stored assessments"
            icon={<ShieldAlert className="w-4 h-4" />}
            accentClass="text-orange-500 bg-orange-500/10 border-orange-500/25"
            provenance="STORED DATA"
          />
          <MetricCard
            title="Observations"
            value={analytics.total_observations}
            subtitle="Persisted telemetry"
            icon={<CloudSun className="w-4 h-4" />}
            provenance="STORED DATA"
          />
          <MetricCard
            title="Open Incidents"
            value={openIncidentsCount}
            subtitle="Active incident reports"
            icon={<FileWarning className="w-4 h-4" />}
            accentClass="text-amber-500 bg-amber-500/10 border-amber-500/25"
            provenance="STORED DATA"
          />
        </div>
      )}

      {/* Map + Selected Corridor Inspector */}
      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 surface-panel rounded-2xl p-4 border hairline-border space-y-3.5">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHazardFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                  hazardFilter === 'all'
                    ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/40'
                    : 'border-transparent bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                }`}
              >
                All Hazards
              </button>
              {HAZARDS.map((h) => (
                <button
                  type="button"
                  key={h.id}
                  onClick={() => setHazardFilter(h.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                    hazardFilter === h.id
                      ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/40'
                      : 'border-transparent bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <HazardIcon hazard={h.id} className="w-3 h-3" />
                  <span>{h.name}</span>
                </button>
              ))}
            </div>

            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={geoSearch}
                onChange={(e) => setGeoSearch(e.target.value)}
                placeholder="Filter map location..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <CommandMap
            center={[selectedLocation.latitude, selectedLocation.longitude]}
            zoom={6}
            heightClass="h-[380px] sm:h-[460px]"
            locations={filteredLocations}
            selectedLocationId={selectedLocation.id}
            onSelectLocation={setSelectedLocation}
            alerts={alerts}
            incidents={incidents}
            hospitals={nearbyHospitals}
            layers={layers}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-slate-400 font-mono text-[11px] uppercase">
                <Layers className="w-3.5 h-3.5" /> Layers:
              </span>
              {(
                [
                  ['showLocations', 'Corridors'],
                  ['showAlerts', 'Alerts'],
                  ['showIncidents', 'Incidents'],
                  ['showHospitals', 'OSM Facilities'],
                ] as const
              ).map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors ${
                    layers[key]
                      ? 'bg-cyan-500/10 border-cyan-500/35 text-cyan-600 dark:text-cyan-300'
                      : 'border hairline-border text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Low</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Moderate</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-500" /> High</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Critical</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Unassessed</span>
            </div>
          </div>
        </div>

        {/* Selected Corridor Panel */}
        <div className="lg:col-span-4 surface-panel rounded-2xl p-5 border hairline-border space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b hairline-border">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-500">
                <MapPin className="w-3.5 h-3.5" /> SELECTED CORRIDOR
              </div>
              <h2 className="font-display text-lg font-bold mt-0.5">{selectedLocation.name}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {formatCoords(selectedLocation.latitude, selectedLocation.longitude)}
                {selectedLocation.elevation_m != null ? ` • ${selectedLocation.elevation_m}m elev` : ''}
              </p>
            </div>
            <RiskBadge level={selectedLocation.current_risk_level} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Latest Persisted Observation
              </span>
              <ProvenanceBadge provenance={selectedObservation?.provenance || 'SOURCE UNAVAILABLE'} />
            </div>
            {selectedObservation ? (
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                  <div className="text-[10px] text-slate-400 font-mono">TEMP</div>
                  <div className="text-sm font-bold tabular-nums">{selectedObservation.temperature_c ?? '--'} °C</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                  <div className="text-[10px] text-slate-400 font-mono">RAIN</div>
                  <div className="text-sm font-bold tabular-nums">{selectedObservation.rainfall_mm ?? '--'} mm</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                  <div className="text-[10px] text-slate-400 font-mono">WIND</div>
                  <div className="text-sm font-bold tabular-nums">{selectedObservation.wind_speed_kmh ?? '--'} km/h</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                  <div className="text-[10px] text-slate-400 font-mono">HUMIDITY</div>
                  <div className="text-sm font-bold tabular-nums">{selectedObservation.humidity_pct ?? '--'}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                  <div className="text-[10px] text-slate-400 font-mono">PRESSURE</div>
                  <div className="text-sm font-bold tabular-nums">{selectedObservation.pressure_hpa ?? '--'} hPa</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                  <div className="text-[10px] text-slate-400 font-mono">AQI</div>
                  <div className="text-sm font-bold tabular-nums">{selectedObservation.aqi ?? '--'}</div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-2">
                No observations stored in MongoDB for {selectedLocation.region} yet.
              </p>
            )}
          </div>

          <div className="pt-2 border-t hairline-border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Latest Stored Assessment
              </span>
              <Link to="/explainable-ai" className="text-xs text-cyan-500 hover:underline inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Explain
              </Link>
            </div>
            {selectedAssessments[0] ? (
              <div className="p-3 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold capitalize">{selectedAssessments[0].hazard_type} Hazard</span>
                  <span className="font-mono font-bold">
                    {selectedAssessments[0].risk_score != null ? `${selectedAssessments[0].risk_score}/100` : 'Unknown'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  {selectedAssessments[0].summary_explanation}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-400">No assessment stored for {selectedLocation.region} yet.</p>
            )}
          </div>

          <div className="pt-2 border-t hairline-border space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Alerts ({selectedAlerts.length}) • OSM Facilities ({nearbyHospitals.length})
            </div>
            {selectedAlerts.slice(0, 1).map((a) => (
              <div key={a.id} className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs">
                <div className="font-semibold text-red-600 dark:text-red-300">{a.title}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{formatRelativeTime(a.created_at)}</div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                to="/hospitals"
                className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border hairline-border hover:border-cyan-500/50 transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 text-teal-500" /> Facilities
              </Link>
              <Link
                to="/routes"
                className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border hairline-border hover:border-cyan-500/50 transition-colors"
              >
                <Compass className="w-3.5 h-3.5 text-cyan-500" /> Estimate Route
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Persisted Activity Feed */}
      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">Persisted Database Activity</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Records loaded directly from MongoDB collections.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All'],
                ['assessments', 'Assessments'],
                ['alerts', 'Alerts'],
                ['incidents', 'Incidents'],
                ['observations', 'Telemetry'],
              ] as const
            ).map(([key, label]) => (
              <button
                type="button"
                key={key}
                onClick={() => setActivityTab(key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  activityTab === key
                    ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/35'
                    : 'border hairline-border text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {!hasAnyActivity ? (
          <EmptyState
            icon={<Activity className="w-6 h-6" />}
            title="Database Currently Has No Operational Records"
            description="Submit an environmental observation, collect Open-Meteo data, run a risk assessment, or report an incident to populate real records."
          />
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
            {(activityTab === 'all' || activityTab === 'assessments') &&
              assessments.slice(0, 2).map((asmt) => (
                <div key={asmt.id} className="p-3.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-cyan-500 font-semibold">
                      Assessment • {asmt.hazard_type}
                    </span>
                    <RiskBadge level={asmt.risk_level} />
                  </div>
                  <div className="text-xs font-semibold">
                    {asmt.region} — Score: {asmt.risk_score ?? 'Unknown'}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                    {asmt.summary_explanation}
                  </p>
                </div>
              ))}

            {(activityTab === 'all' || activityTab === 'alerts') &&
              alerts.slice(0, 2).map((alt) => (
                <div key={alt.id} className="p-3.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-red-500 font-semibold">
                      Alert • {alt.region}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{formatRelativeTime(alt.created_at)}</span>
                  </div>
                  <div className="text-xs font-semibold line-clamp-1">{alt.title}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{alt.explanation}</p>
                </div>
              ))}

            {(activityTab === 'all' || activityTab === 'incidents') &&
              incidents.slice(0, 2).map((inc) => (
                <div key={inc.id} className="p-3.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-amber-500 font-semibold">
                      Incident • {inc.status.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{formatRelativeTime(inc.reported_at)}</span>
                  </div>
                  <div className="text-xs font-semibold capitalize">{inc.hazard_type} in {inc.region}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{inc.description}</p>
                </div>
              ))}

            {activityTab === 'observations' &&
              observations.slice(0, 6).map((obs) => (
                <div key={obs.id} className="p-3.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase text-teal-500 font-semibold">
                      Telemetry • {obs.region}
                    </span>
                    <ProvenanceBadge provenance={obs.provenance} />
                  </div>
                  <div className="text-xs font-semibold">{obs.source}</div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {obs.temperature_c ?? '--'}°C • Rain {obs.rainfall_mm ?? '--'}mm • Wind {obs.wind_speed_kmh ?? '--'}km/h
                  </p>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
};
