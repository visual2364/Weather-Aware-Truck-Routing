import React, { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  CheckCircle2,
  Eye,
  Focus,
  Layers,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet';
import { Checkpoint, LocationSuggestion, RouteOption } from '../types/routing';
import {
  formatDuration,
  formatTimestamp,
  formatWeight,
  getCheckpointWeatherForMode,
  RISK_COLORS,
  ROUTE_STYLES,
} from '../utils/risk';
import { HeatmapLegendBar, WeatherHeatmapLayer } from './WeatherHeatmap';

interface MapControllerProps {
  bounds: L.LatLngBoundsExpression | null;
  fitTrigger: number;
}

const MapController: React.FC<MapControllerProps> = ({ bounds, fitTrigger }) => {
  const map = useMap();

  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }
  }, [map, bounds, fitTrigger]);

  return null;
};

interface MapControlsOverlayProps {
  onFitAll: () => void;
  onFitSelected: () => void;
}

const MapControlsOverlay: React.FC<MapControlsOverlayProps> = ({
  onFitAll,
  onFitSelected,
}) => {
  const map = useMap();
  return (
    <div className="leaflet-top leaflet-right pointer-events-auto m-3 flex flex-col gap-1.5">
      <button
        type="button"
        onClick={() => map.zoomIn()}
        title="Zoom in"
        aria-label="Zoom in"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-[#0F172A] shadow-md backdrop-blur transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A]/95 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <Plus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => map.zoomOut()}
        title="Zoom out"
        aria-label="Zoom out"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-[#0F172A] shadow-md backdrop-blur transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A]/95 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <Minus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onFitSelected}
        title="Fit selected route"
        aria-label="Fit selected route"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-[#2563EB] shadow-md backdrop-blur transition-colors hover:bg-blue-50 dark:border-slate-700 dark:bg-[#0F172A]/95 dark:text-blue-400 dark:hover:bg-slate-800"
      >
        <Focus className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onFitAll}
        title="Fit all routes in view"
        aria-label="Fit to route"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white/95 text-[#0F172A] shadow-md backdrop-blur transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A]/95 dark:text-slate-100 dark:hover:bg-slate-800"
      >
        <Maximize2 className="h-4 w-4" />
      </button>
    </div>
  );
};

function createEndpointIcon(tag: string, colorHex: string): L.DivIcon {
  return L.divIcon({
    className: 'weather-checkpoint-marker',
    html: `<div style="display:flex;align-items:center;gap:4px;padding:3px 8px;border-radius:9999px;background:${colorHex};color:#fff;font-weight:700;font-size:11px;letter-spacing:0.03em;border:2px solid #fff;box-shadow:0 3px 10px rgba(15,23,42,0.35);white-space:nowrap;">${tag}</div>`,
    iconSize: [54, 24],
    iconAnchor: [27, 12],
  });
}

function createDirectionArrowIcon(angleDeg: number, colorHex: string): L.DivIcon {
  return L.divIcon({
    className: 'weather-checkpoint-marker',
    html: `<div style="transform:rotate(${angleDeg}deg);display:flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:9999px;background:#fff;border:2px solid ${colorHex};color:${colorHex};font-size:10px;font-weight:800;box-shadow:0 2px 6px rgba(15,23,42,0.28);">▲</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function computeBearingDeg(p1: [number, number], p2: [number, number]): number {
  const dLon = p2[1] - p1[1];
  const dLat = p2[0] - p1[0];
  const rad = Math.atan2(dLon, dLat);
  return (rad * 180) / Math.PI;
}

interface RouteMapProps {
  origin: LocationSuggestion;
  destination: LocationSuggestion;
  routes: RouteOption[];
  selectedRouteId: string;
  selectedCheckpointNumber: number | null;
  loadWeightLbs: number;
  explorationHourOffset: number | null;
  onSelectRoute: (routeId: string) => void;
  onSelectCheckpoint: (routeId: string, cp: Checkpoint) => void;
}

export const RouteMap: React.FC<RouteMapProps> = ({
  origin,
  destination,
  routes,
  selectedRouteId,
  selectedCheckpointNumber,
  loadWeightLbs,
  explorationHourOffset,
  onSelectRoute,
  onSelectCheckpoint,
}) => {
  const [visibleRouteIds, setVisibleRouteIds] = useState<Record<string, boolean>>({});
  const [showHeatmap, setShowHeatmap] = useState(true);
  const [fitMode, setFitMode] = useState<'all' | 'selected'>('all');
  const [fitTrigger, setFitTrigger] = useState(0);

  useEffect(() => {
    const initial: Record<string, boolean> = {};
    routes.forEach((r) => {
      initial[r.id] = true;
    });
    setVisibleRouteIds(initial);
    setFitMode('all');
    setFitTrigger((n) => n + 1);
  }, [routes]);

  const selectedRoute = routes.find((r) => r.id === selectedRouteId) || routes[0];

  const bounds = useMemo<L.LatLngBoundsExpression | null>(() => {
    const pts: [number, number][] = [];
    if (fitMode === 'selected' && selectedRoute) {
      selectedRoute.coordinates.forEach((c) => pts.push(c));
    } else {
      routes.forEach((r) => {
        if (visibleRouteIds[r.id] !== false) {
          r.coordinates.forEach((c) => pts.push(c));
        }
      });
    }
    if (pts.length === 0) {
      pts.push([origin.lat, origin.lon], [destination.lat, destination.lon]);
    }
    return pts;
  }, [routes, visibleRouteIds, fitMode, selectedRoute, origin, destination]);

  const originIcon = useMemo(() => createEndpointIcon('ORIGIN', '#0D9488'), []);
  const destIcon = useMemo(() => createEndpointIcon('DEST', '#0F172A'), []);

  const toggleRouteVisibility = (routeId: string) => {
    setVisibleRouteIds((prev) => ({
      ...prev,
      [routeId]: prev[routeId] === false,
    }));
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
      {/* Map Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/90 bg-white px-4 py-3 dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#0F172A] dark:text-slate-200">
            <Eye className="h-3.5 w-3.5 text-[#2563EB]" />
            Corridors:
          </span>
          {routes.map((r, idx) => {
            const style = ROUTE_STYLES[idx % ROUTE_STYLES.length];
            const routeColor = r.is_recommended ? '#0D9488' : style.color;
            const isVisible = visibleRouteIds[r.id] !== false;
            const isSelected = r.id === selectedRouteId;

            return (
              <div key={r.id} className="inline-flex items-center overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => onSelectRoute(r.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#0F172A] text-white dark:bg-[#2563EB]'
                      : 'bg-white text-[#0F172A] hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full ring-1 ring-white/50"
                    style={{ backgroundColor: routeColor }}
                  />
                  <span>{r.name}</span>
                  <span className="font-mono text-[10px] opacity-80">
                    {r.summary.total_distance_miles.toFixed(0)}mi
                  </span>
                  {r.is_recommended && (
                    <CheckCircle2 className="h-3.5 w-3.5 text-teal-400" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => toggleRouteVisibility(r.id)}
                  title={isVisible ? `Hide ${r.name}` : `Show ${r.name}`}
                  aria-label={isVisible ? `Hide ${r.name}` : `Show ${r.name}`}
                  className={`border-l border-slate-200 px-2 py-1.5 text-[10px] font-bold transition-colors dark:border-slate-700 ${
                    isVisible
                      ? 'bg-slate-50 text-[#0F172A] hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200'
                      : 'bg-slate-100 text-slate-400 line-through dark:bg-slate-950'
                  }`}
                >
                  {isVisible ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowHeatmap((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
            showHeatmap
              ? 'border-[#0D9488]/40 bg-teal-50 text-[#0D9488] dark:border-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
              : 'border-slate-200 bg-white text-[#64748B] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          {showHeatmap ? 'Heatmap: ON' : 'Heatmap: OFF'}
        </button>
      </div>

      {/* Primary Interactive Map Canvas */}
      <div className="relative h-[400px] w-full sm:h-[500px] lg:h-[580px]">
        <MapContainer
          center={[origin.lat, origin.lon]}
          zoom={7}
          zoomControl={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapController bounds={bounds} fitTrigger={fitTrigger} />
          <MapControlsOverlay
            onFitAll={() => {
              setFitMode('all');
              setFitTrigger((n) => n + 1);
            }}
            onFitSelected={() => {
              setFitMode('selected');
              setFitTrigger((n) => n + 1);
            }}
          />

          {/* Corridor Weather Heatmap for the inspected route */}
          {selectedRoute && visibleRouteIds[selectedRoute.id] !== false && (
            <WeatherHeatmapLayer
              route={selectedRoute}
              explorationHourOffset={explorationHourOffset}
              visible={showHeatmap}
            />
          )}

          {/* Route Polylines & Direction Indicators */}
          {routes.map((route, idx) => {
            if (visibleRouteIds[route.id] === false) return null;
            const style = ROUTE_STYLES[idx % ROUTE_STYLES.length];
            const routeColor = route.is_recommended ? '#0D9488' : style.color;
            const isSelected = route.id === selectedRouteId;
            const midIdx = Math.floor(route.coordinates.length / 2);
            const p1 = route.coordinates[Math.max(0, midIdx - 1)];
            const p2 = route.coordinates[Math.min(route.coordinates.length - 1, midIdx)];
            const bearing = p1 && p2 ? computeBearingDeg(p1, p2) : 0;

            return (
              <React.Fragment key={route.id}>
                {(route.is_recommended || isSelected) && (
                  <Polyline
                    positions={route.coordinates}
                    pathOptions={{
                      color: route.is_recommended ? '#14B8A6' : '#2563EB',
                      weight: 12,
                      opacity: 0.26,
                    }}
                  />
                )}
                <Polyline
                  positions={route.coordinates}
                  pathOptions={{
                    color: routeColor,
                    weight: isSelected || route.is_recommended ? 5.5 : 3.5,
                    opacity: isSelected ? 0.96 : 0.72,
                    dashArray: route.is_recommended ? undefined : style.dashArray,
                  }}
                  eventHandlers={{
                    click: () => onSelectRoute(route.id),
                  }}
                />
                {p2 && (
                  <Marker
                    position={p2}
                    icon={createDirectionArrowIcon(bearing, routeColor)}
                    interactive={false}
                  />
                )}
              </React.Fragment>
            );
          })}

          {/* Clickable Checkpoint Markers */}
          {routes.map((route) => {
            if (visibleRouteIds[route.id] === false) return null;
            const isSelectedRoute = route.id === selectedRouteId;
            return route.checkpoints.map((cp) => {
              const wx = getCheckpointWeatherForMode(cp, explorationHourOffset);
              const riskHex = RISK_COLORS[wx.combined_risk]?.hex || RISK_COLORS.Unknown.hex;
              const isSelectedCp =
                isSelectedRoute && cp.checkpoint_number === selectedCheckpointNumber;

              return (
                <CircleMarker
                  key={`${route.id}-cp-${cp.checkpoint_number}`}
                  center={[cp.lat, cp.lon]}
                  radius={isSelectedCp ? 10 : isSelectedRoute ? 7 : 4.5}
                  pathOptions={{
                    color: isSelectedCp ? '#2563EB' : '#FFFFFF',
                    weight: isSelectedCp ? 3 : 2,
                    fillColor: riskHex,
                    fillOpacity: isSelectedRoute ? 0.96 : 0.68,
                  }}
                  eventHandlers={{
                    click: () => onSelectCheckpoint(route.id, cp),
                  }}
                >
                  <Popup>
                    <div className="min-w-[235px] space-y-2 text-xs">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5 dark:border-slate-700">
                        <div>
                          <div className="font-bold text-[#0F172A] dark:text-white">
                            {route.name} · Checkpoint #{cp.checkpoint_number}
                          </div>
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                            {cp.distance_miles.toFixed(1)} mi · {formatDuration(cp.elapsed_seconds)} elapsed
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                          style={{ backgroundColor: riskHex }}
                        >
                          {wx.combined_risk}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                        <span className="text-[#64748B] dark:text-slate-400">
                          {explorationHourOffset === null ? 'ETA:' : 'Snapshot:'}
                        </span>
                        <span className="font-medium text-[#0F172A] dark:text-slate-100">
                          {formatTimestamp(
                            explorationHourOffset === null ? cp.eta_iso : wx.timestamp_iso
                          )}
                        </span>
                        <span className="text-[#64748B] dark:text-slate-400">Wind:</span>
                        <span className="font-mono font-semibold">
                          {wx.wind_speed_mph !== null
                            ? `${wx.wind_speed_mph.toFixed(1)} mph (${wx.wind_risk})`
                            : 'Unavailable'}
                        </span>
                        <span className="text-[#64748B] dark:text-slate-400">Rain:</span>
                        <span className="font-mono font-semibold">
                          {wx.rain_in_hr !== null
                            ? `${wx.rain_in_hr.toFixed(2)} in/hr (${wx.rain_risk})`
                            : 'Unavailable'}
                        </span>
                        <span className="text-[#64748B] dark:text-slate-400">Snow:</span>
                        <span className="font-mono font-semibold">
                          {wx.snow_in_hr !== null
                            ? `${wx.snow_in_hr.toFixed(2)} in/hr (${wx.snow_risk})`
                            : 'Unavailable'}
                        </span>
                        <span className="text-[#64748B] dark:text-slate-400">Load Weight:</span>
                        <span className="font-mono font-semibold">{formatWeight(loadWeightLbs)}</span>
                      </div>
                    </div>
                  </Popup>
                </CircleMarker>
              );
            });
          })}

          {/* Origin & Destination Markers */}
          <Marker position={[origin.lat, origin.lon]} icon={originIcon}>
            <Popup>
              <div className="text-xs">
                <div className="font-bold text-[#0D9488]">Origin</div>
                <div className="mt-0.5 font-medium">{origin.label}</div>
              </div>
            </Popup>
          </Marker>

          <Marker position={[destination.lat, destination.lon]} icon={destIcon}>
            <Popup>
              <div className="text-xs">
                <div className="font-bold text-[#0F172A] dark:text-white">Destination</div>
                <div className="mt-0.5 font-medium">{destination.label}</div>
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>

      <HeatmapLegendBar />
    </div>
  );
};
