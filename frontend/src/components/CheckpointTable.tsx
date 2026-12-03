import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Filter } from 'lucide-react';
import { Checkpoint, RiskLevel } from '../types/routing';
import { formatTimestamp, getCheckpointWeatherForMode } from '../utils/risk';
import { RiskBadge } from './RiskBadge';

type SortField = 'checkpoint' | 'distance' | 'wind' | 'rain' | 'snow' | 'risk';

interface CheckpointTableProps {
  routeName: string;
  checkpoints: Checkpoint[];
  selectedCheckpointNumber: number | null;
  explorationHourOffset: number | null;
  onSelectCheckpoint: (cp: Checkpoint) => void;
}

const PAGE_SIZE = 20;

export const CheckpointTable: React.FC<CheckpointTableProps> = ({
  routeName,
  checkpoints,
  selectedCheckpointNumber,
  explorationHourOffset,
  onSelectCheckpoint,
}) => {
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All');
  const [sortField, setSortField] = useState<SortField>('checkpoint');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const enriched = useMemo(() => {
    return checkpoints.map((cp) => ({
      cp,
      wx: getCheckpointWeatherForMode(cp, explorationHourOffset),
    }));
  }, [checkpoints, explorationHourOffset]);

  const filteredAndSorted = useMemo(() => {
    const filtered =
      riskFilter === 'All'
        ? enriched
        : enriched.filter((item) => item.wx.combined_risk === riskFilter);

    return [...filtered].sort((a, b) => {
      let diff = 0;
      switch (sortField) {
        case 'distance':
          diff = a.cp.distance_miles - b.cp.distance_miles;
          break;
        case 'wind':
          diff = (a.wx.wind_speed_mph ?? -1) - (b.wx.wind_speed_mph ?? -1);
          break;
        case 'rain':
          diff = (a.wx.rain_in_hr ?? -1) - (b.wx.rain_in_hr ?? -1);
          break;
        case 'snow':
          diff = (a.wx.snow_in_hr ?? -1) - (b.wx.snow_in_hr ?? -1);
          break;
        case 'risk':
          diff = (a.wx.combined_risk_score ?? 0) - (b.wx.combined_risk_score ?? 0);
          break;
        default:
          diff = a.cp.checkpoint_number - b.cp.checkpoint_number;
      }
      return sortAsc ? diff : -diff;
    });
  }, [enriched, riskFilter, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = filteredAndSorted.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc((prev) => !prev);
    } else {
      setSortField(field);
      setSortAsc(field === 'checkpoint' || field === 'distance');
    }
    setPage(1);
  };

  return (
    <section
      aria-label="Weather Checkpoint Table"
      className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
            {routeName} — Weather Checkpoints ({filteredAndSorted.length})
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            {explorationHourOffset === null
              ? 'Synchronized with map selection using each checkpoint’s estimated arrival time.'
              : `Previewing forecast snapshot at +${explorationHourOffset}h from departure.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] dark:text-slate-400">
            <Filter className="h-3.5 w-3.5" />
            Risk:
          </span>
          <select
            aria-label="Filter checkpoints by risk level"
            value={riskFilter}
            onChange={(e) => {
              setRiskFilter(e.target.value as 'All' | RiskLevel);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0F172A] focus:border-[#2563EB] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="All">All Levels</option>
            <option value="No Travel">No Travel</option>
            <option value="Severe">Severe</option>
            <option value="High">High</option>
            <option value="Moderate">Moderate</option>
            <option value="Low">Low</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>
      </div>

      {/* Desktop / Tablet Table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-[#64748B] dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
              <th className="rounded-tl-lg px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('checkpoint')}
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#0F172A] dark:hover:text-white"
                >
                  Checkpoint
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('distance')}
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#0F172A] dark:hover:text-white"
                >
                  Distance (mi)
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5 font-semibold">
                {explorationHourOffset === null ? 'Estimated Arrival' : 'Forecast Time'}
              </th>
              <th className="px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('wind')}
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#0F172A] dark:hover:text-white"
                >
                  Wind (mph)
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('rain')}
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#0F172A] dark:hover:text-white"
                >
                  Rain (in/hr)
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('snow')}
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#0F172A] dark:hover:text-white"
                >
                  Snow (in/hr)
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className="rounded-tr-lg px-3 py-2.5">
                <button
                  type="button"
                  onClick={() => handleSort('risk')}
                  className="inline-flex items-center gap-1 font-semibold hover:text-[#0F172A] dark:hover:text-white"
                >
                  Overall Risk
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleRows.map(({ cp, wx }) => {
              const selected = cp.checkpoint_number === selectedCheckpointNumber;
              return (
                <tr
                  key={cp.checkpoint_number}
                  onClick={() => onSelectCheckpoint(cp)}
                  className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                    selected
                      ? 'bg-blue-50/80 ring-1 ring-inset ring-[#2563EB]/30 dark:bg-blue-950/40'
                      : ''
                  }`}
                >
                  <td className="px-3 py-3 font-semibold text-[#0F172A] dark:text-white">
                    #{cp.checkpoint_number}
                    {cp.is_origin ? ' · Origin' : cp.is_destination ? ' · Dest' : ''}
                  </td>
                  <td className="px-3 py-3 font-mono font-medium">
                    {cp.distance_miles.toFixed(1)} mi
                  </td>
                  <td className="px-3 py-3 text-[#64748B] dark:text-slate-300">
                    {formatTimestamp(
                      explorationHourOffset === null ? cp.eta_iso : wx.timestamp_iso
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono">
                    {wx.wind_speed_mph !== null ? `${wx.wind_speed_mph.toFixed(1)} mph` : 'N/A'}
                  </td>
                  <td className="px-3 py-3 font-mono">
                    {wx.rain_in_hr !== null ? `${wx.rain_in_hr.toFixed(2)} in/hr` : 'N/A'}
                  </td>
                  <td className="px-3 py-3 font-mono">
                    {wx.snow_in_hr !== null ? `${wx.snow_in_hr.toFixed(2)} in/hr` : 'N/A'}
                  </td>
                  <td className="px-3 py-3">
                    <RiskBadge risk={wx.combined_risk} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="space-y-2.5 md:hidden">
        {visibleRows.map(({ cp, wx }) => {
          const selected = cp.checkpoint_number === selectedCheckpointNumber;
          return (
            <button
              key={cp.checkpoint_number}
              type="button"
              onClick={() => onSelectCheckpoint(cp)}
              className={`w-full rounded-xl border p-3.5 text-left text-xs transition-colors ${
                selected
                  ? 'border-[#2563EB] bg-blue-50/60 dark:border-blue-400 dark:bg-blue-950/40'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0F172A] dark:text-white">
                  Checkpoint #{cp.checkpoint_number} · {cp.distance_miles.toFixed(1)} mi
                </span>
                <RiskBadge risk={wx.combined_risk} />
              </div>
              <div className="mt-1 text-[11px] text-[#64748B] dark:text-slate-400">
                {explorationHourOffset === null ? 'ETA: ' : 'Forecast: '}
                {formatTimestamp(explorationHourOffset === null ? cp.eta_iso : wx.timestamp_iso)}
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-2 font-mono text-[11px] dark:border-slate-800">
                <div>
                  <span className="block font-sans text-[10px] text-[#64748B]">Wind</span>
                  {wx.wind_speed_mph !== null ? `${wx.wind_speed_mph.toFixed(1)} mph` : 'N/A'}
                </div>
                <div>
                  <span className="block font-sans text-[10px] text-[#64748B]">Rain</span>
                  {wx.rain_in_hr !== null ? `${wx.rain_in_hr.toFixed(2)} in/hr` : 'N/A'}
                </div>
                <div>
                  <span className="block font-sans text-[10px] text-[#64748B]">Snow</span>
                  {wx.snow_in_hr !== null ? `${wx.snow_in_hr.toFixed(2)} in/hr` : 'N/A'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {visibleRows.length === 0 && (
        <p className="py-8 text-center text-xs text-[#64748B] dark:text-slate-400">
          No checkpoints match the selected risk filter.
        </p>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <span className="text-[#64748B] dark:text-slate-400">
            Page {safePage} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-50 dark:border-slate-700"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium disabled:opacity-50 dark:border-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
