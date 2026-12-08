import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest, type PaginatedResult } from '@/services/api/apiClient';
import type { AlertItem, HazardType, RecommendationResponse, RiskLevel } from '@/types';

function normalizeAlert(a: Record<string, unknown>): AlertItem {
  return {
    id: String(a.id || ''),
    hazard_type: a.hazard_type as HazardType,
    risk_level: a.risk_level as RiskLevel,
    region: String(a.region || ''),
    latitude: Number(a.latitude ?? 0),
    longitude: Number(a.longitude ?? 0),
    title: String(a.title || ''),
    explanation: String(a.explanation || ''),
    recommended_actions: (a.recommended_actions as string[]) || [],
    related_assessment_id: a.related_assessment_id ? String(a.related_assessment_id) : null,
    related_incident_id: a.related_incident_id ? String(a.related_incident_id) : null,
    status: (a.status || 'active') as AlertItem['status'],
    acknowledged: Boolean(a.acknowledged),
    acknowledged_by: a.acknowledged_by ? String(a.acknowledged_by) : null,
    acknowledged_at: a.acknowledged_at ? String(a.acknowledged_at) : null,
    resolved_by: a.resolved_by ? String(a.resolved_by) : null,
    resolved_at: a.resolved_at ? String(a.resolved_at) : null,
    delivery_mode: String(a.delivery_mode || 'in_app_only'),
    created_at: String(a.created_at || new Date().toISOString()),
    updated_at: a.updated_at ? String(a.updated_at) : undefined,
    provenance: 'STORED DATA',
  };
}

export const alertsService = {
  async listAlerts(params?: {
    region?: string;
    risk_level?: RiskLevel;
    status?: string;
    acknowledged?: boolean;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<AlertItem>> {
    return apiRequest(async () => {
      const res = await axiosInstance.get(ENDPOINTS.ALERTS, { params });
      const items = (res.data?.items || []).map(normalizeAlert);
      return {
        items,
        total: Number(res.data?.total ?? items.length),
        limit: Number(res.data?.limit ?? 50),
        offset: Number(res.data?.offset ?? 0),
      };
    });
  },

  async acknowledgeAlert(id: string, note?: string): Promise<AlertItem> {
    return apiRequest(async () => {
      const res = await axiosInstance.patch(ENDPOINTS.ALERT_ACKNOWLEDGE(id), { note });
      return normalizeAlert(res.data);
    });
  },

  async resolveAlert(id: string, note?: string): Promise<AlertItem> {
    return apiRequest(async () => {
      const res = await axiosInstance.patch(ENDPOINTS.ALERT_RESOLVE(id), { note });
      return normalizeAlert(res.data);
    });
  },

  async getRecommendations(
    hazard_type: HazardType,
    risk_level: RiskLevel,
    region?: string
  ): Promise<RecommendationResponse> {
    return apiRequest(async () => {
      const res = await axiosInstance.post<RecommendationResponse>(ENDPOINTS.RECOMMENDATIONS, {
        hazard_type,
        risk_level,
        region,
      });
      return res.data;
    });
  },
};
