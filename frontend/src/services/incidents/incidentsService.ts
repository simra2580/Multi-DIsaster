import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest, type PaginatedResult } from '@/services/api/apiClient';
import type { HazardType, IncidentReport, IncidentStatus, ResponseActionItem, RiskLevel } from '@/types';

export interface SubmitIncidentPayload {
  hazard_type: HazardType;
  region: string;
  latitude: number;
  longitude: number;
  severity: RiskLevel;
  description: string;
  reporter_name?: string;
  reporter_contact?: string;
  image_preview_name?: string;
}

export interface UpdateIncidentStatusPayload {
  status: IncidentStatus;
  assigned_officer_id?: string;
  assigned_officer_name?: string;
  response_note?: string;
}

function normalizeIncident(raw: Record<string, unknown>): IncidentReport {
  return {
    id: String(raw.id || ''),
    hazard_type: raw.hazard_type as HazardType,
    region: String(raw.region || ''),
    latitude: Number(raw.latitude ?? 0),
    longitude: Number(raw.longitude ?? 0),
    severity: (raw.severity || 'moderate') as RiskLevel,
    description: String(raw.description || ''),
    reported_at: String(raw.reported_at || new Date().toISOString()),
    reporter_id: raw.reporter_id ? String(raw.reporter_id) : null,
    reporter_name: raw.reporter_name ? String(raw.reporter_name) : null,
    reporter_contact: raw.reporter_contact ? String(raw.reporter_contact) : null,
    status: (raw.status || 'submitted') as IncidentStatus,
    assigned_officer_id: raw.assigned_officer_id ? String(raw.assigned_officer_id) : null,
    assigned_officer_name: raw.assigned_officer_name ? String(raw.assigned_officer_name) : null,
    response_notes: raw.response_notes ? String(raw.response_notes) : null,
    image_preview_name: raw.image_preview_name ? String(raw.image_preview_name) : null,
    timeline: (raw.timeline as ResponseActionItem[]) || [],
    updated_at: String(raw.updated_at || raw.reported_at || new Date().toISOString()),
    provenance: 'STORED DATA',
  };
}

export const incidentsService = {
  async listIncidents(params?: {
    region?: string;
    hazard_type?: HazardType;
    status?: IncidentStatus;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<IncidentReport>> {
    return apiRequest(async () => {
      const res = await axiosInstance.get(ENDPOINTS.INCIDENTS, { params });
      const items = (res.data?.items || []).map(normalizeIncident);
      return {
        items,
        total: Number(res.data?.total ?? items.length),
        limit: Number(res.data?.limit ?? 50),
        offset: Number(res.data?.offset ?? 0),
      };
    });
  },

  async submitIncident(payload: SubmitIncidentPayload): Promise<IncidentReport> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.INCIDENTS, payload);
      return { ...normalizeIncident(res.data), provenance: 'MANUAL INPUT' };
    });
  },

  async updateStatus(id: string, payload: UpdateIncidentStatusPayload): Promise<IncidentReport> {
    return apiRequest(async () => {
      const res = await axiosInstance.patch(ENDPOINTS.INCIDENT_STATUS(id), payload);
      return normalizeIncident(res.data);
    });
  },

  async addResponseAction(
    id: string,
    payload: { action_title: string; notes: string; status_after?: IncidentStatus }
  ): Promise<ResponseActionItem> {
    return apiRequest(async () => {
      const res = await axiosInstance.post<ResponseActionItem>(ENDPOINTS.INCIDENT_ACTIONS(id), payload);
      return res.data;
    });
  },
};
