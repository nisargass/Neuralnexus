import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  Megaphone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NotificationItem } from '../types';

interface CitizenNotificationsPageProps {
  onOpenIncident: (id: string) => void;
}

type CitizenNotifTab = 'all' | 'emergency' | 'my_updates';

export function CitizenNotificationsPage({ onOpenIncident }: CitizenNotificationsPageProps) {
  const {
    notifications,
    emergencyBroadcasts,
    unreadCount,
    browserNotifPermission,
    markNotificationRead,
    markAllNotificationsRead,
    requestBrowserNotificationPermission,
    refreshNotifications,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<CitizenNotifTab>('all');

  const emergencyNotifications = useMemo(
    () => notifications.filter((n) => n.type === 'EMERGENCY_ALERT'),
    [notifications]
  );

  const myUpdateNotifications = useMemo(
    () => notifications.filter((n) => n.type !== 'EMERGENCY_ALERT'),
    [notifications]
  );

  const unreadEmergencyCount = useMemo(
    () => emergencyNotifications.filter((n) => !n.isRead).length,
    [emergencyNotifications]
  );

  const unreadMyUpdatesCount = useMemo(
    () => myUpdateNotifications.filter((n) => !n.isRead).length,
    [myUpdateNotifications]
  );

  const visibleNotifications: NotificationItem[] = useMemo(() => {
    if (activeTab === 'emergency') return emergencyNotifications;
    if (activeTab === 'my_updates') return myUpdateNotifications;
    return notifications;
  }, [activeTab, emergencyNotifications, myUpdateNotifications, notifications]);

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const diffMs = Date.now() - d.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    return d.toLocaleDateString();
  };

  return (
    <div className="max-w-4xl space-y-6">
      {/* Header matching Notification Centre reference layout */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D2818]">
            Citizen Notification Centre
          </h1>
          <p className="text-sm text-[#4B5E52] mt-1">
            City-wide environmental emergency broadcasts and live updates on your reported issues,
            volunteer drives, and relief requests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {browserNotifPermission === 'default' && (
            <button
              type="button"
              onClick={requestBrowserNotificationPermission}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs font-semibold text-[#2F4136] hover:border-[#156C3B] cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Enable Browser Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => refreshNotifications()}
            className="rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
          >
            Refresh
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={() => markAllNotificationsRead()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3.5 py-2 text-xs font-semibold text-[#0D2818] hover:border-[#0D2818] disabled:opacity-45 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5 text-[#156C3B]" />
            Mark All as Read
          </button>
        </div>
      </div>

      {/* Filter Bar — Strictly focused on City-wide Emergency Alerts and My Incident Updates */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'all'
              ? 'bg-[#0D2818] text-white'
              : 'bg-white border border-[#DCE4DD] text-[#2F4136] hover:border-[#0D2818]'
          }`}
        >
          All Notifications ({notifications.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('emergency')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'emergency'
              ? 'bg-[#DC2626] text-white'
              : 'bg-white border border-[#DCE4DD] text-[#2F4136] hover:border-[#DC2626]'
          }`}
        >
          <Megaphone className="w-3.5 h-3.5" />
          <span>City-wide Emergency Alerts</span>
          <span className="font-mono-tabular">
            ({emergencyNotifications.length}
            {unreadEmergencyCount > 0 ? ` · ${unreadEmergencyCount} unread` : ''})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('my_updates')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'my_updates'
              ? 'bg-[#156C3B] text-white'
              : 'bg-white border border-[#DCE4DD] text-[#2F4136] hover:border-[#156C3B]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>My Incident Updates</span>
          <span className="font-mono-tabular">
            ({myUpdateNotifications.length}
            {unreadMyUpdatesCount > 0 ? ` · ${unreadMyUpdatesCount} unread` : ''})
          </span>
        </button>
      </div>

      {/* Official Emergency Broadcasts Bulletin Section when viewing Emergency tab or All */}
      {(activeTab === 'emergency' || activeTab === 'all') && emergencyBroadcasts.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#991B1B]">
            Official Municipal Emergency Broadcasts ({emergencyBroadcasts.length})
          </h2>
          {emergencyBroadcasts.slice(0, activeTab === 'emergency' ? 20 : 2).map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-xl border border-[#FECACA] p-4 shadow-xs flex items-start gap-3.5"
            >
              <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#991B1B]">{b.title}</h3>
                  <span className="text-xs font-mono-tabular text-[#5E7266]">
                    {formatTime(b.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-[#2F4136] mt-1 leading-relaxed">{b.message}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#5E7266]">
                  <span>
                    Severity: <strong className="text-[#DC2626]">{b.severity}</strong>
                  </span>
                  <span>
                    Affected Area: <strong className="text-[#0D2818]">{b.locality}</strong>
                  </span>
                  <span>Issued by {b.sentByName}</span>
                </div>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Notification Cards Feed */}
      <section className="space-y-3">
        {visibleNotifications.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-10 text-center">
            <p className="text-sm font-semibold text-[#0D2818]">No notifications in this view</p>
            <p className="text-xs text-[#5E7266] mt-1">
              Updates will appear here automatically when authorities verify, progress, or broadcast
              environmental alerts.
            </p>
          </div>
        ) : (
          visibleNotifications.map((item) => {
            const isEmergency = item.type === 'EMERGENCY_ALERT';
            return (
              <article
                key={item.id}
                className={`bg-white rounded-xl border p-4 sm:p-5 transition-colors ${
                  item.isRead
                    ? 'border-[#E7EDE8]'
                    : isEmergency
                    ? 'border-[#FCA5A5] bg-[#FFFCFC]'
                    : 'border-[#B7DFC4] bg-[#FAFDFB]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isEmergency
                        ? 'bg-[#FEF2F2] text-[#DC2626]'
                        : 'bg-[#EAF5EE] text-[#156C3B]'
                    }`}
                  >
                    {isEmergency ? (
                      <Megaphone className="w-4 h-4" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3
                        className={`font-display text-sm font-bold ${
                          isEmergency ? 'text-[#991B1B]' : 'text-[#0D2818]'
                        }`}
                      >
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono-tabular text-[#5E7266]">
                          {formatTime(item.createdAt)}
                        </span>
                        {!item.isRead && (
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isEmergency ? 'bg-[#DC2626]' : 'bg-[#156C3B]'
                            }`}
                            title="Unread"
                          />
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[#2F4136] mt-1.5 leading-relaxed">{item.message}</p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {item.incidentId && (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!item.isRead) await markNotificationRead(item.id);
                              onOpenIncident(item.incidentId!);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer ${
                              isEmergency
                                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                                : 'bg-[#156C3B] hover:bg-[#10572F]'
                            }`}
                          >
                            View Incident Details
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={() => markNotificationRead(item.id)}
                            className="rounded-lg border border-[#CBD6CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
                          >
                            Mark as Read
                          </button>
                        )}
                      </div>

                      <div className="text-[11px] text-[#5E7266]">
                        {item.locality ? `${item.locality} · ` : ''}
                        <span className="font-mono-tabular">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
