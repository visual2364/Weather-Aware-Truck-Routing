import React from 'react';
import { RouteOption } from '../types/routing';
import { RouteComparisonCard } from './RouteComparisonCard';

interface RouteComparisonProps {
  routes: RouteOption[];
  selectedRouteId: string;
  onSelectRoute: (routeId: string) => void;
}

export const RouteComparison: React.FC<RouteComparisonProps> = ({
  routes,
  selectedRouteId,
  onSelectRoute,
}) => {
  return (
    <section aria-label="Route Comparison Cards" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
            Corridor Route Comparison ({routes.length})
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Select a route card to inspect its map corridor, analytics profile, and checkpoints.
          </p>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-4 ${
          routes.length === 1
            ? 'md:grid-cols-1'
            : routes.length === 2
              ? 'md:grid-cols-2'
              : 'md:grid-cols-3'
        }`}
      >
        {routes.map((route, idx) => (
          <RouteComparisonCard
            key={route.id}
            route={route}
            routeIndex={idx}
            selected={route.id === selectedRouteId}
            onSelect={() => onSelectRoute(route.id)}
          />
        ))}
      </div>
    </section>
  );
};
