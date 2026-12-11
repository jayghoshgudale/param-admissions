import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { AppNotification } from '../types';
import {
  getNotifications,
  addNotification as addNotifApi,
  markNotificationAsRead as markReadApi,
  markAllNotificationsAsRead as markAllReadApi,
  clearAllNotifications as clearAllApi,
  checkForVersionUpdate,
} from '../lib/notificationService';

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  addNotification: (title: string, message: string, type?: AppNotification['type']) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearAll: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const refreshNotifications = useCallback(async () => {
    const list = await getNotifications();
    setNotifications(list);
  }, []);

  useEffect(() => {
    // 1. Initial load
    refreshNotifications();

    // 2. Check for version updates
    checkForVersionUpdate().then((updated) => {
      if (updated) {
        refreshNotifications();
      }
    });
  }, [refreshNotifications]);

  const addNotification = async (
    title: string,
    message: string,
    type: AppNotification['type'] = 'info'
  ) => {
    await addNotifApi(title, message, type);
    await refreshNotifications();
  };

  const markAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    await markReadApi(id);
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await markAllReadApi();
  };

  const clearAll = async () => {
    setNotifications([]);
    await clearAllApi();
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        addNotification,
        markAsRead,
        markAllAsRead,
        clearAll,
        refreshNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
