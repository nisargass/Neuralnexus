import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, setAuthToken } from '../services/api';
import { EmergencyBroadcastItem, NotificationItem, User } from '../types';

interface AuthContextValue {
  user: User | null;
  isAdmin: boolean;
  hasAdminAccount: boolean;
  passcodeConfigured: boolean;
  demoLoginEnabled: boolean;
  notifications: NotificationItem[];
  emergencyBroadcasts: EmergencyBroadcastItem[];
  unreadCount: number;
  browserNotifPermission: NotificationPermission | 'unsupported';
  login: (email: string, password: string, expectedRole?: 'citizen' | 'admin') => Promise<User>;
  demoLogin: (role: 'citizen' | 'admin') => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    locality?: string;
    role?: 'citizen' | 'admin';
    adminPasscode?: string;
  }) => Promise<User>;
  updateProfile: (payload: { name?: string; phone?: string; locality?: string }) => Promise<User>;
  logout: () => void;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  requestBrowserNotificationPermission: () => Promise<void>;
  refreshSetupStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [hasAdminAccount, setHasAdminAccount] = useState<boolean>(true);
  const [passcodeConfigured, setPasscodeConfigured] = useState<boolean>(false);
  const [demoLoginEnabled, setDemoLoginEnabled] = useState<boolean>(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [emergencyBroadcasts, setEmergencyBroadcasts] = useState<EmergencyBroadcastItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [browserNotifPermission, setBrowserNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  const seenNotificationIds = useRef<Set<string>>(new Set());

  const refreshSetupStatus = useCallback(async () => {
    try {
      const res = await api.getSetupStatus();
      setHasAdminAccount(res.hasAdmin);
      setPasscodeConfigured(res.passcodeConfigured);
      setDemoLoginEnabled(res.demoLoginEnabled);
    } catch {
      // Ignore transient error
    }
  }, []);

  useEffect(() => {
    refreshSetupStatus();
  }, [refreshSetupStatus]);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      setEmergencyBroadcasts([]);
      setUnreadCount(0);
      return;
    }
    try {
      const [notifData, broadcastData] = await Promise.all([
        api.getNotifications(),
        api.getEmergencyBroadcasts(),
      ]);
      setNotifications(notifData.notifications);
      setUnreadCount(notifData.unreadCount);
      setEmergencyBroadcasts(broadcastData.broadcasts);

      // Fire optional browser notifications for newly arrived unread alerts if permitted
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'granted' &&
        seenNotificationIds.current.size > 0
      ) {
        for (const n of notifData.notifications) {
          if (!n.isRead && !seenNotificationIds.current.has(n.id)) {
            try {
              new window.Notification(n.title, { body: n.message });
            } catch {
              // Ignore iframe browser notification restrictions
            }
          }
        }
      }

      notifData.notifications.forEach((n) => seenNotificationIds.current.add(n.id));
    } catch {
      // Ignore transient polling failure
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      seenNotificationIds.current.clear();
      setNotifications([]);
      setEmergencyBroadcasts([]);
      setUnreadCount(0);
      return;
    }
    refreshNotifications();
    const interval = setInterval(refreshNotifications, 15000);
    return () => clearInterval(interval);
  }, [user, refreshNotifications]);

  const login = useCallback(
    async (email: string, password: string, expectedRole?: 'citizen' | 'admin') => {
      const res = await api.login({ email, password, expectedRole });
      setAuthToken(res.token);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const demoLogin = useCallback(
    async (role: 'citizen' | 'admin') => {
      const res = await api.demoLogin(role);
      setAuthToken(res.token);
      setUser(res.user);
      await refreshSetupStatus();
      return res.user;
    },
    [refreshSetupStatus]
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      locality?: string;
      role?: 'citizen' | 'admin';
      adminPasscode?: string;
    }) => {
      const res = await api.register(payload);
      setAuthToken(res.token);
      setUser(res.user);
      await refreshSetupStatus();
      return res.user;
    },
    [refreshSetupStatus]
  );

  const updateProfile = useCallback(
    async (payload: { name?: string; phone?: string; locality?: string }) => {
      const res = await api.updateProfile(payload);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setNotifications([]);
    setEmergencyBroadcasts([]);
    setUnreadCount(0);
    seenNotificationIds.current.clear();
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    await api.markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }, []);

  const requestBrowserNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setBrowserNotifPermission(perm);
    } catch {
      // Ignore if blocked in sandbox
    }
  }, []);

  const isAdmin = user?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        isAdmin,
        hasAdminAccount,
        passcodeConfigured,
        demoLoginEnabled,
        notifications,
        emergencyBroadcasts,
        unreadCount,
        browserNotifPermission,
        login,
        demoLogin,
        register,
        updateProfile,
        logout,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        requestBrowserNotificationPermission,
        refreshSetupStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
