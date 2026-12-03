import React from 'react';
import {
  AlertOctagon,
  Award,
  Clock,
  Gauge,
  Route,
  SatelliteDish,
} from 'lucide-react';
import { RecommendationSummary, RouteOption } from '../types/routing';
import { formatDuration } from '../utils/risk';

interface KpiSummaryRowProps {
  routes: RouteOption[];
  recommendation: RecommendationSummary;
  selectedRoute: RouteOption;
}

export const KpiSummaryRow: React.FC<KpiSummaryRowProps> = ({
  routes,
  recommendation,
  selectedRoute,
}) => {
  const recommendedRoute = recommendation.recommended_route_id
    ? routes.find((r) => r.id === recommendation.recommended_route_id)
    : null;

  // Anchor KPI cards on the recommended route if safe, otherwise the currently inspected route
  const focusRoute = recommendedRoute || selectedRoute;
  const s = focusRoute.summary;
  const isSafe = recommendation.has_safe_route;

  const cards = [
    {
      label: 'Recommended Route',
      value: isSafe && recommendedRoute ? recommendedRoute.name : 'No Safe Route',
      sub: isSafe ? `Rank #1 · Safe corridor` : 'All routes hit No-Travel',
      icon: <Award className="h-4 w-4" />,
      accent: isSafe
        ? 'text-[#0D9488] bg-teal-50 border-teal-200 dark:bg-teal-950/50 dark:border-teal-800/70 dark:text-teal-300'
        : 'text-rose-700 bg-rose-50 border-rose-200 dark:bg-rose-950/50 dark:border-rose-800/70 dark:text-rose-300',
    },
    {
      label: 'Est. Travel Time',
      value: formatDuration(focusRoute.summary.duration_seconds),
      sub: `${focusRoute.name} duration`,
      icon: <Clock className="h-4 w-4" />,
      accent:
        'text-[#2563EB] bg-blue-50 border-blue-200 dark:bg-blue-950/50 dark:border-blue-800/70 dark:text-blue-300',
    },
    {
      label: 'Total Route Distance',
      value: `${s.total_distance_miles.toFixed(1)} mi`,
      sub: `${s.checkpoint_count} sampled checkpoints`,
      icon: <Route className="h-4 w-4" />,
      accent:
        'text-slate-700 bg-slate-100 border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200',
    },
    {
      label: 'Average Weather Risk',
      value: s.average_risk_score !== null ? `${s.average_risk_score.toFixed(2)} / 5` : 'Unavailable',
      sub: `Peak: ${s.highest_observed_risk}`,
      icon: <Gauge className="h-4 w-4" />,
      accent:
        s.highest_observed_risk === 'Severe' || s.highest_observed_risk === 'No Travel'
          ? 'text-red-600 bg-red-50 border-red-200 dark:bg-red-950/50 dark:border-red-800/70 dark:text-red-300'
          : 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/50 dark:border-amber-800/70 dark:text-amber-300',
    },
    {
      label: 'No-Travel Miles',
      value: `${s.no_travel_miles.toFixed(1)} mi`,
      sub:
        s.no_travel_checkpoints > 0
          ? `${s.no_travel_checkpoints} blocked checkpoint(s)`
          : '0 blocked checkpoints',
      icon: <AlertOctagon className="h-4 w-4" />,
      accent:
        s.no_travel_miles > 0
          ? 'text-rose-800 bg-rose-50 border-rose-200 dark:bg-rose-950/60 dark:border-rose-800 dark:text-rose-300'
          : 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-800/70 dark:text-emerald-300',
    },
    {
      label: 'Weather Coverage',
      value: `${s.weather_coverage_pct.toFixed(0)}%`,
      sub: `${s.available_weather_checkpoints}/${s.checkpoint_count} checkpoints`,
      icon: <SatelliteDish className="h-4 w-4" />,
      accent:
        s.weather_coverage_pct === 100
          ? 'text-[#0D9488] bg-teal-50 border-teal-200 dark:bg-teal-950/50 dark:border-teal-800/70 dark:text-teal-300'
          : 'text-amber-700 bg-amber-50 border-amber-200 dark:bg-amber-950/50 dark:border-amber-800/70 dark:text-amber-300',
    },
  ];

  return (
    <section
      aria-label="Route Analysis KPI Summary"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-sm transition-colors dark:border-slate-800 dark:bg-[#0F172A]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
              {card.label}
            </span>
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${card.accent}`}
            >
              {card.icon}
            </span>
          </div>
          <div className="mt-2 truncate font-mono text-lg font-bold tracking-tight text-[#0F172A] dark:text-white">
            {card.value}
          </div>
          <div className="mt-0.5 truncate text-[11px] text-[#64748B] dark:text-slate-400">
            {card.sub}
          </div>
        </div>
      ))}
    </section>
  );
};
