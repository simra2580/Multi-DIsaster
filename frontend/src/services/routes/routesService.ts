import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest } from '@/services/api/apiClient';
import type { RouteEstimate } from '@/types';

export interface RouteRequestPayload {
  origin_lat: number;
  origin_lon: number;
  destination_lat: number;
  destination_lon: number;
  origin_label?: string;
  destination_label?: string;
  avoid_points?: Array<{ latitude: number; longitude: number }>;
}

export const routesService = {
  async estimateRoute(payload: RouteRequestPayload): Promise<RouteEstimate> {
    return apiRequest(async () => {
      const res = await axiosInstance.post<RouteEstimate>(ENDPOINTS.ROUTES_ESTIMATE, payload);
      return res.data;
    });
  },
};
