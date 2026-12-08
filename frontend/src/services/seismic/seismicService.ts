import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest } from '@/services/api/apiClient';

export interface USGSEvent {
  id: string;
  magnitude: number | null;
  place: string;
  latitude: number;
  longitude: number;
  depth_km: number;
  distance_km: number;
  occurred_at: string;
  url: string | null;
  tsunami: boolean;
  felt: number | null;
  alert: string | null;
}

export interface USGSNearbyResponse {
  events: USGSEvent[];
  provider: string;
  queried_at: string;
  feed_generated_at: number | null;
}

export const seismicService = {
  async findNearbyEvents(query: {
    latitude: number;
    longitude: number;
    radius_km?: number;
  }): Promise<USGSNearbyResponse> {
    return apiRequest(async () => {
      const response = await axiosInstance.post<USGSNearbyResponse>(
        ENDPOINTS.USGS_NEARBY_EARTHQUAKES,
        {
          latitude: query.latitude,
          longitude: query.longitude,
          radius_km: query.radius_km ?? 100,
        }
      );
      return response.data;
    });
  },
};
