import React from 'react';
import { Activity, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { HealthStatus } from '../types/routing';

interface SystemStatusViewProps {
  health: HealthStatus | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

export const SystemStatusView: React.FC<SystemStatusViewProps> = ({
  health,
  loading,
  error,
  onRefresh,
}) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
              API &amp; System Health Status
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Live configuration checks from Django REST endpoint <code>/api/health/</code>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      {health && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                OpenRouteService &amp; Pelias Geocoding
              </h3>
              {health.apis.openrouteservice.configured ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Configured
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  <XCircle className="h-3.5 w-3.5" />
                  Missing API Key
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
              {health.apis.openrouteservice.message}
            </p>
            <div className="mt-3 space-y-1 font-mono text-[11px] text-[#64748B] dark:text-slate-400">
              <div>Routing: {health.apis.openrouteservice.base_url}</div>
              {health.apis.openrouteservice.geocode_base_url && (
                <div>Geocode: {health.apis.openrouteservice.geocode_base_url}</div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                Open-Meteo Hourly Forecast API
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Ready
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
              {health.apis.open_meteo.message}
            </p>
            <p className="mt-3 font-mono text-[11px] text-[#64748B] dark:text-slate-400">
              Endpoint: {health.apis.open_meteo.base_url}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
