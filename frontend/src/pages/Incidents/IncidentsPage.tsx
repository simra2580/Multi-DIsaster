import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Clock,
  FileWarning,
  MapPin,
  Send,
  ShieldAlert,
} from 'lucide-react';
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
import { formatDateTime } from '@/utils/formatters';
import type { HazardType, IncidentReport, IncidentStatus, RiskLevel } from '@/types';

const STATUS_OPTIONS: IncidentStatus[] = [
  'submitted',
  'under_review',
  'verified',
  'assigned',
  'responding',
  'resolved',
  'rejected',
];

export const IncidentsPage: React.FC = () => {
  const {
    user,
    locations,
    selectedLocation,
    incidents,
    apiError,
    refreshAll,
    submitIncidentReport,
    updateIncidentStatus,
    addIncidentAction,
  } = useAppData();
  const { pushToast } = useToast();

  const canManageIncidents = user?.role === 'admin' || user?.role === 'operator';

  const [hazardType, setHazardType] = useState<HazardType>('flood');
  const [region, setRegion] = useState(selectedLocation.region);
  const [latitude, setLatitude] = useState(selectedLocation.latitude);
  const [longitude, setLongitude] = useState(selectedLocation.longitude);
  const [severity, setSeverity] = useState<Exclude<RiskLevel, 'unknown'>>('moderate');
  const [description, setDescription] = useState('');
  const [reporterName, setReporterName] = useState(user?.full_name || '');
  const [reporterContact, setReporterContact] = useState(user?.phone_number || '');
  const [imageName, setImageName] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState<IncidentReport | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');

  // Officer triage state
  const [nextStatus, setNextStatus] = useState<IncidentStatus>('under_review');
  const [responseNote, setResponseNote] = useState('');
  const [actionTitle, setActionTitle] = useState('');

  const selectedIncident = incidents.find((i) => i.id === selectedId) ?? incidents[0] ?? null;

  const handleRegionChange = (reg: string) => {
    setRegion(reg);
    const match = locations.find((l) => l.region === reg);
    if (match) {
      setLatitude(match.latitude);
      setLongitude(match.longitude);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (description.trim().length < 10) return;
    setSubmitting(true);
    try {
      const created = await submitIncidentReport({
        hazard_type: hazardType,
        region,
        latitude,
        longitude,
        severity,
        description: description.trim(),
        reporter_name: reporterName.trim() || undefined,
        reporter_contact: reporterContact.trim() || undefined,
        image_preview_name: imageName || undefined,
      });
      setLastSubmitted(created);
      setSelectedId(created.id);
      setDescription('');
      setImageName('');
    } catch (err) {
      pushToast({
        title: 'Incident Submission Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Unable to submit incident.',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfficerUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident) return;
    try {
      await updateIncidentStatus(selectedIncident.id, {
        status: nextStatus,
        response_note: responseNote || undefined,
      });
      setResponseNote('');
    } catch (err) {
      pushToast({
        title: 'Status Update Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Failed to update status.',
        variant: 'error',
      });
    }
  };

  const handleLogAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIncident || !actionTitle.trim()) return;
    try {
      await addIncidentAction(selectedIncident.id, {
        action_title: actionTitle.trim(),
        notes: responseNote.trim() || 'Field response action recorded.',
      });
      setActionTitle('');
      setResponseNote('');
    } catch (err) {
      pushToast({
        title: 'Failed to Record Action',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Error logging response action.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono uppercase tracking-widest text-amber-500">
            Community & Officer Incident Lifecycle
          </span>
          <ProvenanceBadge provenance="STORED DATA" />
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
          Incident Reporting & Response Triage
        </h1>
      </div>

      <ApiErrorBanner error={apiError} onRetry={() => void refreshAll()} />

      <DisclaimerBanner
        variant="warning"
        title="Unverified Community Reports"
        description="Submitted incidents start with status SUBMITTED and require verification by an Emergency Response Officer or Administrator. Citizens only view their own submitted reports."
      />

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 surface-panel rounded-2xl p-5 border hairline-border space-y-4"
        >
          <div className="flex items-center justify-between pb-2 border-b hairline-border">
            <h2 className="font-display font-bold text-base">Submit New Incident</h2>
            <ProvenanceBadge provenance="MANUAL INPUT" />
          </div>

          {lastSubmitted && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Persisted ({lastSubmitted.id})</div>
                <div className="opacity-80">Initial status: {lastSubmitted.status.toUpperCase()}</div>
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Disaster Category</label>
              <select
                value={hazardType}
                onChange={(e) => setHazardType(e.target.value as HazardType)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              >
                {HAZARDS.map((h) => (
                  <option key={h.id} value={h.id}>{h.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Perceived Severity</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as typeof severity)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              >
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold mb-1">Region</label>
              <select
                value={region}
                onChange={(e) => handleRegionChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.region}>{l.region}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Latitude</label>
              <input
                required
                type="number"
                step="0.0001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Longitude</label>
              <input
                required
                type="number"
                step="0.0001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Incident Description (min 10 chars)
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe observed damage, waterlogging, landslides, or hazards..."
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Reporter Name</label>
              <input
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Contact</label>
              <input
                type="text"
                value={reporterContact}
                onChange={(e) => setReporterContact(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center justify-between text-xs font-semibold mb-1">
              <span>Photo Filename Metadata</span>
              <ProvenanceBadge provenance="PLANNED INTEGRATION" />
            </label>
            <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-dashed hairline-border cursor-pointer text-xs text-slate-500 hover:border-cyan-500/50">
              <Camera className="w-4 h-4 text-cyan-500" />
              <span>{imageName || 'Attach photo filename (binary storage planned)'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setImageName(e.target.files?.[0]?.name || '')}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-semibold text-sm hover:brightness-105 disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Incident Report'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <FileWarning className="w-4 h-4 text-amber-500" />
                Persisted Incidents Ledger
              </div>
              <span className="text-xs font-mono text-slate-400">{incidents.length} records</span>
            </div>

            {incidents.length === 0 ? (
              <EmptyState
                icon={<FileWarning className="w-5 h-5" />}
                title="No Stored Incident Reports"
                description="Use the submission form to record an incident in MongoDB."
              />
            ) : (
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {incidents.map((inc) => (
                  <div
                    key={inc.id}
                    onClick={() => {
                      setSelectedId(inc.id);
                      setNextStatus(inc.status);
                    }}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-colors space-y-2 ${
                      selectedIncident?.id === inc.id
                        ? 'bg-cyan-500/10 border-cyan-500/50'
                        : 'bg-slate-100/70 dark:bg-slate-900/70 hairline-border hover:border-cyan-500/35'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <HazardIcon hazard={inc.hazard_type} className="w-4 h-4 text-cyan-500" />
                        <span className="text-xs font-bold capitalize">
                          {inc.hazard_type} — {inc.region}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono uppercase bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                          {inc.status.replace('_', ' ')}
                        </span>
                        <RiskBadge level={inc.severity} />
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{inc.description}</p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {inc.latitude.toFixed(3)}, {inc.longitude.toFixed(3)}
                      </span>
                      <span>{formatDateTime(inc.reported_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selectedIncident && (
            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display font-bold text-sm">
                  <ShieldAlert className="w-4 h-4 text-cyan-500" />
                  Incident Details & Action Timeline
                </div>
                <span className="text-[11px] font-mono uppercase text-amber-500">
                  {selectedIncident.status.replace('_', ' ')}
                </span>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300">{selectedIncident.description}</p>

              {/* Timeline */}
              <div className="space-y-2 pt-2 border-t hairline-border">
                <div className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Persisted Response Timeline
                </div>
                {selectedIncident.timeline.length === 0 ? (
                  <p className="text-xs text-slate-400">No actions recorded yet.</p>
                ) : (
                  selectedIncident.timeline.map((act) => (
                    <div key={act.id} className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{act.action_title}</span>
                        <span className="text-[10px] text-slate-400">{formatDateTime(act.created_at)}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{act.notes}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Officer / Admin Triage Controls */}
              {canManageIncidents && (
                <div className="pt-3 border-t hairline-border space-y-3">
                  <div className="text-xs font-bold">Officer Status & Response Controls</div>
                  <form onSubmit={handleOfficerUpdate} className="flex flex-wrap gap-2">
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as IncidentStatus)}
                      className="px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st.replace('_', ' ').toUpperCase()}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={responseNote}
                      onChange={(e) => setResponseNote(e.target.value)}
                      placeholder="Status note or field assessment..."
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs"
                    >
                      Update Status
                    </button>
                  </form>

                  <form onSubmit={handleLogAction} className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={actionTitle}
                      onChange={(e) => setActionTitle(e.target.value)}
                      placeholder="Log response action (e.g., Dispatched road clearance team)"
                      className="flex-1 min-w-[220px] px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl border hairline-border text-xs font-semibold hover:border-cyan-500/40"
                    >
                      Add Action
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
