import React from 'react';
import { AlertTriangle, FlaskConical } from 'lucide-react';

interface ErrorStateProps {
  message: string;
  code?: string;
  onEnableDemoMode?: () => void;
  onDismiss?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  message,
  code,
  onEnableDemoMode,
  onDismiss,
}) => {
  const isMissingKey = code === 'ORS_API_KEY_MISSING';

  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900 shadow-sm dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-100"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <h3 className="text-sm font-bold">
              {isMissingKey ? 'OpenRouteService API Key Not Configured' : 'Route Analysis Error'}
            </h3>
            <p className="mt-1 text-sm text-red-800 dark:text-red-200">{message}</p>
            {isMissingKey && (
              <p className="mt-1.5 text-xs text-red-700 dark:text-red-300">
                Add <code>ORS_API_KEY</code> to your backend <code>.env</code> file for live HGV
                routing, or switch to clearly labeled Demo Mode for local UI testing.
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {isMissingKey && onEnableDemoMode && (
            <button
              type="button"
              onClick={onEnableDemoMode}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              Switch to Demo Mode
            </button>
          )}
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-xl border border-red-300 px-3 py-2 text-xs font-medium text-red-800 hover:bg-red-100 dark:border-red-800 dark:text-red-200 dark:hover:bg-red-900/50"
            >
              Dismiss
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
