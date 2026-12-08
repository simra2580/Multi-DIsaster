import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  History,
  Lock,
  Server,
  Settings,
  Users,
  XCircle,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { useToast } from '@/context/ToastContext';
import { adminService } from '@/services/admin/adminService';
import { ROLE_META } from '@/constants/hazards';
import { ApiErrorBanner } from '@/components/common/DisclaimerBanner';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';
import { formatDateTime } from '@/utils/formatters';
import type {
  AccountStatus,
  AdminOverview,
  AuditLogItem,
  SystemSettingsItem,
  UserAccount,
  UserRole,
} from '@/types';

export const AdministrationPage: React.FC = () => {
  const { user: currentUser, modelStatuses, refreshHealth } = useAppData();
  const { pushToast } = useToast();

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [pendingOperators, setPendingOperators] = useState<UserAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [settings, setSettings] = useState<SystemSettingsItem | null>(null);
  const [roleMatrix, setRoleMatrix] = useState<Record<string, string[]>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [lookbackInput, setLookbackInput] = useState('24');
  const [thresholdInput, setThresholdInput] = useState<'moderate' | 'high' | 'critical'>('high');
  const [notesInput, setNotesInput] = useState('');

  const loadAdminData = useCallback(async () => {
    setErrorMsg(null);
    try {
      const [ov, usrRes, pend, logsRes, sys, matrix] = await Promise.all([
        adminService.getOverview(),
        adminService.listUsers({ limit: 100 }),
        adminService.listPendingOperators(),
        adminService.listAuditLogs(30, 0),
        adminService.getSettings(),
        adminService.getRoleMatrix(),
      ]);
      setOverview(ov);
      setUsers(usrRes.items);
      setPendingOperators(pend);
      setAuditLogs(logsRes.items);
      setSettings(sys);
      setLookbackInput(String(sys.default_lookback_hours));
      setThresholdInput(sys.alert_auto_create_threshold);
      setNotesInput(sys.notes || '');
      setRoleMatrix(matrix);
    } catch (err) {
      setErrorMsg(
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Failed to load administrative records.'
      );
    }
  }, []);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleOperatorAction = async (id: string, action: 'approve' | 'reject') => {
    await adminService.updateOperatorStatus(id, action);
    pushToast({
      title: action === 'approve' ? 'Officer Approved' : 'Officer Rejected',
      variant: action === 'approve' ? 'success' : 'warning',
    });
    await loadAdminData();
  };

  const handleUserRoleOrStatus = async (
    id: string,
    payload: { role?: UserRole; status?: AccountStatus }
  ) => {
    try {
      await adminService.updateUser(id, payload);
      pushToast({ title: 'User Updated', variant: 'success' });
      await loadAdminData();
    } catch (err) {
      pushToast({
        title: 'User Update Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Operation rejected.',
        variant: 'error',
      });
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await adminService.updateSettings({
        default_lookback_hours: Number(lookbackInput),
        alert_auto_create_threshold: thresholdInput,
        notes: notesInput,
      });
      setSettings(updated);
      pushToast({ title: 'System Settings Persisted', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Settings Save Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Unable to update settings.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              Administrator Governance
            </span>
            <ProvenanceBadge provenance="STORED DATA" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            System Administration & Audit Centre
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            void refreshHealth();
            void loadAdminData();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold border hairline-border surface-panel hover:border-cyan-500/40"
        >
          <Server className="w-4 h-4 text-cyan-500" />
          Refresh Admin Telemetry
        </button>
      </div>

      <ApiErrorBanner error={errorMsg} onRetry={() => void loadAdminData()} />

      {overview && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-panel rounded-2xl p-4 border hairline-border">
            <div className="text-[10px] font-mono uppercase text-slate-400">REGISTERED USERS</div>
            <div className="text-xl font-bold mt-1">{overview.total_users}</div>
            <div className="text-xs text-slate-400 mt-0.5">
              {overview.unverified_users} unverified email
            </div>
          </div>
          <div className="surface-panel rounded-2xl p-4 border hairline-border">
            <div className="text-[10px] font-mono uppercase text-slate-400">PENDING APPROVALS</div>
            <div className="text-xl font-bold mt-1">{overview.pending_approval_users}</div>
            <div className="text-xs text-slate-400 mt-0.5">Officer applications</div>
          </div>
          <div className="surface-panel rounded-2xl p-4 border hairline-border">
            <div className="text-[10px] font-mono uppercase text-slate-400">AUDIT TRAIL</div>
            <div className="text-xl font-bold mt-1">{overview.total_audit_logs}</div>
            <div className="text-xs text-slate-400 mt-0.5">Persisted security & domain events</div>
          </div>
          <div className="surface-panel rounded-2xl p-4 border hairline-border">
            <div className="text-[10px] font-mono uppercase text-slate-400">MONGODB STATUS</div>
            <div className="text-xl font-bold mt-1">
              {overview.database_connected ? 'Connected' : 'Disconnected'}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">Env: {overview.environment}</div>
          </div>
        </div>
      )}

      {/* Pending Officer Approvals + System Settings */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 surface-panel rounded-2xl p-5 border hairline-border space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display font-bold text-base">
              <Users className="w-4 h-4 text-cyan-500" />
              Pending Officer Approvals
            </div>
            <span className="text-xs font-mono text-slate-400">{pendingOperators.length}</span>
          </div>
          {pendingOperators.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              No pending officer applications in database.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingOperators.map((op) => (
                <div
                  key={op.id}
                  className="p-3.5 rounded-xl bg-slate-100/75 dark:bg-slate-900/75 border hairline-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold">{op.full_name}</div>
                    <div className="text-xs text-slate-400">{op.email}</div>
                    <div className="text-[11px] font-mono text-cyan-500 mt-0.5">
                      {ROLE_META[op.role].shortLabel} • {op.organization || 'Agency Unspecified'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleOperatorAction(op.id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleOperatorAction(op.id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/15 text-red-600 dark:text-red-300 border border-red-500/30"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSaveSettings}
          className="lg:col-span-6 surface-panel rounded-2xl p-5 border hairline-border space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-display font-bold text-base">
              <Settings className="w-4 h-4 text-teal-500" />
              Global System Settings
            </div>
            <ProvenanceBadge provenance="STORED DATA" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Default Lookback Hours</label>
              <input
                type="number"
                min={1}
                max={720}
                value={lookbackInput}
                onChange={(e) => setLookbackInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Alert Auto-Create Threshold</label>
              <select
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value as typeof thresholdInput)}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border hairline-border"
              >
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>
          <input
            type="text"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="Administrative policy notes..."
            className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              {settings?.updated_by ? `Updated by ${settings.updated_by}` : 'Default policy'}
            </span>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>

      {/* User & Role Management Table */}
      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <Lock className="w-4 h-4 text-cyan-500" />
            User & Role Management
          </div>
          <span className="text-xs font-mono text-slate-400">{users.length} accounts</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b hairline-border text-slate-400 font-mono uppercase text-[10px]">
                <th className="py-2.5 pr-4">User</th>
                <th className="py-2.5 pr-4">Designation</th>
                <th className="py-2.5 pr-4">Verified</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y hairline-border">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-3 pr-4">
                    <div className="font-semibold">{u.full_name}</div>
                    <div className="text-[11px] text-slate-400">{u.email}</div>
                  </td>
                  <td className="py-3 pr-4 text-slate-400">{u.designation || '--'}</td>
                  <td className="py-3 pr-4 font-mono">
                    {u.email_verified ? (
                      <span className="text-emerald-500">Yes</span>
                    ) : (
                      <span className="text-amber-500">No</span>
                    )}
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      disabled={u.id === currentUser?.id}
                      value={u.role}
                      onChange={(e) =>
                        void handleUserRoleOrStatus(u.id, { role: e.target.value as UserRole })
                      }
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border hairline-border text-xs disabled:opacity-60"
                    >
                      {(['admin', 'operator', 'environmental_officer', 'citizen'] as UserRole[]).map(
                        (r) => (
                          <option key={r} value={r}>
                            {ROLE_META[r].shortLabel}
                          </option>
                        )
                      )}
                    </select>
                  </td>
                  <td className="py-3">
                    <select
                      disabled={u.id === currentUser?.id}
                      value={u.status}
                      onChange={(e) =>
                        void handleUserRoleOrStatus(u.id, {
                          status: e.target.value as AccountStatus,
                        })
                      }
                      className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border hairline-border text-xs disabled:opacity-60"
                    >
                      {(
                        [
                          'active',
                          'pending_verification',
                          'pending_approval',
                          'suspended',
                          'disabled',
                        ] as AccountStatus[]
                      ).map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Integration Status & ML Model Governance */}
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <Cpu className="w-4 h-4 text-cyan-500" />
            Integration Readiness Status
          </div>
          <div className="space-y-2 text-xs">
            {(overview?.integrations || []).map((intg) => (
              <div
                key={intg.key}
                className="p-3 rounded-xl bg-slate-100/75 dark:bg-slate-900/75 border hairline-border space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{intg.name}</span>
                  <span
                    className={`font-mono text-[10px] uppercase ${
                      intg.configured ? 'text-emerald-500' : 'text-amber-500'
                    }`}
                  >
                    {intg.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Owner: {intg.owner_team} • {intg.notes}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <History className="w-4 h-4 text-teal-500" />
            Recent Security & Domain Audit Logs
          </div>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-xl bg-slate-100/75 dark:bg-slate-900/75 border hairline-border text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-cyan-500">{log.action}</span>
                  <span className="text-[10px] text-slate-400">{formatDateTime(log.created_at)}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Actor: {log.actor_email || 'anonymous'} ({log.actor_role || 'n/a'}) • Target:{' '}
                  {log.resource_type}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ML Registry & Role Permission Matrix */}
      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
        <div className="font-display font-bold text-base">
          ML Model Artifact Status & Server Permission Matrix
        </div>
        <div className="grid md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            {modelStatuses.map((m) => (
              <div key={m.hazard_type} className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border">
                <div className="flex items-center justify-between font-semibold capitalize">
                  <span>{m.hazard_type}</span>
                  <span className="font-mono text-[10px] text-amber-500 uppercase">{m.status}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{m.notes}</div>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {Object.entries(roleMatrix).map(([r, perms]) => (
              <div key={r} className="p-2.5 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border">
                <div className="font-semibold uppercase font-mono text-cyan-500">{r}</div>
                <div className="text-[11px] text-slate-400 mt-1">{perms.join(', ')}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
