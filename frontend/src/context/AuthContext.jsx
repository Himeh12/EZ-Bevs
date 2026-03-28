import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { userAPI } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // ─── Validate stored token on mount ────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('ez_bevs_token');
    if (!token) {
      setLoading(false);
      return;
    }

    userAPI.getMe()
      .then((res) => {
        setUser(res.data.user);
      })
      .catch(() => {
        // Token invalid or expired
        localStorage.removeItem('ez_bevs_token');
        localStorage.removeItem('ez_bevs_user');
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  // ─── login ─────────────────────────────────────────────────────────────────
  const login = useCallback((token, userData) => {
    localStorage.setItem('ez_bevs_token', token);
    localStorage.setItem('ez_bevs_user', JSON.stringify(userData));
    setUser(userData);
  }, []);

  // ─── logout ────────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    localStorage.removeItem('ez_bevs_token');
    localStorage.removeItem('ez_bevs_user');
    setUser(null);
  }, []);

  // ─── refreshUser: re-fetch current user data ───────────────────────────────
  const refreshUser = useCallback(async () => {
    try {
      const res = await userAPI.getMe();
      setUser(res.data.user);
      return res.data.user;
    } catch {
      logout();
      return null;
    }
  }, [logout]);

  const value = {
    user,
    loading,
    login,
    logout,
    refreshUser,
    isAuthenticated: !!user,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export default AuthContext;
