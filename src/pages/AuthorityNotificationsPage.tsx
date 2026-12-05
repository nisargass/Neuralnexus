import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  Bell,
  Camera,
  CheckCheck,
  Copy,
  FilePlus2,
  HeartHandshake,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AuthorityNotificationsPageProps {
  onOpenIncident: (id: string) => void;
}

type AuthorityFilterKey =
  | 'ALL'
  | 'NEW_CITIZEN_REPORT'
  | 'CRITICAL_INCIDENT_ALERT'
  | 'DUPLICATE_REPORT'
  | 'NEW_VOLUNTEER'
  | 'NEW_RELIEF_REQUEST'
  | 'CITIZEN_INCIDENT_UPDATE';

const AUTHORITY_FILTERS: Array<{
  key: AuthorityFilterKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'ALL', label: 'All Alerts', icon: Bell },
  { key: 'NEW_CITIZEN_REPORT', label: 'New Citizen Reports', icon: FilePlus2 },
  { key: 'CRITICAL_INCIDENT_ALERT', label: 'Critical Incident Alerts', icon: AlertOctagon },
  { key: 'DUPLICATE_REPORT', label: 'Duplicate Report Notifications', icon: Copy },
  { key: 'NEW_VOLUNTEER', label: 'New Volunteer Registrations', icon: Users },
  { key: 'NEW_RELIEF_REQUEST', label: 'New Relief Requests', icon: HeartHandshake },
  { key: 'CITIZEN_INCIDENT_UPDATE', label: 'Incident Updates', icon: Camera },
];

export function AuthorityNotificationsPage({ onOpenIncident }: AuthorityNotificationsPageProps) {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    refreshNotifications,
  } = useAuth();

  const [activeFilter, setActiveFilter] = useState<AuthorityFilterKey>('ALL');

  const countsByType = useMemo(() => {
    const counts: Record<string, { total: number; unread: number }> = {
      ALL: { total: notifications.length, unread: unreadCount },
    };
    for (const n of notifications) {
      if (!counts[n.type]) counts[n.type] = { total: 0, unread: 0 };
      counts[n.type].total += 1;
      if (!n.isRead) counts[n.type].unread += 1;
    }
    return counts;
  }, [notifications, unreadCount]);

  const filtered = useMemo(() => {
    if (activeFilter === 'ALL') return notifications;
    return notifications.filter((n) => n.type === activeFilter);
  }, [notifications, activeFilter]);

  const formatRelative = (iso: string) => {
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return d.toLocaleDateString();
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0D2818]">
            Authority Notification Centre
          </h1>
          <p className="text-sm text-[#4B5E52] mt-1">
            Real-time operational alerts triggered automatically by citizen reports, critical
            hazards, duplicate matches, volunteer sign-ups, relief requests, and field photo
            uploads.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refreshNotifications()}
            className="rounded-lg border border-[#CBD6CD] bg-white px-3.5 py-2 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
          >
            Sync Alerts
          </button>
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={() => markAllNotificationsRead()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2818] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163C26] disabled:opacity-45 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark All as Read
          </button>
        </div>
      </div>

      {/* All 6 Required Authority Notification Filter Tabs + All */}
      <div className="flex flex-wrap items-center gap-2">
        {AUTHORITY_FILTERS.map((tab) => {
          const Icon = tab.icon;
          const stats = countsByType[tab.key] || { total: 0, unread: 0 };
          const active = activeFilter === tab.key;
          const isCritical = tab.key === 'CRITICAL_INCIDENT_ALERT';
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? isCritical
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#0D2818] text-white'
                  : 'bg-white border border-[#DCE4DD] text-[#2F4136] hover:border-[#0D2818]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              <span className="font-mono-tabular opacity-85">
                ({stats.total}
                {stats.unread > 0 ? ` · ${stats.unread} new` : ''})
              </span>
            </button>
          );
        })}
      </div>

      {/* Authority Alert Feed */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-10 text-center">
            <p className="text-sm font-semibold text-[#0D2818]">No notifications in this filter</p>
            <p className="text-xs text-[#5E7266] mt-1">
              New alerts will appear automatically as citizens submit reports, volunteer, request
              relief, or post field photos.
            </p>
          </div>
        ) : (
          filtered.map((n) => {
            const isCritical =
              n.type === 'CRITICAL_INCIDENT_ALERT' || n.severity === 'CRITICAL';
            return (
              <article
                key={n.id}
                className={`bg-white rounded-xl border p-4 sm:p-5 transition-colors ${
                  n.isRead
                    ? 'border-[#E7EDE8]'
                    : isCritical
                    ? 'border-[#FCA5A5] bg-[#FFFCFC]'
                    : 'border-[#B7DFC4] bg-[#FAFDFB]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-[#5E7266]">
                      <span className="font-semibold text-[#0D2818]">
                        {n.type.replace(/_/g, ' ')}
                      </span>
                      {n.locality && <span>· {n.locality}</span>}
                      {n.severity && (
                        <span
                          className={
                            n.severity === 'CRITICAL'
                              ? 'text-[#DC2626] font-semibold'
                              : n.severity === 'HIGH'
                              ? 'text-[#EA580C] font-semibold'
                              : 'text-[#4B5E52]'
                          }
                        >
                          · {n.severity}
                        </span>
                      )}
                    </div>
                    <h3
                      className={`font-display text-sm font-bold ${
                        isCritical ? 'text-[#991B1B]' : 'text-[#0D2818]'
                      }`}
                    >
                      {n.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono-tabular text-[#5E7266]">
                      {formatRelative(n.createdAt)}
                    </span>
                    {!n.isRead && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isCritical ? 'bg-[#DC2626]' : 'bg-[#156C3B]'
                        }`}
                      />
                    )}
                  </div>
                </div>

                <p className="text-xs text-[#2F4136] mt-1.5 leading-relaxed">{n.message}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.incidentId && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!n.isRead) await markNotificationRead(n.id);
                          onOpenIncident(n.incidentId!);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer ${
                          isCritical
                            ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                            : 'bg-[#0D2818] hover:bg-[#163C26]'
                        }`}
                      >
                        Inspect Incident Details
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="rounded-lg border border-[#CBD6CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
                      >
                        Mark as Read
                      </button>
                    )}
                  </div>
                  <span className="text-[11px] font-mono-tabular text-[#5E7266]">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
