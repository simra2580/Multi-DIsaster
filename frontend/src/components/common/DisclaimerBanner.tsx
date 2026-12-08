import React from 'react';
import { AlertCircle, Info, RefreshCw, ShieldAlert } from 'lucide-react';

export const DisclaimerBanner: React.FC<{
  title: string;
  description: string;
  variant?: 'warning' | 'info' | 'critical';
}> = ({ title, description, variant = 'warning' }) => {
  const styles = {
    warning:
      'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-200',
    info: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-800 dark:text-cyan-200',
    critical: 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-200',
  }[variant];

  const Icon = variant === 'info' ? Info : variant === 'critical' ? ShieldAlert : AlertCircle;

  return (
    <div className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${styles}`}>
      <Icon className="w-5 h-5 shrink-0 mt-0.5" />
      <div className="text-xs sm:text-sm leading-relaxed">
        <span className="font-semibold block">{title}</span>
        <span className="opacity-90">{description}</span>
      </div>
    </div>
  );
};

export const ApiErrorBanner: React.FC<{
  error: string | null;
  onRetry?: () => void;
}> = ({ error, onRetry }) => {
  if (!error) return null;
  return (
    <div className="rounded-xl border border-red-500/35 bg-red-500/10 text-red-800 dark:text-red-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <span className="font-semibold block">Backend / Database Request Failed</span>
          <span className="opacity-90">{error}</span>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      )}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="surface-panel rounded-2xl p-8 text-center flex flex-col items-center justify-center border hairline-border">
    <div className="w-12 h-12 rounded-2xl bg-slate-500/10 border border-slate-500/20 flex items-center justify-center text-slate-400 mb-3">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mt-1.5 leading-relaxed">
      {description}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = 'h-24 w-full' }) => (
  <div className={`animate-pulse rounded-xl bg-slate-200/70 dark:bg-slate-800/70 ${className}`} />
);
