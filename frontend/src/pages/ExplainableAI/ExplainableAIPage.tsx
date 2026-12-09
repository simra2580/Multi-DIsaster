import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Database,
  Eye,
  HelpCircle,
  Layers,
  XCircle,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { ApiErrorBanner, DisclaimerBanner, EmptyState } from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { HazardIcon, RiskBadge } from '@/components/common/RiskBadge';
import { RiskGauge } from '@/components/risk/RiskGauge';
import { formatDateTime } from '@/utils/formatters';

export const ExplainableAIPage: React.FC = () => {
  const { assessments, apiError, refreshAll } = useAppData();
  const [selectedId, setSelectedId] = useState<string>('');

  const current = assessments.find((a) => a.id === selectedId) ?? assessments[0];
  const isTrainedModel = current?.assessment_method === 'artifact_gated_ml';

  if (!current) {
    return (
      <div className="space-y-6">
        <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />
        <EmptyState
          icon={<BrainCircuit className="w-6 h-6" />}
          title="No Stored Assessments to Explain"
          description="Run an assessment in the Multi-Disaster Risk Assessment module after storing observations to audit contributing factors, evidence coverage, and missing features."
          action={
            <Link
              to="/risk-assessment"
              className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs"
            >
              Go to Risk Assessment
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              Research Transparency & Evidence Audit
            </span>
            <ProvenanceBadge provenance={current.provenance} />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Explainable AI Intelligence Centre
          </h1>
        </div>

        <select
          aria-label="Select assessment to explain"
          value={current.id}
          onChange={(e) => setSelectedId(e.target.value)}
          className="px-3.5 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-slate-900 border hairline-border max-w-md"
        >
          {assessments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.region} — {a.hazard_type.toUpperCase()} ({a.risk_level}, Score: {a.risk_score ?? 'Unknown'})
            </option>
          ))}
        </select>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      <DisclaimerBanner
        variant="info"
        title={isTrainedModel ? "Local TreeSHAP Explanation: Individual Model Prediction" : "Epistemic Honesty: Evidence Coverage vs. Disaster Probability"}
        description={isTrainedModel
          ? "The score is the fitted model's probability for its configured positive class. Each factor uses local TreeSHAP values for this assessment. Positive values raise and negative values lower the model output relative to the training-background baseline; SHAP is not causal attribution. Review the dataset and held-out metrics before operational use."
          : "Evidence Coverage (%) measures how complete the observed input evidence is — NOT the probability that a disaster will occur. This assessment uses a documented rule-based baseline, not a trained ML model."}
      />

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 surface-panel rounded-2xl p-6 border hairline-border flex flex-col items-center text-center space-y-4">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold capitalize">
              <HazardIcon hazard={current.hazard_type} className="w-4 h-4 text-cyan-500" />
              {current.hazard_type} • {current.region}
            </span>
            <RiskBadge level={current.risk_level} />
          </div>

          <RiskGauge score={current.risk_score} level={current.risk_level} size={156} label="Risk Score" />

          <div className="w-full grid grid-cols-2 gap-2.5 text-left text-xs pt-2 border-t hairline-border">
            <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
              <div className="text-[10px] font-mono text-slate-400">EVIDENCE COVERAGE</div>
              <div className="text-base font-bold text-cyan-500 tabular-nums mt-0.5">
                {current.evidence_coverage_pct}%
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
              <div className="text-[10px] font-mono text-slate-400">LOOKBACK WINDOW</div>
              <div className="text-base font-bold tabular-nums mt-0.5">{current.lookback_hours}h</div>
            </div>
            <div className="col-span-2 p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
              <div className="text-[10px] font-mono text-slate-400">METHOD & MODEL VERSION</div>
              <div className="text-xs font-mono font-semibold mt-0.5">{current.assessment_method}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{current.model_version}</div>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Assessed: {formatDateTime(current.assessed_at)}
          </div>
        </div>

        <div className="lg:col-span-8 surface-panel rounded-2xl p-5 border hairline-border space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-cyan-500" />
              <h2 className="font-display font-bold text-lg">
                {isTrainedModel ? 'Local TreeSHAP Factor Contributions' : 'Rule-Based Factor Attribution Breakdown'}
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-400">
              {current.contributing_factors.length} evaluated indicators
            </span>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-100/70 dark:bg-slate-900/70 p-3.5 rounded-xl border hairline-border leading-relaxed">
            {current.summary_explanation}
          </p>

          {isTrainedModel && (
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl border hairline-border bg-slate-100/70 dark:bg-slate-900/70"><span className="block text-[10px] font-mono text-slate-400">EXPLAINER</span><strong className="block mt-1">{current.explanation_method || 'TreeSHAP'}</strong></div>
              <div className="p-3 rounded-xl border hairline-border bg-slate-100/70 dark:bg-slate-900/70"><span className="block text-[10px] font-mono text-slate-400">BASELINE OUTPUT</span><strong className="block mt-1">{current.shap_base_value ?? '—'}%</strong></div>
              <div className="p-3 rounded-xl border hairline-border bg-slate-100/70 dark:bg-slate-900/70"><span className="block text-[10px] font-mono text-slate-400">SHAP RECONSTRUCTED OUTPUT</span><strong className="block mt-1">{current.shap_output_value ?? '—'}%</strong></div>
            </div>
          )}

          <div className="space-y-3">
            {current.contributing_factors.map((factor) => {
              const badgeColor =
                factor.impact === 'elevating' || factor.impact === 'increasing'
                  ? 'bg-orange-500/12 text-orange-600 dark:text-orange-300 border-orange-500/30'
                  : factor.impact === 'missing' || factor.impact === 'neutral'
                    ? 'bg-slate-500/12 text-slate-500 dark:text-slate-300 border-slate-500/30'
                    : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 border-emerald-500/30';

              return (
                <div
                  key={factor.feature}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/75 border hairline-border space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-sm">{factor.label}</span>
                      <span className="ml-2 text-[11px] font-mono text-slate-400">
                        ({factor.feature})
                      </span>
                    </div>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase border ${badgeColor}`}>
                      {factor.impact}
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] font-mono">OBSERVED VALUE</span>
                      <span className="font-mono font-semibold">
                        {factor.observed_value != null
                          ? `${factor.observed_value}${factor.unit ? ` ${factor.unit}` : ''}`
                          : 'Unavailable'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] font-mono">REFERENCE THRESHOLD</span>
                      <span className="font-mono">{factor.threshold_reference || 'N/A'}</span>
                    </div>
                    {isTrainedModel && (
                      <div>
                        <span className="text-slate-400 block text-[10px] font-mono">LOCAL SHAP VALUE</span>
                        <span className="font-mono font-semibold">
                          {factor.shap_value != null ? `${factor.shap_value > 0 ? '+' : ''}${(factor.shap_value * 100).toFixed(2)} pp` : 'Unavailable'}
                        </span>
                      </div>
                    )}
                    <div>
                      <span className="text-slate-400 block text-[10px] font-mono">CONTRIBUTION WEIGHT</span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-cyan-500 rounded-full"
                            style={{ width: `${factor.contribution_weight}%` }}
                          />
                        </div>
                        <span className="font-mono font-semibold">{factor.contribution_weight}%</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400">{factor.explanation}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Available Evidence Features
          </div>
          <div className="flex flex-wrap gap-1.5">
            {current.available_features.length === 0 ? (
              <span className="text-xs text-slate-400">None available in lookback window.</span>
            ) : (
              current.available_features.map((feat) => (
                <span
                  key={feat}
                  className="px-2.5 py-1 rounded-lg text-xs font-mono bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                >
                  {feat}
                </span>
              ))
            )}
          </div>
        </div>

        <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <XCircle className="w-4 h-4 text-amber-500" />
            Missing / Unconfigured Features
          </div>
          <div className="flex flex-wrap gap-1.5">
            {current.missing_features.map((feat) => (
              <span
                key={feat}
                className="px-2.5 py-1 rounded-lg text-xs font-mono bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25"
              >
                {feat}
              </span>
            ))}
          </div>
        </div>

        <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-sm">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            Assessment Limitations
          </div>
          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            {current.limitations.map((lim, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                <span>{lim}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-2">
        <div className="flex items-center gap-2 font-display font-bold text-sm">
          <Eye className="w-4 h-4 text-cyan-500" />
          Interpreting local SHAP values
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          TreeSHAP decomposes an individual prediction into feature-level contributions relative to a training-data background sample.
          Positive SHAP values push the model output upward; negative values push it downward. Contribution weight is each feature's
          share of the absolute local attribution, not its probability impact. This explains model behaviour, not causality.
        </p>
      </div>
div>
    </div>
  );
};
