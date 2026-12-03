import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingState: React.FC = () => {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/90 px-4 py-3.5 text-sm text-[#0F172A] dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-100">
        <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#2563EB] dark:text-blue-400" />
        <div>
          <p className="font-semibold">Analyzing truck corridors and hourly weather forecasts...</p>
          <p className="text-xs text-[#64748B] dark:text-blue-300/80">
            Generating HGV route geometry, sampling checkpoints, interpolating ETAs, and checking load-weight wind rules.
          </p>
        </div>
      </div>

      {/* KPI skeleton row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0F172A]"
          >
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-3 h-6 w-24 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        ))}
      </div>

      {/* Map + side stack skeleton */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="h-[460px] animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A] xl:col-span-8" />
        <div className="space-y-4 xl:col-span-4">
          <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]" />
          <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]" />
        </div>
      </div>
    </div>
  );
};
