import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BrainCircuit,
  Building2,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  FileWarning,
  LayoutDashboard,
  Navigation,
  Settings,
  Shield,
  ShieldAlert,
  Siren,
  UserCheck,
  X,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { ROLE_META } from '@/constants/hazards';
import type { UserRole } from '@/types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  roles: UserRole[];
  badge?: number;
}

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { user, alerts, incidents } = useAppData();
  const activeRole: UserRole = user?.role ?? 'citizen';
  const unackCount = alerts.filter((a) => !a.acknowledged).length;
  const openIncidents = incidents.filter(
    (i) => i.status === 'submitted' || i.status === 'under_review'
  ).length;

  const navGroups: { title: string; items: NavItem[] }[] = [
    {
      title: 'Command & Intelligence',
      items: [
        {
          label: 'Command Centre',
          to: '/dashboard',
          icon: <LayoutDashboard className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
        {
          label: 'Env. Monitoring',
          to: '/monitoring',
          icon: <CloudSun className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
        {
          label: 'Risk Assessment',
          to: '/risk-assessment',
          icon: <Activity className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
        {
          label: 'Explainable AI',
          to: '/explainable-ai',
          icon: <BrainCircuit className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
      ],
    },
    {
      title: 'Response & Logistics',
      items: [
        {
          label: 'Emergency Response',
          to: '/emergency-response',
          icon: <Siren className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
        {
          label: 'Hospital Discovery',
          to: '/hospitals',
          icon: <Building2 className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
        {
          label: 'Route Estimation',
          to: '/routes',
          icon: <Navigation className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
        {
          label: 'Alert Management',
          to: '/alerts',
          icon: <AlertTriangle className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
          badge: unackCount > 0 ? unackCount : undefined,
        },
        {
          label: 'Incident Reports',
          to: '/incidents',
          icon: <FileWarning className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
          badge: openIncidents > 0 ? openIncidents : undefined,
        },
      ],
    },
    {
      title: 'Analytics & Governance',
      items: [
        {
          label: 'Analytics & History',
          to: '/analytics',
          icon: <BarChart3 className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer'],
        },
        {
          label: 'Administration',
          to: '/administration',
          icon: <ShieldAlert className="w-4 h-4" />,
          roles: ['admin'],
        },
        {
          label: 'Profile',
          to: '/profile',
          icon: <UserCheck className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
        {
          label: 'Settings',
          to: '/settings',
          icon: <Settings className="w-4 h-4" />,
          roles: ['admin', 'operator', 'environmental_officer', 'citizen'],
        },
      ],
    },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#070E1D] border-r hairline-border select-none">
      <div className="h-16 px-4 flex items-center justify-between border-b hairline-border shrink-0">
        <NavLink to="/" className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-500 flex items-center justify-center text-slate-950 shadow-cyan-glow shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white truncate">
                AegisGrid AI
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400 truncate">
                Disaster Intel
              </div>
            </div>
          )}
        </NavLink>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
          aria-label="Toggle sidebar width"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {!collapsed && (
        <div className="px-3 pt-3">
          <div className="rounded-xl px-3 py-2 bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Authenticated Role
            </div>
            <div className="text-xs font-semibold text-slate-800 dark:text-cyan-300 truncate mt-0.5">
              {ROLE_META[activeRole].shortLabel}
            </div>
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter((i) => i.roles.includes(activeRole));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title}>
              {!collapsed && (
                <div className="px-2.5 mb-1.5 text-[10px] font-mono uppercase tracking-widest text-slate-400 dark:text-slate-500">
                  {group.title}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onCloseMobile}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/50 border border-transparent'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0">{item.icon}</span>
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!collapsed && item.badge != null && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-500/15 text-red-600 dark:text-red-300 border border-red-500/30">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
