export type HazardType =
  | 'flood'
  | 'landslide'
  | 'cyclone'
  | 'earthquake'
  | 'wildfire'
  | 'drought';

export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical' | 'unknown';

export type DataProvenance =
  | 'LIVE DATA'
  | 'STORED DATA'
  | 'MANUAL INPUT'
  | 'ESTIMATED MODEL'
  | 'UNCONFIGURED'
  | 'SOURCE UNAVAILABLE'
  | 'PLANNED INTEGRATION';

export type UserRole = 'admin' | 'operator' | 'environmental_officer' | 'citizen';

export type AccountStatus =
  | 'pending_verification'
  | 'pending_approval'
  | 'active'
  | 'suspended'
  | 'disabled';

export type ThemeMode = 'dark' | 'light';

export type IncidentStatus =
  | 'submitted'
  | 'under_review'
  | 'verified'
  | 'assigned'
  | 'responding'
  | 'resolved'
  | 'rejected';

export interface UserAccount {
  id: string;
  email: string;
  full_name: string;
  phone_number?: string | null;
  organization?: string | null;
  designation?: string | null;
  role: UserRole;
  status: AccountStatus;
  email_verified: boolean;
  region?: string | null;
  theme_preference?: ThemeMode;
  reduced_motion?: boolean;
  created_at: string;
  updated_at?: string | null;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in_seconds: number;
  user: UserAccount;
}

export interface MonitoredLocation {
  id: string;
  name: string;
  region: string;
  state: string;
  latitude: number;
  longitude: number;
  elevation_m?: number;
  primary_hazards: HazardType[];
  current_risk_level: RiskLevel;
  composite_score: number | null;
}

export interface EnvironmentalObservation {
  id: string;
  region: string;
  latitude: number;
  longitude: number;
  observation_type: string;
  measurement_value?: number | null;
  measurement_unit?: string | null;
  observed_at: string;
  source: string;
  source_type: 'manual_entry' | 'weather_model' | 'air_quality_model' | 'seismic_feed' | 'satellite_fire' | 'external_sensor';
  source_reference?: string | null;
  quality_status: 'validated' | 'unverified_manual' | 'estimated_model' | 'stale';
  recorded_by?: string | null;
  recorded_by_email?: string | null;
  provenance: DataProvenance;
  freshness_minutes: number;
  temperature_c?: number | null;
  humidity_pct?: number | null;
  rainfall_mm?: number | null;
  wind_speed_kmh?: number | null;
  pressure_hpa?: number | null;
  aqi?: number | null;
  pm25?: number | null;
  pm10?: number | null;
  notes?: string | null;
  created_at?: string;
}

export interface ContributingFactor {
  feature: string;
  label: string;
  observed_value: string | number | null;
  unit?: string | null;
  threshold_reference?: string | null;
  contribution_weight: number;
  impact: 'elevating' | 'stabilizing' | 'missing' | 'increasing' | 'decreasing' | 'neutral';
  explanation: string;
  shap_value?: number | null;
}

export interface RiskAssessmentResult {
  id: string;
  region: string;
  latitude: number;
  longitude: number;
  hazard_type: HazardType;
  risk_level: RiskLevel;
  risk_score: number | null;
  assessment_method: 'rule_based_baseline' | 'artifact_gated_ml' | 'unavailable';
  model_version: string;
  model_status: string;
  evidence_coverage_pct: number;
  assessed_at: string;
  lookback_hours: number;
  contributing_factors: ContributingFactor[];
  available_features: string[];
  missing_features: string[];
  evidence_references: string[];
  limitations: string[];
  recommendations: string[];
  summary_explanation: string;
  explanation_method?: string | null;
  shap_base_value?: number | null;
  shap_output_value?: number | null;
  explanation_details?: Record<string, unknown> | null;
  status: string;
  provenance: DataProvenance;
}

export interface ModelStatusEntry {
  hazard_type: HazardType;
  artifact_present: boolean;
  artifact_valid: boolean;
  status: 'untrained' | 'ready' | 'invalid';
  model_version: string | null;
  last_evaluated_at: string | null;
  configured_live_sources: string[];
  missing_live_features: string[];
  notes: string;
}

export interface AlertItem {
  id: string;
  hazard_type: HazardType;
  risk_level: RiskLevel;
  region: string;
  latitude: number;
  longitude: number;
  title: string;
  explanation: string;
  recommended_actions: string[];
  related_assessment_id?: string | null;
  related_incident_id?: string | null;
  status: 'active' | 'acknowledged' | 'resolved';
  acknowledged: boolean;
  acknowledged_by?: string | null;
  acknowledged_at?: string | null;
  resolved_by?: string | null;
  resolved_at?: string | null;
  delivery_mode: string;
  created_at: string;
  updated_at?: string;
  provenance: DataProvenance;
}

export interface ResponseActionItem {
  id: string;
  incident_id?: string | null;
  alert_id?: string | null;
  actor_id: string;
  actor_email: string;
  actor_role: string;
  action_title: string;
  notes: string;
  status_after?: string | null;
  created_at: string;
}

export interface IncidentReport {
  id: string;
  hazard_type: HazardType;
  region: string;
  latitude: number;
  longitude: number;
  severity: RiskLevel;
  description: string;
  reported_at: string;
  reporter_id?: string | null;
  reporter_name?: string | null;
  reporter_contact?: string | null;
  status: IncidentStatus;
  assigned_officer_id?: string | null;
  assigned_officer_name?: string | null;
  response_notes?: string | null;
  image_preview_name?: string | null;
  timeline: ResponseActionItem[];
  updated_at: string;
  provenance: DataProvenance;
}

export interface HospitalFacility {
  id: string;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  address?: string | null;
  phone?: string | null;
  osm_id?: string | null;
  data_source: string;
  last_updated: string;
}

export interface HospitalSearchResult {
  facilities: HospitalFacility[];
  provider: string;
  provider_available: boolean;
  disclaimer: string;
  message?: string | null;
}

export interface RouteStep {
  instruction: string;
  distance_m: number;
  duration_s: number;
}

export interface RouteEstimate {
  id?: string | null;
  origin: { label: string; latitude: number; longitude: number };
  destination: { label: string; latitude: number; longitude: number };
  distance_km: number;
  duration_minutes: number;
  coordinates: [number, number][];
  steps: RouteStep[];
  provider: string;
  provider_available: boolean;
  hazard_avoidance_active: boolean;
  warnings: string[];
  computed_at: string;
}

export interface AnalyticsSummary {
  total_observations: number;
  total_assessments: number;
  total_alerts: number;
  unacknowledged_alerts: number;
  resolved_alerts: number;
  total_incidents: number;
  incident_status_counts: Record<string, number>;
  risk_distribution: Record<string, number>;
  hazard_distribution: Record<string, number>;
  alert_severity_distribution: Record<string, number>;
  last_updated_at: string;
  data_basis: string;
}

export interface RecommendationResponse {
  hazard_type: HazardType;
  risk_level: RiskLevel;
  region?: string | null;
  audience: string;
  actions: string[];
  disclaimer: string;
  source_type: string;
}

export interface BackendHealthStatus {
  api_online: boolean;
  database_connected: boolean;
  database_error?: string | null;
  status_label: string;
  checked_at: string;
  latency_ms: number | null;
  environment?: string;
  smtp_configured?: boolean;
}

export interface IntegrationStatusItem {
  key: string;
  name: string;
  owner_team: string;
  configured: boolean;
  status: string;
  notes: string;
}

export interface AdminOverview {
  database_connected: boolean;
  environment: string;
  total_users: number;
  pending_approval_users: number;
  unverified_users: number;
  total_audit_logs: number;
  integrations: IntegrationStatusItem[];
}

export interface AuditLogItem {
  id: string;
  actor_id?: string | null;
  actor_email?: string | null;
  actor_role?: string | null;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  details: Record<string, unknown>;
  ip_address?: string | null;
  created_at: string;
}

export interface SystemSettingsItem {
  key: string;
  default_lookback_hours: number;
  require_email_verification: boolean;
  alert_auto_create_threshold: 'moderate' | 'high' | 'critical';
  notes?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'error';
}
