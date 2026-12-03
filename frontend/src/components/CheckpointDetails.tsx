import React from 'react';
import {
  Clock,
  CloudRain,
  CloudSnow,
  MapPin,
  Scale,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import { Checkpoint } from '../types/routing';
import {
  formatTimestamp,
  formatWeight,
  getCheckpointWeatherForMode,
} from '../utils/risk';
import { RiskBadge } from './RiskBadge';

interface CheckpointDetailsProps {
  routeName: string;
  checkpoint: Checkpoint | null;
  loadWeightLbs: number;
  explorationHourOffset: number | null;
}

export const CheckpointDetails: React.FC<CheckpointDetailsProps> = ({
  routeName,
  checkpoint,
  loadWeightLbs,
  explorationHourOffset,
}) => {
  if (!checkpoint) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
        <MapPin className="mx-auto h-6 w-6 text-[#64748B]" />
        <p className="mt-2 text-sm font-semibold text-[#0F172A] dark:text-white">
          Select a Checkpoint
        </p>
        <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
          Click any marker on the map or row in the table to inspect weather and load risk.
        </p>
      </div>
    );
  }

  const wx = getCheckpointWeatherForMode(checkpoint, explorationHourOffset);
  const isExploration = explorationHourOffset !== null;

  const weatherMetrics = [
    {
      label: 'Wind Speed',
      value: wx.wind_speed_mph !== null ? `${wx.wind_speed_mph.toFixed(1)} mph` : 'Unavailable',
      risk: wx.wind_risk,
      icon: <Wind className="h-4 w-4 text-[#2563EB]" />,
      iconBg: 'bg-blue-50 dark:bg-blue-950/60',
    },
    {
      label: 'Rainfall Intensity',
      value: wx.rain_in_hr !== null ? `${wx.rain_in_hr.toFixed(2)} in/hr` : 'Unavailable',
      risk: wx.rain_risk,
      icon: <CloudRain className="h-4 w-4 text-sky-600 dark:text-sky-400" />,
      iconBg: 'bg-sky-50 dark:bg-sky-950/60',
    },
    {
      label: 'Snowfall Intensity',
      value: wx.snow_in_hr !== null ? `${wx.snow_in_hr.toFixed(2)} in/hr` : 'Unavailable',
      risk: wx.snow_risk,
      icon: <CloudSnow className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />,
      iconBg: 'bg-indigo-50 dark:bg-indigo-950/60',
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800">
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
            {routeName} · Checkpoint Inspector
          </span>
          <h3 className="mt-0.5 text-base font-bold text-[#0F172A] dark:text-white">
            Checkpoint #{checkpoint.checkpoint_number}
            {checkpoint.is_origin
              ? ' (Origin)'
              : checkpoint.is_destination
                ? ' (Destination)'
                : ''}
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-[#64748B] dark:text-slate-400">
            {checkpoint.lat.toFixed(4)}, {checkpoint.lon.toFixed(4)}
          </p>
        </div>

        <div className="shrink-0">
          <RiskBadge risk={wx.combined_risk} size="md" />
        </div>
      </div>

      {/* Metadata Cards */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="text-[11px] text-[#64748B] dark:text-slate-400">Distance from Origin</div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] dark:text-white">
            {checkpoint.distance_miles.toFixed(1)} mi
          </div>
          <div className="text-[10px] text-[#64748B] dark:text-slate-400">
            Span: {checkpoint.segment_miles.toFixed(1)} mi
          </div>
        </div>

        <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-1 text-[11px] text-[#64748B] dark:text-slate-400">
            <Scale className="h-3 w-3" />
            Load Weight
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-[#0F172A] dark:text-white">
            {formatWeight(loadWeightLbs)}
          </div>
        </div>

        <div className="col-span-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1 text-[11px] text-[#64748B] dark:text-slate-400">
                <Clock className="h-3 w-3" />
                {isExploration ? `Forecast Snapshot (+${explorationHourOffset}h)` : 'Estimated Arrival (ETA)'}
              </div>
              <div className="mt-0.5 text-xs font-bold text-[#0F172A] dark:text-white">
                {formatTimestamp(isExploration ? wx.timestamp_iso : checkpoint.eta_iso)}
              </div>
            </div>
            {!isExploration && (
              <div className="text-right">
                <div className="text-[11px] text-[#64748B] dark:text-slate-400">Matched Forecast</div>
                <div className="mt-0.5 text-xs font-medium text-[#0F172A] dark:text-slate-200">
                  {formatTimestamp(checkpoint.forecast_timestamp)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Individual Weather Risks (stacked rows to prevent badge overlap at any width) */}
      {!wx.weather_available ? (
        <div className="mt-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-[#64748B] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Forecast data is unavailable for this checkpoint and timestamp. Classified as{' '}
          <strong>Unknown</strong> (never defaulted to Low risk).
        </div>
      ) : (
        <div className="mt-3.5 space-y-2">
          {weatherMetrics.map((m) => (
            <div
              key={m.label}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${m.iconBg}`}
                >
                  {m.icon}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                    {m.label}
                  </div>
                  <div className="font-mono text-sm font-bold text-[#0F172A] dark:text-white">
                    {m.value}
                  </div>
                </div>
              </div>
              <div className="shrink-0">
                <RiskBadge risk={m.risk} />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isExploration && checkpoint.load_override_applied && checkpoint.load_override_reason && (
        <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <span className="font-bold">Load-Weight Override: </span>
            {checkpoint.load_override_reason}
          </div>
        </div>
      )}
    </div>
  );
};
