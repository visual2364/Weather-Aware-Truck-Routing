import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CloudSun,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  Route,
  ShieldCheck,
  Sun,
  Truck,
  Wind,
} from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { extractApiError } from '../services/api';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const redirectTarget = searchParams.get('redirect') || '/';
  const safeRedirect =
    redirectTarget.startsWith('/') && !redirectTarget.startsWith('//') ? redirectTarget : '/';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      await login(trimmedEmail, password);
      navigate(safeRedirect, { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F5F9] text-[#0F172A] dark:bg-[#0B1120] dark:text-slate-100 lg:flex-row">
      {/* Left Brand & Value Proposition Panel */}
      <div className="relative flex flex-col justify-between bg-[#0F172A] p-8 text-white lg:w-[46%] lg:p-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm ring-1 ring-blue-400/30">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold tracking-tight">WeatherRoute</span>
                <CloudSun className="h-4 w-4 text-[#0D9488]" />
              </div>
              <p className="text-xs text-slate-400">Freight Weather &amp; Route Intelligence</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="my-10 space-y-6 lg:my-0">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Commercial Fleet Safety Platform
          </div>
          <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            Dispatch safer corridors with arrival-time weather intelligence.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-300">
            Sign in to save high-risk corridor evaluations, audit historical weather decisions,
            and persist truck load-weight preferences across dispatches.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-1">
            <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
              <Wind className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
              <div>
                <div className="text-xs font-semibold">Load-Weight Crosswind Guard</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Automatic risk escalation for heavy payloads above 30,000 and 40,000 lbs.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
              <Route className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
              <div>
                <div className="text-xs font-semibold">Saved Corridors &amp; Audit History</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Review historical forecasts and reanalyze routes with live Open-Meteo data.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="hidden text-xs text-slate-500 lg:block">
          OpenRouteService HGV Routing · Open-Meteo Hourly Forecasts
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">
              Sign in to your account
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
              Access your saved routes, dispatch history, and truck profile settings.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dispatcher@company.com"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-10 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing In...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
            <Link
              to="/"
              className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              Continue as Guest
            </Link>

            <p className="text-center text-xs text-[#64748B] dark:text-slate-400">
              New to WeatherRoute?{' '}
              <Link
                to="/signup"
                className="font-semibold text-[#2563EB] hover:underline dark:text-blue-400"
              >
                Create an Account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
