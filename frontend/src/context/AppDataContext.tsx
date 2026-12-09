import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { MONITORING_CORRIDORS } from '@/constants/locations';
import {
  authService,
  type LoginCredentials,
  type ProfileUpdatePayload,
} from '@/services/auth/authService';
import { monitoringService, type ManualObservationPayload } from '@/services/monitoring/monitoringService';
import { assessmentService, type RunAssessmentPayload } from '@/services/assessment/assessmentService';
import { alertsService } from '@/services/alerts/alertsService';
import {
  incidentsService,
  type SubmitIncidentPayload,
  type UpdateIncidentStatusPayload,
} from '@/services/incidents/incidentsService';
import { analyticsService } from '@/services/analytics/analyticsService';
import { ACCESS_TOKEN_KEY } from '@/services/api/axiosInstance';
import { useTheme } from './ThemeContext';
import { useToast } from './ToastContext';
import type {
  AlertItem,
  AnalyticsSummary,
  BackendHealthStatus,
  EnvironmentalObservation,
  IncidentReport,
  IncidentStatus,
  ModelStatusEntry,
  MonitoredLocation,
  RiskAssessmentResult,
  UserAccount,
} from '@/types';

const EMPTY_ANALYTICS: AnalyticsSummary = {
  total_observations: 0,
  total_assessments: 0,
  total_alerts: 0,
  unacknowledged_alerts: 0,
  resolved_alerts: 0,
  total_incidents: 0,
  incident_status_counts: {},
  risk_distribution: {},
  hazard_distribution: {},
  alert_severity_distribution: {},
  last_updated_at: new Date().toISOString(),
  data_basis: 'persisted_mongodb_records',
};

interface AppDataContextValue {
  user: UserAccount | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<UserAccount>;

  backendHealth: BackendHealthStatus;
  refreshHealth: () => Promise<void>;

  locations: MonitoredLocation[];
  selectedLocation: MonitoredLocation;
  setSelectedLocationById: (id: string) => void;
  setSelectedLocation: (loc: MonitoredLocation) => void;

  observations: EnvironmentalObservation[];
  assessments: RiskAssessmentResult[];
  alerts: AlertItem[];
  incidents: IncidentReport[];
  modelStatuses: ModelStatusEntry[];
  analytics: AnalyticsSummary;
  dataLoading: boolean;
  apiError: string | null;

  refreshAll: () => Promise<void>;
  collectWeather: (loc: MonitoredLocation) => Promise<void>;
  collectAirQuality: (loc: MonitoredLocation) => Promise<void>;
  submitManualObservation: (payload: ManualObservationPayload) => Promise<void>;
  runRiskAssessment: (payload: RunAssessmentPayload) => Promise<RiskAssessmentResult[]>;
  acknowledgeAlert: (id: string, note?: string) => Promise<void>;
  resolveAlert: (id: string, note?: string) => Promise<void>;
  submitIncidentReport: (payload: SubmitIncidentPayload) => Promise<IncidentReport>;
  updateIncidentStatus: (id: string, payload: UpdateIncidentStatusPayload) => Promise<IncidentReport>;
  addIncidentAction: (
    id: string,
    payload: { action_title: string; notes: string; status_after?: IncidentStatus }
  ) => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

function extractErrMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return 'Request failed';
}

export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pushToast } = useToast();
  const { setTheme, setReducedMotion } = useTheme();

  const [user, setUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus>({
    api_online: false,
    database_connected: false,
    status_label: 'Checking FastAPI Backend...',
    checked_at: new Date().toISOString(),
    latency_ms: null,
  });

  const [selectedCorridorId, setSelectedCorridorId] = useState<string>(MONITORING_CORRIDORS[0].id);
  const [observations, setObservations] = useState<EnvironmentalObservation[]>([]);
  const [assessments, setAssessments] = useState<RiskAssessmentResult[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [modelStatuses, setModelStatuses] = useState<ModelStatusEntry[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary>(EMPTY_ANALYTICS);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const refreshHealth = useCallback(async () => {
    const status = await monitoringService.checkHealth();
    setBackendHealth(status);
  }, []);

  const refreshAll = useCallback(async () => {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (!token) return;

    setDataLoading(true);
    setApiError(null);
    try {
      // A single unavailable endpoint must not prevent healthy modules from refreshing.
      const results = await Promise.allSettled([
        monitoringService.listObservations({ limit: 100 }),
        assessmentService.listAssessments({ limit: 100 }),
        alertsService.listAlerts({ limit: 100 }),
        incidentsService.listIncidents({ limit: 100 }),
        assessmentService.getModelsStatus(),
        analyticsService.getSummary(),
      ] as const);

      const failures: string[] = [];
      if (results[0].status === 'fulfilled') setObservations(results[0].value.items);
      else failures.push(`Observations: ${extractErrMessage(results[0].reason)}`);

      if (results[1].status === 'fulfilled') setAssessments(results[1].value.items);
      else failures.push(`Assessments: ${extractErrMessage(results[1].reason)}`);

      if (results[2].status === 'fulfilled') setAlerts(results[2].value.items);
      else failures.push(`Alerts: ${extractErrMessage(results[2].reason)}`);

      if (results[3].status === 'fulfilled') setIncidents(results[3].value.items);
      else failures.push(`Incidents: ${extractErrMessage(results[3].reason)}`);

      if (results[4].status === 'fulfilled') setModelStatuses(results[4].value);
      else failures.push(`Model status: ${extractErrMessage(results[4].reason)}`);

      if (results[5].status === 'fulfilled') setAnalytics(results[5].value);
      else failures.push(`Analytics: ${extractErrMessage(results[5].reason)}`);

      setApiError(
        failures.length
          ? `Some dashboard data could not be refreshed. ${failures.join(' | ')}`
          : null
      );
    } finally {
      setDataLoading(false);
    }
  }, []);

  const syncUserPreferences = useCallback(
    (account: UserAccount) => {
      if (account.theme_preference === 'dark' || account.theme_preference === 'light') {
        setTheme(account.theme_preference);
      }
      if (typeof account.reduced_motion === 'boolean') {
        setReducedMotion(account.reduced_motion);
      }
    },
    [setReducedMotion, setTheme]
  );

  const refreshProfile = useCallback(async () => {
    const me = await authService.fetchMe();
    setUser(me);
    syncUserPreferences(me);
  }, [syncUserPreferences]);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setObservations([]);
      setAssessments([]);
      setAlerts([]);
      setIncidents([]);
      setAnalytics(EMPTY_ANALYTICS);
      pushToast({
        title: 'Session Expired',
        description: 'Please sign in again to continue.',
        variant: 'warning',
      });
    };
    window.addEventListener('aegisgrid:session-expired', onExpired);
    return () => window.removeEventListener('aegisgrid:session-expired', onExpired);
  }, [pushToast]);

  useEffect(() => {
    const init = async () => {
      await refreshHealth();
      try {
        const statuses = await assessmentService.getModelsStatus();
        setModelStatuses(statuses);
      } catch {
        // Backend offline or DB unavailable
      }

      const token = localStorage.getItem(ACCESS_TOKEN_KEY);
      if (token) {
        try {
          const me = await authService.fetchMe();
          setUser(me);
          syncUserPreferences(me);
          await refreshAll();
        } catch {
          localStorage.removeItem(ACCESS_TOKEN_KEY);
          setUser(null);
        }
      }
      setAuthLoading(false);
    };
    void init();
  }, [refreshHealth, refreshAll, syncUserPreferences]);

  // Derive corridor risk status strictly from persisted MongoDB assessments
  const locations = useMemo<MonitoredLocation[]>(() => {
    return MONITORING_CORRIDORS.map((corridor) => {
      const matching = assessments.filter(
        (a) => a.region.toLowerCase() === corridor.region.toLowerCase() && a.risk_score != null
      );
      if (matching.length === 0) {
        return { ...corridor, current_risk_level: 'unknown', composite_score: null };
      }
      const highest = matching.reduce((prev, cur) =>
        (cur.risk_score ?? 0) > (prev.risk_score ?? 0) ? cur : prev
      );
      return {
        ...corridor,
        current_risk_level: highest.risk_level,
        composite_score: highest.risk_score,
      };
    });
  }, [assessments]);

  const selectedLocation = useMemo(
    () => locations.find((l) => l.id === selectedCorridorId) ?? locations[0],
    [locations, selectedCorridorId]
  );

  const setSelectedLocationById = (id: string) => setSelectedCorridorId(id);
  const setSelectedLocation = (loc: MonitoredLocation) => setSelectedCorridorId(loc.id);

  const login = async (credentials: LoginCredentials) => {
    const session = await authService.login(credentials);
    setUser(session.user);
    syncUserPreferences(session.user);
    pushToast({
      title: 'Signed In',
      description: `Authenticated as ${session.user.full_name} (${session.user.role})`,
      variant: 'success',
    });
    await refreshHealth();
    await refreshAll();
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
    setObservations([]);
    setAssessments([]);
    setAlerts([]);
    setIncidents([]);
    setAnalytics(EMPTY_ANALYTICS);
    setApiError(null);
    pushToast({ title: 'Signed out', variant: 'info' });
  };

  const updateProfile = async (payload: ProfileUpdatePayload) => {
    const updated = await authService.updateProfile(payload);
    setUser(updated);
    syncUserPreferences(updated);
    pushToast({ title: 'Profile & Preferences Saved', variant: 'success' });
    return updated;
  };

  const collectWeather = async (loc: MonitoredLocation) => {
    const obs = await monitoringService.collectOpenMeteoWeather({
      latitude: loc.latitude,
      longitude: loc.longitude,
      region: loc.region,
    });
    setObservations((prev) => [obs, ...prev]);
    await refreshAll();
    pushToast({
      title: `Open-Meteo Weather Stored (${loc.region})`,
      description: 'Saved as model-derived atmospheric estimate.',
      variant: 'success',
    });
  };

  const collectAirQuality = async (loc: MonitoredLocation) => {
    const obs = await monitoringService.collectOpenMeteoAirQuality({
      latitude: loc.latitude,
      longitude: loc.longitude,
      region: loc.region,
    });
    setObservations((prev) => [obs, ...prev]);
    await refreshAll();
    pushToast({
      title: `Open-Meteo Air Quality Stored (${loc.region})`,
      description: 'Saved to MongoDB observations collection.',
      variant: 'success',
    });
  };

  const submitManualObservation = async (payload: ManualObservationPayload) => {
    const obs = await monitoringService.createObservation(payload);
    setObservations((prev) => [obs, ...prev]);
    await refreshAll();
    pushToast({
      title: `Manual Observation Stored (${payload.region})`,
      description: 'Persisted with status unverified_manual.',
      variant: 'success',
    });
  };

  const runRiskAssessment = async (payload: RunAssessmentPayload) => {
    const results = await assessmentService.runAssessment(payload);
    await refreshAll();
    pushToast({
      title: `Assessment Persisted (${payload.region})`,
      description: `${results.length} hazard evaluation(s) stored in MongoDB.`,
      variant: 'success',
    });
    return results;
  };

  const acknowledgeAlert = async (id: string, note?: string) => {
    const updated = await alertsService.acknowledgeAlert(id, note);
    setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    await refreshAll();
    pushToast({ title: 'Alert Acknowledged', variant: 'success' });
  };

  const resolveAlert = async (id: string, note?: string) => {
    const updated = await alertsService.resolveAlert(id, note);
    setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    await refreshAll();
    pushToast({ title: 'Alert Resolved', variant: 'success' });
  };

  const submitIncidentReport = async (payload: SubmitIncidentPayload) => {
    const created = await incidentsService.submitIncident(payload);
    setIncidents((prev) => [created, ...prev]);
    await refreshAll();
    pushToast({
      title: 'Incident Report Submitted',
      description: 'Persisted in MongoDB with initial status SUBMITTED.',
      variant: 'success',
    });
    return created;
  };

  const updateIncidentStatus = async (id: string, payload: UpdateIncidentStatusPayload) => {
    const updated = await incidentsService.updateStatus(id, payload);
    setIncidents((prev) => prev.map((i) => (i.id === id ? updated : i)));
    await refreshAll();
    pushToast({
      title: `Incident Updated (${updated.status.replace('_', ' ')})`,
      variant: 'success',
    });
    return updated;
  };

  const addIncidentAction = async (
    id: string,
    payload: { action_title: string; notes: string; status_after?: IncidentStatus }
  ) => {
    await incidentsService.addResponseAction(id, payload);
    await refreshAll();
    pushToast({ title: 'Response Action Recorded', variant: 'success' });
  };

  return (
    <AppDataContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        authLoading,
        login,
        logout,
        refreshProfile,
        updateProfile,
        backendHealth,
        refreshHealth,
        locations,
        selectedLocation,
        setSelectedLocationById,
        setSelectedLocation,
        observations,
        assessments,
        alerts,
        incidents,
        modelStatuses,
        analytics,
        dataLoading,
        apiError,
        refreshAll,
        collectWeather,
        collectAirQuality,
        submitManualObservation,
        runRiskAssessment,
        acknowledgeAlert,
        resolveAlert,
        submitIncidentReport,
        updateIncidentStatus,
        addIncidentAction,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
};

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}
