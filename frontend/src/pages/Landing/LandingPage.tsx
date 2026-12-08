import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BrainCircuit,
  Building2,
  CheckCircle2,
  CloudSun,
  Compass,
  Cpu,
  Database,
  FileCheck2,
  Globe2,
  Layers,
  Lock,
  Mail,
  MapPin,
  Moon,
  Navigation,
  Radio,
  Shield,
  Siren,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useAppData } from '@/context/AppDataContext';
import { HAZARDS } from '@/constants/hazards';
import { HazardIcon } from '@/components/common/RiskBadge';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';

const PIPELINE_STAGES = [
  {
    step: '01',
    title: 'Environmental Data Collection',
    desc: 'Persists manual field observations and connects to Open-Meteo weather/air-quality adapter interfaces.',
    icon: <CloudSun className="w-5 h-5" />,
    detail: 'Stores unit, timestamp, source type, and operator attribution in MongoDB.',
  },
  {
    step: '02',
    title: 'Data Processing & Validation',
    desc: 'Validates schema bounds, tracks observation freshness windows, and exposes missing evidence explicitly.',
    icon: <Database className="w-5 h-5" />,
    detail: 'Stale or missing parameters are surfaced transparently rather than fabricated.',
  },
  {
    step: '03',
    title: 'Multi-Disaster Risk Assessment',
    desc: 'Supports Flood, Landslide, Cyclone, Earthquake (post-event), Wildfire, and Drought via rule baseline & ML contracts.',
    icon: <Activity className="w-5 h-5" />,
    detail: 'Untrained ML hazard artifacts explicitly report Unknown/Untrained until validated models are supplied.',
  },
  {
    step: '04',
    title: 'Explainable Intelligence',
    desc: 'Audits contributing factors, threshold references, missing evidence, and evidence coverage percentages.',
    icon: <BrainCircuit className="w-5 h-5" />,
    detail: 'Strictly distinguishes evidence coverage from disaster probability.',
  },
  {
    step: '05',
    title: 'Emergency Decision Support',
    desc: 'Coordinates incident lifecycles, role-protected alerts, preparedness guidance, OSM facilities, and OSRM route estimates.',
    icon: <Siren className="w-5 h-5" />,
    detail: 'Displays operational disclaimers for facility capacity and public road routing.',
  },
];

const FEATURES = [
  {
    title: 'Real-Time Environmental Monitoring',
    desc: 'MongoDB-backed observation ledger with Open-Meteo weather/AQI adapters and manual officer telemetry.',
    icon: <CloudSun className="w-5 h-5 text-cyan-400" />,
  },
  {
    title: 'Multi-Disaster Risk Assessment',
    desc: 'Unified assessment workflow spanning 6 hazard categories with transparent rule-baseline and ML artifact gating.',
    icon: <Activity className="w-5 h-5 text-teal-400" />,
  },
  {
    title: 'Explainable AI Intelligence',
    desc: 'Auditable factor weights, evidence coverage scoring, missing-feature diagnostics, and scientific limitations.',
    icon: <BrainCircuit className="w-5 h-5 text-sky-400" />,
  },
  {
    title: 'Emergency Decision Support',
    desc: 'Role-protected operational views combining persisted alerts, incident timelines, and recommendations.',
    icon: <Siren className="w-5 h-5 text-orange-400" />,
  },
  {
    title: 'Geospatial Intelligence',
    desc: 'Interactive Leaflet & OpenStreetMap workspace driven by real database-backed assessments and incidents.',
    icon: <Globe2 className="w-5 h-5 text-cyan-400" />,
  },
  {
    title: 'Hospital & Route Discovery',
    desc: 'Overpass medical facility search and OSRM travel-time estimation with clear verification & routing disclaimers.',
    icon: <Building2 className="w-5 h-5 text-emerald-400" />,
  },
  {
    title: 'Citizen Incident Reporting',
    desc: 'Verified-email public reporting portal with full officer review, status transitions, and response logs.',
    icon: <Users className="w-5 h-5 text-amber-400" />,
  },
  {
    title: 'Role-Enforced Alert Management',
    desc: 'MongoDB-persisted alerts with operator acknowledgement, resolution tracking, and audit logging.',
    icon: <AlertTriangle className="w-5 h-5 text-red-400" />,
  },
];

export const LandingPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { backendHealth, modelStatuses, isAuthenticated } = useAppData();
  const [activeStage, setActiveStage] = useState(0);
  const [contactSent, setContactSent] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] bg-grid-light dark:bg-grid-dark bg-[length:40px_40px]">
      <header className="sticky top-0 z-40 border-b hairline-border bg-white/80 dark:bg-[#050A14]/85 backdrop-blur-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-500 flex items-center justify-center text-slate-950 shadow-cyan-glow">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-base tracking-tight leading-none">
                AegisGrid AI
              </div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-600 dark:text-cyan-400 mt-0.5">
                Disaster Intelligence
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-cyan-500 transition-colors">Home</a>
            <a href="#platform" className="hover:text-cyan-500 transition-colors">Platform</a>
            <a href="#features" className="hover:text-cyan-500 transition-colors">Features</a>
            <a href="#intelligence" className="hover:text-cyan-500 transition-colors">Intelligence</a>
            <a href="#about" className="hover:text-cyan-500 transition-colors">About</a>
            <a href="#contact" className="hover:text-cyan-500 transition-colors">Contact</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border hairline-border text-slate-600 dark:text-slate-300 hover:border-cyan-500/40 transition-colors"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link
              to="/login"
              className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-sm font-semibold border hairline-border hover:border-cyan-500/40 transition-colors"
            >
              {isAuthenticated ? 'Command Centre' : 'Login'}
            </Link>
            <Link
              to={isAuthenticated ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 hover:opacity-95 shadow-cyan-glow transition-all"
            >
              {isAuthenticated ? 'Open Workspace' : 'Get Started'} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <section id="home" className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-xs font-mono text-cyan-600 dark:text-cyan-300">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>Database-Backed Multi-Hazard Decision Support</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight leading-[1.08] text-slate-900 dark:text-white">
              Predict Risks.{' '}
              <span className="bg-gradient-to-r from-cyan-400 via-teal-400 to-sky-400 bg-clip-text text-transparent">
                Understand Threats.
              </span>{' '}
              Protect Communities.
            </h1>

            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              An AI-driven disaster intelligence and decision-support platform designed to monitor
              environmental conditions, assess multi-hazard risks, and support faster, more
              informed emergency response.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to={isAuthenticated ? '/dashboard' : '/login'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 shadow-cyan-glow hover:brightness-105 transition-all"
              >
                {isAuthenticated ? 'Explore Command Centre' : 'Sign In to Platform'} <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm border hairline-border surface-panel hover:border-cyan-500/50 transition-all"
              >
                Learn More
              </a>
            </div>
          </motion.div>

          {/* Live System Readiness Card (zero fake risk numbers) */}
          <motion.div
            id="platform"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b hairline-border">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-cyan-500" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Live Backend & Readiness Telemetry
                  </span>
                </div>
                <ProvenanceBadge
                  provenance={backendHealth.api_online ? 'LIVE DATA' : 'SOURCE UNAVAILABLE'}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/75 border hairline-border space-y-1">
                  <div className="text-[10px] font-mono text-slate-400">FASTAPI GATEWAY</div>
                  <div className="font-semibold">
                    {backendHealth.api_online ? 'Online' : 'Offline'}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {backendHealth.latency_ms != null ? `${backendHealth.latency_ms} ms` : 'Start uvicorn server'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/75 border hairline-border space-y-1">
                  <div className="text-[10px] font-mono text-slate-400">MONGODB PERSISTENCE</div>
                  <div className="font-semibold">
                    {backendHealth.database_connected ? 'Connected' : 'Unavailable'}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {backendHealth.database_connected ? '13 indexed collections' : 'Configure MONGODB_URL'}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Hazard ML Artifact Registry Status
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {HAZARDS.map((h) => {
                    const st = modelStatuses.find((m) => m.hazard_type === h.id);
                    return (
                      <div
                        key={h.id}
                        className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/75 border hairline-border text-xs"
                      >
                        <div className="font-semibold">{h.name}</div>
                        <div className="text-[10px] font-mono text-amber-500 uppercase mt-0.5">
                          {st ? st.status : 'Artifact-Gated'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl p-3 bg-cyan-500/8 border border-cyan-500/25 text-xs text-slate-600 dark:text-slate-300">
                Sign in with a verified account to view live MongoDB observations, assessments, incidents, and alerts. No synthetic records are displayed on public previews.
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <section id="intelligence" className="py-16 border-t hairline-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              Multi-Hazard Coverage
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              Six Integrated Disaster Intelligence Domains
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {HAZARDS.map((h) => (
              <div
                key={h.id}
                className="surface-panel rounded-2xl p-5 border hairline-border hover:border-cyan-500/40 transition-all space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${h.badgeClass}`}>
                    <HazardIcon hazard={h.id} className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-mono uppercase text-slate-400">{h.id} module</span>
                </div>
                <div>
                  <h3 className="font-display font-bold text-lg">{h.name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {h.shortDesc}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {h.indicators.map((ind) => (
                    <span
                      key={ind}
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-slate-100 dark:bg-slate-900 border hairline-border text-slate-600 dark:text-slate-300"
                    >
                      {ind}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="py-16 border-t hairline-border bg-slate-50/50 dark:bg-[#070E1D]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <span className="text-xs font-mono uppercase tracking-widest text-teal-500">
              Platform Capabilities
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              Engineered for Situational Clarity & Scientific Integrity
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="surface-panel rounded-2xl p-5 border hairline-border space-y-3 hover:border-cyan-500/40 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-900 border hairline-border flex items-center justify-center">
                  {f.icon}
                </div>
                <h3 className="font-display font-bold text-sm">{f.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-16 border-t hairline-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              End-to-End Intelligence Pipeline
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              How AegisGrid Processes Telemetry Into Decisions
            </h2>
          </div>

          <div className="grid lg:grid-cols-5 gap-3">
            {PIPELINE_STAGES.map((stage, idx) => {
              const isSelected = activeStage === idx;
              return (
                <button
                  type="button"
                  key={stage.step}
                  onClick={() => setActiveStage(idx)}
                  className={`text-left rounded-2xl p-4 border transition-all flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'surface-panel border-cyan-500/60 shadow-cyan-glow'
                      : 'surface-panel hairline-border hover:border-cyan-500/30 opacity-85 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-cyan-500">STAGE {stage.step}</span>
                    <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-500">{stage.icon}</div>
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-sm">{stage.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {stage.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="surface-panel rounded-2xl p-5 border border-cyan-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-mono uppercase text-cyan-500">
                Selected Stage {PIPELINE_STAGES[activeStage].step} Specification
              </div>
              <div className="text-sm font-semibold">{PIPELINE_STAGES[activeStage].title}</div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {PIPELINE_STAGES[activeStage].detail}
              </p>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 border border-cyan-500/30 shrink-0"
            >
              Sign In to Inspect <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <section id="about" className="py-16 border-t hairline-border bg-slate-50/50 dark:bg-[#070E1D]/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-8">
          <div className="surface-panel rounded-2xl p-6 border hairline-border space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase text-teal-500">
              <Sparkles className="w-4 h-4" /> Why This Platform Matters
            </div>
            <h3 className="font-display text-2xl font-bold">
              Transparent Decision Support Without Black-Box Overclaims
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              AegisGrid enforces strict separation between stored observations, rule-based baselines,
              untrained ML artifact contracts, and external API providers—essential for public safety
              trust and rigorous IEEE evaluation.
            </p>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Zero fabricated data: empty databases render honest empty states.
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Server-enforced RBAC across Administrator, Response Officer, Environmental Officer, and Citizen roles.
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                Modular integration adapters prepared for external API and AI/ML teams.
              </li>
            </ul>
          </div>

          <div className="surface-panel rounded-2xl p-6 border hairline-border space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase text-cyan-500">
              <Cpu className="w-4 h-4" /> Research & Technical Architecture
            </div>
            <h3 className="font-display text-2xl font-bold">
              FastAPI + MongoDB + React Full-Stack Platform
            </h3>
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                <div className="font-semibold flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-cyan-500" /> External API Adapters
                </div>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                  Open-Meteo, Overpass, OSRM, and key-gated NASA FIRMS interfaces.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                <div className="font-semibold flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-teal-500" /> ML Readiness Gate
                </div>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                  Artifact-gated ML contract reporting Untrained until validated models arrive.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                <div className="font-semibold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-500" /> Auth, Email & Audit
                </div>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                  Argon2id hashing, email verification, refresh rotation, and MongoDB audit logs.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border hairline-border">
                <div className="font-semibold flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 text-emerald-500" /> Geospatial Core
                </div>
                <p className="text-slate-500 dark:text-slate-400 mt-1">
                  Leaflet cartography synchronized with persisted assessments and incidents.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="contact" className="py-16 border-t hairline-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-3">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
              Research & Institutional Collaboration
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold">
              Connect With the Research & Engineering Team
            </h2>
            <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 pt-2">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-cyan-500" /> Bengaluru Research Node
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-cyan-500" /> research@aegisgrid.example.org
              </span>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setContactSent(true);
            }}
            className="lg:col-span-6 surface-panel rounded-2xl p-6 border hairline-border space-y-3"
          >
            {contactSent ? (
              <div className="py-6 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <div className="font-semibold text-sm">Inquiry Captured Locally</div>
                <p className="text-xs text-slate-400">
                  Public contact form requires SMTP/helpdesk endpoint configuration for automated email dispatch.
                </p>
              </div>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    placeholder="Full Name / Organization"
                    className="px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900/80 border hairline-border focus:outline-none focus:border-cyan-500"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Institutional Email"
                    className="px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900/80 border hairline-border focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe your disaster intelligence inquiry..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900/80 border hairline-border focus:outline-none focus:border-cyan-500"
                />
                <div className="flex items-center justify-between gap-3">
                  <ProvenanceBadge provenance="PLANNED INTEGRATION" />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
                  >
                    Send Inquiry
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </section>

      <footer className="border-t hairline-border py-8 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-cyan-500" />
            <span>AegisGrid AI — Research Decision-Support Prototype. Not a certified life-safety dispatch service.</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/register" className="hover:text-cyan-500">Register</Link>
            <Link to="/verify-email" className="hover:text-cyan-500">Verify Email</Link>
            <Link to="/login" className="hover:text-cyan-500">Sign In</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
