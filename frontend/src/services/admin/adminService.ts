import { axiosInstance } from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest, type PaginatedResult } from '@/services/api/apiClient';
import type {
  AccountStatus,
  AdminOverview,
  AuditLogItem,
  SystemSettingsItem,
  UserAccount,
  UserRole,
} from '@/types';

export const adminService = {
  async getOverview(): Promise<AdminOverview> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<AdminOverview>(ENDPOINTS.ADMIN_OVERVIEW);
      return res.data;
    });
  },

  async listUsers(params?: {
    role?: UserRole;
    status?: AccountStatus;
    limit?: number;
    offset?: number;
  }): Promise<PaginatedResult<UserAccount>> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<PaginatedResult<UserAccount>>(ENDPOINTS.USERS_LIST, {
        params,
      });
      return res.data;
    });
  },

  async updateUser(
    id: string,
    payload: { role?: UserRole; status?: AccountStatus; reason?: string }
  ): Promise<UserAccount> {
    return apiRequest(async () => {
      const res = await axiosInstance.patch<UserAccount>(ENDPOINTS.USERS_UPDATE(id), payload);
      return res.data;
    });
  },

  async listPendingOperators(): Promise<UserAccount[]> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<{ items: UserAccount[] }>(ENDPOINTS.ADMIN_OPERATORS_LIST);
      return res.data?.items || [];
    });
  },

  async updateOperatorStatus(id: string, action: 'approve' | 'reject'): Promise<UserAccount> {
    return apiRequest(async () => {
      const url =
        action === 'approve'
          ? ENDPOINTS.ADMIN_OPERATORS_APPROVE(id)
          : ENDPOINTS.ADMIN_OPERATORS_REJECT(id);
      const res = await axiosInstance.patch<UserAccount>(url);
      return res.data;
    });
  },

  async listAuditLogs(limit = 50, offset = 0): Promise<PaginatedResult<AuditLogItem>> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<PaginatedResult<AuditLogItem>>(
        ENDPOINTS.ADMIN_AUDIT_LOGS,
        { params: { limit, offset } }
      );
      return res.data;
    });
  },

  async getSettings(): Promise<SystemSettingsItem> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<SystemSettingsItem>(ENDPOINTS.ADMIN_SETTINGS);
      return res.data;
    });
  },

  async updateSettings(payload: {
    default_lookback_hours?: number;
    alert_auto_create_threshold?: 'moderate' | 'high' | 'critical';
    notes?: string;
  }): Promise<SystemSettingsItem> {
    return apiRequest(async () => {
      const res = await axiosInstance.patch<SystemSettingsItem>(ENDPOINTS.ADMIN_SETTINGS, payload);
      return res.data;
    });
  },

  async getRoleMatrix(): Promise<Record<string, string[]>> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<{ matrix: Record<string, string[]> }>(
        ENDPOINTS.USERS_ROLE_MATRIX
      );
      return res.data.matrix;
    });
  },
};
