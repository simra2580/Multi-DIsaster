import React from 'react';
import { motion } from 'framer-motion';
import { ProvenanceBadge } from './ProvenanceBadge';
import { AnimatedCounter } from './AnimatedCounter';
import { useTheme } from '@/context/ThemeContext';
import type { DataProvenance } from '@/types';

interface MetricCardProps {
  title: string;
  value: number | string;
  subtitle: string;
  icon: React.ReactNode;
  accentClass?: string;
  provenance?: DataProvenance;
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  accentClass = 'text-cyan-500 bg-cyan-500/10 border-cyan-500/25',
  provenance,
  onClick,
}) => {
  const { reducedMotion } = useTheme();

  return (
    <motion.div
      whileHover={reducedMotion ? undefined : { y: -2 }}
      transition={{ duration: 0.18 }}
      onClick={onClick}
      className={`surface-panel rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors ${
        onClick ? 'cursor-pointer hover:border-cyan-500/40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${accentClass}`}>
            {icon}
          </div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </span>
        </div>
        {provenance && <ProvenanceBadge provenance={provenance} />}
      </div>

      <div>
        <div className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-slate-900 dark:text-white">
          {typeof value === 'number' ? <AnimatedCounter value={value} /> : value}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
          {subtitle}
        </p>
      </div>
    </motion.div>
  );
};
