import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, MapPin, Navigation, Phone, Search } from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { hospitalsService } from '@/services/hospitals/hospitalsService';
import { CommandMap } from '@/components/maps/CommandMap';
import {
  ApiErrorBanner,
  DisclaimerBanner,
  EmptyState,
} from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { formatCoords } from '@/utils/formatters';
import type { DataProvenance, HospitalFacility } from '@/types';

export const HospitalsPage: React.FC = () => {
  const { locations, selectedLocation, setSelectedLocationById } = useAppData();
  const navigate = useNavigate();

  const [radiusM, setRadiusM] = useState(10000);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [hospitals, setHospitals] = useState<HospitalFacility[]>([]);
  const [providerAvailable, setProviderAvailable] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<HospitalFacility | null>(null);
  const [loading, setLoading] = useState(false);

  const loadHospitals = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await hospitalsService.findNearbyHospitals({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        radius_m: radiusM,
      });
      setHospitals(res.facilities);
      setProviderAvailable(res.provider_available);
      setStatusMessage(res.message || null);
      setSelectedHospital(res.facilities[0] ?? null);
    } catch (err) {
      setHospitals([]);
      setProviderAvailable(false);
      setErrorMsg(
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to query hospital discovery API.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHospitals();
  }, [selectedLocation.id, radiusM]);

  const filteredHospitals = useMemo(() => {
    return hospitals.filter((h) => {
      const catOk = categoryFilter === 'all' || h.category === categoryFilter;
      const q = searchTerm.trim().toLowerCase();
      const textOk =
        !q ||
        h.name.toLowerCase().includes(q) ||
        (h.address || '').toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [hospitals, categoryFilter, searchTerm]);

  const provenance: DataProvenance = providerAvailable ? 'LIVE DATA' : 'SOURCE UNAVAILABLE';

  const handleRouteToHospital = (h: HospitalFacility) => {
    navigate(
      `/routes?destLat=${h.latitude}&destLon=${h.longitude}&destLabel=${encodeURIComponent(h.name)}`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-teal-500">
              OpenStreetMap Overpass Discovery
            </span>
            <ProvenanceBadge provenance={provenance} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Hospital & Emergency Facility Discovery
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Search region"
            value={selectedLocation.id}
            onChange={(e) => setSelectedLocationById(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border"
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.region} ({l.state})</option>
            ))}
          </select>

          <select
            aria-label="Search radius"
            value={radiusM}
            onChange={(e) => setRadiusM(Number(e.target.value))}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border"
          >
            <option value={5000}>Radius: 5 km</option>
            <option value={10000}>Radius: 10 km</option>
            <option value={25000}>Radius: 25 km</option>
            <option value={50000}>Radius: 50 km</option>
          </select>
        </div>
      </div>

      <ApiErrorBanner error={errorMsg} onRetry={() => void loadHospitals()} />

      <DisclaimerBanner
        variant="critical"
        title="Important Facility Verification Disclaimer"
        description="Facility listings are queried from OpenStreetMap Overpass. This platform does NOT know live bed availability, hospital capacity, emergency department status, specialist presence, or ambulance availability. Always verify independently."
      />

      {statusMessage && (
        <DisclaimerBanner
          variant="warning"
          title="Overpass Provider Status"
          description={statusMessage}
        />
      )}

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 surface-panel rounded-2xl p-4 border hairline-border space-y-3">
          <CommandMap
            center={[selectedLocation.latitude, selectedLocation.longitude]}
            zoom={12}
            heightClass="h-[420px]"
            locations={[selectedLocation]}
            selectedLocationId={selectedLocation.id}
            hospitals={filteredHospitals}
            selectedHospitalId={selectedHospital?.id}
            onSelectHospital={setSelectedHospital}
            layers={{ showLocations: true, showHospitals: true, showAlerts: false, showIncidents: false }}
          />
          {selectedHospital && (
            <div className="p-4 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-teal-500/15 text-teal-600 dark:text-teal-300">
                    {selectedHospital.category.replace('_', ' ')}
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    ~{selectedHospital.distance_km} km away
                  </span>
                </div>
                <div className="font-display font-bold text-sm">{selectedHospital.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedHospital.address || formatCoords(selectedHospital.latitude, selectedHospital.longitude)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRouteToHospital(selectedHospital)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 shrink-0"
              >
                <Navigation className="w-3.5 h-3.5" /> Estimate Route
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 surface-panel rounded-2xl p-5 border hairline-border space-y-4">
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search hospital or clinic name..."
                className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['all', 'hospital', 'emergency_centre', 'clinic', 'pharmacy'].map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize border ${
                    categoryFilter === cat
                      ? 'bg-teal-500/15 text-teal-600 dark:text-teal-300 border-teal-500/40'
                      : 'border hairline-border text-slate-500'
                  }`}
                >
                  {cat.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {loading ? (
              <p className="text-xs text-slate-400 py-8 text-center">Querying Overpass API...</p>
            ) : filteredHospitals.length === 0 ? (
              <EmptyState
                icon={<Building2 className="w-5 h-5" />}
                title="No Facilities Returned"
                description={
                  statusMessage ||
                  'No medical facilities were found in OpenStreetMap for this radius or filter.'
                }
              />
            ) : (
              filteredHospitals.map((h) => (
                <div
                  key={h.id}
                  onClick={() => setSelectedHospital(h)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-colors space-y-2 ${
                    selectedHospital?.id === h.id
                      ? 'bg-teal-500/10 border-teal-500/50'
                      : 'bg-slate-100/70 dark:bg-slate-900/70 hairline-border hover:border-teal-500/35'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <Building2 className="w-4 h-4 text-teal-500 mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-bold">{h.name}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3" /> {h.address || 'OSM Address Unlisted'}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-semibold text-teal-500 shrink-0">
                      {h.distance_km} km
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t hairline-border text-[11px]">
                    <span className="text-slate-400 inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {h.phone || 'Verify locally'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRouteToHospital(h);
                      }}
                      className="text-cyan-500 font-semibold hover:underline"
                    >
                      Get Route →
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
