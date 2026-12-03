import React from 'react';
import { AlertOctagon, Award, ShieldCheck } from 'lucide-react';
import { RecommendationSummary } from '../types/routing';

interface RecommendationBannerProps {
  recommendation: RecommendationSummary;
}

export const RecommendationBanner: React.FC<RecommendationBannerProps> = ({
  recommendation,
}) => {
  const isSafe = recommendation.has_safe_route;

  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm sm:p-5 ${
        isSafe
          ? 'border-[#0D9488]/40 bg-white dark:border-teal-700/60 dark:bg-[#0F172A]'
          : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
            isSafe ? 'bg-[#0D9488]' : 'bg-rose-800'
          }`}
        >
          {isSafe ? <ShieldCheck className="h-5 w-5" /> : <AlertOctagon className="h-5 w-5" />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] font-bold uppercase tracking-wider ${
                isSafe
                  ? 'text-[#0D9488] dark:text-teal-400'
                  : 'text-rose-800 dark:text-rose-300'
              }`}
            >
              {isSafe ? 'Recommended Decision' : 'Critical Safety Warning'}
            </span>
          </div>
          <h2 className="mt-0.5 text-base font-bold text-[#0F172A] dark:text-white">
            {recommendation.headline}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
            {recommendation.explanation}
          </p>
        </div>
      </div>

      <div className="mt-3.5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-3 dark:border-slate-800 dark:bg-slate-900/70">
        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#0F172A] dark:text-slate-200">
          <Award className="h-3.5 w-3.5 text-[#2563EB]" />
          Lexicographical Priority Order
        </div>
        <div className="flex flex-wrap gap-1.5">
          {recommendation.criteria.map((c, idx) => (
            <span
              key={idx}
              className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-[#64748B] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {c}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
