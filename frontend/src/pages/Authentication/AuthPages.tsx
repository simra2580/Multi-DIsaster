import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Shield,
  User,
  UserCheck,
} from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { authService, type RegisterResponse } from '@/services/auth/authService';
import { ROLE_META } from '@/constants/hazards';
import { DisclaimerBanner } from '@/components/common/DisclaimerBanner';
import type { UserRole } from '@/types';

const AuthShell: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[var(--bg-canvas)] bg-grid-light dark:bg-grid-dark bg-[length:36px_36px]">
    <div className="w-full max-w-5xl grid lg:grid-cols-12 rounded-3xl overflow-hidden surface-panel border hairline-border shadow-2xl">
      <div className="lg:col-span-5 bg-gradient-to-br from-[#071124] via-[#0B1B36] to-[#082235] text-white p-7 flex flex-col justify-between gap-6">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-xs text-cyan-300 hover:underline mb-6">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Landing
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-400 to-teal-400 flex items-center justify-center text-slate-950">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-bold text-lg">AegisGrid AI</div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-300">
                Disaster Intelligence Portal
              </div>
            </div>
          </div>
          <h2 className="font-display text-2xl font-bold mt-6 leading-snug">{title}</h2>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">{subtitle}</p>
        </div>

        <div className="space-y-2.5 text-xs text-slate-300 border-t border-white/10 pt-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
            Server-Enforced Access Roles
          </div>
          {(['admin', 'operator', 'environmental_officer', 'citizen'] as UserRole[]).map((r) => (
            <div key={r} className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
              <span>{ROLE_META[r].label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-7 p-6 sm:p-8 bg-white dark:bg-[#091224]">{children}</div>
    </div>
  </div>
);

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 2) return { score, label: 'Weak', color: 'bg-red-500' };
  if (score <= 4) return { score, label: 'Moderate', color: 'bg-amber-500' };
  return { score, label: 'Strong', color: 'bg-emerald-500' };
}

export const LoginPage: React.FC = () => {
  const { login, backendHealth } = useAppData();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await login({ email, password });
      navigate('/dashboard');
    } catch (err) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Sign-in failed.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Command Centre Sign In"
      subtitle="Authenticate with your verified account. All permissions, assessments, and records are strictly enforced by the FastAPI + MongoDB backend."
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-xl font-bold">Sign In</h1>
          <span
            className={`text-[10px] font-mono px-2.5 py-1 rounded-full border ${
              backendHealth.api_online && backendHealth.database_connected
                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                : 'bg-amber-500/10 text-amber-500 border-amber-500/30'
            }`}
          >
            {backendHealth.api_online && backendHealth.database_connected
              ? 'BACKEND + DB ONLINE'
              : backendHealth.status_label.toUpperCase()}
          </span>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 shrink-0" /> {errorMsg}
            </div>
            {errorMsg.toLowerCase().includes('verif') && (
              <Link to="/verify-email" className="inline-block text-cyan-500 font-semibold hover:underline">
                Verify email or resend verification token →
              </Link>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@organization.org"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold">Password</label>
              <Link to="/forgot-password" className="text-xs text-cyan-500 hover:underline">
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-semibold text-sm hover:brightness-105 disabled:opacity-60 transition-all"
          >
            {submitting ? 'Authenticating...' : 'Sign In to Platform'}
          </button>
        </form>

        <div className="pt-4 border-t hairline-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            New user?{' '}
            <Link to="/register" className="text-cyan-500 font-semibold hover:underline">
              Create an account
            </Link>
          </span>
          <Link to="/verify-email" className="text-cyan-500 hover:underline">
            Verify email / Resend token
          </Link>
        </div>
      </div>
    </AuthShell>
  );
};

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [organization, setOrganization] = useState('');
  const [designation, setDesignation] = useState('');
  const [role, setRole] = useState<'citizen' | 'operator' | 'environmental_officer'>('citizen');
  const [region, setRegion] = useState('Bengaluru');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password !== confirmPassword) {
      setErrorMsg('Password and confirm password do not match.');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('You must accept the platform terms and conditions.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.register({
        full_name: fullName,
        email,
        phone_number: phoneNumber,
        organization: organization || undefined,
        designation,
        password,
        confirm_password: confirmPassword,
        role,
        region,
        accepted_terms: acceptedTerms,
      });
      setResult(res);
    } catch (err) {
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: unknown }).message)
          : 'Registration failed.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Account Registration & Verification"
      subtitle="Register with validated institutional or public details. Email verification is required; officer roles also require administrator approval."
    >
      <div className="space-y-4">
        <h1 className="font-display text-xl font-bold">Create Account</h1>

        {result ? (
          <div className="rounded-2xl p-5 border border-emerald-500/30 bg-emerald-500/10 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-sm text-emerald-600 dark:text-emerald-300">
              <CheckCircle2 className="w-5 h-5" /> Account Registered ({result.user.status.replace('_', ' ')})
            </div>
            <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{result.message}</p>
            <div className="p-3 rounded-xl bg-white/70 dark:bg-slate-900/80 border hairline-border space-y-1">
              <div><strong>Email Delivery Status:</strong> {result.email_delivery_status}</div>
              {!result.smtp_configured && (
                <div className="text-amber-600 dark:text-amber-300">
                  SMTP is not configured on this server; no real email was sent.
                </div>
              )}
              {result.dev_verification_token && (
                <div className="pt-2 space-y-1.5">
                  <div className="font-mono text-[10px] uppercase text-cyan-500">
                    Development Testing Verification Link
                  </div>
                  <Link
                    to={`/verify-email?token=${encodeURIComponent(result.dev_verification_token)}`}
                    className="inline-block px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs"
                  >
                    Verify Email Now
                  </Link>
                </div>
              )}
            </div>
            <div className="pt-1 flex items-center gap-4">
              <Link to="/verify-email" className="text-cyan-500 font-semibold hover:underline">
                Open Email Verification
              </Link>
              <Link to="/login" className="text-slate-500 hover:underline">
                Go to Login
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            {errorMsg && (
              <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name *</label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Nair"
                    className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email Address *</label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@organization.org"
                    className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Phone Number *</label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+91-9876543210"
                    className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Designation *</label>
                <div className="relative">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    required
                    minLength={2}
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g., Hydrologist / Citizen"
                    className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Organization (Optional)</label>
                <div className="relative">
                  <Building2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    placeholder="SDMA / Research Lab"
                    className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Primary Region</label>
                <input
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Requested Account Role *</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as typeof role)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
              >
                <option value="citizen">Citizen / Public User (Active after email verification)</option>
                <option value="operator">Emergency Response Officer (Requires admin approval)</option>
                <option value="environmental_officer">Environmental Monitoring Officer (Requires admin approval)</option>
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Password *</label>
                <input
                  required
                  minLength={10}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 10 chars, upper, lower, digit, symbol"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                />
                {password && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${strength.color}`}
                        style={{ width: `${(strength.score / 5) * 100}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono">{strength.label}</span>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Confirm Password *</label>
                <input
                  required
                  minLength={10}
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 accent-cyan-500"
              />
              <span>
                I acknowledge that AegisGrid AI is a decision-support research platform and does not replace official emergency authority directives.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 text-slate-950 font-semibold text-sm disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : 'Register Account'}
            </button>

            <p className="text-xs text-center text-slate-500">
              Already have an account?{' '}
              <Link to="/login" className="text-cyan-500 font-semibold hover:underline">
                Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </AuthShell>
  );
};

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [resendEmail, setResendEmail] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const res = await authService.verifyEmail(token.trim());
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    setDevToken(null);
    const res = await authService.resendVerification(resendEmail.trim());
    setStatusMsg(res.message);
    if (res.dev_verification_token) setDevToken(res.dev_verification_token);
  };

  return (
    <AuthShell
      title="Email Verification"
      subtitle="Verify your email address with your single-use expiring token to activate your account."
    >
      <div className="space-y-5">
        <h1 className="font-display text-xl font-bold">Verify Your Email</h1>

        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-300 space-y-1.5">
            <div className="font-semibold">{statusMsg}</div>
            {devToken && (
              <button
                type="button"
                onClick={() => setToken(devToken)}
                className="text-cyan-500 underline font-mono"
              >
                Use development verification token
              </button>
            )}
            <div>
              <Link to="/login" className="text-cyan-500 font-semibold hover:underline">
                Proceed to Sign In →
              </Link>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-3">
          <label className="block text-xs font-semibold">Verification Token</label>
          <input
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste verification token"
            className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm"
          >
            {loading ? 'Verifying...' : 'Confirm Email Verification'}
          </button>
        </form>

        <form onSubmit={handleResend} className="pt-4 border-t hairline-border space-y-2.5">
          <div className="text-xs font-semibold">Need a fresh verification token?</div>
          <div className="flex gap-2">
            <input
              required
              type="email"
              value={resendEmail}
              onChange={(e) => setResendEmail(e.target.value)}
              placeholder="Registered email address"
              className="flex-1 px-3 py-2 rounded-xl text-xs bg-slate-100/80 dark:bg-slate-900 border hairline-border"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl border hairline-border text-xs font-semibold hover:border-cyan-500/50"
            >
              Resend
            </button>
          </div>
        </form>
      </div>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authService.forgotPassword(email.trim());
    setMessage(res.message);
    setSmtpConfigured(res.smtp_configured);
    setDevResetToken(res.dev_reset_token || null);
  };

  return (
    <AuthShell
      title="Password Recovery"
      subtitle="Generates a single-use, expiring password reset token. Real email delivery requires SMTP configuration."
    >
      <div className="space-y-4">
        <h1 className="font-display text-xl font-bold">Forgot Password</h1>
        <DisclaimerBanner
          variant="info"
          title="SMTP Transparency"
          description="If SMTP is not configured in backend/.env, no email is sent; in development mode, a single-use testing link is provided explicitly."
        />
        {message ? (
          <div className="rounded-xl p-5 bg-cyan-500/10 border border-cyan-500/30 space-y-2 text-xs">
            <div className="font-semibold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-cyan-500" /> {message}
            </div>
            {!smtpConfigured && (
              <p className="text-amber-600 dark:text-amber-300">
                SMTP unconfigured: no external email was sent.
              </p>
            )}
            {devResetToken && (
              <Link
                to={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
                className="inline-block mt-1 px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-semibold"
              >
                Open Dev Reset Password Form →
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter registered email address"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900 border hairline-border focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm"
            >
              Request Single-Use Reset Token
            </button>
          </form>
        )}
        <Link to="/login" className="block text-xs text-center text-slate-500 hover:text-cyan-500">
          Return to Sign In
        </Link>
      </div>
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await authService.resetPassword({
        token: token.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setDone(true);
    } catch (err) {
      setErrorMsg(err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : 'Reset failed.');
    }
  };

  return (
    <AuthShell
      title="Set New Credentials"
      subtitle="Resets your password using your single-use token and revokes active refresh sessions."
    >
      <div className="space-y-4">
        <h1 className="font-display text-xl font-bold">Reset Password</h1>
        {done ? (
          <div className="rounded-xl p-5 bg-emerald-500/10 border border-emerald-500/30 space-y-2 text-center">
            <UserCheck className="w-8 h-8 text-emerald-500 mx-auto" />
            <div className="text-sm font-semibold">Password Updated Successfully</div>
            <Link to="/login" className="inline-block text-xs text-cyan-500 font-semibold hover:underline">
              Sign In Now
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                {errorMsg}
              </div>
            )}
            <input
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Reset Token"
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono bg-slate-100/80 dark:bg-slate-900 border hairline-border"
            />
            <input
              required
              minLength={10}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 10 chars, upper/lower/digit/symbol)"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900 border hairline-border"
            />
            <input
              required
              minLength={10}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/80 dark:bg-slate-900 border hairline-border"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </AuthShell>
  );
};
