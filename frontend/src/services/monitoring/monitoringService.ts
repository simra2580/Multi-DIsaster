import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest, type PaginatedResult } from '@/services/api/apiClient';
import type { BackendHealthStatus, DataProvenance, EnvironmentalObservation } from '@/types';

export interface CollectLocationPayload {
  latitude: number;
  longitude: number;
  region: string;
}

export interface ManualObservationPayload {
  region: string;
  latitude: number;
  longitude: number;
  observation_type?: string;
  temperature_c?: number | null;
  humidity_pct?: number | null;
  rainfall_mm?: number | null;
  wind_speed_kmh?: number | null;
  pressure_hpa?: number | null;
  aqi?: number | null;
  pm25?: number | null;
  pm10?: number | null;
  notes?: string;
}

function mapProvenance(sourceType: string): DataProvenance {
  if (sourceType === 'manual_entry') return 'MANUAL INPUT';
  if (sourceType === 'weather_model' || sourceType === 'air_quality_model') {
    return 'ESTIMATED MODEL';
  }
  return 'STORED DATA';
}

function normalizeObservation(raw: Record<string, unknown>): EnvironmentalObservation {
  const observedAt = String(raw.observed_at || raw.created_at || new Date().toISOString());
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(observedAt).getTime()) / 60000));
  const sourceType = String(raw.source_type || 'manual_entry') as EnvironmentalObservation['source_type'];

  return {
    id: String(raw.id || ''),
    region: String(raw.region || ''),
    latitude: Number(raw.latitude ?? 0),
    longitude: Number(raw.longitude ?? 0),
    observation_type: String(raw.observation_type || 'environmental_snapshot'),
    measurement_value: raw.measurement_value != null ? Number(raw.measurement_value) : null,
    measurement_unit: raw.measurement_unit ? String(raw.measurement_unit) : null,
    observed_at: observedAt,
    source: String(raw.source || 'Stored Record'),
    source_type: sourceType,
    source_reference: raw.source_reference ? String(raw.source_reference) : null,
    quality_status: (raw.quality_status || 'unverified_manual') as EnvironmentalObservation['quality_status'],
    recorded_by: raw.recorded_by ? String(raw.recorded_by) : null,
    recorded_by_email: raw.recorded_by_email ? String(raw.recorded_by_email) : null,
    provenance: mapProvenance(sourceType),
    freshness_minutes: Number.isNaN(diffMin) ? 0 : diffMin,
    temperature_c: raw.temperature_c != null ? Number(raw.temperature_c) : null,
    humidity_pct: raw.humidity_pct != null ? Number(raw.humidity_pct) : null,
    rainfall_mm: raw.rainfall_mm != null ? Number(raw.rainfall_mm) : null,
    wind_speed_kmh: raw.wind_speed_kmh != null ? Number(raw.wind_speed_kmh) : null,
    pressure_hpa: raw.pressure_hpa != null ? Number(raw.pressure_hpa) : null,
    aqi: raw.aqi != null ? Number(raw.aqi) : null,
    pm25: raw.pm25 != null ? Number(raw.pm25) : null,
    pm10: raw.pm10 != null ? Number(raw.pm10) : null,
    notes: raw.notes ? String(raw.notes) : null,
    created_at: raw.created_at ? String(raw.created_at) : undefined,
  };
}

export const monitoringService = {
  async checkHealth(): Promise<BackendHealthStatus> {
    const start = performance.now();
    try {
      const res = await axiosInstance.get(ENDPOINTS.HEALTH_V1);
      const latency = Math.round(performance.now() - start);
      const data = res.data || {};
      const dbOk = Boolean(data.database_connected);
      return {
        api_online: true,
        database_connected: dbOk,
        database_error: data.database_error || null,
        status_label: dbOk
          ? 'FastAPI + MongoDB Online'
          : 'FastAPI Online (MongoDB Disconnected)',
        checked_at: data.checked_at || new Date().toISOString(),
        latency_ms: latency,
        environment: data.environment,
        smtp_configured: Boolean(data.smtp_configured),
      };
    } catch {
      return {
        api_online: false,
        database_connected: false,
        database_error: 'FastAPI server unreachable',
        status_label: 'Backend Offline',
        checked_at: new Date().toISOString(),
        latency_ms: null,
      };
    }
  },

  async listObservations(params?: {
    region?: string;
    source_type?: string;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<EnvironmentalObservation>> {
    return apiRequest(async () => {
      const res = await axiosInstance.get(ENDPOINTS.OBSERVATIONS, { params });
      const items = (res.data?.items || []).map(normalizeObservation);
      return {
        items,
        total: Number(res.data?.total ?? items.length),
        limit: Number(res.data?.limit ?? 50),
        offset: Number(res.data?.offset ?? 0),
      };
    });
  },

  async createObservation(payload: ManualObservationPayload): Promise<EnvironmentalObservation> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.OBSERVATIONS, {
        ...payload,
        source_type: 'manual_entry',
        source: 'Manual Officer Telemetry Entry',
      });
      return normalizeObservation(res.data);
    });
  },

  async collectOpenMeteoWeather(payload: CollectLocationPayload): Promise<EnvironmentalObservation> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.COLLECT_OPEN_METEO_WEATHER, payload);
      return {
        ...normalizeObservation(res.data),
        provenance: 'ESTIMATED MODEL',
      };
    });
  },

  async collectOpenMeteoAirQuality(payload: CollectLocationPayload): Promise<EnvironmentalObservation> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.COLLECT_OPEN_METEO_AIR_QUALITY, payload);
      return {
        ...normalizeObservation(res.data),
        provenance: 'ESTIMATED MODEL',
      };
    });
  },
};
