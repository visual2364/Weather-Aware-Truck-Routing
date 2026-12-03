import React from 'react';
import {
  Activity,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CloudSun,
  Compass,
  FlaskConical,
  History,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Settings,
  Sun,
  Truck,
  User,
  UserPlus,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  demoMode: boolean;
  orsConfigured: boolean | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  darkMode,
  onToggleDarkMode,
  demoMode,
  orsConfigured,
}) => {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const operationsItems = [
    { to: '/', label: 'Dashboard', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
    { to: '/planner', label: 'Route Planner', icon: <Compass className="h-[18px] w-[18px]" /> },
    {
      to: '/saved-routes',
      label: 'Saved Routes',
      icon: <Bookmark className="h-[18px] w-[18px]" />,
    },
    { to: '/history', label: 'Route History', icon: <History className="h-[18px] w-[18px]" /> },
  ];

  const systemItems = [
    { to: '/about', label: 'About', icon: <Info className="h-[18px] w-[18px]" /> },
    {
      to: '/status',
      label: 'API / System Status',
      icon: <Activity className="h-[18px] w-[18px]" />,
    },
    { to: '/settings', label: 'Settings', icon: <Settings className="h-[18px] w-[18px]" /> },
  ];

  const isRouteActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  const handleLogout = async () => {
    onCloseMobile();
    navigate('/', { replace: true });
    await logout();
  };

  const renderLink = (
    item: { to: string; label: string; icon: React.ReactNode },
    isCompact: boolean
  ) => {
    const active = isRouteActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={onCloseMobile}
        title={isCompact ? item.label : undefined}
        aria-current={active ? 'page' : undefined}
        className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
          isCompact ? 'justify-center px-2' : ''
        } ${
          active
            ? 'bg-[#2563EB] text-white shadow-sm'
            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
        }`}
      >
        <span
          className={`shrink-0 ${
            active ? 'text-white' : 'text-slate-400 group-hover:text-white'
          }`}
        >
          {item.icon}
        </span>
        {!isCompact && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = collapsed && !isMobileDrawer;

    return (
      <div className="flex h-full flex-col bg-[#0F172A] text-slate-200 select-none">
        {/* Brand Header */}
        <div
          className={`flex h-16 items-center border-b border-slate-800/90 px-4 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
        >
          <Link
            to="/"
            onClick={onCloseMobile}
            className="flex items-center gap-3 text-left focus:outline-none"
            title="WeatherRoute Dashboard"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm ring-1 ring-blue-400/30">
              <Truck className="h-4 w-4" />
            </div>
            {!isCompact && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[15px] font-bold tracking-tight text-white">
                    WeatherRoute
                  </span>
                  <CloudSun className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                </div>
                <p className="truncate text-[11px] font-medium text-slate-400">
                  Fleet Weather Intelligence
                </p>
              </div>
            )}
          </Link>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Expand toggle when collapsed on desktop */}
        {isCompact && (
          <div className="flex justify-center border-b border-slate-800/80 py-2">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/70 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Sections */}
        <nav aria-label="Primary Navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Operations
              </p>
            )}
            {operationsItems.map((item) => renderLink(item, isCompact))}
          </div>

          <div className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                System
              </p>
            )}
            {systemItems.map((item) => renderLink(item, isCompact))}
          </div>

          <div className="space-y-1">
            {!isCompact && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Account
              </p>
            )}
            {isAuthenticated && user ? (
              <>
                {renderLink(
                  {
                    to: '/profile',
                    label: 'User Profile',
                    icon: <User className="h-[18px] w-[18px]" />,
                  },
                  isCompact
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  title={isCompact ? 'Logout' : undefined}
                  className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-rose-950/60 hover:text-rose-200 ${
                    isCompact ? 'justify-center px-2' : ''
                  }`}
                >
                  <LogOut className="h-[18px] w-[18px] shrink-0 text-slate-400 group-hover:text-rose-300" />
                  {!isCompact && <span>Logout</span>}
                </button>
              </>
            ) : (
              <>
                {renderLink(
                  {
                    to: '/login',
                    label: 'Sign In',
                    icon: <LogIn className="h-[18px] w-[18px]" />,
                  },
                  isCompact
                )}
                {renderLink(
                  {
                    to: '/signup',
                    label: 'Create Account',
                    icon: <UserPlus className="h-[18px] w-[18px]" />,
                  },
                  isCompact
                )}
              </>
            )}
          </div>
        </nav>

        {/* System Status & Theme Footer */}
        <div className="space-y-2.5 border-t border-slate-800/90 p-3">
          {demoMode ? (
            <div
              title="Demo Mode Active"
              className={`flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 ${
                isCompact ? 'justify-center px-2' : ''
              }`}
            >
              <FlaskConical className="h-4 w-4 shrink-0 text-amber-400" />
              {!isCompact && (
                <div className="min-w-0">
                  <div className="font-semibold text-amber-200">Demo Mode Active</div>
                  <div className="truncate text-[10px] text-amber-300/80">
                    Simulated local test data
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div
              title={
                orsConfigured === false
                  ? 'ORS API Key Missing'
                  : orsConfigured === true
                    ? 'Live APIs Connected'
                    : 'Checking API Status'
              }
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                isCompact ? 'justify-center px-2' : ''
              } ${
                orsConfigured === false
                  ? 'border-red-500/30 bg-red-500/10 text-red-200'
                  : 'border-teal-500/30 bg-teal-500/10 text-teal-200'
              }`}
            >
              {orsConfigured === false ? (
                <WifiOff className="h-4 w-4 shrink-0 text-red-400" />
              ) : (
                <Wifi className="h-4 w-4 shrink-0 text-[#0D9488]" />
              )}
              {!isCompact && (
                <div className="min-w-0">
                  <div className="font-semibold">
                    {orsConfigured === false
                      ? 'ORS Key Required'
                      : orsConfigured === true
                        ? 'Live APIs Ready'
                        : 'Checking APIs...'}
                  </div>
                  <div className="truncate text-[10px] opacity-80">ORS + Open-Meteo</div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`flex w-full items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white ${
              isCompact ? 'justify-center px-2' : 'justify-between'
            }`}
          >
            <span className="flex items-center gap-2">
              {darkMode ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-sky-400" />
              )}
              {!isCompact && <span>{darkMode ? 'Light Theme' : 'Dark Theme'}</span>}
            </span>
            {!isCompact && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                {darkMode ? 'DARK' : 'LIGHT'}
              </span>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden shrink-0 border-r border-slate-800 transition-all duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          collapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {renderSidebarBody(true)}
          </div>
        </div>
      )}
    </>
  );
};
