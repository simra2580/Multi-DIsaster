import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Mail,
  MessageSquare,
  Radio,
  Search,
  Smartphone,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { useToast } from '@/context/ToastContext';
import {
  ApiErrorBanner,
  DisclaimerBanner,
  EmptyState,
} from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { HazardIcon, RiskBadge } from '@/components/common/RiskBadge';
import { formatDateTime } from '@/utils/formatters';
import type { AlertItem, RiskLevel } from '@/types';

export const AlertsPage: React.FC = () => {
  const { alerts, acknowledgeAlert, resolveAlert, user, apiError, refreshAll } = useAppData();
  const { pushToast } = useToast();
  const [filterLevel, setFilterLevel] = useState<'all' | 'unacknowledged' | RiskLevel>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const canManageAlerts = user?.role === 'admin' || user?.role === 'operator';

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (filterLevel === 'unacknowledged' && a.acknowledged) return false;
      if (
        filterLevel !== 'all' &&
        filterLevel !== 'unacknowledged' &&
        a.risk_level !== filterLevel
      ) {
        return false;
      }
      const q = search.trim().toLowerCase();
      return (
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.region.toLowerCase().includes(q) ||
        a.hazard_type.toLowerCase().includes(q)
      );
    });
  }, [alerts, filterLevel, search]);

  const activeDetail: AlertItem | null =
    alerts.find((a) => a.id === selectedId) ?? filtered[0] ?? null;

  const handleAck = async (id: string) => {
    try {
      await acknowledgeAlert(id);
    } catch (err) {
      pushToast({
        title: 'Acknowledgement Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Insufficient permissions.',
        variant: 'error',
      });
    }
  };

  const handleResolve = async (id: string) => {
    try {
      await resolveAlert(id);
    } catch (err) {
      pushToast({
        title: 'Resolve Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Insufficient permissions.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-red-500">
              Persisted Alert Lifecycle
            </span>
            <ProvenanceBadge provenance="STORED DATA" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Alert Management Centre
          </h1>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search alert title, region, hazard..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      <DisclaimerBanner
        variant="info"
        title="Notification Delivery Status: In-App Only"
        description="Alerts are created only from real stored assessment events or authorized operators. External SMS, Email, WhatsApp, and CAP government broadcast gateways are not connected."
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'All Alerts'],
            ['unacknowledged', 'Unacknowledged'],
            ['critical', 'Critical'],
            ['high', 'High'],
            ['moderate', 'Moderate'],
            ['low', 'Low'],
          ] as const
        ).map(([key, label]) => (
          <button
            type="button"
            key={key}
            onClick={() => setFilterLevel(key)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              filterLevel === key
                ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border-cyan-500/40'
                : 'border hairline-border text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {alerts.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="w-6 h-6" />}
          title="No Persisted Alerts in MongoDB"
          description="Alerts are automatically generated when a stored risk assessment produces a HIGH or CRITICAL rating, or when created by an operator."
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 space-y-2.5">
            {filtered.length === 0 ? (
              <div className="surface-panel rounded-2xl p-8 text-center text-xs text-slate-400">
                No alerts match your active filter.
              </div>
            ) : (
              filtered.map((alt) => (
                <div
                  key={alt.id}
                  onClick={() => setSelectedId(alt.id)}
                  className={`surface-panel rounded-2xl p-4 border cursor-pointer transition-all space-y-2 ${
                    activeDetail?.id === alt.id
                      ? 'border-cyan-500/60 ring-1 ring-cyan-500/25'
                      : 'hairline-border hover:border-cyan-500/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <HazardIcon hazard={alt.hazard_type} className="w-4 h-4 text-cyan-500" />
                      <span className="text-xs font-mono uppercase font-bold">
                        {alt.region} • {alt.hazard_type}
                      </span>
                    </div>
                    <RiskBadge level={alt.risk_level} />
                  </div>
                  <div className="text-sm font-semibold">{alt.title}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{formatDateTime(alt.created_at)}</span>
                    <span
                      className={`font-mono font-semibold uppercase ${
                        alt.status === 'resolved'
                          ? 'text-teal-500'
                          : alt.acknowledged
                            ? 'text-emerald-500'
                            : 'text-red-400'
                      }`}
                    >
                      {alt.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="lg:col-span-6 space-y-5">
            {activeDetail && (
              <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-4">
                <div className="flex items-start justify-between gap-3 pb-3 border-b hairline-border">
                  <div>
                    <div className="text-[11px] font-mono text-cyan-500">ALERT ID: {activeDetail.id}</div>
                    <h2 className="font-display text-lg font-bold mt-0.5">{activeDetail.title}</h2>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {activeDetail.region} • {formatDateTime(activeDetail.created_at)}
                    </div>
                  </div>
                  <RiskBadge level={activeDetail.risk_level} size="md" />
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Trigger Explanation
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {activeDetail.explanation}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Recommended Actions
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {activeDetail.recommended_actions.map((act, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t hairline-border flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {!activeDetail.acknowledged && canManageAlerts && (
                      <button
                        type="button"
                        onClick={() => void handleAck(activeDetail.id)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-semibold text-xs hover:bg-emerald-400 transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Acknowledge
                      </button>
                    )}
                    {activeDetail.status !== 'resolved' && canManageAlerts && (
                      <button
                        type="button"
                        onClick={() => void handleResolve(activeDetail.id)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border hairline-border text-xs font-semibold hover:border-teal-500/40"
                      >
                        Mark Resolved
                      </button>
                    )}
                    {activeDetail.acknowledged && (
                      <span className="text-xs text-emerald-500 font-medium">
                        Ack by {activeDetail.acknowledged_by}
                      </span>
                    )}
                  </div>
                  <ProvenanceBadge provenance={activeDetail.provenance} />
                </div>
              </div>
            )}

            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <BellRing className="w-4 h-4 text-indigo-400" />
                  External Notification Providers
                </div>
                <ProvenanceBadge provenance="UNCONFIGURED" />
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: 'SMS Gateway Dispatch', icon: <Smartphone className="w-4 h-4" />, status: 'Unconfigured' },
                  { label: 'SMTP Email Relay', icon: <Mail className="w-4 h-4" />, status: 'Env Gated' },
                  { label: 'WhatsApp Alert Bot', icon: <MessageSquare className="w-4 h-4" />, status: 'Planned' },
                  { label: 'CAP Gov. Broadcast', icon: <Radio className="w-4 h-4" />, status: 'Planned' },
                ].map((ch) => (
                  <div key={ch.label} className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">{ch.icon}</span>
                      <span className="font-medium">{ch.label}</span>
                    </div>
                    <span className="text-[10px] font-mono text-amber-500">{ch.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
