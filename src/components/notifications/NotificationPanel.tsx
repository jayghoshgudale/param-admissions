import React from 'react';
import { AppNotification } from '../../types';

interface NotificationPanelProps {
  notifications: AppNotification[];
  isOpen: boolean;
  onClose: () => void;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onClearAll: () => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  notifications,
  isOpen,
  onClose,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearAll,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const getNotificationIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'admission':
        return { icon: 'person_add', bg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' };
      case 'payment':
        return { icon: 'payments', bg: 'bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300' };
      case 'update':
        return { icon: 'auto_awesome', bg: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' };
      default:
        return { icon: 'info', bg: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' };
    }
  };

  const formatTimestamp = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    } catch {
      return dateStr;
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40" onClick={onClose} />

      {/* Dropdown Panel */}
      <div className="absolute right-0 top-12 w-80 sm:w-96 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
        {/* Header */}
        <div className="p-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low/50">
          <div className="flex items-center gap-2">
            <h3 className="font-title-md text-title-md font-semibold text-on-surface m-0">Notifications</h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
                {unreadCount} new
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                onClick={onMarkAllAsRead}
                className="text-xs text-primary hover:underline px-2 py-1 rounded hover:bg-surface-container font-medium cursor-pointer"
                title="Mark all as read"
              >
                Mark all read
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={onClearAll}
                className="text-xs text-secondary hover:text-error px-2 py-1 rounded hover:bg-surface-container font-medium cursor-pointer"
                title="Clear all notifications"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* List Body */}
        <div className="max-h-[380px] overflow-y-auto divide-y divide-outline-variant/50">
          {notifications.length === 0 ? (
            <div className="p-8 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[36px] text-outline opacity-60">
                notifications_off
              </span>
              <p className="font-body-sm text-body-sm text-secondary m-0">No notifications yet</p>
              <p className="font-body-xs text-body-xs text-outline m-0">Activity updates will appear here</p>
            </div>
          ) : (
            notifications.map((item) => {
              const { icon, bg } = getNotificationIcon(item.type);
              return (
                <div
                  key={item.id}
                  onClick={() => !item.is_read && onMarkAsRead(item.id)}
                  className={`p-4 flex gap-3 hover:bg-surface-container-low/60 transition-colors cursor-pointer relative ${
                    !item.is_read ? 'bg-primary/5' : ''
                  }`}
                >
                  {/* Icon */}
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${bg}`}
                  >
                    <span className="material-symbols-outlined text-[18px]">{icon}</span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-title-sm text-title-sm font-medium text-on-surface truncate">
                          {item.title}
                        </span>
                        {item.type === 'update' && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                            UPDATE
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-outline shrink-0 font-body-xs">
                        {formatTimestamp(item.created_at)}
                      </span>
                    </div>

                    <p className="font-body-sm text-body-sm text-secondary m-0 whitespace-pre-wrap leading-relaxed line-clamp-3">
                      {item.message}
                    </p>
                  </div>

                  {/* Unread Dot */}
                  {!item.is_read && (
                    <div className="w-2 h-2 rounded-full bg-primary shrink-0 self-center" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
};
