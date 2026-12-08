const PREFIX = (import.meta.env.VITE_API_PREFIX || '/api/v1').replace(/\/+$/, '');

export const ENDPOINTS = {
  // Health
  HEALTH_ROOT: '/health',
  HEALTH_V1: `${PREFIX}/health`,

  // Authentication & Account Lifecycle
  AUTH_REGISTER: `${PREFIX}/auth/register`,
  AUTH_VERIFY_EMAIL: `${PREFIX}/auth/verify-email`,
  AUTH_RESEND_VERIFICATION: `${PREFIX}/auth/resend-verification`,
  AUTH_LOGIN: `${PREFIX}/auth/login`,
  AUTH_REFRESH: `${PREFIX}/auth/refresh`,
  AUTH_LOGOUT: `${PREFIX}/auth/logout`,
  AUTH_FORGOT_PASSWORD: `${PREFIX}/auth/forgot-password`,
  AUTH_RESET_PASSWORD: `${PREFIX}/auth/reset-password`,
  AUTH_CHANGE_PASSWORD: `${PREFIX}/auth/change-password`,
  AUTH_ME: `${PREFIX}/auth/me`,
  ADMIN_OPERATORS_LIST: `${PREFIX}/auth/admin/operators`,
  ADMIN_OPERATORS_APPROVE: (id: string) =>
    `${PREFIX}/auth/admin/operators/${encodeURIComponent(id)}/approve`,
  ADMIN_OPERATORS_REJECT: (id: string) =>
    `${PREFIX}/auth/admin/operators/${encodeURIComponent(id)}/reject`,

  // Users & Profiles
  USERS_ME: `${PREFIX}/users/me`,
  USERS_LIST: `${PREFIX}/users`,
  USERS_UPDATE: (id: string) => `${PREFIX}/users/${encodeURIComponent(id)}`,
  USERS_ROLE_MATRIX: `${PREFIX}/users/roles/matrix`,

  // Observations & Data Sources
  OBSERVATIONS: `${PREFIX}/observations`,
  COLLECT_OPEN_METEO_WEATHER: `${PREFIX}/data-sources/open-meteo/collect`,
  COLLECT_OPEN_METEO_AIR_QUALITY: `${PREFIX}/data-sources/open-meteo/air-quality/collect`,
  USGS_NEARBY_EARTHQUAKES: `${PREFIX}/data-sources/usgs/earthquakes/nearby`,

  // Assessments & ML Governance
  ASSESSMENTS_RUN: `${PREFIX}/assessments/run`,
  ASSESSMENTS_LIST: `${PREFIX}/assessments`,
  MODELS_STATUS: `${PREFIX}/models/status`,

  // Incidents
  INCIDENTS: `${PREFIX}/incidents`,
  INCIDENT_DETAIL: (id: string) => `${PREFIX}/incidents/${encodeURIComponent(id)}`,
  INCIDENT_STATUS: (id: string) => `${PREFIX}/incidents/${encodeURIComponent(id)}/status`,
  INCIDENT_ACTIONS: (id: string) => `${PREFIX}/incidents/${encodeURIComponent(id)}/actions`,

  // Alerts
  ALERTS: `${PREFIX}/alerts`,
  ALERT_ACKNOWLEDGE: (id: string) => `${PREFIX}/alerts/${encodeURIComponent(id)}/acknowledge`,
  ALERT_RESOLVE: (id: string) => `${PREFIX}/alerts/${encodeURIComponent(id)}/resolve`,

  // Decision Support, Facilities, Routes & Analytics
  RECOMMENDATIONS: `${PREFIX}/recommendations`,
  HOSPITALS_NEARBY: `${PREFIX}/hospitals/nearby`,
  ROUTES_ESTIMATE: `${PREFIX}/routes/estimate`,
  ANALYTICS_SUMMARY: `${PREFIX}/analytics/summary`,

  // Administration
  ADMIN_OVERVIEW: `${PREFIX}/admin/overview`,
  ADMIN_AUDIT_LOGS: `${PREFIX}/admin/audit-logs`,
  ADMIN_SETTINGS: `${PREFIX}/admin/settings`,
  ADMIN_NOTIFICATIONS: `${PREFIX}/admin/notifications`,
} as const;
