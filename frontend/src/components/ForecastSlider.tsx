import React, { useEffect } from 'react';
import { Clock, Info, Pause, Play, RotateCcw } from 'lucide-react';
import { RouteOption, SliderHour } from '../types/routing';
import { formatTimestamp, getCheckpointWeatherForMode } from '../utils/risk';

interface ForecastSliderProps {
  sliderHours: SliderHour[];
  explorationHourOffset: number | null;
  onChangeHourOffset: (offset: number | null) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  selectedRoute: RouteOption;
}

const HOUR_MARKERS = [0, 12, 24, 36, 48];

export const ForecastSlider: React.FC<ForecastSliderProps> = ({
  sliderHours,
  explorationHourOffset,
  onChangeHourOffset,
  isPlaying,
  onTogglePlay,
  selectedRoute,
}) => {
  const maxHour = Math.max(0, sliderHours.length - 1);
  const currentOffset = explorationHourOffset ?? 0;
  const activeSlot = sliderHours.find((h) => h.offset_hour === currentOffset);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      onChangeHourOffset(currentOffset >= maxHour ? 0 : currentOffset + 1);
    }, 900);
    return () => window.clearInterval(timer);
  }, [isPlaying, currentOffset, maxHour, onChangeHourOffset]);

  const unavailableCount =
    explorationHourOffset === null
      ? selectedRoute.summary.unavailable_weather_checkpoints
      : selectedRoute.checkpoints.filter(
          (cp) => !getCheckpointWeatherForMode(cp, explorationHourOffset).weather_available
        ).length;

  const isExploration = explorationHourOffset !== null;
  const progressPct = maxHour > 0 ? Math.round((currentOffset / maxHour) * 100) : 0;

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
              <Clock className="h-4 w-4" />
            </span>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
              0–48 Hour Forecast Corridor Timeline
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                isExploration
                  ? 'border border-blue-200 bg-blue-50 text-[#2563EB] dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                  : 'border border-teal-200 bg-teal-50 text-[#0D9488] dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-300'
              }`}
            >
              {isExploration
                ? `Exploring +${explorationHourOffset}h Snapshot`
                : 'Official ETA Safety Mode'}
            </span>
          </div>

          <p className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
            {isExploration ? (
              <>
                Viewing forecast snapshot for{' '}
                <strong className="font-semibold text-[#0F172A] dark:text-white">
                  {formatTimestamp(activeSlot?.timestamp_iso ?? null)} (+{explorationHourOffset}h)
                </strong>
                . Official route safety &amp; recommendation remain fixed to truck ETA arrival times.
              </>
            ) : (
              'Map and checkpoints reflect each segment’s estimated truck arrival time (ETA). Scrub the timeline to preview 0–48h corridor changes.'
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            {isExploration
              ? `+${explorationHourOffset}h · ${formatTimestamp(activeSlot?.timestamp_iso ?? null)}`
              : 'ETA-Aligned'}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isExploration) {
                onChangeHourOffset(0);
              }
              onTogglePlay();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pause' : 'Play 48h'}
          </button>

          {isExploration && (
            <button
              type="button"
              onClick={() => {
                if (isPlaying) onTogglePlay();
                onChangeHourOffset(null);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0D9488] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-teal-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Return to ETA Mode
            </button>
          )}
        </div>
      </div>

      {/* Timeline Slider & 0h/12h/24h/36h/48h markers */}
      <div className="mt-4">
        <input
          type="range"
          min={0}
          max={maxHour}
          step={1}
          value={currentOffset}
          aria-label="Forecast Exploration Hour Slider (0 to 48 hours)"
          onChange={(e) => {
            if (isPlaying) onTogglePlay();
            onChangeHourOffset(Number(e.target.value));
          }}
          style={{
            background: `linear-gradient(to right, #2563EB ${progressPct}%, #CBD5E1 ${progressPct}%)`,
          }}
          className="timeline-slider w-full cursor-pointer dark:opacity-95"
        />

        <div className="mt-2 flex items-center justify-between text-[11px] font-mono font-medium text-[#64748B] dark:text-slate-400">
          {HOUR_MARKERS.map((mark) => {
            const clamped = Math.min(mark, maxHour);
            const active = isExploration && currentOffset === clamped;
            return (
              <button
                key={mark}
                type="button"
                onClick={() => {
                  if (isPlaying) onTogglePlay();
                  onChangeHourOffset(clamped);
                }}
                className={`rounded px-1.5 py-0.5 transition-colors hover:bg-slate-100 hover:text-[#0F172A] dark:hover:bg-slate-800 dark:hover:text-white ${
                  active ? 'bg-blue-50 font-bold text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-300' : ''
                }`}
              >
                +{mark}h
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-[#64748B] dark:border-slate-800 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
            <span>
              Forecast exploration updates map &amp; checkpoint previews only — official route rankings never change silently.
            </span>
          </div>
          {unavailableCount > 0 && (
            <span className="font-semibold text-amber-700 dark:text-amber-300">
              {unavailableCount} of {selectedRoute.checkpoints.length} checkpoint(s) unavailable at this forecast hour
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
