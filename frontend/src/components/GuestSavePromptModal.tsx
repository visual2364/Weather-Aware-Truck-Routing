import React from 'react';
import { Bookmark, LogIn, UserPlus, X } from 'lucide-react';
import { Link } from 'react-router-dom';

interface GuestSavePromptModalProps {
  open: boolean;
  onClose: () => void;
}

export const GuestSavePromptModal: React.FC<GuestSavePromptModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-save-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-[#0F172A]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400">
              <Bookmark className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="guest-save-title"
                className="text-base font-bold text-[#0F172A] dark:text-white"
              >
                Sign in to Save Routes
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-slate-400">
                You are currently evaluating WeatherRoute as a guest. Create a free account or sign
                in to bookmark corridors, access route analysis history, and store truck load
                preferences. Your current analysis remains available on the dashboard.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close prompt"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Continue as Guest
          </button>
          <Link
            to="/signup"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0D9488] bg-teal-50 px-4 py-2 text-xs font-semibold text-[#0D9488] hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Create Account
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <LogIn className="h-3.5 w-3.5" />
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
