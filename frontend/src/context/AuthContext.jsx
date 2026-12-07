import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AUTH_STORAGE_KEYS } from '../utils/constants';
import { registerUnauthorizedHandler } from '../services/api';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const rawUser = localStorage.getItem(AUTH_STORAGE_KEYS.USER);
    return rawUser ? JSON.parse(rawUser) : null;
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEYS.USER);
    return null;
  }
}

/**
 * AuthProvider supplies authentication state for UI navigation and conditional rendering.
 * Security note: frontend role checks are strictly UX conveniences; all authorization
 * and role enforcement (CUSTOMER, SHOPKEEPER, ADMIN) must remain enforced by backend JWT middleware.
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(AUTH_STORAGE_KEYS.TOKEN));
  const [user, setUser] = useState(() => readStoredUser());
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');

  const clearAuthSession = useCallback((noticeMessage = '') => {
    localStorage.removeItem(AUTH_STORAGE_KEYS.TOKEN);
    localStorage.removeItem(AUTH_STORAGE_KEYS.USER);
    setToken(null);
    setUser(null);
    if (noticeMessage) {
      setSessionNotice(noticeMessage);
    }
  }, []);

  const setAuthSession = useCallback(({ token: nextToken, user: nextUser }) => {
    if (nextToken) {
      localStorage.setItem(AUTH_STORAGE_KEYS.TOKEN, nextToken);
      setToken(nextToken);
    }
    if (nextUser) {
      localStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(nextUser));
      setUser(nextUser);
    }
    setSessionNotice('');
  }, []);

  const logout = useCallback(() => {
    clearAuthSession('');
  }, [clearAuthSession]);

  const dismissSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(({ message }) => {
      clearAuthSession(message);
    });
    setIsLoading(false);

    return () => {
      registerUnauthorizedHandler(null);
    };
  }, [clearAuthSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role ?? null,
      isAuthenticated: Boolean(token && user),
      isLoading,
      sessionNotice,
      setIsLoading,
      setAuthSession,
      clearAuthSession,
      logout,
      dismissSessionNotice,
    }),
    [
      user,
      token,
      isLoading,
      sessionNotice,
      setAuthSession,
      clearAuthSession,
      logout,
      dismissSessionNotice,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
