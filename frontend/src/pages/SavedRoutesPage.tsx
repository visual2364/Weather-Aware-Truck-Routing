import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  Clock,
  Eye,
  FlaskConical,
  RefreshCw,
  Route,
  Search,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RiskBadge } from '../components/RiskBadge';
import { deleteSavedRoute, extractApiError, fetchSavedRoutes } from '../services/api';
import { SavedRouteSummary } from '../types/routing';
import { formatDuration, formatTimestamp, formatWeight } from '../utils/risk';

export const SavedRoutesPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<SavedRouteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<SavedRouteSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSavedRoutes({
        search: search.trim() || undefined,
        risk: riskFilter !== 'All' ? riskFilter : undefined,
        mode: modeFilter !== 'all' ? modeFilter : undefined,
        page,
        page_size: 9,
      });
      setItems(res.results);
      setTotalPages(res.total_pages);
      setTotalCount(res.count);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [search, riskFilter, modeFilter, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadData();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSavedRoute(deleteTarget.id);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const handleReanalyze = (item: SavedRouteSummary) => {
    navigate('/', {
      state: {
        reanalyze: {
          origin: {
            label: item.origin_label,
            lat: item.origin_coordinates?.lat ?? null,
            lon: item.origin_coordinates?.lon ?? null,
          },
          destination: {
            label: item.destination_label,
            lat: item.destination_coordinates?.lat ?? null,
            lon: item.destination_coordinates?.lon ?? null,
          },
          load_weight_lbs: item.load_weight_lbs,
          checkpoint_interval_miles: item.checkpoint_interval_miles,
          demo_mode: item.is_demo_mode,
        },
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Page Header & Filters */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
              Saved Routes ({totalCount})
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Bookmarked route corridors and historical weather assessments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search origin or dest..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              aria-label="Filter saved routes by risk"
              value={riskFilter}
              onChange={(e) => {
                setRiskFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="All">All Risk Levels</option>
              <option value="Low">Low</option>
              <option value="Moderate">Moderate</option>
              <option value="High">High</option>
              <option value="Severe">Severe</option>
              <option value="No Travel">No Travel</option>
            </select>

            <select
              aria-label="Filter saved routes by mode"
              value={modeFilter}
              onChange={(e) => {
                setModeFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">All Modes</option>
              <option value="live">Live Only</option>
              <option value="demo">Demo Only</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0F172A]">
          <Bookmark className="mx-auto h-8 w-8 text-[#64748B]" />
          <h3 className="mt-3 text-base font-bold text-[#0F172A] dark:text-white">
            No saved routes found
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B] dark:text-slate-400">
            Analyze a corridor on the Dashboard and click <strong>Save Route</strong> to bookmark it
            here for quick inspection and reanalysis.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Open Route Planner
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
                        Saved {formatTimestamp(item.created_at)}
                      </span>
                      {item.is_demo_mode && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <FlaskConical className="h-2.5 w-2.5" />
                          Demo
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 truncate text-sm font-bold text-[#0F172A] dark:text-white">
                      {item.title}
                    </h3>
                  </div>
                  <RiskBadge risk={item.highest_weather_risk} />
                </div>

                <div className="mt-3 space-y-1 text-xs text-[#64748B] dark:text-slate-300">
                  <div className="truncate">
                    <strong className="text-[#0F172A] dark:text-white">Origin:</strong>{' '}
                    {item.origin_label}
                  </div>
                  <div className="truncate">
                    <strong className="text-[#0F172A] dark:text-white">Dest:</strong>{' '}
                    {item.destination_label}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/60">
                  <div>
                    <span className="flex items-center gap-1 text-[10px] text-[#64748B]">
                      <Route className="h-3 w-3" />
                      Distance
                    </span>
                    <span className="font-mono font-bold text-[#0F172A] dark:text-white">
                      {item.route_distance_miles !== null
                        ? `${item.route_distance_miles.toFixed(1)} mi`
                        : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="flex items-center gap-1 text-[10px] text-[#64748B]">
                      <Clock className="h-3 w-3" />
                      Duration
                    </span>
                    <span className="font-mono font-bold text-[#0F172A] dark:text-white">
                      {item.estimated_duration_seconds !== null
                        ? formatDuration(item.estimated_duration_seconds)
                        : 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[#64748B]">Payload</span>
                    <span className="font-mono font-bold text-[#0F172A] dark:text-white">
                      {formatWeight(item.load_weight_lbs)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <Link
                  to={`/saved-routes/${item.id}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Details
                </Link>
                <button
                  type="button"
                  onClick={() => handleReanalyze(item)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0D9488] bg-teal-50 px-3 py-2 text-xs font-semibold text-[#0D9488] hover:bg-teal-100 dark:bg-teal-950/50 dark:text-teal-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reanalyze
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  aria-label={`Delete ${item.title}`}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 p-2 text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white px-5 py-3 text-xs dark:border-slate-800 dark:bg-[#0F172A]">
          <span className="text-[#64748B] dark:text-slate-400">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-50 dark:border-slate-700"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-50 dark:border-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Saved Route?"
        description={`Remove "${deleteTarget?.title || ''}" from your saved routes? Your underlying route analysis history entry will remain intact.`}
        confirmLabel="Delete Saved Route"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
