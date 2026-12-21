import { Bell, BellOff, CalendarClock, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { AppNotification } from '../types';

interface NotificationsViewProps {
  notifications: AppNotification[];
  browserAlertsEnabled: boolean;
  onToggleBrowserAlerts: (enabled: boolean) => void;
  onMarkAllRead: () => void;
  onOpenNotification: (notification: AppNotification) => void;
}

export function NotificationsView({
  notifications,
  browserAlertsEnabled,
  onToggleBrowserAlerts,
  onMarkAllRead,
  onOpenNotification,
}: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [permissionNotice, setPermissionNotice] = useState('');

  const unreadCount = notifications.filter((n) => !n.read).length;
  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const handleBrowserToggle = async () => {
    setPermissionNotice('');
    if (browserAlertsEnabled) {
      onToggleBrowserAlerts(false);
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermissionNotice('Browser notifications are not supported on this device.');
      return;
    }
    if (Notification.permission === 'granted') {
      onToggleBrowserAlerts(true);
      return;
    }
    if (Notification.permission === 'denied') {
      setPermissionNotice(
        'Notifications are blocked in your browser settings. Enable them to receive desktop alerts.'
      );
      return;
    }
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      onToggleBrowserAlerts(true);
    } else {
      setPermissionNotice('Desktop notification permission was not granted.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Notifications ({unreadCount} unread)
          </h2>
          <p className="text-xs text-slate-500">
            Alerts for new leads, status updates, overdue follow-ups, and Sheet
            activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleBrowserToggle}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium whitespace-nowrap ${
              browserAlertsEnabled
                ? 'border-[#C89B3C] bg-[#F8F3E6] text-[#805C14]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {browserAlertsEnabled ? (
              <>
                <Bell className="h-3.5 w-3.5" />
                Desktop Alerts On
              </>
            ) : (
              <>
                <BellOff className="h-3.5 w-3.5" />
                Enable Desktop Alerts
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-50"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </button>
        </div>
      </div>

      {permissionNotice && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          {permissionNotice}
        </div>
      )}

      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap ${
            filter === 'all'
              ? 'bg-[#0B1120] text-white'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap ${
            filter === 'unread'
              ? 'bg-[#0B1120] text-white'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {visible.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Bell className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">
              {filter === 'unread'
                ? 'You are all caught up'
                : 'No notifications yet'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              New leads, status updates, and overdue follow-ups will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => onOpenNotification(n)}
                  className={`flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition hover:bg-slate-50 ${
                    n.read ? 'bg-white' : 'bg-[#FDFBF5]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        n.kind === 'follow_up'
                          ? 'bg-rose-50 text-rose-700'
                          : n.kind === 'new_lead'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-[#F8F3E6] text-[#A37820]'
                      }`}
                    >
                      {n.kind === 'follow_up' ? (
                        <CalendarClock className="h-4 w-4" />
                      ) : (
                        <Bell className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {n.title}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                        {n.message}
                      </p>
                      <p className="mt-1 text-[11px] tabular-nums text-slate-400">
                        {n.timestamp}
                      </p>
                    </div>
                  </div>
                  {!n.read && (
                    <span className="mt-1 shrink-0 text-[11px] font-semibold text-[#A37820]">
                      Unread
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
