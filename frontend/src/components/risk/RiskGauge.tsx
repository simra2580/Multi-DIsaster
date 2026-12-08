import React from 'react';
import { motion } from 'framer-motion';
import { RISK_LEVEL_META } from '@/constants/hazards';
import type { RiskLevel } from '@/types';

export const RiskGauge: React.FC<{
  score: number | null;
  level: RiskLevel;
  size?: number;
  label?: string;
}> = ({ score, level, size = 148, label = 'Risk Index' }) => {
  const meta = RISK_LEVEL_META[level] || RISK_LEVEL_META.unknown;
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = score != null ? Math.max(0, Math.min(100, score)) : 0;
  const dashOffset = circumference - (pct / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={meta.colorHex}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-2xl sm:text-3xl font-bold font-display tabular-nums text-slate-900 dark:text-white">
          {score != null ? score : 'N/A'}
        </span>
        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
          {label}
        </span>
      </div>
    </div>
  );
};
