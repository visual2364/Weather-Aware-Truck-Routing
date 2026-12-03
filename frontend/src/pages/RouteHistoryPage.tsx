import React, { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  FlaskConical,
  History,
  Radio,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RiskBadge } from '../components/RiskBadge';
import {
  clearRouteHistory,
  deleteHistoryItem,
  extractApiError,
  fetchRouteHistory,
} from '../services/api';
import { RouteHistorySummary } from '../types/routing';
import { formatTimestamp, formatWeight } from '../utils/risk';

export const RouteHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<RouteHistorySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<RouteHistorySummary | null>(null);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [mutating, setMutating] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchRouteHistory({
        search: search.trim() || undefined,
        mode: modeFilter !== 'all' ? modeFilter : undefined,
        risk: riskFilter !== 'All' ? riskFilter : undefined,
        sort: sortBy,
        page,
        page_size: 10,
      });
      setItems(res.results);
      setTotalPages(res.total_pages);
      setTotalCount(res.count);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [search, modeFilter, riskFilter, sortBy, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadHistory();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  const handleDeleteOne = async () => {
    if (!deleteTarget) return;
    setMutating(true);
    try {
      await deleteHistoryItem(deleteTarget.id);
      setDeleteTarget(null);
      await loadHistory();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setMutating(false);
    }
  };

  const handleClearAll = async () => {
    setMutating(true);
    try {
      await clearRouteHistory();
      setClearAllOpen(false);
      await loadHistory();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setMutating(false);
    }
  };

  const handleReanalyze = (item: RouteHistorySummary) => {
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
      {/* Header & Filter Controls */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
              Route Analysis History ({totalCount})
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Audit trail of completed route analyses. Demo Mode simulations are tagged separately
              from Live analyses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-52 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search routes..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              aria-label="Filter history by mode"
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

            <select
              aria-label="Filter history by highest risk"
              value={riskFilter}
              onChange={(e) => {
                setRiskFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="All">All Risks</option>
              <option value="Low">Low</option>
              <option value="Moderate">Moderate</option>
              <option value="High">High</option>
              <option value="Severe">Severe</option>
              <option value="No Travel">No Travel</option>
            </select>

            <select
              aria-label="Sort history"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F172A] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="risk">Highest Avg Risk</option>
              <option value="distance">Longest Distance</option>
            </select>

            {totalCount > 0 && (
              <button
                type="button"
                onClick={() => setClearAllOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear History
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]" />
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0F172A]">
          <History className="mx-auto h-8 w-8 text-[#64748B]" />
          <h3 className="mt-3 text-base font-bold text-[#0F172A] dark:text-white">
            No route analysis history yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B] dark:text-slate-400">
            Completed route analyses run while signed in appear here automatically.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Analyze a Route
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] sm:p-5">
          {/* Desktop Table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[#64748B] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                  <th className="px-3 py-2.5 font-semibold">Date &amp; Time</th>
                  <th className="px-3 py-2.5 font-semibold">Origin → Destination</th>
                  <th className="px-3 py-2.5 font-semibold">Payload / Int.</th>
                  <th className="px-3 py-2.5 font-semibold">Recommended</th>
                  <th className="px-3 py-2.5 font-semibold">Avg Risk</th>
                  <th className="px-3 py-2.5 font-semibold">Highest Risk</th>
                  <th className="px-3 py-2.5 font-semibold">Mode</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap px-3 py-3 text-[#64748B] dark:text-slate-300">
                      {formatTimestamp(item.created_at)}
                    </td>
                    <td className="px-3 py-3">
                      <div className="max-w-[260px] truncate font-semibold text-[#0F172A] dark:text-white">
                        {item.origin_label}
                      </div>
                      <div className="max-w-[260px] truncate text-[11px] text-[#64748B] dark:text-slate-400">
                        → {item.destination_label}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono">
                      <div>{formatWeight(item.load_weight_lbs)}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {item.checkpoint_interval_miles} mi
                      </div>
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#0F172A] dark:text-white">
                      {item.has_safe_route
                        ? item.recommended_route_name || 'N/A'
                        : 'No Safe Route'}
                    </td>
                    <td className="px-3 py-3 font-mono">
                      {item.average_risk_score !== null
                        ? `${item.average_risk_score.toFixed(2)} / 5`
                        : 'N/A'}
                    </td>
                    <td className="px-3 py-3">
                      <RiskBadge risk={item.highest_weather_risk} />
                    </td>
                    <td className="px-3 py-3">
                      {item.is_demo_mode ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <FlaskConical className="h-3 w-3" />
                          Demo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-[#0D9488] dark:bg-teal-950/50 dark:text-teal-300">
                          <Radio className="h-3 w-3" />
                          Live
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/history/${item.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
                        >
                          <Eye className="h-3 w-3" />
                          Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleReanalyze(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#0D9488] px-2.5 py-1.5 text-[11px] font-semibold text-[#0D9488] hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40"
                        >
                          <RefreshCw className="h-3 w-3" />
                          Reanalyze
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Delete history ${item.id}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-slate-700 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 lg:hidden">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-[#64748B]">
                      {formatTimestamp(item.created_at)}
                    </div>
                    <div className="mt-1 font-bold text-[#0F172A] dark:text-white">
                      {item.origin_label.split(',')[0]} → {item.destination_label.split(',')[0]}
                    </div>
                  </div>
                  <RiskBadge risk={item.highest_weather_risk} />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#64748B] dark:text-slate-300">
                  <span className="font-mono">{formatWeight(item.load_weight_lbs)}</span>
                  <span>·</span>
                  <span>{item.checkpoint_interval_miles} mi</span>
                  <span>·</span>
                  <span>{item.is_demo_mode ? 'Demo' : 'Live'}</span>
                  <span>·</span>
                  <span>
                    {item.has_safe_route
                      ? item.recommended_route_name || 'Safe'
                      : 'No Safe Route'}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    to={`/history/${item.id}`}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#2563EB] px-3 py-2 font-semibold text-white"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View Details
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleReanalyze(item)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#0D9488] px-3 py-2 font-semibold text-[#0D9488] dark:text-teal-300"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reanalyze
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete history ${item.id}`}
                    className="rounded-lg border border-slate-200 p-2 text-rose-600 dark:border-slate-700 dark:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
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
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete History Record?"
        description="Deleting this analysis record also removes any saved route bookmark referencing it."
        confirmLabel="Delete Record"
        loading={mutating}
        onConfirm={handleDeleteOne}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={clearAllOpen}
        title="Clear All Route History?"
        description="This permanently deletes all of your recorded route analyses and any saved routes linked to them."
        confirmLabel="Clear All History"
        loading={mutating}
        onConfirm={handleClearAll}
        onCancel={() => setClearAllOpen(false)}
      />
    </div>
  );
};
