import type { HazardType, RiskLevel, UserRole } from '@/types';

export interface HazardMeta {
  id: HazardType;
  name: string;
  shortDesc: string;
  indicators: string[];
  accentHex: string;
  badgeClass: string;
  liveSourcesNote: string;
}

export const HAZARDS: HazardMeta[] = [
  {
    id: 'flood',
    name: 'Flood',
    shortDesc: 'Pluvial & fluvial inundation monitoring driven by precipitation intensity and drainage accumulation.',
    indicators: ['Rainfall (mm)', '24h Cumulative Precip', 'Humidity (%)', 'River Gauge (Planned)'],
    accentHex: '#06B6D4',
    badgeClass: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
    liveSourcesNote: 'Open-Meteo precipitation available; hydrological water-level gauge not yet connected.',
  },
  {
    id: 'landslide',
    name: 'Landslide',
    shortDesc: 'Slope instability & rainfall-triggered mass wasting surveillance across steep terrain corridors.',
    indicators: ['Antecedent Rainfall', 'Soil Moisture (Planned)', 'Slope Gradient (Planned)', 'Seismic Trigger'],
    accentHex: '#F59E0B',
    badgeClass: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
    liveSourcesNote: 'Rainfall proxy via Open-Meteo; DEM slope & geotechnical soil moisture feeds planned.',
  },
  {
    id: 'cyclone',
    name: 'Cyclone',
    shortDesc: 'Tropical depression & severe wind-storm tracking using surface pressure drops and gust envelopes.',
    indicators: ['Wind Speed (km/h)', 'Surface Pressure (hPa)', 'Precipitation Rate', 'Storm Track (Planned)'],
    accentHex: '#38BDF8',
    badgeClass: 'text-sky-400 bg-sky-500/10 border-sky-500/30',
    liveSourcesNote: 'Surface wind & pressure from Open-Meteo; cyclone best-track feed planned.',
  },
  {
    id: 'earthquake',
    name: 'Earthquake',
    shortDesc: 'Post-event seismic shaking & impact estimation (strictly post-event; does not predict earthquakes).',
    indicators: ['USGS Magnitude', 'Focal Depth (km)', 'Epicentral Distance', 'MMI Shaking Proxy'],
    accentHex: '#F97316',
    badgeClass: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    liveSourcesNote: 'USGS ComCat real-time feed supported for post-event impact estimation only.',
  },
  {
    id: 'wildfire',
    name: 'Wildfire',
    shortDesc: 'Thermal anomaly & fire-weather danger evaluation combining heat, dryness, wind, and hotspots.',
    indicators: ['Temperature (°C)', 'Relative Humidity (%)', 'Wind Speed (km/h)', 'NASA FIRMS Hotspots'],
    accentHex: '#EF4444',
    badgeClass: 'text-red-400 bg-red-500/10 border-red-500/30',
    liveSourcesNote: 'Open-Meteo weather active; NASA FIRMS thermal detections require API key.',
  },
  {
    id: 'drought',
    name: 'Drought',
    shortDesc: 'Meteorological dryness & heat-stress deficit tracking across extended lookback windows.',
    indicators: ['30d Precip Deficit', 'Temperature Anomaly', 'Low Humidity Persistence', 'NDVI Vegetation (Planned)'],
    accentHex: '#EAB308',
    badgeClass: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
    liveSourcesNote: 'Open-Meteo rainfall/temperature baseline; satellite NDVI vegetation index planned.',
  },
];

export const RISK_LEVEL_META: Record<
  RiskLevel,
  {
    label: string;
    colorHex: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
    dotClass: string;
  }
> = {
  low: {
    label: 'Low Risk',
    colorHex: '#10B981',
    bgClass: 'bg-emerald-500/10 dark:bg-emerald-500/15',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-500/30',
    dotClass: 'bg-emerald-500',
  },
  moderate: {
    label: 'Moderate Risk',
    colorHex: '#F59E0B',
    bgClass: 'bg-amber-500/10 dark:bg-amber-500/15',
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-500/30',
    dotClass: 'bg-amber-500',
  },
  high: {
    label: 'High Risk',
    colorHex: '#F97316',
    bgClass: 'bg-orange-500/10 dark:bg-orange-500/15',
    textClass: 'text-orange-700 dark:text-orange-300',
    borderClass: 'border-orange-500/30',
    dotClass: 'bg-orange-500',
  },
  critical: {
    label: 'Critical Risk',
    colorHex: '#EF4444',
    bgClass: 'bg-red-500/12 dark:bg-red-500/20',
    textClass: 'text-red-700 dark:text-red-300',
    borderClass: 'border-red-500/40',
    dotClass: 'bg-red-500',
  },
  unknown: {
    label: 'Unknown / Untrained',
    colorHex: '#64748B',
    bgClass: 'bg-slate-500/10 dark:bg-slate-500/15',
    textClass: 'text-slate-600 dark:text-slate-300',
    borderClass: 'border-slate-500/30',
    dotClass: 'bg-slate-400',
  },
};

export const ROLE_META: Record<
  UserRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    capabilities: string[];
  }
> = {
  admin: {
    label: 'Government / Disaster Management Administrator',
    shortLabel: 'Gov. Administrator',
    description: 'Full national command-centre oversight, operator approvals, governance, and system configuration.',
    capabilities: [
      'Approve pending Emergency Response Officers',
      'Acknowledge critical alerts & oversee incidents',
      'Inspect ML artifact governance & data sources',
      'Configure monitoring corridors & system policies',
    ],
  },
  operator: {
    label: 'Emergency Response Officer',
    shortLabel: 'Response Officer',
    description: 'Operational triage, alert acknowledgement, hospital/route coordination, and risk assessments.',
    capabilities: [
      'Run multi-hazard risk assessments',
      'Acknowledge & triage active emergency alerts',
      'Coordinate hospital discovery & OSRM routes',
      'Review unverified community incident reports',
    ],
  },
  environmental_officer: {
    label: 'Environmental Monitoring Officer',
    shortLabel: 'Env. Monitoring Officer',
    description: 'Weather & air-quality collection, manual telemetry ingestion, and explainable evidence auditing.',
    capabilities: [
      'Trigger Open-Meteo weather & AQI collection',
      'Ingest manual environmental observations',
      'Audit evidence coverage & missing features',
      'Run hazard assessments & historical analytics',
    ],
  },
  citizen: {
    label: 'Citizen / Public User',
    shortLabel: 'Citizen User',
    description: 'Public risk visibility, preparedness guidance, nearby medical facility lookup, and incident reporting.',
    capabilities: [
      'View public disaster risk overview & alerts',
      'Submit community incident reports (unverified)',
      'Discover nearby hospitals & route estimates',
      'Access contextual preparedness recommendations',
    ],
  },
};
