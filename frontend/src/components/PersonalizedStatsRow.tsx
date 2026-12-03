import React from 'react';
import { Activity, AlertOctagon, Bookmark, History, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardStats } from '../types/routing';
import { RiskBadge } from './RiskBadge';

interface PersonalizedStatsRowProps {
  stats: DashboardStats | null;
  loading: boolean;
  fullName: string;
}

export const PersonalizedStatsRow: React.FC<PersonalizedStatsRowProps> = ({
  stats,
  loading,
  fullName,
}) => {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A]"
          />
        ))}
      </div>
    );
  }

  if (!stats) return null;

  return (
    <section
      aria-label="Account Dispatch Overview"
      className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:p-5"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#0D9488] dark:text-teal-400">
            Dispatcher Overview
          </span>
          <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
            Welcome back, {fullName}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/saved-routes"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Bookmark className="h-3.5 w-3.5 text-[#2563EB]" />
            Saved Routes
          </Link>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <History className="h-3.5 w-3.5 text-[#0D9488]" />
            Full History
          </Link>
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
            <span>Total Analyses</span>
            <Activity className="h-3.5 w-3.5 text-[#2563EB]" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-[#0F172A] dark:text-white">
            {stats.total_analyses}
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
            <span>Saved Routes</span>
            <Bookmark className="h-3.5 w-3.5 text-[#0D9488]" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-[#0F172A] dark:text-white">
            {stats.total_saved_routes}
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
            <span>Live API Analyses</span>
            <Radio className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-[#0F172A] dark:text-white">
            {stats.live_analyses_count}
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
            <span>No-Safe-Route Alerts</span>
            <AlertOctagon className="h-3.5 w-3.5 text-rose-600" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-[#0F172A] dark:text-white">
            {stats.no_safe_route_count}
          </div>
        </div>
      </div>

      {stats.recent_corridors.length > 0 ? (
        <div className="mt-3.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
            Recently Analyzed Corridors
          </p>
          <div className="flex flex-wrap gap-2">
            {stats.recent_corridors.map((c) => (
              <Link
                key={c.id}
                to={`/history/${c.id}`}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs transition-colors hover:border-[#2563EB] hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500"
              >
                <span className="max-w-[200px] truncate font-medium text-[#0F172A] dark:text-slate-100">
                  {c.origin_label.split(',')[0]} → {c.destination_label.split(',')[0]}
                </span>
                <RiskBadge risk={c.highest_weather_risk} />
                {c.is_demo_mode && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Demo
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-[#64748B] dark:border-slate-800 dark:text-slate-400">
          No completed analyses yet. Run your first route analysis below to populate your personal
          dispatch history and saved corridors.
        </p>
      )}
    </section>
  );
};
