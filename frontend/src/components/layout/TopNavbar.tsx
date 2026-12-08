import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  Clock,
  LogOut,
  MapPin,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAppData } from '@/context/AppDataContext';
import { ROLE_META } from '@/constants/hazards';
import { formatRelativeTime } from '@/utils/formatters';

export const TopNavbar: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const { theme, toggleTheme } = useTheme();
  const {
    user,
    logout,
    backendHealth,
    refreshAll,
    locations,
    selectedLocation,
    setSelectedLocationById,
    alerts,
  } = useAppData();

  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const unackAlerts = alerts.filter((a) => !a.acknowledged);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const matchedLoc = locations.find(
      (l) => l.name.toLowerCase().includes(q) || l.region.toLowerCase().includes(q)
    );
    if (matchedLoc) {
      setSelectedLocationById(matchedLoc.id);
      navigate('/dashboard');
      return;
    }
    if (q.includes('hospital') || q.includes('clinic')) navigate('/hospitals');
    else if (q.includes('route') || q.includes('road')) navigate('/routes');
    else if (q.includes('alert')) navigate('/alerts');
    else if (q.includes('explain') || q.includes('xai')) navigate('/explainable-ai');
    else if (q.includes('incident')) navigate('/incidents');
    else if (q.includes('monitor') || q.includes('weather')) navigate('/monitoring');
    else navigate('/risk-assessment');
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/85 dark:bg-[#070E1D]/85 backdrop-blur-md border-b hairline-border px-3 sm:px-6 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 rounded-xl border hairline-border text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border hairline-border max-w-[190px] sm:max-w-[230px]">
          <MapPin className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
          <select
            aria-label="Select monitored location"
            value={selectedLocation.id}
            onChange={(e) => setSelectedLocationById(e.target.value)}
            className="bg-transparent text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 focus:outline-none truncate pr-1 cursor-pointer"
          >
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id} className="bg-white dark:bg-slate-900">
                {loc.region} ({loc.state})
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center flex-1 max-w-xs relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search region, hazard, hospital..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900/80 border hairline-border text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-500/60"
          />
        </form>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div
          className={`hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono border ${
            backendHealth.api_online && backendHealth.database_connected
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              : backendHealth.api_online
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30'
                : 'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30'
          }`}
          title={backendHealth.database_error || backendHealth.status_label}
        >
          {backendHealth.api_online ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          <span>
            {backendHealth.api_online && backendHealth.database_connected
              ? `API + DB Online (${backendHealth.latency_ms ?? '--'}ms)`
              : backendHealth.api_online
                ? 'API Online (DB Unavailable)'
                : 'Backend Offline'}
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100/70 dark:bg-slate-900/70 border hairline-border text-[11px] font-mono text-slate-600 dark:text-slate-300 tabular-nums">
          <Clock className="w-3.5 h-3.5 text-cyan-500" />
          <span>{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
        </div>

        <button
          type="button"
          onClick={() => void refreshAll()}
          className="p-2 rounded-xl border hairline-border text-slate-600 dark:text-slate-300 hover:text-cyan-500 hover:border-cyan-500/40 transition-colors"
          title="Refresh backend data"
          aria-label="Refresh backend data"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifications((v) => !v);
              setShowUserMenu(false);
            }}
            className="relative p-2 rounded-xl border hairline-border text-slate-600 dark:text-slate-300 hover:text-cyan-500 hover:border-cyan-500/40 transition-colors"
            aria-label="Alert notifications"
          >
            <Bell className="w-4 h-4" />
            {unackAlerts.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                {unackAlerts.length}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl surface-panel border hairline-border shadow-2xl p-3 z-50">
              <div className="flex items-center justify-between pb-2 border-b hairline-border">
                <span className="text-xs font-bold uppercase tracking-wider">Persisted Alerts</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications(false);
                    navigate('/alerts');
                  }}
                  className="text-xs text-cyan-500 hover:underline"
                >
                  Open Alert Centre
                </button>
              </div>
              <div className="mt-2 space-y-2 max-h-64 overflow-y-auto">
                {unackAlerts.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No unacknowledged alerts in database.</p>
                ) : (
                  unackAlerts.slice(0, 4).map((a) => (
                    <button
                      type="button"
                      key={a.id}
                      onClick={() => {
                        setShowNotifications(false);
                        navigate('/alerts');
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 hover:border-cyan-500/40 border hairline-border transition-colors"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono uppercase">
                        <span className="text-red-500 font-bold">{a.risk_level} • {a.hazard_type}</span>
                        <span className="text-slate-400">{formatRelativeTime(a.created_at)}</span>
                      </div>
                      <div className="text-xs font-semibold mt-0.5 line-clamp-1">{a.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{a.region}</div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl border hairline-border text-slate-600 dark:text-slate-300 hover:text-cyan-500 hover:border-cyan-500/40 transition-colors"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowUserMenu((v) => !v);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl border hairline-border bg-slate-100/70 dark:bg-slate-900/70 hover:border-cyan-500/40 transition-colors"
          >
            <div className="w-6 h-6 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center">
              <User className="w-3.5 h-3.5" />
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-semibold leading-tight max-w-[120px] truncate">
                {user?.full_name || 'Account'}
              </div>
              <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-tight">
                {user ? ROLE_META[user.role].shortLabel : 'Signed Out'}
              </div>
            </div>
          </button>

          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-64 rounded-2xl surface-panel border hairline-border shadow-2xl p-3 z-50 space-y-2.5">
              <div className="pb-2 border-b hairline-border">
                <div className="text-xs font-bold">{user?.full_name}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {user?.email}
                </div>
                {user && (
                  <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-mono text-emerald-500">
                    <CheckCircle2 className="w-3 h-3" />
                    {user.email_verified ? 'Verified' : 'Unverified'} • {user.status}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowUserMenu(false);
                    navigate('/profile');
                  }}
                  className="text-xs text-cyan-500 hover:underline font-medium"
                >
                  Profile & Security
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowUserMenu(false);
                    await logout();
                    navigate('/login');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-red-500 hover:underline font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
