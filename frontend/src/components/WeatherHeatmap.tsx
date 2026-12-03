import React from 'react';
import { Circle, Polyline } from 'react-leaflet';
import { RouteOption } from '../types/routing';
import { getCheckpointWeatherForMode, RISK_COLORS } from '../utils/risk';

interface WeatherHeatmapLayerProps {
  route: RouteOption;
  explorationHourOffset: number | null;
  visible: boolean;
}

/**
 * Renders a corridor weather-risk heatmap overlay along the inspected route using
 * discrete forecast checkpoint samples. Areas between checkpoints are corridor
 * visualizations only, not direct ground weather observations.
 */
export const WeatherHeatmapLayer: React.FC<WeatherHeatmapLayerProps> = ({
  route,
  explorationHourOffset,
  visible,
}) => {
  if (!visible || !route.checkpoints.length) return null;

  const cps = route.checkpoints;

  return (
    <>
      {cps.slice(0, -1).map((cp, idx) => {
        const next = cps[idx + 1];
        const wxCurrent = getCheckpointWeatherForMode(cp, explorationHourOffset);
        const wxNext = getCheckpointWeatherForMode(next, explorationHourOffset);
        const scoreA = wxCurrent.combined_risk_score ?? 0;
        const scoreB = wxNext.combined_risk_score ?? 0;
        const dominantRisk = scoreA >= scoreB ? wxCurrent.combined_risk : wxNext.combined_risk;
        const color = RISK_COLORS[dominantRisk]?.hex || RISK_COLORS.Unknown.hex;

        return (
          <Polyline
            key={`heat-seg-${route.id}-${cp.checkpoint_number}`}
            positions={[
              [cp.lat, cp.lon],
              [next.lat, next.lon],
            ]}
            pathOptions={{
              color,
              weight: 28,
              opacity: 0.2,
              lineCap: 'round',
              interactive: false,
            }}
          />
        );
      })}

      {cps.map((cp) => {
        const wx = getCheckpointWeatherForMode(cp, explorationHourOffset);
        const color = RISK_COLORS[wx.combined_risk]?.hex || RISK_COLORS.Unknown.hex;

        return (
          <React.Fragment key={`heat-rad-${route.id}-${cp.checkpoint_number}`}>
            <Circle
              center={[cp.lat, cp.lon]}
              radius={12000}
              pathOptions={{
                stroke: false,
                fillColor: color,
                fillOpacity: 0.14,
                interactive: false,
              }}
            />
            <Circle
              center={[cp.lat, cp.lon]}
              radius={5500}
              pathOptions={{
                stroke: false,
                fillColor: color,
                fillOpacity: 0.25,
                interactive: false,
              }}
            />
          </React.Fragment>
        );
      })}
    </>
  );
};

export const HeatmapLegendBar: React.FC = () => {
  const items: { label: string; color: string }[] = [
    { label: 'Low', color: RISK_COLORS.Low.hex },
    { label: 'Moderate', color: RISK_COLORS.Moderate.hex },
    { label: 'High', color: RISK_COLORS.High.hex },
    { label: 'Severe', color: RISK_COLORS.Severe.hex },
    { label: 'No Travel', color: RISK_COLORS['No Travel'].hex },
    { label: 'Unavailable', color: RISK_COLORS.Unknown.hex },
  ];

  return (
    <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50/90 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/80 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5">
        <span className="font-semibold text-[#0F172A] dark:text-slate-200">
          Risk Legend:
        </span>
        {items.map((item) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full ring-1 ring-black/10"
              style={{ backgroundColor: item.color }}
            />
            <span className="font-medium text-[#64748B] dark:text-slate-300">
              {item.label}
            </span>
          </span>
        ))}
      </div>
      <p className="text-[11px] text-[#64748B] dark:text-slate-400">
        Corridor shading reflects discrete forecast samples at route checkpoints, not direct ground measurements.
      </p>
    </div>
  );
};
