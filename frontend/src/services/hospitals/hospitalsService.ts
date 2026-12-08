import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest } from '@/services/api/apiClient';
import type { HospitalSearchResult } from '@/types';

export interface NearbyHospitalsQuery {
  latitude: number;
  longitude: number;
  radius_m?: number;
}

export const hospitalsService = {
  async findNearbyHospitals(query: NearbyHospitalsQuery): Promise<HospitalSearchResult> {
    return apiRequest(async () => {
      const res = await axiosInstance.post<HospitalSearchResult>(ENDPOINTS.HOSPITALS_NEARBY, {
        latitude: query.latitude,
        longitude: query.longitude,
        radius_m: query.radius_m ?? 10000,
      });
      return res.data;
    });
  },
};
