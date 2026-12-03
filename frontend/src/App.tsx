import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { AboutView } from './components/AboutView';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SystemStatusView } from './components/SystemStatusView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AnalysisDetailPage } from './pages/AnalysisDetailPage';
import { Dashboard } from './pages/Dashboard';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RouteHistoryPage } from './pages/RouteHistoryPage';
import { SavedRoutesPage } from './pages/SavedRoutesPage';
import { SettingsPage } from './pages/SettingsPage';
import { SignupPage } from './pages/SignupPage';
import { extractApiError, fetchHealth } from './services/api';
import { AnalyzeRoutesResponse, HealthStatus } from './types/routing';

const AuthGateSplash: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#F1F5F9] dark:bg-[#0B1120]">
    <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-medium text-[#0F172A] shadow-sm dark:border-slate-800 dark:bg-[#0F172A] dark:text-slate-100">
      <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
      Checking session...
    </div>
  </div>
);

const GuestOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, initializing } = useAuth();
  const [searchParams] = useSearchParams();

  if (initializing) {
    return <AuthGateSplash />;
  }

  if (isAuthenticated) {
    const rawRedirect = searchParams.get('redirect') || '/';
    const safeRedirect =
      rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : '/';
    return <Navigate to={safeRedirect} replace />;
  }

  return <>{children}</>;
};

const AppRoutes: React.FC = () => {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [latestResult, setLatestResult] = useState<AnalyzeRoutesResponse | null>(null);
  const [analyzedAtIso, setAnalyzedAtIso] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const data = await fetchHealth();
      setHealth(data);
    } catch (err) {
      setHealthError(extractApiError(err).message);
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const orsConfigured = health ? health.apis.openrouteservice.configured : null;

  const withLayout = (node: React.ReactNode) => (
    <AppLayout
      demoMode={demoMode}
      orsConfigured={orsConfigured}
      analyzedAtIso={analyzedAtIso}
      isDemoResult={latestResult ? latestResult.is_demo : null}
    >
      {node}
    </AppLayout>
  );

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnlyRoute>
            <LoginPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <GuestOnlyRoute>
            <SignupPage />
          </GuestOnlyRoute>
        }
      />
      <Route
        path="/"
        element={withLayout(
          <Dashboard
            demoMode={demoMode}
            onToggleDemoMode={setDemoMode}
            orsConfigured={orsConfigured}
            result={latestResult}
            onResultChange={setLatestResult}
            onAnalyzedTimestamp={setAnalyzedAtIso}
          />
        )}
      />
      <Route
        path="/planner"
        element={withLayout(
          <Dashboard
            plannerOnly
            demoMode={demoMode}
            onToggleDemoMode={setDemoMode}
            orsConfigured={orsConfigured}
            result={latestResult}
            onResultChange={setLatestResult}
            onAnalyzedTimestamp={setAnalyzedAtIso}
          />
        )}
      />
      <Route path="/about" element={withLayout(<AboutView />)} />
      <Route
        path="/status"
        element={withLayout(
          <SystemStatusView
            health={health}
            loading={healthLoading}
            error={healthError}
            onRefresh={loadHealth}
          />
        )}
      />
      <Route
        path="/saved-routes"
        element={withLayout(
          <ProtectedRoute>
            <SavedRoutesPage />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/saved-routes/:id"
        element={withLayout(
          <ProtectedRoute>
            <AnalysisDetailPage source="saved" />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/history"
        element={withLayout(
          <ProtectedRoute>
            <RouteHistoryPage />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/history/:id"
        element={withLayout(
          <ProtectedRoute>
            <AnalysisDetailPage source="history" />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/profile"
        element={withLayout(
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        )}
      />
      <Route
        path="/settings"
        element={withLayout(
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        )}
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
