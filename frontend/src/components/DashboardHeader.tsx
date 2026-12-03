import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Clock,
  FlaskConical,
  History,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Radio,
  Settings,
  Sun,
  User,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formatTimestamp } from '../utils/risk';

interface DashboardHeaderProps {
  onOpenMobileMenu: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  demoMode: boolean;
  orsConfigured: boolean | null;
  analyzedAtIso: string | null;
  isDemoResult: boolean | null;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  onOpenMobileMenu,
  darkMode,
  onToggleDarkMode,
  demoMode,
  orsConfigured,
  analyzedAtIso,
  isDemoResult,
}) => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const showDemoBadge = isDemoResult ?? demoMode;

  const handleLogout = async () => {
    setMenuOpen(false);
    navigate('/', { replace: true });
    await logout();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0F172A]/95">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-[#0F172A] dark:text-white sm:text-xl">
              Weather-Aware Truck Routing
            </h1>
            <p className="truncate text-xs text-[#64748B] dark:text-slate-400">
              Corridor risk intelligence across arrival-time weather, crosswinds, and cargo stability
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {analyzedAtIso && (
            <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-[#64748B] xl:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
              <Clock className="h-3.5 w-3.5 text-[#2563EB] dark:text-blue-400" />
              <span>Analyzed {formatTimestamp(analyzedAtIso)}</span>
            </div>
          )}

          {showDemoBadge ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-300">
              <FlaskConical className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Demo Mode</span>
              <span className="sm:hidden">Demo</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#0D9488] dark:border-teal-800/70 dark:bg-teal-950/50 dark:text-teal-300">
              <Radio className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Live Mode</span>
              <span className="sm:hidden">Live</span>
            </span>
          )}

          <span
            className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold md:inline-flex ${
              orsConfigured === false
                ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300'
                : 'border-slate-200 bg-white text-[#0F172A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
            }`}
          >
            {orsConfigured === false ? (
              <WifiOff className="h-3.5 w-3.5 text-red-500" />
            ) : (
              <Wifi className="h-3.5 w-3.5 text-[#0D9488]" />
            )}
            {orsConfigured === false
              ? 'ORS Key Missing'
              : orsConfigured === true
                ? 'API Connected'
                : 'Checking API'}
          </span>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Compact User Avatar & Account Dropdown */}
          <div ref={dropdownRef} className="relative">
            {isAuthenticated && user ? (
              <>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Open account menu"
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1 pr-2.5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] font-mono text-[11px] font-bold text-white">
                    {user.initials}
                  </span>
                  <span className="hidden max-w-[110px] truncate sm:inline">
                    {user.full_name}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-[#0F172A]"
                  >
                    <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                      <div className="truncate text-xs font-bold text-[#0F172A] dark:text-white">
                        {user.full_name}
                      </div>
                      <div className="truncate text-[11px] text-[#64748B] dark:text-slate-400">
                        {user.email}
                      </div>
                    </div>

                    <div className="py-1">
                      <Link
                        to="/profile"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <User className="h-3.5 w-3.5 text-[#2563EB]" />
                        User Profile
                      </Link>
                      <Link
                        to="/saved-routes"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Bookmark className="h-3.5 w-3.5 text-[#0D9488]" />
                        Saved Routes
                      </Link>
                      <Link
                        to="/history"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <History className="h-3.5 w-3.5 text-slate-500" />
                        Route History
                      </Link>
                      <Link
                        to="/settings"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Settings className="h-3.5 w-3.5 text-slate-500" />
                        Settings
                      </Link>
                    </div>

                    <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                >
                  <LogIn className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span className="hidden sm:inline">Sign In</span>
                </Link>
                <Link
                  to="/signup"
                  className="hidden items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 sm:inline-flex"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
