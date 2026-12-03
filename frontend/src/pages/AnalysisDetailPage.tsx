import React, { useEffect, useState } from 'react';
import { ArrowLeft, Clock, FlaskConical, RefreshCw } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import { CheckpointDetails } from '../components/CheckpointDetails';
import { CheckpointTable } from '../components/CheckpointTable';
import { ForecastSlider } from '../components/ForecastSlider';
import { KpiSummaryRow } from '../components/KpiSummaryRow';
import { LoadingState } from '../components/LoadingState';
import { RecommendationBanner } from '../components/RecommendationBanner';
import { RouteComparison } from '../components/RouteComparison';
import { RouteMap } from '../components/RouteMap';
import { useTheme } from '../context/ThemeContext';
import {
  extractApiError,
  fetchHistoryDetail,
  fetchSavedRouteDetail,
} from '../services/api';
import { AnalyzeRoutesResponse, Checkpoint } from '../types/routing';
import { formatTimestamp } from '../utils/risk';

interface AnalysisDetailPageProps {
  source: 'saved' | 'history';
}

export const AnalysisDetailPage: React.FC<AnalysisDetailPageProps> = ({ source }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { darkMode } = useTheme();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [analyzedAt, setAnalyzedAt] = useState('');
  const [result, setResult] = useState<AnalyzeRoutesResponse | null>(null);

  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [selectedCheckpointNumber, setSelectedCheckpointNumber] = useState<number | null>(null);
  const [explorationHourOffset, setExplorationHourOffset] = useState<number | null>(null);
  const [isSliderPlaying, setIsSliderPlaying] = useState(false);

  useEffect(() => {
    const numericId = Number(id);
    if (!numericId) {
      setError('Invalid record identifier.');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        if (source === 'saved') {
          const detail = await fetchSavedRouteDetail(numericId);
          if (!active) return;
          setTitle(detail.title);
          setAnalyzedAt(detail.analyzed_at);
          setResult(detail.analysis_result);
          const defId =
            detail.analysis_result.recommendation.recommended_route_id ||
            detail.analysis_result.recommendation.least_risk_route_id ||
            detail.analysis_result.routes[0]?.id ||
            '';
          setSelectedRouteId(defId);
          const defRoute =
            detail.analysis_result.routes.find((r) => r.id === defId) ||
            detail.analysis_result.routes[0];
          setSelectedCheckpointNumber(defRoute?.checkpoints[0]?.checkpoint_number ?? null);
        } else {
          const detail = await fetchHistoryDetail(numericId);
          if (!active) return;
          setTitle(`${detail.origin_label} → ${detail.destination_label}`);
          setAnalyzedAt(detail.created_at);
          setResult(detail.analysis_result);
          const defId =
            detail.analysis_result.recommendation.recommended_route_id ||
            detail.analysis_result.recommendation.least_risk_route_id ||
            detail.analysis_result.routes[0]?.id ||
            '';
          setSelectedRouteId(defId);
          const defRoute =
            detail.analysis_result.routes.find((r) => r.id === defId) ||
            detail.analysis_result.routes[0];
          setSelectedCheckpointNumber(defRoute?.checkpoints[0]?.checkpoint_number ?? null);
        }
      } catch (err) {
        if (active) setError(extractApiError(err).message);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [id, source]);

  if (loading) return <LoadingState />;

  if (error || !result || !result.routes?.length) {
    return (
      <div className="space-y-4">
        <Link
          to={source === 'saved' ? '/saved-routes' : '/history'}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to {source === 'saved' ? 'Saved Routes' : 'Route History'}
        </Link>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error || 'Historical route snapshot could not be loaded.'}
        </div>
      </div>
    );
  }

  const selectedRoute =
    result.routes.find((r) => r.id === selectedRouteId) || result.routes[0];
  const selectedCheckpoint =
    selectedRoute.checkpoints.find((c) => c.checkpoint_number === selectedCheckpointNumber) ||
    selectedRoute.checkpoints[0] ||
    null;

  const handleSelectRoute = (routeId: string) => {
    setSelectedRouteId(routeId);
    const nextRoute = result.routes.find((r) => r.id === routeId);
    setSelectedCheckpointNumber(nextRoute?.checkpoints[0]?.checkpoint_number ?? null);
  };

  const handleSelectCheckpointFromMap = (routeId: string, cp: Checkpoint) => {
    setSelectedRouteId(routeId);
    setSelectedCheckpointNumber(cp.checkpoint_number);
  };

  const handleReanalyze = () => {
    navigate('/', {
      state: {
        reanalyze: {
          origin: result.request.origin,
          destination: result.request.destination,
          load_weight_lbs: result.request.load_weight_lbs,
          checkpoint_interval_miles: result.request.checkpoint_interval_miles,
          demo_mode: result.is_demo,
        },
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Historical Snapshot Notice Banner */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-5 shadow-sm dark:border-amber-800/70 dark:bg-amber-950/30">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={source === 'saved' ? '/saved-routes' : '/history'}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-slate-900 dark:text-amber-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Link>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-950 dark:bg-amber-900/60 dark:text-amber-200">
                <Clock className="h-3 w-3" />
                Historical Analysis Snapshot
              </span>
              {result.is_demo && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                  <FlaskConical className="h-3 w-3" />
                  Demo Simulation
                </span>
              )}
            </div>
            <h2 className="mt-2 text-lg font-bold text-[#0F172A] dark:text-white">{title}</h2>
            <p className="mt-0.5 text-xs text-amber-900 dark:text-amber-200/90">
              Analyzed on <strong>{formatTimestamp(analyzedAt)}</strong>. Weather risk values shown
              below reflect historical forecast snapshots from that time, not current conditions.
            </p>
          </div>

          <button
            type="button"
            onClick={handleReanalyze}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reanalyze with Fresh Forecast
          </button>
        </div>
      </div>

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
  );
};
