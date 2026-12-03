import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authApi,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => getStoredToken());
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredToken()));

  const clearSession = useCallback(() => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });

    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const restoreSession = useCallback(async () => {
    const existingToken = getStoredToken();
    if (!existingToken) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const res = await authApi.getMe();
      setUser(res.data.user);
      setToken(existingToken);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials);
    const { user: loggedInUser, token: accessToken } = res.data;
    setStoredToken(accessToken);
    setToken(accessToken);
    setUser(loggedInUser);
    return res;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await authApi.register(payload);
    const { user: createdUser, token: accessToken } = res.data;
    setStoredToken(accessToken);
    setToken(accessToken);
    setUser(createdUser);
    return res;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Stateless JWT logout; always clear local token even if network fails
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user && token),
    isLoading,
    login,
    register,
    logout,
    refreshUser: restoreSession
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
