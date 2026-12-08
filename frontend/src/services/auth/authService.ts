import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  axiosInstance,
} from '@/services/api/axiosInstance';
import { ENDPOINTS } from '@/services/api/endpoints';
import { apiRequest } from '@/services/api/apiClient';
import type { AuthSession, ThemeMode, UserAccount } from '@/types';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  phone_number: string;
  organization?: string;
  designation: string;
  password: string;
  confirm_password: string;
  role: 'citizen' | 'operator' | 'environmental_officer';
  region?: string;
  accepted_terms: boolean;
}

export interface RegisterResponse {
  user: UserAccount;
  message: string;
  email_verification_required: boolean;
  smtp_configured: boolean;
  email_delivery_status: string;
  dev_verification_token?: string | null;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  phone_number?: string;
  organization?: string;
  designation?: string;
  region?: string;
  theme_preference?: ThemeMode;
  reduced_motion?: boolean;
}

export const authService = {
  async login(credentials: LoginCredentials): Promise<AuthSession> {
    return apiRequest(async () => {
      const res = await axiosInstance.post<AuthSession>(ENDPOINTS.AUTH_LOGIN, credentials);
      const data = res.data;
      localStorage.setItem(ACCESS_TOKEN_KEY, data.access_token);
      if (data.refresh_token) {
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
      }
      return data;
    });
  },

  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    return apiRequest(async () => {
      const res = await axiosInstance.post<RegisterResponse>(ENDPOINTS.AUTH_REGISTER, payload);
      return res.data;
    });
  },

  async verifyEmail(token: string): Promise<{ message: string; user: UserAccount }> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.AUTH_VERIFY_EMAIL, { token });
      return res.data;
    });
  },

  async resendVerification(email: string): Promise<{
    message: string;
    smtp_configured: boolean;
    email_delivery_status?: string;
    dev_verification_token?: string | null;
  }> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.AUTH_RESEND_VERIFICATION, { email });
      return res.data;
    });
  },

  async forgotPassword(email: string): Promise<{
    message: string;
    smtp_configured: boolean;
    email_delivery_status?: string;
    dev_reset_token?: string | null;
  }> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.AUTH_FORGOT_PASSWORD, { email });
      return res.data;
    });
  },

  async resetPassword(payload: {
    token: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.AUTH_RESET_PASSWORD, payload);
      return res.data;
    });
  },

  async changePassword(payload: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<{ message: string }> {
    return apiRequest(async () => {
      const res = await axiosInstance.post(ENDPOINTS.AUTH_CHANGE_PASSWORD, payload);
      return res.data;
    });
  },

  async fetchMe(): Promise<UserAccount> {
    return apiRequest(async () => {
      const res = await axiosInstance.get<UserAccount>(ENDPOINTS.AUTH_ME);
      return res.data;
    });
  },

  async updateProfile(payload: ProfileUpdatePayload): Promise<UserAccount> {
    return apiRequest(async () => {
      const res = await axiosInstance.patch<UserAccount>(ENDPOINTS.USERS_ME, payload);
      return res.data;
    });
  },

  async logout(): Promise<void> {
    const refresh = localStorage.getItem(REFRESH_TOKEN_KEY);
    try {
      if (localStorage.getItem(ACCESS_TOKEN_KEY)) {
        await axiosInstance.post(ENDPOINTS.AUTH_LOGOUT, { refresh_token: refresh });
      }
    } catch {
      // Clear local session even if server unreachable
    } finally {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  },
};
