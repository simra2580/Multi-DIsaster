import React from 'react';
import type { DataProvenance } from '@/types';

const STYLE_MAP: Record<DataProvenance, string> = {
  'LIVE DATA':
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'STORED DATA':
    'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
  'MANUAL INPUT':
    'bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30',
  'ESTIMATED MODEL':
    'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
  UNCONFIGURED:
    'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'PLANNED INTEGRATION':
    'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  'SOURCE UNAVAILABLE':
    'bg-slate-500/10 text-slate-600 dark:text-slate-300 border-slate-500/30',
};

export const ProvenanceBadge: React.FC<{
  provenance: DataProvenance;
  className?: string;
}> = ({ provenance, className = '' }) => {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold uppercase tracking-wider border ${STYLE_MAP[provenance]} ${className}`}
      title={`Data Source Status: ${provenance}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {provenance}
    </span>
  );
};
