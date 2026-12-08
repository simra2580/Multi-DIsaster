import React from 'react';
import {
  Accessibility,
  Lock,
  MapPin,
  Moon,
  RefreshCw,
  Server,
  Sun,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAppData } from '@/context/AppDataContext';
import { API_BASE_URL } from '@/services/api/axiosInstance';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme, reducedMotion, setReducedMotion } = useTheme();
  const {
    user,
    locations,
    selectedLocation,
    setSelectedLocationById,
    updateProfile,
    backendHealth,
    refreshHealth,
    logout,
  } = useAppData();

  const handleThemeSelect = async (nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    if (user) {
      try {
        await updateProfile({ theme_preference: nextTheme });
      } catch {
        // Local theme already applied
      }
    }
  };

  const handleReducedMotionToggle = async (nextVal: boolean) => {
    setReducedMotion(nextVal);
    if (user) {
      try {
        await updateProfile({ reduced_motion: nextVal });
      } catch {
        // Local preference applied
      }
    }
  };

  const handleRegionChange = async (locId: string) => {
    setSelectedLocationById(locId);
    const loc = locations.find((l) => l.id === locId);
    if (user && loc) {
      try {
        await updateProfile({ region: loc.region });
      } catch {
        // Local corridor selected
      }
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
            Account & Platform Preferences
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Platform Settings & Diagnostics
          </h1>
        </div>
        <ProvenanceBadge provenance="STORED DATA" />
      </div>

      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-4">
        <div className="flex items-center gap-2 font-display font-bold text-base">
          <Sun className="w-4 h-4 text-amber-400" />
          Visual Theme & Accessibility (Persisted to Profile)
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void handleThemeSelect('dark')}
            className={`p-4 rounded-xl border text-left transition-all ${
              theme === 'dark'
                ? 'border-cyan-500 bg-cyan-500/10'
                : 'hairline-border bg-slate-100/60 dark:bg-slate-900/60'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Moon className="w-4 h-4 text-cyan-400" /> Dark Command-Centre Theme
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Deep midnight navy palette designed for emergency control rooms.
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleThemeSelect('light')}
            className={`p-4 rounded-xl border text-left transition-all ${
              theme === 'light'
                ? 'border-cyan-500 bg-cyan-500/10'
                : 'hairline-border bg-slate-100/60 dark:bg-slate-900/60'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Sun className="w-4 h-4 text-amber-500" /> Clean Light Portal Theme
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              High-legibility slate and white interface for government portals.
            </p>
          </button>
        </div>

        <label className="flex items-center justify-between p-3.5 rounded-xl bg-slate-100/75 dark:bg-slate-900/75 border hairline-border cursor-pointer">
          <div className="flex items-center gap-2.5">
            <Accessibility className="w-4 h-4 text-teal-500" />
            <div>
              <div className="text-xs font-semibold">Reduced Motion Mode</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Disables counter animations and page transition motion.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => void handleReducedMotionToggle(e.target.checked)}
            className="accent-cyan-500"
          />
        </label>
      </div>

      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-3">
        <div className="flex items-center gap-2 font-display font-bold text-base">
          <MapPin className="w-4 h-4 text-cyan-500" />
          Default Monitoring Region
        </div>
        <select
          value={selectedLocation.id}
          onChange={(e) => void handleRegionChange(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-slate-900 border hairline-border"
        >
          {locations.map((l) => (
            <option key={l.id} value={l.id}>{l.name} ({l.state})</option>
          ))}
        </select>
      </div>

      <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <Server className="w-4 h-4 text-cyan-500" />
            Backend Connectivity & Session Security
          </div>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border hairline-border hover:border-cyan-500/40"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Test Connection
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-100/75 dark:bg-slate-900/75 border hairline-border">
            <span className="text-slate-400 font-mono text-[10px] block">API BASE URL</span>
            <span className="font-mono font-semibold">{API_BASE_URL}</span>
          </div>
          <div className="p-3 rounded-xl bg-slate-100/75 dark:bg-slate-900/75 border hairline-border">
            <span className="text-slate-400 font-mono text-[10px] block">DATABASE STATUS</span>
            <span className="font-semibold">
              {backendHealth.database_connected ? 'MongoDB Connected' : 'Disconnected'}
            </span>
          </div>
          <div className="p-3 rounded-xl bg-slate-100/75 dark:bg-slate-900/75 border hairline-border">
            <span className="text-slate-400 font-mono text-[10px] block">SMTP EMAIL</span>
            <span className="font-semibold">
              {backendHealth.smtp_configured ? 'Configured' : 'Unconfigured'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t hairline-border text-xs">
          <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
            <Lock className="w-4 h-4" />
            <span>Authenticated JWT + Refresh Rotation Session</span>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="text-red-500 font-semibold hover:underline"
          >
            Revoke & Sign Out
          </button>
        </div>
      </div>
    </div>
  );
};
