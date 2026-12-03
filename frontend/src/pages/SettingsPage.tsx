import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';

export const SettingsPage: React.FC = () => {
  const { user, saveUserPreferences } = useAuth();
  const [preferredWeight, setPreferredWeight] = useState(
    String(user?.preferred_load_weight ?? 35000)
  );
  const [preferredInterval, setPreferredInterval] = useState<10 | 25 | 50>(
    user?.preferred_checkpoint_interval ?? 25
  );
  const [themePref, setThemePref] = useState<'light' | 'dark'>(
    user?.theme_preference ?? 'light'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setPreferredWeight(String(user.preferred_load_weight));
      setPreferredInterval(user.preferred_checkpoint_interval);
      setThemePref(user.theme_preference);
    }
  }, [user]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const w = Number(preferredWeight);
    if (!Number.isFinite(w) || w <= 0 || w > 200000) {
      setError('Default truck load weight must be between 1 and 200,000 lbs.');
      return;
    }

    setSaving(true);
    try {
      await saveUserPreferences({
        preferred_load_weight: w,
        preferred_checkpoint_interval: preferredInterval,
        theme_preference: themePref,
      });
      setSuccess('Workspace settings saved and applied to your route planner.');
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
              Workspace &amp; Routing Preferences
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Defaults configured here prefill the Dispatch Route Planner across sessions.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-7"
        >
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
          {success && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-[#0D9488] dark:border-teal-800 dark:bg-teal-950/40 dark:text-teal-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {success}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="settings-weight"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                Default Truck Load Weight (lbs)
              </label>
              <input
                id="settings-weight"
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
                Default Checkpoint Sampling Interval
              </span>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-300 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
                {([10, 25, 50] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPreferredInterval(val)}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                      preferredInterval === val
                        ? 'bg-[#2563EB] text-white'
                        : 'text-[#64748B] hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {val} miles
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200">
                Preferred Interface Theme
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(['light', 'dark'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setThemePref(t)}
                    className={`rounded-xl border px-3 py-2.5 text-xs font-semibold capitalize ${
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
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Preferences
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
            <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
            Session &amp; Security Architecture
          </div>
          <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
            <li>• Short-lived JWT access tokens are kept strictly in application memory.</li>
            <li>• Refresh tokens rotate automatically via scoped HttpOnly cookies.</li>
            <li>• Signing out revokes and blacklists your active refresh token.</li>
          </ul>
          <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              Manage Profile &amp; Password →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
