import React from 'react';
import { Bell, CheckCheck, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  onOpenIncident: (incidentId: string) => void;
}

export function NotificationDrawer({
  open,
  onClose,
  onOpenIncident,
}: NotificationDrawerProps) {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    browserNotifPermission,
    requestBrowserNotificationPermission,
  } = useAuth();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0D2818]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Notification Center"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-[#DCE4DD] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#DCE4DD]">
          <div>
            <h2 className="text-base font-semibold text-[#111C15]">Notification Center</h2>
            <p className="text-xs text-[#4B5E52] tabular-nums">
              {unreadCount} unread update{unreadCount === 1 ? '' : 's'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#156C3B] hover:text-[#0D4A27] px-2 py-1 rounded cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#4B5E52] hover:text-[#111C15] rounded-md"
              aria-label="Close notification center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {browserNotifPermission === 'default' && (
          <div className="px-5 py-3 bg-[#F6F8F6] border-b border-[#DCE4DD] flex items-center justify-between gap-3">
            <span className="text-xs text-[#4B5E52]">
              Enable browser notifications for status updates and emergency alerts.
            </span>
            <button
              type="button"
              onClick={requestBrowserNotificationPermission}
              className="text-xs font-semibold text-[#156C3B] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enable
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-[#E7EDE8]">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#4B5E52]">
              <Bell className="w-6 h-6 mx-auto mb-2 opacity-50" />
              No notifications yet. Report status updates, volunteer approvals, and city-wide
              environmental alerts will appear here.
            </div>
          ) : (
            notifications.map((n) => {
              const isEmergency = n.type === 'EMERGENCY_ALERT';
              return (
                <div
                  key={n.id}
                  className={`px-5 py-4 transition-colors ${
                    n.isRead ? 'bg-white' : isEmergency ? 'bg-[#FEF2F2]' : 'bg-[#F3F9F5]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs text-[#4B5E52] mb-1">
                        {isEmergency && <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />}
                        <span className={isEmergency ? 'font-semibold text-[#B91C1C]' : ''}>
                          {n.type.replace(/_/g, ' ')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {new Date(n.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#111C15] leading-snug">{n.title}</p>
                      <p className="text-xs text-[#3C4F43] mt-1 leading-relaxed">{n.message}</p>
                      <div className="flex items-center gap-4 mt-2.5">
                        {n.incidentId && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markNotificationRead(n.id);
                              onOpenIncident(n.incidentId!);
                              onClose();
                            }}
                            className="text-xs font-semibold text-[#156C3B] hover:underline cursor-pointer"
                          >
                            View Incident
                          </button>
                        )}
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className="text-xs font-medium text-[#4B5E52] hover:text-[#111C15] cursor-pointer"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
