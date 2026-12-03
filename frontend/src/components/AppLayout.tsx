import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { DashboardHeader } from './DashboardHeader';
import { Sidebar } from './Sidebar';

interface AppLayoutProps {
  children: React.ReactNode;
  demoMode: boolean;
  orsConfigured: boolean | null;
  analyzedAtIso: string | null;
  isDemoResult: boolean | null;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  children,
  demoMode,
  orsConfigured,
  analyzedAtIso,
  isDemoResult,
}) => {
  const { darkMode, setDarkMode } = useTheme();
  const { isAuthenticated, saveUserPreferences } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleToggleDarkMode = () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    if (isAuthenticated) {
      saveUserPreferences({ theme_preference: nextDark ? 'dark' : 'light' }).catch(() => {
        // Keep local toggle responsive even if background sync fails
      });
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F1F5F9] text-[#0F172A] transition-colors dark:bg-[#0B1120] dark:text-slate-100">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        darkMode={darkMode}
        onToggleDarkMode={handleToggleDarkMode}
        demoMode={demoMode}
        orsConfigured={orsConfigured}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          darkMode={darkMode}
          onToggleDarkMode={handleToggleDarkMode}
          demoMode={demoMode}
          orsConfigured={orsConfigured}
          analyzedAtIso={analyzedAtIso}
          isDemoResult={isDemoResult}
        />

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
};
