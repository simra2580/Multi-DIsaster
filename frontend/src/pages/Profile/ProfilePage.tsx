import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, KeyRound, Mail, MapPin, Shield, User } from 'lucide-react';
import { useAppData } from '@/context/AppDataContext';
import { useToast } from '@/context/ToastContext';
import { authService } from '@/services/auth/authService';
import { ROLE_META } from '@/constants/hazards';
import { ProvenanceBadge } from '@/components/common/ProvenanceBadge';

export const ProfilePage: React.FC = () => {
  const { user, updateProfile } = useAppData();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone_number || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [designation, setDesignation] = useState(user?.designation || '');
  const [region, setRegion] = useState(user?.region || 'Bengaluru');
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  if (!user) return null;

  const roleInfo = ROLE_META[user.role];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        full_name: fullName,
        phone_number: phone,
        organization,
        designation,
        region,
      });
    } catch (err) {
      pushToast({
        title: 'Profile Update Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Unable to save profile.',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPw(true);
    try {
      const res = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      pushToast({ title: 'Password Updated', description: res.message, variant: 'success' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      pushToast({
        title: 'Password Change Failed',
        description:
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message: unknown }).message)
            : 'Check your current password and strength requirements.',
        variant: 'error',
      });
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-cyan-500">
            Authenticated Account
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">User Profile</h1>
        </div>
        <ProvenanceBadge provenance="STORED DATA" />
      </div>

      <div className="surface-panel rounded-2xl p-6 border hairline-border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-teal-500 text-slate-950 flex items-center justify-center shrink-0">
            <User className="w-8 h-8" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold">{user.full_name}</h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3 mt-1">
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> {user.email}
              </span>
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" /> {user.organization || 'No organization'}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> {user.region || 'Bengaluru'}
              </span>
            </div>
          </div>
        </div>

        <Link
          to="/settings"
          className="px-4 py-2 rounded-xl text-xs font-semibold border hairline-border hover:border-cyan-500/40"
        >
          Theme & Preferences
        </Link>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <form
          onSubmit={handleSaveProfile}
          className="surface-panel rounded-2xl p-5 border hairline-border space-y-3"
        >
          <div className="font-display font-bold text-base">Edit Persisted Profile</div>
          <div>
            <label className="block text-xs font-semibold mb-1">Full Name</label>
            <input
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Phone Number</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold mb-1">Organization</label>
              <input
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Designation</label>
              <input
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Region</label>
            <input
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-xs disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>

        <div className="space-y-5">
          <div className="surface-panel rounded-2xl p-5 border hairline-border space-y-2.5">
            <div className="flex items-center gap-2 font-display font-bold text-base">
              <Shield className="w-4 h-4 text-cyan-500" />
              Assigned Role Permissions
            </div>
            <div className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
              {roleInfo.label}
            </div>
            <ul className="space-y-1.5 text-xs pt-1">
              {roleInfo.capabilities.map((cap) => (
                <li key={cap} className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <form
            onSubmit={handleChangePassword}
            className="surface-panel rounded-2xl p-5 border hairline-border space-y-3"
          >
            <div className="flex items-center gap-2 font-display font-bold text-base">
              <KeyRound className="w-4 h-4 text-amber-500" />
              Change Password
            </div>
            <input
              required
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current Password"
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
            />
            <input
              required
              minLength={10}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 10 chars, upper/lower/digit/symbol)"
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
            />
            <input
              required
              minLength={10}
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm New Password"
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-900 border hairline-border"
            />
            <button
              type="submit"
              disabled={changingPw}
              className="w-full py-2 rounded-xl border hairline-border text-xs font-semibold hover:border-cyan-500/40"
            >
              {changingPw ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
