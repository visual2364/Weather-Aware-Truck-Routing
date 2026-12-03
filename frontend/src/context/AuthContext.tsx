import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  bootstrapAuthSession,
  fetchProfile,
  loginUser,
  logoutUser,
  registerSessionExpiredHandler,
  registerUser,
  resetBootstrapSessionCache,
  setAccessToken,
  updateProfile,
} from '../services/api';
import { UserProfile } from '../types/routing';
import { useTheme } from './ThemeContext';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: UserProfile | null;
  isAuthenticated: boolean;
  initializing: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: {
    full_name: string;
    email: string;
    password: string;
    confirm_password: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUserProfile: () => Promise<UserProfile | null>;
  saveUserPreferences: (
    payload: Partial<
      Pick<
        UserProfile,
        'full_name' | 'preferred_load_weight' | 'preferred_checkpoint_interval' | 'theme_preference'
      >
    >
  ) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('initializing');
  const [user, setUser] = useState<UserProfile | null>(null);
  const { setDarkMode } = useTheme();
  const setDarkModeRef = useRef(setDarkMode);

  useEffect(() => {
    setDarkModeRef.current = setDarkMode;
  }, [setDarkMode]);

  useEffect(() => {
    registerSessionExpiredHandler(() => {
      setUser(null);
      setAccessToken(null);
      resetBootstrapSessionCache();
      setStatus('unauthenticated');
    });
  }, []);

  // Restore session silently on startup via HttpOnly refresh cookie.
  // Shares one single-flight bootstrap promise across StrictMode remounts.
  useEffect(() => {
    let cancelled = false;

    bootstrapAuthSession()
      .then((restored) => {
        if (cancelled) return;
        if (restored) {
          setUser(restored.user);
          setDarkModeRef.current(restored.user.theme_preference === 'dark');
          setStatus('authenticated');
        } else {
          setUser(null);
          setStatus('unauthenticated');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setUser(null);
        setAccessToken(null);
        setStatus('unauthenticated');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      const res = await loginUser({ email, password });
      setUser(res.user);
      setStatus('authenticated');
      setDarkModeRef.current(res.user.theme_preference === 'dark');
      return res.user;
    },
    []
  );

  const register = useCallback(
    async (payload: {
      full_name: string;
      email: string;
      password: string;
      confirm_password: string;
    }): Promise<UserProfile> => {
      const res = await registerUser(payload);
      setUser(res.user);
      setStatus('authenticated');
      setDarkModeRef.current(res.user.theme_preference === 'dark');
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const refreshUserProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      const profile = await fetchProfile();
      setUser(profile);
      setStatus('authenticated');
      return profile;
    } catch {
      return null;
    }
  }, []);

  const saveUserPreferences = useCallback(
    async (
      payload: Partial<
        Pick<
          UserProfile,
          'full_name' | 'preferred_load_weight' | 'preferred_checkpoint_interval' | 'theme_preference'
        >
      >
    ): Promise<UserProfile> => {
      const updated = await updateProfile(payload);
      setUser(updated);
      if (payload.theme_preference) {
        setDarkModeRef.current(updated.theme_preference === 'dark');
      }
      return updated;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        isAuthenticated: status === 'authenticated' && Boolean(user),
        initializing: status === 'initializing',
        login,
        register,
        logout,
        refreshUserProfile,
        saveUserPreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
