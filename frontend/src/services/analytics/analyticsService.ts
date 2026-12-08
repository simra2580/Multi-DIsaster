import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest } from '@/services/api/apiClient';
import type { AnalyticsSummary } from '@/types';

export const analyticsService = {
  async getSummary(): Promise<AnalyticsSummary> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<AnalyticsSummary>(ENDPOINTS.ANALYTICS_SUMMARY);
      return res.data;
    });
  },
};
