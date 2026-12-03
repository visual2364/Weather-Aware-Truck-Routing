import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Save,
  User,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { changePassword, extractApiError } from '../services/api';
import { formatTimestamp } from '../utils/risk';

export const ProfilePage: React.FC = () => {
  const { user, saveUserPreferences, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [preferredWeight, setPreferredWeight] = useState(
    String(user?.preferred_load_weight ?? 35000)
  );
  const [preferredInterval, setPreferredInterval] = useState<10 | 25 | 50>(
    user?.preferred_checkpoint_interval ?? 25
  );
  const [themePref, setThemePref] = useState<'light' | 'dark'>(
    user?.theme_preference ?? 'light'
  );

  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPreferredWeight(String(user.preferred_load_weight));
      setPreferredInterval(user.preferred_checkpoint_interval);
      setThemePref(user.theme_preference);
    }
  }, [user]);

  if (!user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (fullName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    const weightVal = Number(preferredWeight);
    if (!Number.isFinite(weightVal) || weightVal <= 0 || weightVal > 200000) {
      setProfileError('Preferred truck load weight must be between 1 and 200,000 lbs.');
      return;
    }

    setProfileSaving(true);
    try {
      await saveUserPreferences({
        full_name: fullName.trim(),
        preferred_load_weight: weightVal,
        preferred_checkpoint_interval: preferredInterval,
        theme_preference: themePref,
      });
      setProfileSuccess('Profile and route planner preferences saved.');
    } catch (err) {
      setProfileError(extractApiError(err).message);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (!currentPassword) {
      setPwError('Current password is required.');
      return;
    }
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwError('New password and confirmation do not match.');
      return;
    }

    setPwSaving(true);
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_new_password: confirmNewPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPwSuccess('Your password has been updated securely.');
    } catch (err) {
      setPwError(extractApiError(err).message);
    } finally {
      setPwSaving(false);
    }
  };

  const handleLogout = async () => {
    navigate('/', { replace: true });
    await logout();
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#2563EB] font-mono text-xl font-bold text-white shadow-sm">
            {user.initials}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-bold text-[#0F172A] dark:text-white">
              {user.full_name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#2563EB]" />
                {user.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#0D9488]" />
                Member since {formatTimestamp(user.date_joined)}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Edit Profile & Route Preferences */}
        <form
          noValidate
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-7"
        >
          <div className="mb-5 flex items-center gap-2 border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <User className="h-4 w-4 text-[#2563EB]" />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              Profile &amp; Dispatch Defaults
            </h3>
          </div>

          {profileError && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {profileError}
            </div>
          )}

          {profileSuccess && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-[#0D9488] dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {profileSuccess}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="profile-name"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                value={user.email}
                disabled
                className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-[#64748B] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-weight"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
                >
                  Preferred Load Weight (lbs)
                </label>
                <input
                  id="profile-weight"
                  type="number"
                  min={1}
                  max={200000}
                  step={500}
                  value={preferredWeight}
                  onChange={(e) => setPreferredWeight(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200">
                  Preferred Interval
                </span>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-300 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
                  {([10, 25, 50] as const).map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setPreferredInterval(val)}
                      className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                        preferredInterval === val
                          ? 'bg-[#2563EB] text-white'
                          : 'text-[#64748B] hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {val} mi
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200">
                Theme Preference
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setThemePref(t)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize transition-colors ${
                      themePref === t
                        ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 bg-slate-50 text-[#64748B] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {t} Mode
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="submit"
              disabled={profileSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
            >
              {profileSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Profile Changes
            </button>
          </div>
        </form>

        {/* Change Password */}
        <form
          noValidate
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-5"
        >
          <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#0D9488]" />
              <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                Change Password
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((p) => !p)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] hover:text-[#0F172A] dark:text-slate-400 dark:hover:text-white"
            >
              {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPasswords ? 'Hide' : 'Show'}
            </button>
          </div>

          {pwError && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              {pwError}
            </div>
          )}

          {pwSuccess && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-[#0D9488] dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {pwSuccess}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="current-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                Current Password
              </label>
              <input
                id="current-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                New Password
              </label>
              <input
                id="new-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="submit"
              disabled={pwSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0D9488] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-60"
            >
              {pwSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Update Password
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
