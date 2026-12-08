import { normalizeApiError, type NormalizedApiError } from './axiosInstance';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export async function apiRequest<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const normalized: NormalizedApiError = normalizeApiError(err);
    throw normalized;
  }
}
