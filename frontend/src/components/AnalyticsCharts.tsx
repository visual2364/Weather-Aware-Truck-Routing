import React from 'react';
import { CheckCircle2, Info } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RecommendationSummary, RouteOption } from '../types/routing';
import { formatDuration, getCheckpointWeatherForMode } from '../utils/risk';

interface AnalyticsChartsProps {
  routes: RouteOption[];
  recommendation: RecommendationSummary;
  selectedRoute: RouteOption;
  selectedRouteId: string;
  explorationHourOffset: number | null;
  darkMode: boolean;
  onSelectRoute: (routeId: string) => void;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({
  routes,
  recommendation,
  selectedRoute,
  selectedRouteId,
  explorationHourOffset,
  darkMode,
  onSelectRoute,
}) => {
  const axisTickColor = darkMode ? '#94A3B8' : '#64748B';
  const gridStroke = darkMode ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
    borderColor: darkMode ? '#334155' : '#E2E8F0',
    borderRadius: '12px',
    color: darkMode ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
  };

  const exposureData = routes.map((r) => ({
    name: r.name,
    Low: r.summary.low_risk_miles,
    Moderate: r.summary.moderate_risk_miles,
    High: r.summary.high_risk_miles,
    Severe: r.summary.severe_risk_miles,
    'No Travel': r.summary.no_travel_miles,
    Unavailable: r.summary.unavailable_weather_miles,
  }));

  const profileData = selectedRoute.checkpoints.map((cp) => {
    const wx = getCheckpointWeatherForMode(cp, explorationHourOffset);
    return {
      mileLabel: `${cp.distance_miles.toFixed(0)} mi`,
      windMph: wx.wind_speed_mph,
      riskScore: wx.combined_risk_score,
    };
  });

  return (
    <section aria-label="Corridor Analytics and Route Ranking" className="space-y-5">
      <div>
        <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
          Corridor Weather Analytics &amp; Ranking
        </h2>
        <p className="text-xs text-[#64748B] dark:text-slate-400">
          Quantitative risk-mile exposure, wind speed profile, combined risk progression, and ranking criteria.
        </p>
      </div>

      {/* Row 1: Risk Exposure Bar Chart + Route Ranking Table */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] xl:col-span-6">
          <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
            Risk Exposure Breakdown by Route
          </h3>
          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
            Non-overlapping Voronoi checkpoint segment miles per risk tier
          </p>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={exposureData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: axisTickColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisTickColor }} unit=" mi" />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: unknown, name: unknown) => [
                    typeof v === 'number' ? `${v} mi` : 'N/A',
                    String(name ?? ''),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Low" stackId="risk" fill="#16A34A" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Moderate" stackId="risk" fill="#EAB308" />
                <Bar dataKey="High" stackId="risk" fill="#F97316" />
                <Bar dataKey="Severe" stackId="risk" fill="#DC2626" />
                <Bar dataKey="No Travel" stackId="risk" fill="#7F1D1D" />
                <Bar dataKey="Unavailable" stackId="risk" fill="#64748B" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] xl:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                Route Ranking Comparison Table
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                Priority: Severe mi → High mi → Avg Risk Score → Travel Duration
              </p>
            </div>
            <Info className="h-4 w-4 shrink-0 text-[#64748B]" />
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[#64748B] dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 font-semibold">Rank</th>
                  <th className="pb-2.5 font-semibold">Route</th>
                  <th className="pb-2.5 font-semibold">Severe</th>
                  <th className="pb-2.5 font-semibold">High</th>
                  <th className="pb-2.5 font-semibold">Avg Score</th>
                  <th className="pb-2.5 font-semibold">Travel Time</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recommendation.ranking.map((row) => (
                  <tr
                    key={row.route_id}
                    onClick={() => onSelectRoute(row.route_id)}
                    className={`cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                      row.route_id === selectedRouteId ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                    }`}
                  >
                    <td className="py-3 font-mono font-bold text-[#0F172A] dark:text-white">
                      #{row.rank}
                    </td>
                    <td className="py-3 font-semibold text-[#0F172A] dark:text-white">
                      {row.route_name}
                    </td>
                    <td className="py-3 font-mono font-semibold text-red-600 dark:text-red-400">
                      {row.severe_risk_miles.toFixed(1)} mi
                    </td>
                    <td className="py-3 font-mono font-semibold text-orange-600 dark:text-orange-400">
                      {row.high_risk_miles.toFixed(1)} mi
                    </td>
                    <td className="py-3 font-mono">
                      {row.average_risk_score !== null ? row.average_risk_score.toFixed(2) : 'N/A'}
                    </td>
                    <td className="py-3 font-mono">{formatDuration(row.duration_seconds)}</td>
                    <td className="py-3">
                      {row.is_recommended ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#0D9488] dark:text-teal-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Recommended
                        </span>
                      ) : !row.is_safe ? (
                        <span className="font-bold text-rose-700 dark:text-rose-400">
                          Unsafe
                        </span>
                      ) : (
                        <span className="text-[#64748B] dark:text-slate-400">Alternative</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Row 2: Wind Speed Profile + Combined Risk Profile for Selected Route */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] xl:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
                {selectedRoute.name} — Wind Speed Profile
              </h3>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                Sustained wind speed (mph) across corridor mileposts
                {explorationHourOffset !== null ? ` at +${explorationHourOffset}h` : ' at truck ETA'}
              </p>
            </div>
          </div>

          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={profileData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="mileLabel" tick={{ fontSize: 11, fill: axisTickColor }} />
                <YAxis tick={{ fontSize: 11, fill: axisTickColor }} unit=" mph" />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: unknown) => [
                    typeof v === 'number' ? `${v.toFixed(1)} mph` : 'Unavailable',
                    'Wind Speed',
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="windMph"
                  name="Wind Speed (mph)"
                  stroke="#2563EB"
                  strokeWidth={2}
                  fill="#2563EB"
                  fillOpacity={0.14}
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A] xl:col-span-6">
          <div>
            <h3 className="text-sm font-bold text-[#0F172A] dark:text-white">
              {selectedRoute.name} — Combined Weather Risk Profile
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Combined checkpoint risk score (1 = Low, 2 = Moderate, 3 = High, 4 = Severe, 5 = No Travel)
            </p>
          </div>

          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={profileData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="mileLabel" tick={{ fontSize: 11, fill: axisTickColor }} />
                <YAxis
                  domain={[0, 5]}
                  ticks={[1, 2, 3, 4, 5]}
                  tick={{ fontSize: 11, fill: axisTickColor }}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: unknown) => [
                    typeof v === 'number' ? `${v} / 5` : 'Unavailable',
                    'Risk Score',
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="stepAfter"
                  dataKey="riskScore"
                  name="Combined Risk Score (1–5)"
                  stroke="#0D9488"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#0D9488' }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
};
