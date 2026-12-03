import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  FlaskConical,
  Loader2,
  MapPin,
  Navigation,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { extractApiError, geocodeSearch } from '../services/api';
import { AnalyzeRoutesPayload, LocationSuggestion } from '../types/routing';
import { formatWeight } from '../utils/risk';

interface LocationAutocompleteProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  selectedLocation: LocationSuggestion | null;
  demoMode: boolean;
  onChangeText: (text: string) => void;
  onSelectSuggestion: (loc: LocationSuggestion) => void;
  icon: React.ReactNode;
}

const LocationAutocomplete: React.FC<LocationAutocompleteProps> = ({
  id,
  label,
  placeholder,
  value,
  selectedLocation,
  demoMode,
  onChangeText,
  onSelectSuggestion,
  icon,
}) => {
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const trimmed = value.trim();
    if (selectedLocation && selectedLocation.label === value) {
      setSuggestions([]);
      setSearchError(null);
      return;
    }
    if (!demoMode && trimmed.length < 2) {
      setSuggestions([]);
      setSearchError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await geocodeSearch(trimmed, demoMode);
        setSuggestions(res);
        setOpen(true);
      } catch (err) {
        setSuggestions([]);
        setSearchError(extractApiError(err).message);
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [value, demoMode, selectedLocation]);

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
        >
          {label}
        </label>
        {selectedLocation && (
          <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0D9488] dark:bg-teal-950/60 dark:text-teal-300">
            <CheckCircle2 className="h-3 w-3" />
            {selectedLocation.lat.toFixed(2)}, {selectedLocation.lon.toFixed(2)}
          </span>
        )}
      </div>

      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
          {icon}
        </span>
        <input
          id={id}
          type="text"
          value={value}
          onFocus={() => {
            if (demoMode && suggestions.length === 0) {
              geocodeSearch(value, true)
                .then((res) => {
                  setSuggestions(res);
                  setOpen(true);
                })
                .catch(() => {});
            } else if (suggestions.length > 0) {
              setOpen(true);
            }
          }}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-9 text-sm text-[#0F172A] placeholder-slate-400 transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-950"
        />
        {searching && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#2563EB]" />
        )}
      </div>

      {searchError && (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{searchError}</p>
      )}

      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-700 dark:bg-[#0F172A]"
        >
          {suggestions.map((loc, idx) => (
            <li key={`${loc.label}-${idx}`}>
              <button
                type="button"
                onClick={() => {
                  onSelectSuggestion(loc);
                  setOpen(false);
                }}
                className="flex w-full items-start gap-2.5 px-3 py-2 text-left text-sm text-[#0F172A] transition-colors hover:bg-blue-50 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{loc.label}</div>
                  <div className="font-mono text-[11px] text-[#64748B] dark:text-slate-400">
                    {loc.lat.toFixed(4)}, {loc.lon.toFixed(4)}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export interface PlannerPrefill {
  origin: { label: string; lat?: number | null; lon?: number | null };
  destination: { label: string; lat?: number | null; lon?: number | null };
  load_weight_lbs: number;
  checkpoint_interval_miles: 10 | 25 | 50;
  demo_mode?: boolean;
}

interface RoutePlannerFormProps {
  onSubmit: (payload: AnalyzeRoutesPayload) => void;
  loading: boolean;
  demoMode: boolean;
  onToggleDemoMode: (enabled: boolean) => void;
  orsConfigured: boolean | null;
  defaultLoadWeight?: number;
  defaultIntervalMiles?: 10 | 25 | 50;
  prefill?: PlannerPrefill | null;
}

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultDepartureTime(): string {
  const now = new Date();
  now.setHours(now.getHours() + 1, 0, 0, 0);
  const hh = String(now.getHours()).padStart(2, '0');
  return `${hh}:00`;
}

export const RoutePlannerForm: React.FC<RoutePlannerFormProps> = ({
  onSubmit,
  loading,
  demoMode,
  onToggleDemoMode,
  orsConfigured,
  defaultLoadWeight,
  defaultIntervalMiles,
  prefill,
}) => {
  const [originText, setOriginText] = useState(demoMode ? 'Denver, CO, USA' : '');
  const [originLoc, setOriginLoc] = useState<LocationSuggestion | null>(
    demoMode ? { label: 'Denver, CO, USA', lat: 39.7392, lon: -104.9903 } : null
  );

  const [destText, setDestText] = useState(demoMode ? 'Cheyenne, WY, USA' : '');
  const [destLoc, setDestLoc] = useState<LocationSuggestion | null>(
    demoMode ? { label: 'Cheyenne, WY, USA', lat: 41.14, lon: -104.8202 } : null
  );

  const [departureDate, setDepartureDate] = useState(getTodayDateString());
  const [departureTime, setDepartureTime] = useState(getDefaultDepartureTime());
  const [loadWeight, setLoadWeight] = useState<string>(String(defaultLoadWeight ?? 35000));
  const [intervalMiles, setIntervalMiles] = useState<10 | 25 | 50>(defaultIntervalMiles ?? 25);
  const [demoSevereScenario, setDemoSevereScenario] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const appliedDefaultsRef = useRef<string | null>(null);

  useEffect(() => {
    if (prefill) {
      setOriginText(prefill.origin.label);
      setOriginLoc(
        prefill.origin.lat != null && prefill.origin.lon != null
          ? {
              label: prefill.origin.label,
              lat: prefill.origin.lat,
              lon: prefill.origin.lon,
            }
          : null
      );
      setDestText(prefill.destination.label);
      setDestLoc(
        prefill.destination.lat != null && prefill.destination.lon != null
          ? {
              label: prefill.destination.label,
              lat: prefill.destination.lat,
              lon: prefill.destination.lon,
            }
          : null
      );
      setLoadWeight(String(prefill.load_weight_lbs));
      setIntervalMiles(prefill.checkpoint_interval_miles);
      if (typeof prefill.demo_mode === 'boolean') {
        onToggleDemoMode(prefill.demo_mode);
      }
      setDepartureDate(getTodayDateString());
      setDepartureTime(getDefaultDepartureTime());
      setValidationError(null);
    }
  }, [prefill, onToggleDemoMode]);

  useEffect(() => {
    if (prefill) return;
    const key = `${defaultLoadWeight ?? ''}:${defaultIntervalMiles ?? ''}`;
    if ((defaultLoadWeight || defaultIntervalMiles) && appliedDefaultsRef.current !== key) {
      if (defaultLoadWeight) setLoadWeight(String(defaultLoadWeight));
      if (defaultIntervalMiles) setIntervalMiles(defaultIntervalMiles);
      appliedDefaultsRef.current = key;
    }
  }, [defaultLoadWeight, defaultIntervalMiles, prefill]);

  const todayStr = getTodayDateString();
  const numericWeight = Number(loadWeight);
  const weightValid = Number.isFinite(numericWeight) && numericWeight > 0 && numericWeight <= 200000;

  const handleLoadDemoCorridor = (
    o: LocationSuggestion,
    d: LocationSuggestion,
    weight: number,
    severe = false
  ) => {
    onToggleDemoMode(true);
    setOriginText(o.label);
    setOriginLoc(o);
    setDestText(d.label);
    setDestLoc(d);
    setLoadWeight(String(weight));
    setDemoSevereScenario(severe);
    setValidationError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!originText.trim()) {
      setValidationError('Please enter an origin city or address.');
      return;
    }
    if (!destText.trim()) {
      setValidationError('Please enter a destination city or address.');
      return;
    }
    if (originText.trim().toLowerCase() === destText.trim().toLowerCase()) {
      setValidationError('Origin and destination cannot be the same location.');
      return;
    }
    if (!departureDate) {
      setValidationError('Please select a departure date.');
      return;
    }
    if (departureDate < todayStr) {
      setValidationError('Departure date cannot be in the past.');
      return;
    }
    if (!departureTime) {
      setValidationError('Please select a departure time.');
      return;
    }

    const combinedLocal = new Date(`${departureDate}T${departureTime}`);
    if (Number.isNaN(combinedLocal.getTime())) {
      setValidationError('Invalid departure date or time.');
      return;
    }
    if (combinedLocal.getTime() < Date.now() - 15 * 60 * 1000) {
      setValidationError('Departure date and time cannot be in the past.');
      return;
    }

    if (!weightValid) {
      setValidationError('Truck load weight must be a positive number between 1 and 200,000 lbs.');
      return;
    }

    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

    onSubmit({
      origin: {
        label: originText.trim(),
        lat: originLoc?.lat ?? null,
        lon: originLoc?.lon ?? null,
      },
      destination: {
        label: destText.trim(),
        lat: destLoc?.lat ?? null,
        lon: destLoc?.lon ?? null,
      },
      departure_date: departureDate,
      departure_time: departureTime,
      timezone: userTimezone,
      load_weight_lbs: numericWeight,
      checkpoint_interval_miles: intervalMiles,
      demo_mode: demoMode,
      demo_severe_scenario: demoMode ? demoSevereScenario : false,
      analysis_request_id: generateRequestId(),
    });
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:p-6"
    >
      {/* Card Header */}
      <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold uppercase tracking-wide text-[#0F172A] dark:text-white">
            Dispatch Route Planner
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
            Configure corridor endpoints, departure schedule, load weight, and checkpoint spacing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = !demoMode;
            onToggleDemoMode(next);
            if (next && !originText) {
              setOriginText('Denver, CO, USA');
              setOriginLoc({ label: 'Denver, CO, USA', lat: 39.7392, lon: -104.9903 });
              setDestText('Cheyenne, WY, USA');
              setDestLoc({ label: 'Cheyenne, WY, USA', lat: 41.14, lon: -104.8202 });
            }
          }}
          className={`inline-flex items-center gap-1.5 self-start rounded-xl border px-3 py-2 text-xs font-semibold transition-colors sm:self-auto ${
            demoMode
              ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-200'
              : 'border-slate-200 bg-slate-50 text-[#0F172A] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          {demoMode ? 'Demo Mode: ON (Simulated Data)' : 'Enable Demo Mode'}
        </button>
      </div>

      {orsConfigured === false && !demoMode && (
        <div className="mb-4 flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
          <span>
            <strong>ORS_API_KEY is not configured</strong> on the backend. Add a key for live
            routing or load a simulated Demo Mode corridor for UI evaluation.
          </span>
          <button
            type="button"
            onClick={() =>
              handleLoadDemoCorridor(
                { label: 'Denver, CO, USA', lat: 39.7392, lon: -104.9903 },
                { label: 'Cheyenne, WY, USA', lat: 41.14, lon: -104.8202 },
                35000
              )
            }
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Load Demo Corridor
          </button>
        </div>
      )}

      {demoMode && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Demo Scenarios:</span>
            <button
              type="button"
              onClick={() =>
                handleLoadDemoCorridor(
                  { label: 'Denver, CO, USA', lat: 39.7392, lon: -104.9903 },
                  { label: 'Cheyenne, WY, USA', lat: 41.14, lon: -104.8202 },
                  35000,
                  false
                )
              }
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
            >
              Denver → Cheyenne (35,000 lbs)
            </button>
            <button
              type="button"
              onClick={() =>
                handleLoadDemoCorridor(
                  { label: 'Chicago, IL, USA', lat: 41.8781, lon: -87.6298 },
                  { label: 'Minneapolis, MN, USA', lat: 44.9778, lon: -93.265 },
                  45000,
                  false
                )
              }
              className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
            >
              Chicago → Minneapolis (45,000 lbs)
            </button>
            <button
              type="button"
              onClick={() =>
                handleLoadDemoCorridor(
                  { label: 'Salt Lake City, UT, USA', lat: 40.7608, lon: -111.891 },
                  { label: 'Cheyenne, WY, USA', lat: 41.14, lon: -104.8202 },
                  45000,
                  true
                )
              }
              className="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 font-medium text-red-800 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
            >
              Severe Storm Stress Test
            </button>
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 font-medium">
            <input
              type="checkbox"
              checked={demoSevereScenario}
              onChange={(e) => setDemoSevereScenario(e.target.checked)}
              className="rounded border-amber-400 text-red-600 focus:ring-red-500"
            />
            Simulate All-Routes No-Travel Storm
          </label>
        </div>
      )}

      {/* Inputs Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <LocationAutocomplete
          id="origin-input"
          label="Origin"
          placeholder="Search origin city or distribution hub..."
          value={originText}
          selectedLocation={originLoc}
          demoMode={demoMode}
          icon={<MapPin className="h-4 w-4 text-[#0D9488]" />}
          onChangeText={(txt) => {
            setOriginText(txt);
            setOriginLoc(null);
          }}
          onSelectSuggestion={(loc) => {
            setOriginText(loc.label);
            setOriginLoc(loc);
          }}
        />

        <LocationAutocomplete
          id="destination-input"
          label="Destination"
          placeholder="Search destination city or terminal..."
          value={destText}
          selectedLocation={destLoc}
          demoMode={demoMode}
          icon={<Navigation className="h-4 w-4 text-[#2563EB]" />}
          onChangeText={(txt) => {
            setDestText(txt);
            setDestLoc(null);
          }}
          onSelectSuggestion={(loc) => {
            setDestText(loc.label);
            setDestLoc(loc);
          }}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Departure Date */}
        <div>
          <label
            htmlFor="departure-date"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
          >
            Departure Date
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              id="departure-date"
              type="date"
              min={todayStr}
              value={departureDate}
              onChange={(e) => setDepartureDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950"
            />
          </div>
        </div>

        {/* Departure Time */}
        <div>
          <label
            htmlFor="departure-time"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
          >
            Departure Time
          </label>
          <div className="relative">
            <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              id="departure-time"
              type="time"
              value={departureTime}
              onChange={(e) => setDepartureTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950"
            />
          </div>
        </div>

        {/* Truck Load Weight */}
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="load-weight"
              className="text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200"
            >
              Truck Load Weight (lbs)
            </label>
            {weightValid && (
              <span className="font-mono text-[11px] font-semibold text-[#2563EB] dark:text-blue-400">
                {formatWeight(numericWeight)}
              </span>
            )}
          </div>
          <div className="relative">
            <Scale className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              id="load-weight"
              type="number"
              min={1}
              max={200000}
              step={500}
              value={loadWeight}
              onChange={(e) => setLoadWeight(e.target.value)}
              placeholder="e.g. 35000"
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-12 font-mono text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:bg-slate-950"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#64748B]">
              lbs
            </span>
          </div>
          {weightValid && numericWeight > 30000 && (
            <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
              <ShieldAlert className="h-3 w-3 shrink-0" />
              {numericWeight > 40000
                ? '>40k lbs: 35–44 mph → Severe; 45–54 mph → No Travel'
                : '>30k lbs: 45–54 mph wind escalates to No Travel'}
            </p>
          )}
        </div>

        {/* Checkpoint Sampling Interval */}
        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#0F172A] dark:text-slate-200">
            Checkpoint Interval
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-300 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900">
            {([10, 25, 50] as const).map((val) => {
              const active = intervalMiles === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setIntervalMiles(val)}
                  className={`min-h-[36px] rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#64748B] hover:bg-white hover:text-[#0F172A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  {val} mi
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {validationError}
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Evaluates up to 3 HGV route alternatives against checkpoint arrival-time weather forecasts.
        </p>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing Routes...
            </>
          ) : (
            <>
              <Navigation className="h-4 w-4" />
              Analyze Routes
            </>
          )}
        </button>
      </div>
    </form>
  );
};
