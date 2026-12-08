import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppData } from '@/context/AppDataContext';
import { useToast } from '@/context/ToastContext';
import { HAZARDS } from '@/constants/hazards';
import {
  ApiErrorBanner,
  DisclaimerBanner,
  EmptyState,
} from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { HazardIcon, RiskBadge } from '@/components/common/RiskBadge';
import { RiskGauge } from '@/components/risk/RiskGauge';
import { formatDateTime } from '@/utils/formatters';
import type { HazardType, RiskAssessmentResult } from '@/types';

export const RiskAssessmentPage: React.FC = () => {
  const {
    user,
    locations,
    selectedLocation,
    setSelectedLocationById,
    assessments,
    modelStatuses,
    apiError,
    refreshAll,
    runRiskAssessment,
  } = useAppData();
  const { pushToast } = useToast();

  const canRun =
    user?.role === 'admin' ||
    user?.role === 'operator' ||
    user?.role === 'environmental_officer';

  const [selectedHazards, setSelectedHazards] = useState<HazardType[]>(['flood', 'landslide']);
  const [lookbackHours, setLookbackHours] = useState<number>(24);
  const [running, setRunning] = useState(false);
  const [latestBatch, setLatestBatch] = useState<RiskAssessmentResult[]>([]);
  const [activeResult, setActiveResult] = useState<RiskAssessmentResult | null>(null);

  const toggleHazard = (id: HazardType) => {
    setSelectedHazards((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((h) => h !== id)
          : prev
        : [...prev, id]
    );
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const results = await runRiskAssessment({
        latitude: selectedLocation.latitude,
        longitude: selectedLocation.longitude,
        region: selectedLocation.region,
        hazard_types: selectedHazards,
        lookback_hours: lookbackHours,
        use_rule_baseline: true,
      });
      setLatestBatch(results);
      if (results[0]) setActiveResult(results[0]);
    } catch (err) {
      pushToast({
        title: 'Assessment Request Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Unable to run assessment.',
        variant: 'error',
      });
    } finally {
      setRunning(false);
    }
  };

  const displayedResult = activeResult ?? assessments[0] ?? null;

  const factorChartData = useMemo(() => {
    if (!displayedResult) return [];
    return displayedResult.contributing_factors.map((f) => ({
      name: f.label,
      weight: f.contribution_weight,
    }));
  }, [displayedResult]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              Multi-Hazard Evaluation Engine
            </span>
            <ProvenanceBadge provenance={displayedResult?.provenance ?? 'SOURCE UNAVAILABLE'} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Multi-Disaster Risk Assessment Workspace
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Target location"
            value={selectedLocation.id}
            onChange={(e) => setSelectedLocationById(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border"
          >
            {locations.map((l) => (
              <option key={l.id} value={l.id}>{l.region} ({l.state})</option>
            ))}
          </select>

          <select
            aria-label="Lookback window"
            value={lookbackHours}
            onChange={(e) => setLookbackHours(Number(e.target.value))}
            className="px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border"
          >
            <option value={6}>Lookback: 6 hours</option>
            <option value={12}>Lookback: 12 hours</option>
            <option value={24}>Lookback: 24 hours</option>
            <option value={72}>Lookback: 72 hours</option>
          </select>

          {canRun && (
            <button
              type="button"
              onClick={handleRun}
              disabled={running}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 shadow-cyan-glow hover:brightness-105 disabled:opacity-60 transition-all"
            >
              <Play className="w-4 h-4 fill-current" />
              {running ? 'Running Assessment...' : `Run Assessment (${selectedHazards.length})`}
            </button>
          )}
        </div>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      <DisclaimerBanner
        variant="warning"
        title="Rule-Based Baseline & Untrained ML Contract"
        description="Before scoring, the system attempts to collect a fresh Open-Meteo weather-model estimate and store it in MongoDB. If the provider is unavailable, it falls back to the most recent stored observation and records that limitation. Scores use documented rule-based thresholds, not trained ML predictions; missing evidence is reported as UNKNOWN."
      />

      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Select Disaster Categories
          </h2>
          <button
            type="button"
            onClick={() => setSelectedHazards(HAZARDS.map((h) => h.id))}
            className="text-xs text-cyan-500 hover:underline font-medium"
          >
            Select All 6 Hazards
          </button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {HAZARDS.map((h) => {
            const isChecked = selectedHazards.includes(h.id);
            const mlInfo = modelStatuses.find((m) => m.hazard_type === h.id);
            const lastForRegion = assessments.find(
              (a) =>
                a.hazard_type === h.id &&
                a.region.toLowerCase() === selectedLocation.region.toLowerCase()
            );

            return (
              <button
                type="button"
                key={h.id}
                onClick={() => toggleHazard(h.id)}
                className={`text-left surface-panel rounded-2xl p-4 border transition-all space-y-2.5 ${
                  isChecked
                    ? 'border-cyan-500/70 ring-1 ring-cyan-500/30 shadow-cyan-glow'
                    : 'hairline-border opacity-80 hover:opacity-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${h.badgeClass}`}>
                      <HazardIcon hazard={h.id} className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-display font-bold text-sm flex items-center gap-1.5">
                        {h.name}
                        {isChecked && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400">
                        ML Status: {mlInfo?.status.toUpperCase() || 'UNTRAINED'}
                      </div>
                    </div>
                  </div>
                  {lastForRegion && <RiskBadge level={lastForRegion.risk_level} />}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{h.shortDesc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {latestBatch.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono uppercase text-cyan-500">Latest Run:</span>
          {latestBatch.map((res) => (
            <button
              type="button"
              key={res.id}
              onClick={() => setActiveResult(res)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                displayedResult?.id === res.id
                  ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-600 dark:text-cyan-300'
                  : 'border hairline-border'
              }`}
            >
              <HazardIcon hazard={res.hazard_type} className="w-3.5 h-3.5" />
              <span className="capitalize">{res.hazard_type}</span>
              <span className="font-mono">({res.risk_score ?? 'Unknown'})</span>
            </button>
          ))}
        </div>
      )}

      {!displayedResult ? (
        <EmptyState
          icon={<Activity className="w-6 h-6" />}
          title="No Stored Assessments Yet"
          description="Submit or collect environmental observations first, then run a multi-hazard assessment to inspect rule-based scoring, evidence coverage, and recommendations."
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 surface-panel rounded-2xl p-6 border hairline-border flex flex-col items-center text-center space-y-4">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-mono uppercase text-cyan-500">
                {displayedResult.region} • {displayedResult.hazard_type}
              </span>
              <ProvenanceBadge provenance={displayedResult.provenance} />
            </div>

            <RiskGauge
              score={displayedResult.risk_score}
              level={displayedResult.risk_level}
              size={168}
              label="Baseline Score"
            />

            <RiskBadge level={displayedResult.risk_level} size="md" />

            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {displayedResult.summary_explanation}
            </p>

            <div className="w-full pt-3 border-t hairline-border space-y-2 text-xs text-left">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Assessment Method</span>
                <span className="font-mono font-semibold">{displayedResult.assessment_method}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Evidence Coverage</span>
                <span className="font-mono font-semibold">{displayedResult.evidence_coverage_pct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-teal-500 rounded-full"
                  style={{ width: `${displayedResult.evidence_coverage_pct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400">
                Evidence coverage reflects available observations, NOT disaster probability.
              </p>
            </div>

            <Link
              to="/explainable-ai"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border border-cyan-500/40 text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/10 transition-colors"
            >
              <BrainCircuit className="w-4 h-4" /> Open Full XAI Audit
            </Link>
          </div>

          <div className="lg:col-span-8 space-y-5">
            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base">
                  Contributing Environmental Factor Weights
                </h3>
                <span className="text-[11px] font-mono text-slate-400">{displayedResult.model_version}</span>
              </div>
              {factorChartData.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No quantitative factors evaluated (insufficient evidence or untrained contract).
                </p>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={factorChartData} layout="vertical" margin={{ left: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                      <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={160}
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid rgba(148,163,184,0.25)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: '#f8fafc',
                        }}
                      />
                      <Bar dataKey="weight" name="Baseline Weight" fill="#22D3EE" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-2.5">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  Preparedness Recommendations
                </div>
                <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  {displayedResult.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                      <span>{rec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-2.5">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <Cpu className="w-4 h-4 text-amber-500" />
                  Missing Evidence & Limitations
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {displayedResult.missing_features.map((mf) => (
                    <span
                      key={mf}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/25"
                    >
                      {mf}
                    </span>
                  ))}
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  {displayedResult.limitations.map((lim, i) => (
                    <li key={i}>• {lim}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {assessments.length > 0 && (
        <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-500" />
              <h2 className="font-display font-bold text-base">Persisted Assessment History</h2>
            </div>
            <span className="text-xs font-mono text-slate-400">{assessments.length} records</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b hairline-border text-slate-400 font-mono uppercase text-[10px]">
                  <th className="py-2.5 pr-4">Location</th>
                  <th className="py-2.5 pr-4">Hazard</th>
                  <th className="py-2.5 pr-4">Risk Level</th>
                  <th className="py-2.5 pr-4">Score</th>
                  <th className="py-2.5 pr-4">Method</th>
                  <th className="py-2.5 pr-4">Assessed At</th>
                  <th className="py-2.5">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline-border">
                {assessments.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-100/50 dark:hover:bg-slate-900/50">
                    <td className="py-3 pr-4 font-semibold">{item.region}</td>
                    <td className="py-3 pr-4 capitalize">{item.hazard_type}</td>
                    <td className="py-3 pr-4"><RiskBadge level={item.risk_level} /></td>
                    <td className="py-3 pr-4 font-mono">{item.risk_score ?? 'Unknown'}</td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-400">{item.assessment_method}</td>
                    <td className="py-3 pr-4 text-slate-400">{formatDateTime(item.assessed_at)}</td>
                    <td className="py-3">
                      <button
                        type="button"
                        onClick={() => setActiveResult(item)}
                        className="text-cyan-500 hover:underline font-semibold"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
