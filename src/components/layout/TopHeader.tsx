import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext';
import { NotificationPanel } from '../notifications/NotificationPanel';

interface TopHeaderProps {
  title: string;
  showDate?: boolean;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ title, showDate = false }) => {
  const navigate = useNavigate();
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearAll } = useNotifications();
  const [isPanelOpen, setIsPanelOpen] = useState(false);

  return (
    <header className="h-16 bg-surface-container-lowest border-b border-outline-variant px-8 flex items-center justify-between sticky top-0 z-10">
      {/* Page Title */}
      <div className="flex items-center gap-4">
        <h2 className="font-display-sm text-display-sm text-on-surface font-semibold tracking-tight m-0">
          {title}
        </h2>
      </div>

      {/* Header Right Actions */}
      <div className="flex items-center gap-4 relative">
        {showDate && (
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-DEFAULT bg-surface-container-low border border-outline-variant font-body-sm text-body-sm text-secondary">
            <span className="material-symbols-outlined text-[18px] text-outline" data-icon="calendar_today">
              calendar_today
            </span>
            <span>
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
          </div>
        )}

        {/* Global Quick Action / Search indicator */}
        <div className="flex items-center gap-2 relative">
          <button
            onClick={() => setIsPanelOpen(!isPanelOpen)}
            className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant transition-colors cursor-pointer relative"
            title="Notifications"
          >
            <span className="material-symbols-outlined text-[20px]" data-icon="notifications">
              notifications
            </span>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center border-2 border-surface-container-lowest">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <button
            onClick={() => navigate('/settings')}
            className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant flex items-center justify-center text-on-surface-variant transition-colors cursor-pointer"
            title="Settings"
          >
            <span className="material-symbols-outlined text-[20px]" data-icon="settings">
              settings
            </span>
          </button>

          {/* Notification Dropdown Panel */}
          <NotificationPanel
            notifications={notifications}
            isOpen={isPanelOpen}
            onClose={() => setIsPanelOpen(false)}
            onMarkAsRead={markAsRead}
            onMarkAllAsRead={markAllAsRead}
            onClearAll={clearAll}
          />
        </div>
      </div>
    </header>
  );
};

