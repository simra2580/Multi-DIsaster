import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Database, FileText, ShieldAlert } from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { HAZARDS, RISK_LEVEL_META } from '@/constants/hazards';
import {
  ApiErrorBanner,
  DisclaimerBanner,
  EmptyState,
} from '@/components/common/DisclaimerBanner';
import { MetricCard } from '@/components/common/MetricCard';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import type { RiskLevel } from '@/types';

export const AnalyticsPage: React.FC = () => {
  const { analytics, assessments, locations, apiError, refreshAll } = useAppData();
  const [regionFilter, setRegionFilter] = useState<string>('all');

  const filteredAssessments = useMemo(
    () =>
      regionFilter === 'all'
        ? assessments
        : assessments.filter((a) => a.region.toLowerCase() === regionFilter.toLowerCase()),
    [assessments, regionFilter]
  );

  const riskPieData = useMemo(() => {
    const counts: Record<RiskLevel, number> = {
      low: 0,
      moderate: 0,
      high: 0,
      critical: 0,
      unknown: 0,
    };
    filteredAssessments.forEach((a) => {
      counts[a.risk_level] = (counts[a.risk_level] || 0) + 1;
    });
    return (Object.keys(counts) as RiskLevel[])
      .filter((k) => counts[k] > 0)
      .map((k) => ({
        name: RISK_LEVEL_META[k].label,
        value: counts[k],
        color: RISK_LEVEL_META[k].colorHex,
      }));
  }, [filteredAssessments]);

  const hazardBarData = useMemo(() => {
    return HAZARDS.map((h) => ({
      hazard: h.name,
      count: filteredAssessments.filter((a) => a.hazard_type === h.id).length,
    }));
  }, [filteredAssessments]);

  const scoreDistributionData = useMemo(() => {
    return filteredAssessments.map((a, idx) => ({
      label: `${a.region.slice(0, 4)}-${idx + 1}`,
      score: a.risk_score ?? 0,
      coverage: a.evidence_coverage_pct,
    }));
  }, [filteredAssessments]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              Persisted MongoDB Analytics
            </span>
            <ProvenanceBadge provenance="STORED DATA" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Analytics & Historical Insights
          </h1>
        </div>

        <select
          aria-label="Filter analytics by location"
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border"
        >
          <option value="all">All Corridors</option>
          {locations.map((l) => (
            <option key={l.id} value={l.region}>{l.region} ({l.state})</option>
          ))}
        </select>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      <DisclaimerBanner
        variant="info"
        title="Stored Database Records Only"
        description="Every count and chart below is computed strictly from persisted MongoDB documents (observations, assessments, alerts, incidents). No artificial historical disaster trends are fabricated."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Observations"
          value={analytics.total_observations}
          subtitle="Total stored telemetry"
          icon={<Database className="w-4 h-4" />}
          provenance="STORED DATA"
        />
        <MetricCard
          title="Assessments"
          value={regionFilter === 'all' ? analytics.total_assessments : filteredAssessments.length}
          subtitle="Persisted evaluations"
          icon={<BarChart3 className="w-4 h-4" />}
          accentClass="text-teal-500 bg-teal-500/10 border-teal-500/25"
          provenance="STORED DATA"
        />
        <MetricCard
          title="Alerts"
          value={analytics.total_alerts}
          subtitle={`${analytics.unacknowledged_alerts} unack • ${analytics.resolved_alerts} resolved`}
          icon={<ShieldAlert className="w-4 h-4" />}
          accentClass="text-red-500 bg-red-500/10 border-red-500/25"
          provenance="STORED DATA"
        />
        <MetricCard
          title="Incidents"
          value={analytics.total_incidents}
          subtitle={`Verified: ${analytics.incident_status_counts?.verified ?? 0}`}
          icon={<FileText className="w-4 h-4" />}
          accentClass="text-amber-500 bg-amber-500/10 border-amber-500/25"
          provenance="STORED DATA"
        />
      </div>

      {filteredAssessments.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="Insufficient Stored Assessments for Charts"
          description="The assessments collection has no matching records yet. Run multi-hazard assessments to visualize real risk distributions and evidence coverage."
        />
      ) : (
        <>
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <h2 className="font-display font-bold text-base">Risk-Level Distribution</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={riskPieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={88}
                      paddingAngle={4}
                    >
                      {riskPieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(148,163,184,0.25)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <h2 className="font-display font-bold text-base">Assessments by Hazard Category</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hazardBarData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                    <XAxis dataKey="hazard" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(148,163,184,0.25)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f8fafc',
                      }}
                    />
                    <Bar dataKey="count" name="Assessments" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
            <h2 className="font-display font-bold text-base">
              Persisted Baseline Score vs. Evidence Coverage (%)
            </h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scoreDistributionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(148,163,184,0.25)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Baseline Score"
                    stroke="#22D3EE"
                    fill="rgba(34,211,238,0.18)"
                  />
                  <Area
                    type="monotone"
                    dataKey="coverage"
                    name="Evidence Coverage %"
                    stroke="#14B8A6"
                    fill="rgba(20,184,166,0.12)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
