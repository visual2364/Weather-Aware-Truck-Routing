import { Checkpoint, ForecastSlot, RiskLevel } from '../types/routing';

export const RISK_COLORS: Record<
  RiskLevel,
  {
    hex: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
    dot: string;
  }
> = {
  Low: {
    hex: '#16A34A',
    badgeBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    badgeBorder: 'border-emerald-200 dark:border-emerald-800',
    dot: 'bg-emerald-600',
  },
  Moderate: {
    hex: '#EAB308',
    badgeBg: 'bg-amber-50 dark:bg-amber-950/60',
    badgeText: 'text-amber-800 dark:text-amber-300',
    badgeBorder: 'border-amber-200 dark:border-amber-800',
    dot: 'bg-amber-500',
  },
  High: {
    hex: '#F97316',
    badgeBg: 'bg-orange-50 dark:bg-orange-950/60',
    badgeText: 'text-orange-800 dark:text-orange-300',
    badgeBorder: 'border-orange-200 dark:border-orange-800',
    dot: 'bg-orange-500',
  },
  Severe: {
    hex: '#DC2626',
    badgeBg: 'bg-red-50 dark:bg-red-950/60',
    badgeText: 'text-red-700 dark:text-red-300',
    badgeBorder: 'border-red-200 dark:border-red-800',
    dot: 'bg-red-600',
  },
  'No Travel': {
    hex: '#7F1D1D',
    badgeBg: 'bg-rose-950 text-white dark:bg-rose-900',
    badgeText: 'text-rose-50',
    badgeBorder: 'border-rose-900',
    dot: 'bg-rose-950',
  },
  Unknown: {
    hex: '#64748B',
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-600 dark:text-slate-300',
    badgeBorder: 'border-slate-300 dark:border-slate-700',
    dot: 'bg-slate-500',
  },
};

export const ROUTE_STYLES = [
  {
    color: '#2563EB', // Primary Blue
    dashArray: undefined as string | undefined,
    label: 'Primary Blue',
  },
  {
    color: '#0D9488', // Accent Teal
    dashArray: '10 6',
    label: 'Teal Dashed',
  },
  {
    color: '#7C3AED', // Violet
    dashArray: '4 7',
    label: 'Violet Dotted',
  },
];

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}

export function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatWeight(lbs: number): string {
  return `${Math.round(lbs).toLocaleString()} lbs`;
}

export interface DisplayedCheckpointWeather {
  wind_speed_mph: number | null;
  rain_in_hr: number | null;
  snow_in_hr: number | null;
  wind_risk: RiskLevel;
  rain_risk: RiskLevel;
  snow_risk: RiskLevel;
  combined_risk: RiskLevel;
  combined_risk_score: number | null;
  weather_available: boolean;
  timestamp_iso: string | null;
}

export function getCheckpointWeatherForMode(
  cp: Checkpoint,
  explorationHourOffset: number | null
): DisplayedCheckpointWeather {
  if (explorationHourOffset === null) {
    return {
      wind_speed_mph: cp.wind_speed_mph,
      rain_in_hr: cp.rain_in_hr,
      snow_in_hr: cp.snow_in_hr,
      wind_risk: cp.wind_risk,
      rain_risk: cp.rain_risk,
      snow_risk: cp.snow_risk,
      combined_risk: cp.combined_risk,
      combined_risk_score: cp.combined_risk_score,
      weather_available: cp.weather_available,
      timestamp_iso: cp.forecast_timestamp || cp.eta_iso,
    };
  }

  const slot: ForecastSlot | undefined = cp.forecast_timeline_48h?.find(
    (s) => s.offset_hour === explorationHourOffset
  );

  if (!slot) {
    return {
      wind_speed_mph: null,
      rain_in_hr: null,
      snow_in_hr: null,
      wind_risk: 'Unknown',
      rain_risk: 'Unknown',
      snow_risk: 'Unknown',
      combined_risk: 'Unknown',
      combined_risk_score: null,
      weather_available: false,
      timestamp_iso: null,
    };
  }

  return {
    wind_speed_mph: slot.wind_speed_mph,
    rain_in_hr: slot.rain_in_hr,
    snow_in_hr: slot.snow_in_hr,
    wind_risk: slot.wind_risk,
    rain_risk: slot.rain_risk,
    snow_risk: slot.snow_risk,
    combined_risk: slot.combined_risk,
    combined_risk_score: slot.combined_risk_score,
    weather_available: slot.weather_available,
    timestamp_iso: slot.timestamp_iso,
  };
}
