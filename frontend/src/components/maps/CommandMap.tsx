import React, { useEffect, useMemo } from 'react';
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import { RISK_LEVEL_META } from '@/constants/hazards';
import { formatCoords } from '@/utils/formatters';
import type {
  AlertItem,
  HospitalFacility,
  IncidentReport,
  MonitoredLocation,
  RiskLevel,
} from '@/types';

interface MapLayersConfig {
  showLocations?: boolean;
  showAlerts?: boolean;
  showIncidents?: boolean;
  showHospitals?: boolean;
}

interface CommandMapProps {
  center: [number, number];
  zoom?: number;
  heightClass?: string;
  locations?: MonitoredLocation[];
  selectedLocationId?: string;
  onSelectLocation?: (loc: MonitoredLocation) => void;
  alerts?: AlertItem[];
  incidents?: IncidentReport[];
  hospitals?: HospitalFacility[];
  selectedHospitalId?: string;
  onSelectHospital?: (hosp: HospitalFacility) => void;
  routeCoordinates?: [number, number][];
  originPoint?: { latitude: number; longitude: number; label: string };
  destinationPoint?: { latitude: number; longitude: number; label: string };
  layers?: MapLayersConfig;
  onMapClick?: (lat: number, lon: number) => void;
}

function createRiskIcon(level: RiskLevel, isSelected: boolean): L.DivIcon {
  const color = RISK_LEVEL_META[level]?.colorHex || '#64748B';
  const pulse =
    level === 'critical' || level === 'high'
      ? `<span class="marker-pulse-ring" style="position:absolute;inset:-6px;border-radius:9999px;border:2px solid ${color};"></span>`
      : '';
  const ring = isSelected
    ? 'box-shadow:0 0 0 3px rgba(34,211,238,0.85), 0 4px 12px rgba(0,0,0,0.45);transform:scale(1.18);'
    : 'box-shadow:0 2px 8px rgba(0,0,0,0.45);';

  return L.divIcon({
    className: 'custom-risk-pin',
    html: `<div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
      ${pulse}
      <span style="width:14px;height:14px;border-radius:9999px;background:${color};border:2px solid #ffffff;${ring}"></span>
    </div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createHospitalIcon(isSelected: boolean): L.DivIcon {
  const bg = isSelected ? '#06B6D4' : '#0F766E';
  const ring = isSelected ? '0 0 0 3px rgba(34,211,238,0.8)' : '0 2px 6px rgba(0,0,0,0.4)';
  return L.divIcon({
    className: 'custom-hosp-pin',
    html: `<div style="width:24px;height:24px;border-radius:8px;background:${bg};border:2px solid #fff;box-shadow:${ring};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:13px;line-height:1;">+</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function createIncidentIcon(level: RiskLevel): L.DivIcon {
  const color = RISK_LEVEL_META[level]?.colorHex || '#F59E0B';
  return L.divIcon({
    className: 'custom-inc-pin',
    html: `<div style="width:14px;height:14px;transform:rotate(45deg);background:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.4);"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

function createAlertIcon(): L.DivIcon {
  return L.divIcon({
    className: 'custom-alert-pin',
    html: `<div style="width:20px;height:20px;border-radius:6px;background:#EF4444;border:2px solid #fff;box-shadow:0 2px 8px rgba(239,68,68,0.5);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:11px;">!</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

function createEndpointIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: 'custom-endpoint-pin',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:11px;">${label}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

const MapController: React.FC<{
  center: [number, number];
  zoom: number;
  onMapClick?: (lat: number, lon: number) => void;
}> = ({ center, zoom, onMapClick }) => {
  const map = useMap();

  useEffect(() => {
    map.flyTo(center, zoom, { duration: 0.7 });
  }, [center[0], center[1], zoom, map]);

  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      }
    },
  });

  return null;
};

export const CommandMap: React.FC<CommandMapProps> = ({
  center,
  zoom = 6,
  heightClass = 'h-[420px] lg:h-[500px]',
  locations = [],
  selectedLocationId,
  onSelectLocation,
  alerts = [],
  incidents = [],
  hospitals = [],
  selectedHospitalId,
  onSelectHospital,
  routeCoordinates,
  originPoint,
  destinationPoint,
  layers = { showLocations: true, showAlerts: true, showIncidents: true, showHospitals: true },
  onMapClick,
}) => {
  const alertIcon = useMemo(() => createAlertIcon(), []);
  const originIcon = useMemo(() => createEndpointIcon('#06B6D4', 'A'), []);
  const destIcon = useMemo(() => createEndpointIcon('#10B981', 'B'), []);

  return (
    <div className={`relative w-full rounded-2xl overflow-hidden border hairline-border ${heightClass}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <TileLayer
          className="dark-map-tiles"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapController center={center} zoom={zoom} onMapClick={onMapClick} />

        {layers.showLocations &&
          locations.map((loc) => (
            <Marker
              key={loc.id}
              position={[loc.latitude, loc.longitude]}
              icon={createRiskIcon(loc.current_risk_level, loc.id === selectedLocationId)}
              eventHandlers={{
                click: () => onSelectLocation?.(loc),
              }}
            >
              <Popup>
                <div className="min-w-[190px] p-1">
                  <div className="text-xs font-bold">{loc.name}</div>
                  <div className="text-[11px] opacity-75">{loc.state} • {formatCoords(loc.latitude, loc.longitude)}</div>
                  <div className="mt-1.5 flex items-center justify-between text-xs">
                    <span>Risk: <strong className="uppercase">{loc.current_risk_level}</strong></span>
                    {loc.composite_score != null && (
                      <span className="font-mono font-semibold">{loc.composite_score}/100</span>
                    )}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

        {layers.showAlerts &&
          alerts
            .filter((a) => !a.acknowledged)
            .map((a) => (
              <Marker
                key={a.id}
                position={[a.latitude + 0.04, a.longitude + 0.04]}
                icon={alertIcon}
              >
                <Popup>
                  <div className="min-w-[200px] p-1">
                    <div className="text-[10px] font-mono uppercase text-red-400 font-bold">
                      {a.hazard_type} • {a.risk_level} Alert
                    </div>
                    <div className="text-xs font-semibold mt-0.5">{a.title}</div>
                    <div className="text-[11px] opacity-80 mt-1">{a.region}</div>
                  </div>
                </Popup>
              </Marker>
            ))}

        {layers.showIncidents &&
          incidents.map((inc) => (
            <Marker
              key={inc.id}
              position={[inc.latitude, inc.longitude]}
              icon={createIncidentIcon(inc.severity)}
            >
              <Popup>
                <div className="min-w-[190px] p-1">
                  <div className="text-[10px] font-mono uppercase font-bold text-amber-400">
                    Community Report ({inc.status.replace('_', ' ')})
                  </div>
                  <div className="text-xs font-semibold mt-0.5 capitalize">
                    {inc.hazard_type} — {inc.region}
                  </div>
                  <div className="text-[11px] opacity-80 mt-1">{inc.description}</div>
                </div>
              </Popup>
            </Marker>
          ))}

        {layers.showHospitals &&
          hospitals.map((hosp) => (
            <Marker
              key={hosp.id}
              position={[hosp.latitude, hosp.longitude]}
              icon={createHospitalIcon(hosp.id === selectedHospitalId)}
              eventHandlers={{
                click: () => onSelectHospital?.(hosp),
              }}
            >
              <Popup>
                <div className="min-w-[190px] p-1">
                  <div className="text-[10px] font-mono uppercase text-teal-400 font-bold">
                    OSM {hosp.category.replace('_', ' ')}
                  </div>
                  <div className="text-xs font-semibold mt-0.5">{hosp.name}</div>
                  <div className="text-[11px] opacity-80 mt-1">
                    Approx. {hosp.distance_km} km away • Capacity unverified
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

        {routeCoordinates && routeCoordinates.length > 1 && (
          <Polyline
            positions={routeCoordinates}
            pathOptions={{ color: '#22D3EE', weight: 5, opacity: 0.88 }}
          />
        )}

        {originPoint && (
          <Marker position={[originPoint.latitude, originPoint.longitude]} icon={originIcon}>
            <Popup>Origin: {originPoint.label}</Popup>
          </Marker>
        )}

        {destinationPoint && (
          <Marker position={[destinationPoint.latitude, destinationPoint.longitude]} icon={destIcon}>
            <Popup>Destination: {destinationPoint.label}</Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
};
