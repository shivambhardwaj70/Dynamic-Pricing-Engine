/**
 * src/context/AuthContext.jsx
 *
 * Global authentication state provider for DynaPricer.
 *
 * Why React Context?
 *   Login state (`user`, `authLoading`) is needed across Topbar, ProtectedRoute,
 *   Login, Signup, and all dashboard pages without prop-drilling.
 *
 * Security note:
 *   We do NOT store JWTs in localStorage or React state. The backend stores them
 *   in HttpOnly cookies, and we bootstrap `user` by calling GET /api/auth/me.
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, setAuthFailureHandler } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await authApi.getMe();
      setUser(response.data?.data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    // Let the Axios interceptor clear React user state if a silent refresh fails
    setAuthFailureHandler(() => setUser(null));
    refreshUser();

    return () => setAuthFailureHandler(null);
  }, [refreshUser]);

  const login = useCallback(async ({ email, password }) => {
    const response = await authApi.login({ email, password });
    const loggedInUser = response.data?.data?.user || null;
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    await authApi.register({ name, email, password });
    // Sign the newly created user straight in so they get HttpOnly session cookies
    const loginResponse = await authApi.login({ email, password });
    const loggedInUser = loginResponse.data?.data?.user || null;
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const googleLogin = useCallback(async (credential) => {
    const response = await authApi.googleAuth(credential);
    const loggedInUser = response.data?.data?.user || null;
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    authLoading,
    login,
    register,
    googleLogin,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an <AuthProvider>');
  }
  return context;
}
