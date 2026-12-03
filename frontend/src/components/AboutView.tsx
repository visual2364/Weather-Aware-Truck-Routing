import React from 'react';
import { Award, CloudRain, Scale, ShieldAlert, Wind } from 'lucide-react';

export const AboutView: React.FC = () => {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
        <h2 className="text-lg font-bold text-[#0F172A] dark:text-white">
          Weather-Aware Truck Routing Methodology
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#64748B] dark:text-slate-300">
          WeatherRoute evaluates heavy-duty truck corridors by sampling route geometry at 10, 25,
          or 50-mile checkpoints, interpolating each checkpoint’s estimated arrival time (ETA),
          matching the closest hourly weather forecast from Open-Meteo, and applying load-weight
          stability overrides before ranking corridors transparently.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
            <Wind className="h-4 w-4 text-[#2563EB]" />
            Wind &amp; Load-Weight Risk Thresholds
          </div>
          <ul className="mt-3 space-y-2 text-xs text-[#64748B] dark:text-slate-300">
            <li>• Below 25 mph: <strong className="text-[#0F172A] dark:text-white">Low (1)</strong></li>
            <li>• 25–34 mph: <strong className="text-[#0F172A] dark:text-white">Moderate (2)</strong></li>
            <li>
              • 35–44 mph: <strong className="text-[#0F172A] dark:text-white">High (3)</strong> — escalates to{' '}
              <strong className="text-red-600 dark:text-red-400">Severe (4)</strong> if load &gt; 40,000 lbs
            </li>
            <li>
              • 45–54 mph: <strong className="text-[#0F172A] dark:text-white">Severe (4)</strong> — escalates to{' '}
              <strong className="text-rose-800 dark:text-rose-300">No Travel (5)</strong> if load &gt; 30,000 lbs
            </li>
            <li>• 55 mph or above: <strong className="text-rose-800 dark:text-rose-300">No Travel (5)</strong> for every truck load</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
            <CloudRain className="h-4 w-4 text-[#0D9488]" />
            Precipitation Risk Thresholds
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 text-xs text-[#64748B] dark:text-slate-300 sm:grid-cols-2">
            <div>
              <p className="font-semibold text-[#0F172A] dark:text-slate-100">Rainfall (in/hr)</p>
              <ul className="mt-1 space-y-1">
                <li>• &lt; 0.10: Low</li>
                <li>• 0.10 to &lt; 0.25: Moderate</li>
                <li>• 0.25 to &lt; 0.50: High</li>
                <li>• 0.50 to 1.00: Severe</li>
                <li>• &gt; 1.00: No Travel</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#0F172A] dark:text-slate-100">Snowfall (in/hr)</p>
              <ul className="mt-1 space-y-1">
                <li>• &lt; 0.5: Low</li>
                <li>• 0.5 to &lt; 1.0: Moderate</li>
                <li>• 1.0 to &lt; 2.0: High</li>
                <li>• 2.0 to 3.0: Severe</li>
                <li>• &gt; 3.0: No Travel</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
            <Award className="h-4 w-4 text-[#0D9488]" />
            Lexicographical Recommendation Priority
          </div>
          <ol className="mt-3 list-inside list-decimal space-y-1.5 text-xs text-[#64748B] dark:text-slate-300">
            <li>Safety Gate: Routes with No-Travel conditions are excluded when a safe route exists.</li>
            <li>Fewest Severe-risk miles.</li>
            <li>Fewest High-risk miles.</li>
            <li>Lowest average numeric risk score (1–5).</li>
            <li>Shortest estimated travel duration.</li>
          </ol>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A] dark:text-white">
            <Scale className="h-4 w-4 text-[#2563EB]" />
            <ShieldAlert className="h-4 w-4 text-amber-500" />
            Forecast Coverage &amp; Limitations
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[#64748B] dark:text-slate-300">
            Risk miles are attributed using midpoint Voronoi spans along cumulative route miles so
            total attributed miles equal total route miles with zero double-counting. Missing or
            out-of-horizon weather data is classified as <strong>Unknown</strong> and never
            silently treated as Low risk. OpenRouteService restricts alternative-route generation on
            longer corridors (&gt;100 km on public tiers), returning the primary HGV route with an
            explanatory notice.
          </p>
        </div>
      </div>
    </div>
  );
};
