import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import { useQueryClient } from '@tanstack/react-query';
import { api, getStoredToken, setStoredToken } from '@/api/client';
import type { AuthResponse, NotificationItem, UserSummary } from '@/types/api';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'destructive';
}

interface ToastContextValue {
  toast: (item: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((item: Omit<ToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { ...item, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg border px-4 py-3 shadow-lg transition-all text-sm ${
              t.variant === 'destructive'
                ? 'bg-rose-600 text-white border-rose-700'
                : t.variant === 'success'
                ? 'bg-emerald-600 text-white border-emerald-700'
                : 'bg-card text-card-foreground border-border'
            }`}
          >
            <p className="font-semibold">{t.title}</p>
            {t.description && <p className="text-xs opacity-90 mt-0.5">{t.description}</p>}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

interface ThemeContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({ theme: 'light', toggleTheme: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem('referflow_theme') === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('referflow_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'light' ? 'dark' : 'light')), []);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

interface AuthContextValue {
  user: UserSummary | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthResponse>;
  register: (email: string, password: string, fullName: string) => Promise<AuthResponse>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();
  const { toast } = useToast();

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.get<UserSummary>('/api/auth/me');
      setUser(me);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
    const onUnauthorized = () => {
      setUser(null);
      qc.clear();
    };
    window.addEventListener('referflow:unauthorized', onUnauthorized);
    return () => window.removeEventListener('referflow:unauthorized', onUnauthorized);
  }, [refreshUser, qc]);

  // Real-time SignalR notification connection
  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;

    const baseUrl = import.meta.env.VITE_API_URL || '';
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${baseUrl}/hubs/notifications`, { accessTokenFactory: () => getStoredToken() || '' })
      .withAutomaticReconnect()
      .build();

    connection.on('NotificationReceived', (notif: NotificationItem) => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['email-threads'] });
      toast({ title: notif.title, description: notif.message });
    });

    connection.on('CapturedContactsReceived', (payload: unknown) => {
      window.dispatchEvent(new CustomEvent('referflow:captured-contacts', { detail: payload }));
    });

    connection.on('CapturedJobsReceived', (payload: unknown) => {
      window.dispatchEvent(new CustomEvent('referflow:captured-jobs', { detail: payload }));
    });

    connection.on('CapturedDomainReceived', (payload: unknown) => {
      window.dispatchEvent(new CustomEvent('referflow:captured-domain', { detail: payload }));
    });

    connection.start().catch(() => {
      // Silently ignore reconnect attempts when backend restarts
    });

    return () => {
      connection.stop().catch(() => {});
    };
  }, [user, qc, toast]);

  const login = async (email: string, password: string) => {
    const res = await api.post<AuthResponse>('/api/auth/login', { email, password });
    setStoredToken(res.accessToken);
    setUser(res.user);
    return res;
  };

  const register = async (email: string, password: string, fullName: string) => {
    const res = await api.post<AuthResponse>('/api/auth/register', { email, password, fullName });
    setStoredToken(res.accessToken);
    setUser(res.user);
    return res;
  };

  const logout = () => {
    api.post('/api/auth/logout').catch(() => {});
    setStoredToken(null);
    setUser(null);
    qc.clear();
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
