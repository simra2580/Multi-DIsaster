import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest, type PaginatedResult } from '@/services/api/apiClient';
import type { HazardType, ModelStatusEntry, RiskAssessmentResult, RiskLevel } from '@/types';

export interface RunAssessmentPayload {
  latitude: number;
  longitude: number;
  region: string;
  hazard_types: HazardType[];
  lookback_hours: number;
  use_rule_baseline?: boolean;
}

function normalizeAssessment(item: Record<string, unknown>): RiskAssessmentResult {
  const method = String(item.assessment_method || 'unavailable') as RiskAssessmentResult['assessment_method'];
  return {
    id: String(item.id || ''),
    region: String(item.region || ''),
    latitude: Number(item.latitude ?? 0),
    longitude: Number(item.longitude ?? 0),
    hazard_type: item.hazard_type as HazardType,
    risk_level: (item.risk_level || 'unknown') as RiskLevel,
    risk_score: item.risk_score != null ? Number(item.risk_score) : null,
    assessment_method: method,
    model_version: String(item.model_version || 'unknown'),
    model_status: String(item.model_status || 'untrained'),
    evidence_coverage_pct: Number(item.evidence_coverage_pct ?? 0),
    assessed_at: String(item.assessed_at || new Date().toISOString()),
    lookback_hours: Number(item.lookback_hours ?? 24),
    contributing_factors: (item.contributing_factors as RiskAssessmentResult['contributing_factors']) || [],
    available_features: (item.available_features as string[]) || [],
    missing_features: (item.missing_features as string[]) || [],
    evidence_references: (item.evidence_references as string[]) || [],
    limitations: (item.limitations as string[]) || [],
    recommendations: (item.recommendations as string[]) || [],
    summary_explanation: String(item.summary_explanation || ''),
    explanation_method: item.explanation_method ? String(item.explanation_method) : null,
    shap_base_value: item.shap_base_value != null ? Number(item.shap_base_value) : null,
    shap_output_value: item.shap_output_value != null ? Number(item.shap_output_value) : null,
    explanation_details: (item.explanation_details as Record<string, unknown>) || null,
    status: String(item.status || 'completed'),
    provenance: method === 'unavailable' ? 'SOURCE UNAVAILABLE' : 'STORED DATA',
  };
}

export const assessmentService = {
  async runAssessment(payload: RunAssessmentPayload): Promise<RiskAssessmentResult[]> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.ASSESSMENTS_RUN, payload);
      const list = Array.isArray(res.data) ? res.data : [];
      return list.map(normalizeAssessment);
    });
  },

  async listAssessments(params?: {
    region?: string;
    hazard_type?: HazardType;
    risk_level?: RiskLevel;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<RiskAssessmentResult>> {
    return apiRequest(async () => {
      const res = await axiosInstance.get(ENDPOINTS.ASSESSMENTS_LIST, { params });
      const items = (res.data?.items || []).map(normalizeAssessment);
      return {
        items,
        total: Number(res.data?.total ?? items.length),
        limit: Number(res.data?.limit ?? 50),
        offset: Number(res.data?.offset ?? 0),
      };
    });
  },

  async getModelsStatus(): Promise<ModelStatusEntry[]> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<ModelStatusEntry[]>(ENDPOINTS.MODELS_STATUS);
      return Array.isArray(res.data) ? res.data : [];
    });
  },
};
