import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CloudRain,
  CloudSun,
  Droplets,
  Gauge,
  PlusCircle,
  Radio,
  Thermometer,
  Wind,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { useToast } from '@/context/ToastContext';
import { MetricCard } from '@/components/common/MetricCard';
import {
  ApiErrorBanner,
  DisclaimerBanner,
  EmptyState,
  SkeletonBlock,
} from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { seismicService, type USGSEvent } from '@/services/seismic/seismicService';
import { formatDateTime } from '@/utils/formatters';

export const MonitoringPage: React.FC = () => {
  const {
    user,
    locations,
    selectedLocation,
    setSelectedLocationById,
    observations,
    dataLoading,
    apiError,
    refreshAll,
    collectWeather,
    collectAirQuality,
    submitManualObservation,
  } = useAppData();
  const { pushToast } = useToast();

  const canIngest = user?.role === 'admin' || user?.role === 'environmental_officer';

  const [collectingWx, setCollectingWx] = useState(false);
  const [collectingAq, setCollectingAq] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTemp, setManualTemp] = useState('27.5');
  const [manualRain, setManualRain] = useState('12.0');
  const [manualHum, setManualHum] = useState('76');
  const [manualWind, setManualWind] = useState('18.5');
  const [manualPressure, setManualPressure] = useState('1010');
  const [manualNotes, setManualNotes] = useState('');
  const [seismicEvents, setSeismicEvents] = useState<USGSEvent[]>([]);
  const [seismicLoading, setSeismicLoading] = useState(false);
  const [seismicError, setSeismicError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSeismicLoading(true);
    setSeismicError(null);
    seismicService.findNearbyEvents({
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
      radius_km: 100,
    }).then((result) => {
      if (active) setSeismicEvents(result.events);
    }).catch((error: unknown) => {
      if (active) {
        setSeismicEvents([]);
        setSeismicError(
          error && typeof error === 'object' && 'message' in error
            ? String((error as { message: unknown }).message)
            : 'USGS earthquake feed unavailable.'
        );
      }
    }).finally(() => {
      if (active) setSeismicLoading(false);
    });
    return () => { active = false; };
  }, [selectedLocation.latitude, selectedLocation.longitude]);

  const regionObservations = useMemo(
    () =>
      observations.filter(
        (o) => o.region.toLowerCase() === selectedLocation.region.toLowerCase()
      ),
    [observations, selectedLocation.region]
  );

  const latest = regionObservations[0] ?? observations[0];

  const comparisonChartData = useMemo(() => {
    const byRegion = new Map<string, typeof observations[0]>();
    observations.forEach((o) => {
      if (!byRegion.has(o.region)) byRegion.set(o.region, o);
    });
    return Array.from(byRegion.values()).map((obs) => ({
      region: obs.region,
      tempC: obs.temperature_c ?? 0,
      rainfallMm: obs.rainfall_mm ?? 0,
      windKmh: obs.wind_speed_kmh ?? 0,
      aqi: obs.aqi ?? 0,
    }));
  }, [observations]);

  const handleCollectWx = async () => {
    setCollectingWx(true);
    try {
      await collectWeather(selectedLocation);
    } catch (err) {
      pushToast({
        title: 'Weather Collection Failed',
        description: err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Open-Meteo request failed.',
        variant: 'error',
      });
    } finally {
      setCollectingWx(false);
    }
  };

  const handleCollectAq = async () => {
    setCollectingAq(true);
    try {
      await collectAirQuality(selectedLocation);
    } catch (err) {
      pushToast({
        title: 'Air Quality Collection Failed',
        description: err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Open-Meteo AQI request failed.',
        variant: 'error',
      });
    } finally {
      setCollectingAq(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await submitManualObservation({
        region: selectedLocation.region,
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        temperature_c: manualTemp ? Number(manualTemp) : null,
        rainfall_mm: manualRain ? Number(manualRain) : null,
        humidity_pct: manualHum ? Number(manualHum) : null,
        wind_speed_kmh: manualWind ? Number(manualWind) : null,
        pressure_hpa: manualPressure ? Number(manualPressure) : null,
        notes: manualNotes || 'Officer manual field entry',
      });
      setShowManualForm(false);
      setManualNotes('');
    } catch (err) {
      pushToast({
        title: 'Observation Submission Failed',
        description: err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Validation or permission error.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-teal-500">
              Atmospheric & Field Telemetry
            </span>
            <ProvenanceBadge provenance={latest?.provenance ?? 'SOURCE UNAVAILABLE'} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Environmental Monitoring Centre
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Monitoring region"
            value={selectedLocation.id}
            onChange={(e) => setSelectedLocationById(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border"
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.region} ({l.state})</option>
            ))}
          </select>

          {canIngest && (
            <>
              <button
                type="button"
                onClick={handleCollectWx}
                disabled={collectingWx}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors disabled:opacity-60"
              >
                {collectingWx ? 'Collecting...' : 'Collect Open-Meteo Weather'}
              </button>

              <button
                type="button"
                onClick={handleCollectAq}
                disabled={collectingAq}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold border hairline-border surface-panel hover:border-teal-500/50 transition-colors disabled:opacity-60"
              >
                {collectingAq ? 'Collecting...' : 'Collect Air Quality'}
              </button>

              <button
                type="button"
                onClick={() => setShowManualForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border hairline-border surface-panel hover:border-cyan-500/50 transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5 text-teal-500" /> Manual Entry
              </button>
            </>
          )}
        </div>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      <DisclaimerBanner
        variant="info"
        title="Data Source Transparency"
        description="Manually entered observations are persisted with quality status unverified_manual and are never represented as physical IoT sensors. Open-Meteo entries are model-derived atmospheric estimates."
      />

      {showManualForm && canIngest && (
        <form
          onSubmit={handleManualSubmit}
          className="surface-panel rounded-2xl p-5 border border-teal-500/35 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base">
              Ingest Manual Field Observation ({selectedLocation.region})
            </h2>
            <ProvenanceBadge provenance="MANUAL INPUT" />
          </div>
          <div className="grid sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Temp (°C)</label>
              <input
                type="number"
                step="0.1"
                value={manualTemp}
                onChange={(e) => setManualTemp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Rainfall (mm)</label>
              <input
                type="number"
                step="0.1"
                value={manualRain}
                onChange={(e) => setManualRain(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Humidity (%)</label>
              <input
                type="number"
                step="1"
                value={manualHum}
                onChange={(e) => setManualHum(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Wind (km/h)</label>
              <input
                type="number"
                step="0.1"
                value={manualWind}
                onChange={(e) => setManualWind(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Pressure (hPa)</label>
              <input
                type="number"
                step="0.5"
                value={manualPressure}
                onChange={(e) => setManualPressure(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="Field observation notes..."
              className="flex-1 px-3 py-2 rounded-xl text-sm bg-slate-100 dark:bg-slate-900 border hairline-border"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-teal-500 text-slate-950 font-semibold text-sm hover:bg-teal-400"
            >
              Persist Observation
            </button>
          </div>
        </form>
      )}

      {dataLoading ? (
        <SkeletonBlock className="h-32" />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
          <MetricCard
            title="Temperature"
            value={latest?.temperature_c != null ? `${latest.temperature_c}°C` : '--'}
            subtitle={latest ? `Region: ${latest.region}` : 'No stored record'}
            icon={<Thermometer className="w-4 h-4" />}
            accentClass="text-orange-500 bg-orange-500/10 border-orange-500/25"
          />
          <MetricCard
            title="Humidity"
            value={latest?.humidity_pct != null ? `${latest.humidity_pct}%` : '--'}
            subtitle="Relative moisture"
            icon={<Droplets className="w-4 h-4" />}
          />
          <MetricCard
            title="Rainfall"
            value={latest?.rainfall_mm != null ? `${latest.rainfall_mm} mm` : '--'}
            subtitle="Precipitation volume"
            icon={<CloudRain className="w-4 h-4" />}
          />
          <MetricCard
            title="Wind Speed"
            value={latest?.wind_speed_kmh != null ? `${latest.wind_speed_kmh} km/h` : '--'}
            subtitle="Surface velocity"
            icon={<Wind className="w-4 h-4" />}
            accentClass="text-sky-500 bg-sky-500/10 border-sky-500/25"
          />
          <MetricCard
            title="Air Quality (AQI)"
            value={latest?.aqi != null ? latest.aqi : '--'}
            subtitle={`PM2.5: ${latest?.pm25 ?? '--'} µg/m³`}
            icon={<CloudSun className="w-4 h-4" />}
            accentClass="text-teal-500 bg-teal-500/10 border-teal-500/25"
          />
          <MetricCard
            title="Pressure"
            value={latest?.pressure_hpa != null ? `${latest.pressure_hpa} hPa` : '--'}
            subtitle={`PM10: ${latest?.pm10 ?? '--'} µg/m³`}
            icon={<Gauge className="w-4 h-4" />}
          />
        </div>
      )}

      {observations.length === 0 ? (
        <EmptyState
          icon={<CloudSun className="w-6 h-6" />}
          title="No Stored Environmental Observations"
          description="The MongoDB observations collection is empty. Environmental Monitoring Officers or Administrators can enter manual observations or collect Open-Meteo snapshots."
        />
      ) : (
        <>
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <h2 className="font-display font-bold text-base">
                Persisted Rainfall (mm) & Wind Speed (km/h)
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="region" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(148,163,184,0.25)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="rainfallMm" name="Rainfall (mm)" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="windKmh" name="Wind (km/h)" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <h2 className="font-display font-bold text-base">
                Persisted Temperature (°C) & AQI
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="region" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(148,163,184,0.25)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Bar dataKey="tempC" name="Temp (°C)" fill="#F97316" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="aqi" name="AQI" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base">Stored Observation Ledger</h2>
              <span className="text-xs text-slate-400 font-mono">{observations.length} records</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b hairline-border text-slate-400 font-mono uppercase text-[10px]">
                    <th className="py-2.5 pr-4">Location</th>
                    <th className="py-2.5 pr-4">Source</th>
                    <th className="py-2.5 pr-4">Quality</th>
                    <th className="py-2.5 pr-4">Temp</th>
                    <th className="py-2.5 pr-4">Rain</th>
                    <th className="py-2.5 pr-4">Wind</th>
                    <th className="py-2.5 pr-4">Timestamp</th>
                    <th className="py-2.5">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y hairline-border">
                  {observations.map((obs) => (
                    <tr key={obs.id} className="hover:bg-slate-100/50 dark:hover:bg-slate-900/50">
                      <td className="py-3 pr-4 font-semibold">{obs.region}</td>
                      <td className="py-3 pr-4 text-slate-500 dark:text-slate-300">{obs.source}</td>
                      <td className="py-3 pr-4 font-mono text-[10px]">{obs.quality_status}</td>
                      <td className="py-3 pr-4 font-mono">{obs.temperature_c ?? '--'}°C</td>
                      <td className="py-3 pr-4 font-mono">{obs.rainfall_mm ?? '--'} mm</td>
                      <td className="py-3 pr-4 font-mono">{obs.wind_speed_kmh ?? '--'} km/h</td>
                      <td className="py-3 pr-4 text-slate-400">{formatDateTime(obs.observed_at)}</td>
                      <td className="py-3"><ProvenanceBadge provenance={obs.provenance} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-base">Recent Earthquake Events — USGS ComCat</h2>
            <p className="text-xs text-slate-500 mt-1">Nearby events within 100 km, from the USGS all-day GeoJSON feed. This is post-event situational awareness, not earthquake prediction.</p>
          </div>
          <ProvenanceBadge provenance={seismicError ? 'SOURCE UNAVAILABLE' : 'LIVE DATA'} />
        </div>
        {seismicLoading ? (
          <p className="text-xs text-slate-400 py-4">Loading nearby USGS events...</p>
        ) : seismicError ? (
          <p className="text-xs text-amber-600 dark:text-amber-300 py-2">{seismicError}</p>
        ) : seismicEvents.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No events were returned within 100 km in the current USGS feed.</p>
        ) : (
          <div className="space-y-2">
            {seismicEvents.slice(0, 8).map((event) => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border hairline-border p-3">
                <div className="min-w-0">
                  <div className="font-semibold text-sm">{event.place}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {formatDateTime(event.occurred_at)} · Depth {event.depth_km.toFixed(1)} km
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="font-bold">M {event.magnitude ?? '—'}</span>
                  <span>{event.distance_km.toFixed(1)} km away</span>
                  {event.url && <a href={event.url} target="_blank" rel="noreferrer" className="text-cyan-600 hover:underline">USGS details</a>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-indigo-400" />
            <h2 className="font-display font-bold text-base">
              External Data Integration Contracts (Teammate Handover)
            </h2>
          </div>
          <ProvenanceBadge provenance="PLANNED INTEGRATION" />
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { name: 'Open-Meteo Weather & AQI', status: 'Adapter Implemented', desc: 'Collects weather/AQI model estimates when enabled and online.' },
            { name: 'USGS ComCat Seismic Feed', status: 'Adapter Implemented', desc: 'Loads nearby post-event earthquake events from the live all-day GeoJSON feed.' },
            { name: 'NASA FIRMS Active Fire', status: 'Key Required', desc: 'Requires NASA_FIRMS_MAP_KEY configuration in backend/.env.' },
            { name: 'Physical IoT Sensor Stream', status: 'Pending Integration', desc: 'Ingestion schema ready for river gauges & soil moisture nodes.' },
          ].map((adapter) => (
            <div key={adapter.name} className="p-3.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border">
              <div className="font-semibold">{adapter.name}</div>
              <div className="text-[10px] font-mono text-cyan-500 mt-0.5">{adapter.status}</div>
              <p className="text-slate-500 dark:text-slate-400 mt-1.5">{adapter.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
