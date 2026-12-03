import React, { useCallback, useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, FlaskConical, Info, Loader2, Truck } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { CheckpointDetails } from '../components/CheckpointDetails';
import { CheckpointTable } from '../components/CheckpointTable';
import { ErrorState } from '../components/ErrorState';
import { ForecastSlider } from '../components/ForecastSlider';
import { GuestSavePromptModal } from '../components/GuestSavePromptModal';
import { KpiSummaryRow } from '../components/KpiSummaryRow';
import { LoadingState } from '../components/LoadingState';
import { PersonalizedStatsRow } from '../components/PersonalizedStatsRow';
import { RecommendationBanner } from '../components/RecommendationBanner';
import { RouteComparison } from '../components/RouteComparison';
import { RouteMap } from '../components/RouteMap';
import { PlannerPrefill, RoutePlannerForm } from '../components/RoutePlannerForm';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  analyzeRoutes,
  createSavedRoute,
  extractApiError,
  fetchDashboardStats,
} from '../services/api';
import {
  AnalyzeRoutesPayload,
  AnalyzeRoutesResponse,
  Checkpoint,
  DashboardStats,
} from '../types/routing';

interface DashboardProps {
  plannerOnly?: boolean;
  demoMode: boolean;
  onToggleDemoMode: (enabled: boolean) => void;
  orsConfigured: boolean | null;
  result: AnalyzeRoutesResponse | null;
  onResultChange: (res: AnalyzeRoutesResponse | null) => void;
  onAnalyzedTimestamp: (iso: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  plannerOnly = false,
  demoMode,
  onToggleDemoMode,
  orsConfigured,
  result,
  onResultChange,
  onAnalyzedTimestamp,
}) => {
  const { user, isAuthenticated } = useAuth();
  const { darkMode } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const statePrefill =
    (location.state as { reanalyze?: PlannerPrefill } | null)?.reanalyze ?? null;

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<{ message: string; code?: string } | null>(null);

  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    result?.recommendation.recommended_route_id ||
      result?.recommendation.least_risk_route_id ||
      result?.routes[0]?.id ||
      ''
  );
  const [selectedCheckpointNumber, setSelectedCheckpointNumber] = useState<number | null>(
    result?.routes[0]?.checkpoints[0]?.checkpoint_number ?? null
  );
  const [explorationHourOffset, setExplorationHourOffset] = useState<number | null>(null);
  const [isSliderPlaying, setIsSliderPlaying] = useState(false);

  const [savingRoute, setSavingRoute] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [guestPromptOpen, setGuestPromptOpen] = useState(false);

  const loadStats = useCallback(async () => {
    if (!isAuthenticated) {
      setStats(null);
      return;
    }
    setStatsLoading(true);
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch {
      // Non-blocking
    } finally {
      setStatsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!plannerOnly) {
      loadStats();
    }
  }, [loadStats, plannerOnly]);

  const handleAnalyze = async (payload: AnalyzeRoutesPayload) => {
    setLoading(true);
    setApiError(null);
    setSaveError(null);
    setSavedSuccess(false);
    setIsSliderPlaying(false);
    setExplorationHourOffset(null);

    try {
      const data = await analyzeRoutes(payload);
      onResultChange(data);
      onAnalyzedTimestamp(new Date().toISOString());
      const defaultRouteId =
        data.recommendation.recommended_route_id ||
        data.recommendation.least_risk_route_id ||
        data.routes[0]?.id ||
        '';
      setSelectedRouteId(defaultRouteId);
      const defaultRoute = data.routes.find((r) => r.id === defaultRouteId) || data.routes[0];
      setSelectedCheckpointNumber(defaultRoute?.checkpoints[0]?.checkpoint_number ?? null);
      if (plannerOnly) {
        navigate('/');
      }
      if (isAuthenticated) {
        loadStats();
      }
    } catch (err) {
      setApiError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRoute = async () => {
    if (!result) return;
    if (!isAuthenticated) {
      setGuestPromptOpen(true);
      return;
    }
    if (!result.analysis_id) {
      setSaveError('Please re-run this analysis while signed in to save it to your account.');
      return;
    }

    setSavingRoute(true);
    setSaveError(null);
    try {
      await createSavedRoute({ analysis_id: result.analysis_id });
      setSavedSuccess(true);
      loadStats();
    } catch (err) {
      setSaveError(extractApiError(err).message);
    } finally {
      setSavingRoute(false);
    }
  };

  const selectedRoute =
    result?.routes.find((r) => r.id === selectedRouteId) || result?.routes[0] || null;

  const selectedCheckpoint =
    selectedRoute?.checkpoints.find((c) => c.checkpoint_number === selectedCheckpointNumber) ||
    selectedRoute?.checkpoints[0] ||
    null;

  const handleSelectRoute = (routeId: string) => {
    setSelectedRouteId(routeId);
    const nextRoute = result?.routes.find((r) => r.id === routeId);
    setSelectedCheckpointNumber(nextRoute?.checkpoints[0]?.checkpoint_number ?? null);
  };

  const handleSelectCheckpointFromMap = (routeId: string, cp: Checkpoint) => {
    setSelectedRouteId(routeId);
    setSelectedCheckpointNumber(cp.checkpoint_number);
  };

  return (
    <div className="space-y-5">
      {/* Personalized Dispatcher Stats (authenticated users only) */}
      {isAuthenticated && user && !plannerOnly && (
        <PersonalizedStatsRow
          stats={stats}
          loading={statsLoading}
          fullName={user.full_name}
        />
      )}

      {/* Route Planner Form */}
      <RoutePlannerForm
        onSubmit={handleAnalyze}
        loading={loading}
        demoMode={demoMode}
        onToggleDemoMode={onToggleDemoMode}
        orsConfigured={orsConfigured}
        defaultLoadWeight={user?.preferred_load_weight}
        defaultIntervalMiles={user?.preferred_checkpoint_interval}
        prefill={statePrefill}
      />

      {!plannerOnly && (
        <>
          {apiError && (
            <ErrorState
              message={apiError.message}
              code={apiError.code}
              onEnableDemoMode={() => {
                onToggleDemoMode(true);
                setApiError(null);
              }}
              onDismiss={() => setApiError(null)}
            />
          )}

          {loading && <LoadingState />}

          {!loading && !result && !apiError && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
                <Truck className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-base font-bold text-[#0F172A] dark:text-white">
                Ready to Analyze Your Freight Corridor
              </h2>
              <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                Enter an origin, destination, departure schedule, truck load weight, and checkpoint
                interval above, then click <strong>Analyze Routes</strong> to inspect alternative HGV
                corridors, weather heatmaps, and safety rankings.
              </p>
            </div>
          )}

          {!loading && result && selectedRoute && (
            <div className="space-y-5">
              {/* Save Route Action Bar + Demo/Provider Notices */}
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[#0F172A] dark:text-white">
                    {result.request.origin.label} → {result.request.destination.label}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                    {result.data_source.routing} · {result.data_source.weather}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {saveError && (
                    <span className="text-xs font-medium text-red-600 dark:text-red-400">
                      {saveError}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveRoute}
                    disabled={savingRoute || savedSuccess}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-sm transition-colors ${
                      savedSuccess
                        ? 'border border-teal-300 bg-teal-50 text-[#0D9488] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300'
                        : 'bg-[#0D9488] text-white hover:bg-teal-700 disabled:opacity-60'
                    }`}
                  >
                    {savingRoute ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : savedSuccess ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    {savedSuccess ? 'Saved to Routes' : 'Save Route'}
                  </button>
                </div>
              </div>

              {result.is_demo && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <strong>DEMO MODE (Local UI Testing):</strong> Displayed routes and hourly
                    forecasts are simulated. Disable Demo Mode to analyze live OpenRouteService and
                    Open-Meteo corridors.
                  </span>
                </div>
              )}

              {result.notices
                .filter((n) => !n.startsWith('DEMO MODE ACTIVE'))
                .map((notice, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-[#0F172A] dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200"
                  >
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] dark:text-blue-400" />
                    <span>{notice}</span>
                  </div>
                ))}

              <KpiSummaryRow
                routes={result.routes}
                recommendation={result.recommendation}
                selectedRoute={selectedRoute}
              />

              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                <div className="xl:col-span-8">
                  <RouteMap
                    origin={result.request.origin}
                    destination={result.request.destination}
                    routes={result.routes}
                    selectedRouteId={selectedRoute.id}
                    selectedCheckpointNumber={selectedCheckpoint?.checkpoint_number ?? null}
                    loadWeightLbs={result.request.load_weight_lbs}
                    explorationHourOffset={explorationHourOffset}
                    onSelectRoute={handleSelectRoute}
                    onSelectCheckpoint={handleSelectCheckpointFromMap}
                  />
                </div>

                <div className="space-y-5 xl:col-span-4">
                  <RecommendationBanner recommendation={result.recommendation} />
                  <CheckpointDetails
                    routeName={selectedRoute.name}
                    checkpoint={selectedCheckpoint}
                    loadWeightLbs={result.request.load_weight_lbs}
                    explorationHourOffset={explorationHourOffset}
                  />
                </div>
              </div>

              <ForecastSlider
                sliderHours={result.slider_hours}
                explorationHourOffset={explorationHourOffset}
                onChangeHourOffset={setExplorationHourOffset}
                isPlaying={isSliderPlaying}
                onTogglePlay={() => setIsSliderPlaying((p) => !p)}
                selectedRoute={selectedRoute}
              />

              <RouteComparison
                routes={result.routes}
                selectedRouteId={selectedRoute.id}
                onSelectRoute={handleSelectRoute}
              />

              <AnalyticsCharts
                routes={result.routes}
                recommendation={result.recommendation}
                selectedRoute={selectedRoute}
                selectedRouteId={selectedRoute.id}
                explorationHourOffset={explorationHourOffset}
                darkMode={darkMode}
                onSelectRoute={handleSelectRoute}
              />

              <CheckpointTable
                routeName={selectedRoute.name}
                checkpoints={selectedRoute.checkpoints}
                selectedCheckpointNumber={selectedCheckpoint?.checkpoint_number ?? null}
                explorationHourOffset={explorationHourOffset}
                onSelectCheckpoint={(cp) => setSelectedCheckpointNumber(cp.checkpoint_number)}
              />
            </div>
          )}
        </>
      )}

      <GuestSavePromptModal
        open={guestPromptOpen}
        onClose={() => setGuestPromptOpen(false)}
      />
    </div>
  );
};
