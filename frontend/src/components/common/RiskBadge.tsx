import React from 'react';
import {
  Activity,
  CloudRain,
  Flame,
  Mountain,
  Sun,
  Wind,
} from 'lucide-react';
import { RISK_LEVEL_META } from '@/constants/hazards';
import type { HazardType, RiskLevel } from '@/types';

export const RiskBadge: React.FC<{ level: RiskLevel; size?: 'sm' | 'md' }> = ({
  level,
  size = 'sm',
}) => {
  const meta = RISK_LEVEL_META[level] || RISK_LEVEL_META.unknown;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${meta.bgClass} ${meta.textClass} ${meta.borderClass} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
      {meta.label}
    </span>
  );
};

export const HazardIcon: React.FC<{
  hazard: HazardType;
  className?: string;
}> = ({ hazard, className = 'w-4 h-4' }) => {
  switch (hazard) {
    case 'flood':
      return <CloudRain className={className} />;
    case 'landslide':
      return <Mountain className={className} />;
    case 'cyclone':
      return <Wind className={className} />;
    case 'earthquake':
      return <Activity className={className} />;
    case 'wildfire':
      return <Flame className={className} />;
    case 'drought':
      return <Sun className={className} />;
  }
};
