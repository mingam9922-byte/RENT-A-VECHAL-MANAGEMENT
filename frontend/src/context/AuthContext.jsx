import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearStoredAuth,
  getStoredAuthToken,
  getStoredRoleHint,
  isSessionPersistent,
  registerUnauthorizedHandler,
  storeAuthToken,
  storeRoleHint,
} from '../services/api';
import authService from '../services/auth.service';
import { ROLE_LABELS, ROLE_LOGIN_ROUTES } from '../utils/constants';

const AuthContext = createContext(null);

/**
 * AuthProvider manages authenticated session state using the backend as the single source of truth.
 * Never trusts client-side cached user objects or role flags: user details and roles are always
 * verified directly against backend JWT middleware via /<role>/profile on session restoration.
 */
export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredAuthToken());
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredAuthToken()));
  const [sessionNotice, setSessionNotice] = useState('');

  const clearAuthSession = useCallback((noticeMessage = '') => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    if (noticeMessage) {
      setSessionNotice(noticeMessage);
    }
  }, []);

  const refreshUserProfile = useCallback(async (preferredRole = null) => {
    const activeToken = getStoredAuthToken();
    if (!activeToken) {
      setUser(null);
      setToken(null);
      setIsLoading(false);
      return null;
    }

    try {
      const hint = preferredRole || getStoredRoleHint();
      const backendUser = await authService.getCurrentUserProfile(hint);
      const persistent = isSessionPersistent();
      storeRoleHint(backendUser.role, { rememberMe: persistent });
      setToken(activeToken);
      setUser(backendUser);
      return backendUser;
    } catch (error) {
      clearAuthSession(
        error?.status === 401
          ? 'Your session has expired or is no longer valid. Please sign in again.'
          : error?.message || ''
      );
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [clearAuthSession]);

  const login = useCallback(
    async ({ email, password, rememberMe = true, expectedRole = null }) => {
      const response = await authService.loginWithPassword({ email, password });
      const payload = response?.data || {};
      const nextToken = payload.token;
      const loggedInUser = payload.user;

      if (!nextToken || !loggedInUser) {
        throw {
          status: 500,
          message: 'Unexpected login response from the authentication server.',
        };
      }

      if (expectedRole && loggedInUser.role !== expectedRole) {
        const expectedLabel = ROLE_LABELS[expectedRole] || expectedRole;
        const actualLabel = ROLE_LABELS[loggedInUser.role] || loggedInUser.role;
        const correctRoute = ROLE_LOGIN_ROUTES[loggedInUser.role] || '/login';

        throw {
          status: 403,
          isRoleMismatch: true,
          actualRole: loggedInUser.role,
          correctLoginRoute: correctRoute,
          message: `This portal is for ${expectedLabel} accounts only. Your account has role ${actualLabel} — please use the ${actualLabel} login page (${correctRoute}).`,
        };
      }

      storeAuthToken(nextToken, { rememberMe });
      storeRoleHint(loggedInUser.role, { rememberMe });
      setToken(nextToken);
      setSessionNotice('');

      // Confirm authoritative user profile via backend profile endpoint right after login.
      try {
        const verifiedUser = await authService.getCurrentUserProfile(loggedInUser.role);
        setUser(verifiedUser);
        return verifiedUser;
      } catch {
        setUser(loggedInUser);
        return loggedInUser;
      }
    },
    []
  );

  const loginDemo = useCallback(async ({ role: demoRole, rememberMe = false }) => {
    const response = await authService.loginDemoRole(demoRole);
    const payload = response?.data || {};
    const nextToken = payload.token;
    const loggedInUser = payload.user;

    if (!nextToken || !loggedInUser) {
      throw {
        status: 500,
        message: 'Unexpected demo login response from the authentication server.',
      };
    }

    storeAuthToken(nextToken, { rememberMe });
    storeRoleHint(loggedInUser.role, { rememberMe });
    setToken(nextToken);
    setSessionNotice('');

    try {
      const verifiedUser = await authService.getCurrentUserProfile(loggedInUser.role);
      setUser(verifiedUser);
      return verifiedUser;
    } catch {
      setUser(loggedInUser);
      return loggedInUser;
    }
  }, []);

  const register = useCallback(async (registrationPayload) => {
    return authService.registerCustomer(registrationPayload);
  }, []);

  const verifyEmail = useCallback(async ({ email, otp }) => {
    return authService.verifyEmailOtp({ email, otp });
  }, []);

  const resendOtp = useCallback(async ({ email }) => {
    return authService.resendOtp({ email });
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredAuthToken()) {
        await authService.logoutUser();
      }
    } catch {
      // Stateless JWT logout proceeds even if token was already expired on server.
    } finally {
      clearAuthSession('');
    }
  }, [clearAuthSession]);

  const dismissSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(({ message }) => {
      clearAuthSession(message);
    });

    if (getStoredAuthToken()) {
      refreshUserProfile();
    } else {
      setIsLoading(false);
    }

    return () => {
      registerUnauthorizedHandler(null);
    };
  }, [clearAuthSession, refreshUserProfile]);

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role ?? null,
      isAuthenticated: Boolean(token && user),
      isDemoAccount: Boolean(user?.isDemo),
      isLoading,
      sessionNotice,
      login,
      loginDemo,
      register,
      verifyEmail,
      resendOtp,
      logout,
      refreshUserProfile,
      clearAuthSession,
      dismissSessionNotice,
    }),
    [
      user,
      token,
      isLoading,
      sessionNotice,
      login,
      loginDemo,
      register,
      verifyEmail,
      resendOtp,
      logout,
      refreshUserProfile,
      clearAuthSession,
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
