import React from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Route,
  ShieldAlert,
} from 'lucide-react';
import { RouteOption } from '../types/routing';
import { formatDuration, ROUTE_STYLES } from '../utils/risk';
import { RiskBadge } from './RiskBadge';

interface RouteComparisonCardProps {
  route: RouteOption;
  routeIndex: number;
  selected: boolean;
  onSelect: () => void;
}

export const RouteComparisonCard: React.FC<RouteComparisonCardProps> = ({
  route,
  routeIndex,
  selected,
  onSelect,
}) => {
  const { summary } = route;
  const style = ROUTE_STYLES[routeIndex % ROUTE_STYLES.length];
  const indicatorColor = route.is_recommended ? '#0D9488' : style.color;

  const cardBorder = route.is_recommended
    ? 'border-[#0D9488] ring-2 ring-[#0D9488]/20 dark:border-teal-500'
    : !route.is_safe
      ? 'border-rose-300 hover:border-rose-400 dark:border-rose-900/70'
      : selected
        ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20 dark:border-blue-500'
        : 'border-slate-200/90 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition-all dark:bg-[#0F172A] ${cardBorder}`}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-white dark:ring-slate-900"
              style={{ backgroundColor: indicatorColor }}
            />
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
                  {route.name}
                </h3>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#64748B] dark:bg-slate-800 dark:text-slate-300">
                  #{route.rank}
                </span>
              </div>
            </div>
          </div>

          {route.is_recommended ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Recommended
            </span>
          ) : !route.is_safe ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-700 bg-rose-900 px-2.5 py-1 text-[11px] font-bold text-white">
              <AlertOctagon className="h-3.5 w-3.5" />
              UNSAFE · NO TRAVEL
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#64748B] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Alternative
            </span>
          )}
        </div>

        {/* Unsafe explicit alert banner */}
        {!route.is_safe && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-900 dark:border-rose-800/70 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertOctagon className="h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400" />
            <span>Unsafe Corridor: {summary.no_travel_checkpoints} No-Travel checkpoint(s)</span>
          </div>
        )}

        {/* Distance & Duration */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
              <Route className="h-3.5 w-3.5 text-[#2563EB]" />
              Distance
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] dark:text-white">
              {summary.total_distance_miles.toFixed(1)} mi
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#64748B] dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-[#0D9488]" />
              Est. Travel Time
            </div>
            <div className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] dark:text-white">
              {formatDuration(summary.duration_seconds)}
            </div>
          </div>
        </div>

        {/* Risk Breakdown */}
        <div className="mt-3.5 space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#64748B] dark:text-slate-400">Highest Weather Risk</span>
            <RiskBadge risk={summary.highest_observed_risk} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#64748B] dark:text-slate-400">Severe-Risk Miles</span>
            <span className="font-mono font-semibold text-red-600 dark:text-red-400">
              {summary.severe_risk_miles.toFixed(1)} mi
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#64748B] dark:text-slate-400">High-Risk Miles</span>
            <span className="font-mono font-semibold text-orange-600 dark:text-orange-400">
              {summary.high_risk_miles.toFixed(1)} mi
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#64748B] dark:text-slate-400">No-Travel Miles</span>
            <span className="font-mono font-semibold text-rose-800 dark:text-rose-300">
              {summary.no_travel_miles.toFixed(1)} mi
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#64748B] dark:text-slate-400">Average Risk Score</span>
            <span className="font-mono font-semibold text-[#0F172A] dark:text-white">
              {summary.average_risk_score !== null
                ? `${summary.average_risk_score.toFixed(2)} / 5`
                : 'N/A'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-[#64748B] dark:text-slate-400">
              <MapPin className="h-3 w-3" />
              Checkpoints &amp; Coverage
            </span>
            <span className="font-mono font-semibold text-[#0F172A] dark:text-slate-200">
              {summary.checkpoint_count} ({summary.weather_coverage_pct.toFixed(0)}%)
            </span>
          </div>
        </div>

        {summary.load_override_count > 0 && (
          <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>Load-weight rule escalated {summary.load_override_count} checkpoint(s)</span>
          </div>
        )}

        <p className="mt-3 text-[11px] leading-relaxed text-[#64748B] dark:text-slate-400">
          {route.recommendation_reason}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold dark:border-slate-800">
        <span
          className={
            selected
              ? 'text-[#0D9488] dark:text-teal-400'
              : 'text-[#2563EB] dark:text-blue-400'
          }
        >
          {selected ? 'Inspecting Route Details' : 'View Route Details'}
        </span>
        <ArrowRight
          className={`h-3.5 w-3.5 ${
            selected
              ? 'text-[#0D9488] dark:text-teal-400'
              : 'text-[#2563EB] dark:text-blue-400'
          }`}
        />
      </div>
    </div>
  );
};
