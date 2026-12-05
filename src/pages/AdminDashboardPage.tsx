import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  HandHeart,
  LifeBuoy,
  Map as MapIcon,
  Megaphone,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  AuthorityOffice,
  CATEGORY_LABELS,
  DashboardStatsResponse,
  EmergencyBroadcastItem,
  Incident,
  IncidentStatus,
  ReliefRequestItem,
  ReliefStatus,
  SEVERITY_TEXT_CLASS,
  SeverityLevel,
  STATUS_LABELS,
  VolunteerItem,
  VolunteerStatus,
} from '../types';
import { AuthorityGisMapPage } from './AuthorityGisMapPage';
import { AuthorityNotificationsPage } from './AuthorityNotificationsPage';
import { AuthorityOfficesPage } from './AuthorityOfficesPage';
import { ProfilePage } from './ProfilePage';

export type AuthoritySection =
  | 'overview'
  | 'gis_map'
  | 'all_incidents'
  | 'pending_verification'
  | 'critical_high'
  | 'offices'
  | 'volunteers'
  | 'relief'
  | 'notifications'
  | 'broadcast'
  | 'resolved'
  | 'profile';

interface AdminDashboardPageProps {
  section: AuthoritySection;
  statsData: DashboardStatsResponse | null;
  incidents: Incident[];
  loading: boolean;
  onNavigateSection: (sec: AuthoritySection) => void;
  onRefreshGlobal: () => Promise<void>;
  onOpenIncident: (incidentId: string) => void;
}

export function AdminDashboardPage({
  section,
  statsData,
  incidents,
  loading,
  onNavigateSection,
  onRefreshGlobal,
  onOpenIncident,
}: AdminDashboardPageProps) {
  const { isAdmin } = useAuth();

  // Filters for All Incidents list
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [localityFilter, setLocalityFilter] = useState('ALL');
  const [officeFilter, setOfficeFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Queues & Offices from MongoDB
  const [offices, setOffices] = useState<AuthorityOffice[]>([]);
  const [newestIncidents, setNewestIncidents] = useState<Incident[] | null>(null);
  const [volunteers, setVolunteers] = useState<VolunteerItem[]>([]);
  const [reliefRequests, setReliefRequests] = useState<ReliefRequestItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<EmergencyBroadcastItem[]>([]);

  // Broadcast form
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertSeverity, setAlertSeverity] = useState<SeverityLevel>('CRITICAL');
  const [alertLocality, setAlertLocality] = useState('City-Wide');
  const [showEmergencyConfirm, setShowEmergencyConfirm] = useState(false);

  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAdminQueues = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [vRes, rRes, bRes, oRes] = await Promise.all([
        api.adminListVolunteers(),
        api.adminListReliefRequests(),
        api.adminListEmergencyBroadcasts(),
        api.adminListOffices(),
      ]);
      setVolunteers(vRes.volunteers);
      setReliefRequests(rRes.reliefRequests);
      setBroadcasts(bRes.broadcasts);
      setOffices(oRes.offices);
    } catch {
      // Ignore transient error
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdminQueues();
  }, [loadAdminQueues, section]);

  // Backend-sorted newest-first query (createdAt: -1) with optional officeId filter
  useEffect(() => {
    if (!isAdmin || section !== 'all_incidents') return;
    let active = true;
    api
      .listIncidents({
        sortBy: 'newest',
        officeId: officeFilter !== 'ALL' ? officeFilter : undefined,
      })
      .then((res) => {
        if (active) setNewestIncidents(res.incidents);
      })
      .catch(() => {
        if (active) setNewestIncidents(null);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, section, officeFilter, incidents]);

  const localities = useMemo(
    () => ['ALL', ...Array.from(new Set(incidents.map((i) => i.locality).filter(Boolean))).sort()],
    [incidents]
  );

  const baseIncidents =
    section === 'all_incidents' && newestIncidents !== null ? newestIncidents : incidents;

  const filteredIncidents = useMemo(() => {
    return baseIncidents.filter((inc) => {
      if (section === 'pending_verification') {
        return inc.status === 'REPORTED';
      }
      if (section === 'critical_high') {
        return (
          (inc.severity === 'CRITICAL' || inc.severity === 'HIGH') &&
          inc.status !== 'RESOLVED' &&
          inc.status !== 'REJECTED'
        );
      }
      if (section === 'resolved') {
        return inc.status === 'RESOLVED';
      }
      if (categoryFilter !== 'ALL' && inc.category !== categoryFilter) return false;
      if (severityFilter !== 'ALL' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'ALL' && inc.status !== statusFilter) return false;
      if (localityFilter !== 'ALL' && inc.locality !== localityFilter) return false;
      if (officeFilter === 'UNASSIGNED' && inc.assignedOfficeId) return false;
      if (
        officeFilter !== 'ALL' &&
        officeFilter !== 'UNASSIGNED' &&
        inc.assignedOfficeId !== officeFilter
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${inc.trackingId} ${inc.title} ${inc.locality} ${inc.description} ${
          inc.assignedOfficeName || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    baseIncidents,
    section,
    categoryFilter,
    severityFilter,
    statusFilter,
    localityFilter,
    officeFilter,
    searchQuery,
  ]);

  if (!isAdmin) {
    return (
      <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-8 text-sm text-[#991B1B]">
        Access restricted: Authority privileges are required.
      </div>
    );
  }

  const stats = statsData?.stats;

  const handleQuickStatus = async (incident: Incident, status: IncidentStatus, remarks: string) => {
    setBusy(true);
    setActionMsg(null);
    try {
      await api.adminUpdateStatus(incident.id, { status, remarks });
      setActionMsg({
        type: 'ok',
        text: `${incident.trackingId} marked ${STATUS_LABELS[status]}. Reporting citizens notified.`,
      });
      await onRefreshGlobal();
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Status update failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleVolunteerAction = async (id: string, status: VolunteerStatus) => {
    setBusy(true);
    setActionMsg(null);
    try {
      await api.adminUpdateVolunteer(id, { status });
      setActionMsg({ type: 'ok', text: `Volunteer registration marked ${status}. Citizen notified.` });
      await Promise.all([loadAdminQueues(), onRefreshGlobal()]);
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Volunteer update failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReliefAction = async (id: string, status: ReliefStatus) => {
    setBusy(true);
    setActionMsg(null);
    try {
      await api.adminUpdateReliefRequest(id, { status });
      setActionMsg({
        type: 'ok',
        text: `Relief request marked ${status.replace('_', ' ')}. Citizen notified.`,
      });
      await Promise.all([loadAdminQueues(), onRefreshGlobal()]);
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Relief request update failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePublishEmergencyAlert = async () => {
    setBusy(true);
    setActionMsg(null);
    try {
      const res = await api.adminSendEmergencyAlert({
        title: alertTitle.trim(),
        message: alertMessage.trim(),
        severity: alertSeverity,
        locality: alertLocality.trim() || 'City-Wide',
        confirmed: true,
      });
      setShowEmergencyConfirm(false);
      setAlertTitle('');
      setAlertMessage('');
      setActionMsg({
        type: 'ok',
        text: `Emergency broadcast stored and delivered to ${res.alert.notifiedUsersCount} citizen account(s).`,
      });
      await Promise.all([loadAdminQueues(), onRefreshGlobal()]);
    } catch (err) {
      setActionMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to publish emergency broadcast.',
      });
    } finally {
      setBusy(false);
    }
  };

  // Dedicated standalone full-page sections
  if (section === 'gis_map') {
    return (
      <AuthorityGisMapPage
        incidents={incidents}
        loading={loading}
        onRefresh={onRefreshGlobal}
        onOpenIncident={onOpenIncident}
      />
    );
  }

  if (section === 'offices') {
    return (
      <AuthorityOfficesPage
        onOfficesChanged={async () => {
          await Promise.all([loadAdminQueues(), onRefreshGlobal()]);
        }}
      />
    );
  }

  if (section === 'notifications') {
    return <AuthorityNotificationsPage onOpenIncident={onOpenIncident} />;
  }

  if (section === 'profile') {
    return <ProfilePage />;
  }

  const chartData = (statsData?.byCategory || []).map((row) => ({
    name: CATEGORY_LABELS[row.category]?.split('&')[0]?.trim() || row.category,
    count: row.count,
  }));

  return (
    <div className="space-y-6">
      {actionMsg && (
        <div
          className={`rounded-lg border px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
            actionMsg.type === 'ok'
              ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#114226]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <span>{actionMsg.text}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="underline font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* SECTION 1: OVERVIEW / ANALYTICS */}
      {section === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#156C3B]">
                Municipal Environmental Command
              </p>
              <h1 className="font-display text-2xl font-bold text-[#0D2818]">
                Authority Overview &amp; Live Analytics
              </h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateSection('gis_map')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2818] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163C26] cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                Open City GIS Map
              </button>
              <button
                type="button"
                onClick={() => onNavigateSection('broadcast')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" />
                Emergency Broadcast
              </button>
            </div>
          </div>

          {/* 9 Operational KPIs */}
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {[
              { label: 'Total Incidents', val: stats?.totalIncidents ?? 0, target: 'all_incidents' as AuthoritySection },
              { label: 'Critical Priority', val: stats?.criticalIncidents ?? 0, danger: true, target: 'critical_high' as AuthoritySection },
              { label: 'High Priority', val: stats?.highPriorityIncidents ?? 0, target: 'critical_high' as AuthoritySection },
              { label: 'Pending Verification', val: stats?.pendingVerification ?? 0, target: 'pending_verification' as AuthoritySection },
              { label: 'In Progress', val: stats?.inProgressIncidents ?? 0, target: 'all_incidents' as AuthoritySection },
              { label: 'Resolved Cases', val: stats?.resolvedIncidents ?? 0, ok: true, target: 'resolved' as AuthoritySection },
              { label: 'Citizen Reports', val: stats?.totalReports ?? 0, target: 'all_incidents' as AuthoritySection },
              { label: 'Volunteers', val: stats?.volunteerRegistrations ?? 0, target: 'volunteers' as AuthoritySection },
              { label: 'Relief Requests', val: stats?.reliefRequests ?? 0, target: 'relief' as AuthoritySection },
              { label: 'Broadcasts Sent', val: broadcasts.length, target: 'broadcast' as AuthoritySection },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => onNavigateSection(item.target)}
                className="text-left rounded-xl border border-[#DCE4DD] bg-white p-4 hover:border-[#0D2818] transition-colors cursor-pointer"
              >
                <div className="text-xs text-[#5E7266]">{item.label}</div>
                <div
                  className={`text-2xl font-bold font-mono-tabular mt-1.5 ${
                    item.danger && item.val > 0
                      ? 'text-[#DC2626]'
                      : item.ok
                      ? 'text-[#156C3B]'
                      : 'text-[#0D2818]'
                  }`}
                >
                  {loading ? '—' : item.val}
                </div>
              </button>
            ))}
          </section>

          {/* Charts & Locality Breakdown */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-xl border border-[#DCE4DD] p-5">
              <h2 className="font-display text-base font-bold text-[#0D2818]">
                Incidents by Environmental Category
              </h2>
              <p className="text-xs text-[#5E7266] mt-0.5 mb-4">
                Live breakdown from MongoDB incident records.
              </p>
              <div className="h-64 w-full">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE6" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#4B5E52' }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={145}
                        tick={{ fontSize: 11, fill: '#0D2818' }}
                      />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0D2818" radius={[0, 4, 4, 0]} barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#5E7266]">
                    No category metrics yet.
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-[#DCE4DD] p-5 flex flex-col justify-between">
              <div>
                <h2 className="font-display text-base font-bold text-[#0D2818]">
                  Top Environmental Hotspot Localities
                </h2>
                <div className="mt-4 divide-y divide-[#E7EDE8]">
                  {(statsData?.byLocality || []).slice(0, 6).map((loc) => (
                    <div key={loc.locality} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0D2818]">{loc.locality}</span>
                      <span className="font-mono-tabular text-[#4B5E52]">
                        {loc.count} incident{loc.count === 1 ? '' : 's'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateSection('gis_map')}
                className="mt-4 w-full rounded-lg border border-[#0D2818] py-2 text-xs font-semibold text-[#0D2818] hover:bg-[#0D2818] hover:text-white transition-colors cursor-pointer"
              >
                Inspect Hotspots on GIS Map
              </button>
            </div>
          </section>

          {/* Top Priority Action Table */}
          <section className="bg-white rounded-xl border border-[#DCE4DD] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7EDE8] flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0D2818]">
                Highest Priority Active Incidents
              </h2>
              <button
                type="button"
                onClick={() => onNavigateSection('all_incidents')}
                className="text-xs font-semibold text-[#156C3B] hover:underline cursor-pointer"
              >
                View All Incidents
              </button>
            </div>
            <div className="divide-y divide-[#E7EDE8]">
              {incidents
                .filter((i) => i.status !== 'RESOLVED' && i.status !== 'REJECTED')
                .slice(0, 5)
                .map((inc) => (
                  <div
                    key={inc.id}
                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#0D2818]">
                          {inc.trackingId}
                        </span>
                        <span className={SEVERITY_TEXT_CLASS[inc.severity]}>{inc.severity}</span>
                        <span className="text-[#5E7266]">· {STATUS_LABELS[inc.status]}</span>
                        <span className="font-mono-tabular text-[#5E7266]">
                          · {inc.reportCount} report(s)
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#0D2818] mt-0.5">{inc.title}</p>
                      <p className="text-xs text-[#5E7266]">
                        {inc.locality} · {CATEGORY_LABELS[inc.category]}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenIncident(inc.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2818] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163C26] cursor-pointer"
                    >
                      View Full Details
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {/* SECTIONS 3, 4, 5, 10: INCIDENT LISTS (All / Pending Verification / Critical & High / Resolved) */}
      {(section === 'all_incidents' ||
        section === 'pending_verification' ||
        section === 'critical_high' ||
        section === 'resolved') && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0D2818]">
                {section === 'pending_verification'
                  ? 'Pending Verification Queue'
                  : section === 'critical_high'
                  ? 'Critical & High Priority Incidents'
                  : section === 'resolved'
                  ? 'Resolved Environmental Incidents'
                  : 'All Environmental Incidents'}
              </h1>
              <p className="text-xs text-[#4B5E52] mt-1">
                {section === 'pending_verification'
                  ? 'Newly submitted citizen reports awaiting official authority verification.'
                  : section === 'critical_high'
                  ? 'Urgent ecological hazards requiring immediate field dispatch.'
                  : section === 'resolved'
                  ? 'Completed cleanups with verified resolution records and before/after proof.'
                  : 'Complete city-wide registry of environmental incidents from MongoDB.'}
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-[#4B5E52] bg-white border border-[#DCE4DD] rounded-lg px-3 py-1.5">
              {filteredIncidents.length} incident(s)
            </span>
          </div>

          {section === 'all_incidents' && (
            <div className="bg-white rounded-xl border border-[#DCE4DD] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tracking ID, title, area..."
                className="rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
              />
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="rounded-lg border border-[#CBD6CD] bg-white px-2.5 py-2 text-xs"
              >
                <option value="ALL">All Severity</option>
                <option value="CRITICAL">CRITICAL</option>
                <option value="HIGH">HIGH</option>
                <option value="MODERATE">MODERATE</option>
                <option value="LOW">LOW</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[#CBD6CD] bg-white px-2.5 py-2 text-xs"
              >
                <option value="ALL">All Status</option>
                <option value="REPORTED">Reported</option>
                <option value="VERIFIED">Verified</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-[#CBD6CD] bg-white px-2.5 py-2 text-xs"
              >
                <option value="ALL">All Categories</option>
                {Object.entries(CATEGORY_LABELS)
                  .filter(([k]) => k !== 'NON_ENVIRONMENTAL')
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
              <select
                value={localityFilter}
                onChange={(e) => setLocalityFilter(e.target.value)}
                className="rounded-lg border border-[#CBD6CD] bg-white px-2.5 py-2 text-xs"
              >
                {localities.map((l) => (
                  <option key={l} value={l}>
                    {l === 'ALL' ? 'All Localities' : l}
                  </option>
                ))}
              </select>
              <select
                value={officeFilter}
                onChange={(e) => setOfficeFilter(e.target.value)}
                className="rounded-lg border border-[#CBD6CD] bg-white px-2.5 py-2 text-xs"
                aria-label="Filter by assigned office"
              >
                <option value="ALL">All Offices</option>
                {offices.map((off) => (
                  <option key={off.id} value={off.id}>
                    {off.name}
                    {off.isActive ? '' : ' (Inactive)'}
                  </option>
                ))}
                <option value="UNASSIGNED">Unassigned</option>
              </select>
            </div>
          )}

          {filteredIncidents.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#DCE4DD] p-10 text-center text-xs text-[#5E7266]">
              No environmental incidents match this view.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIncidents.map((inc) => (
                <article
                  key={inc.id}
                  className="bg-white rounded-xl border border-[#DCE4DD] p-4 flex flex-col md:flex-row gap-4 justify-between items-start md:items-center"
                >
                  <div className="flex gap-3.5 min-w-0 flex-1">
                    {inc.imageUrls?.[0] && (
                      <SafeImage
                        src={inc.imageUrls[0]}
                        alt={inc.title}
                        className="w-24 h-20 rounded-lg object-cover border border-[#DCE4DD] shrink-0"
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-[#0D2818] bg-[#EEF3EF] px-2 py-0.5 rounded">
                          {inc.trackingId}
                        </span>
                        <span className={`uppercase ${SEVERITY_TEXT_CLASS[inc.severity]}`}>
                          {inc.severity}
                        </span>
                        <span className="text-[#4B5E52]">· {STATUS_LABELS[inc.status]}</span>
                        <span className="font-mono-tabular text-[#5E7266]">
                          · Priority {inc.priority.toFixed(0)} · {inc.reportCount} report(s)
                        </span>
                        <span className="font-mono-tabular text-[#5E7266]">
                          · {new Date(inc.createdAt).toLocaleString()}
                        </span>
                        {inc.needsDuplicateReview && (
                          <span className="text-[#B45309] font-semibold">
                            · Duplicate Review Flagged
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-base font-bold text-[#0D2818]">
                        {inc.title}
                      </h2>
                      <p className="text-xs text-[#4B5E52]">
                        {CATEGORY_LABELS[inc.category]} · {inc.locality} · Office:{' '}
                        <strong className="text-[#0D2818]">
                          {inc.assignedOfficeName || inc.assignedTo || 'Unassigned'}
                        </strong>
                        {inc.assignedOfficeDistanceKm != null && (
                          <span className="font-mono-tabular text-[#156C3B] ml-1">
                            ({inc.assignedOfficeDistanceKm} km)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {inc.status === 'REPORTED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleQuickStatus(
                            inc,
                            'VERIFIED',
                            'Incident verified by municipal environmental officer.'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#156C3B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#10572F] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify Now
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenIncident(inc.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2818] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163C26] cursor-pointer"
                    >
                      View Full Details
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 6: VOLUNTEER MANAGEMENT */}
      {section === 'volunteers' && (
        <section className="rounded-xl border border-[#DCE4DD] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE4DD] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HandHeart className="w-4 h-4 text-[#156C3B]" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#0D2818]">
                  Volunteer Management
                </h1>
                <p className="text-xs text-[#5E7266]">
                  Approve, complete, or reject citizen volunteer registrations with protected
                  contact details.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono-tabular text-[#5E7266]">
              {volunteers.length} total
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F6] text-[#4B5E52] border-b border-[#DCE4DD]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Volunteer</th>
                  <th className="px-4 py-2.5 font-semibold">Contact (Protected)</th>
                  <th className="px-4 py-2.5 font-semibold">Incident</th>
                  <th className="px-4 py-2.5 font-semibold">Skills &amp; Availability</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EFE9]">
                {volunteers.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#111C15]">{v.name}</div>
                      <div className="text-[#5E7266] font-mono-tabular">
                        {new Date(v.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-[#111C15]">
                      {v.contactDetails}
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onOpenIncident(v.incidentId)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <div className="font-mono-tabular font-semibold text-[#156C3B]">
                          {v.incident?.trackingId || v.incidentId}
                        </div>
                        <div className="text-[#4B5E52] truncate">{v.incident?.title}</div>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#111C15]">{v.availability}</div>
                      <div className="text-[#5E7266]">{v.skills || v.message || 'General help'}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0D2818]">{v.status}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        disabled={busy || v.status === 'APPROVED'}
                        onClick={() => handleVolunteerAction(v.id, 'APPROVED')}
                        className="rounded border border-[#156C3B] px-2.5 py-1 text-xs font-semibold text-[#156C3B] hover:bg-[#F0F9F3] disabled:opacity-40 cursor-pointer"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy || v.status === 'COMPLETED'}
                        onClick={() => handleVolunteerAction(v.id, 'COMPLETED')}
                        className="rounded border border-[#CBD6CD] px-2.5 py-1 text-xs font-medium text-[#111C15] hover:bg-[#F6F8F6] disabled:opacity-40 cursor-pointer"
                      >
                        Completed
                      </button>
                      <button
                        type="button"
                        disabled={busy || v.status === 'REJECTED'}
                        onClick={() => handleVolunteerAction(v.id, 'REJECTED')}
                        className="rounded border border-[#FECACA] px-2.5 py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-40 cursor-pointer"
                      >
                        Reject
                      </button>
                    </td>
                  </tr>
                ))}
                {volunteers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[#5E7266]">
                      <Users className="w-5 h-5 mx-auto mb-1.5 opacity-50" />
                      No citizen volunteer registrations yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 7: RELIEF REQUEST MANAGEMENT */}
      {section === 'relief' && (
        <section className="rounded-xl border border-[#DCE4DD] bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DCE4DD] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-[#B45309]" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#0D2818]">
                  Relief Request Management
                </h1>
                <p className="text-xs text-[#5E7266]">
                  Coordinate water tankers, cleanup kits, masks, and hazard relief for affected
                  citizens.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono-tabular text-[#5E7266]">
              {reliefRequests.length} total
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6F8F6] text-[#4B5E52] border-b border-[#DCE4DD]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Requester &amp; Contact</th>
                  <th className="px-4 py-2.5 font-semibold">Incident</th>
                  <th className="px-4 py-2.5 font-semibold">Assistance Requested</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8EFE9]">
                {reliefRequests.map((reqItem) => (
                  <tr key={reqItem.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#111C15]">
                        {reqItem.requesterName || 'Citizen'}
                      </div>
                      <div className="font-mono-tabular text-[#156C3B]">
                        {reqItem.contactDetails}
                      </div>
                      <div className="font-mono-tabular text-[#5E7266]">
                        {new Date(reqItem.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <button
                        type="button"
                        onClick={() => onOpenIncident(reqItem.incidentId)}
                        className="text-left hover:underline cursor-pointer"
                      >
                        <div className="font-mono-tabular font-semibold text-[#156C3B]">
                          {reqItem.incident?.trackingId || reqItem.incidentId}
                        </div>
                        <div className="text-[#4B5E52] truncate">{reqItem.incident?.title}</div>
                      </button>
                    </td>
                    <td className="px-4 py-3 max-w-sm text-[#2F4136] leading-relaxed">
                      {reqItem.description}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#0D2818]">
                      {reqItem.status.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                      {(['IN_REVIEW', 'DISPATCHED', 'FULFILLED', 'DECLINED'] as ReliefStatus[]).map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={busy || reqItem.status === st}
                            onClick={() => handleReliefAction(reqItem.id, st)}
                            className="rounded border border-[#CBD6CD] px-2 py-1 text-[11px] font-medium text-[#111C15] hover:border-[#156C3B] disabled:opacity-40 cursor-pointer"
                          >
                            {st.replace('_', ' ')}
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
                {reliefRequests.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[#5E7266]">
                      No citizen relief requests submitted yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 9: EMERGENCY BROADCAST + PERSISTED HISTORY */}
      {section === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 rounded-xl border border-[#FECACA] bg-white p-6 space-y-5">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div>
                <h1 className="font-display text-lg font-bold text-[#0D2818]">
                  Broadcast Emergency Environmental Alert
                </h1>
                <p className="text-xs text-[#4B5E52] mt-0.5 leading-relaxed">
                  Stores the broadcast in MongoDB and immediately delivers an emergency notification
                  to every registered citizen&apos;s Notification Centre.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#111C15] mb-1">
                  Alert Title
                </label>
                <input
                  type="text"
                  value={alertTitle}
                  onChange={(e) => setAlertTitle(e.target.value)}
                  placeholder="e.g., Toxic Smoke Advisory Near Industrial Belt"
                  className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111C15] mb-1">
                    Severity
                  </label>
                  <select
                    value={alertSeverity}
                    onChange={(e) => setAlertSeverity(e.target.value as SeverityLevel)}
                    className="w-full rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-sm"
                  >
                    <option value="CRITICAL">CRITICAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="MODERATE">MODERATE</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111C15] mb-1">
                    Affected Locality
                  </label>
                  <input
                    type="text"
                    value={alertLocality}
                    onChange={(e) => setAlertLocality(e.target.value)}
                    placeholder="City-Wide or specific ward"
                    className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111C15] mb-1">
                  Emergency Safety Message
                </label>
                <textarea
                  rows={4}
                  value={alertMessage}
                  onChange={(e) => setAlertMessage(e.target.value)}
                  placeholder="Provide clear safety instructions, impacted boundaries, and municipal response timelines..."
                  className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="button"
                disabled={alertTitle.trim().length < 4 || alertMessage.trim().length < 10}
                onClick={() => setShowEmergencyConfirm(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50 cursor-pointer"
              >
                <AlertOctagon className="w-4 h-4" />
                Review &amp; Broadcast Alert
              </button>
            </div>
          </section>

          <section className="lg:col-span-6 rounded-xl border border-[#DCE4DD] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0D2818]">
                Broadcast History ({broadcasts.length})
              </h2>
              <span className="text-xs text-[#5E7266]">Persisted in MongoDB</span>
            </div>

            {broadcasts.length === 0 ? (
              <p className="text-xs text-[#5E7266] py-6 text-center">
                No emergency broadcasts published yet.
              </p>
            ) : (
              <div className="space-y-3">
                {broadcasts.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-lg border border-[#E7EDE8] bg-[#FAFBF9] p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className={SEVERITY_TEXT_CLASS[b.severity]}>{b.severity}</span>
                      <span className="font-mono-tabular text-[#5E7266]">
                        {new Date(b.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="font-display text-sm font-bold text-[#0D2818]">{b.title}</h3>
                    <p className="text-xs text-[#2F4136] leading-relaxed">{b.message}</p>
                    <div className="text-[11px] text-[#5E7266] flex flex-wrap gap-3 pt-1">
                      <span>Area: {b.locality}</span>
                      <span>· Sent by {b.sentByName}</span>
                      <span className="font-mono-tabular">
                        · Delivered to {b.notifiedCount} citizen(s)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Confirmation Modal */}
      {showEmergencyConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2818]/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-[#FECACA] p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertOctagon className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-base font-bold text-[#0D2818]">
                  Confirm City-Wide Emergency Broadcast
                </h3>
                <p className="text-xs text-[#4B5E52] mt-1">
                  This alert will be saved to the database and pushed immediately to all registered
                  citizens.
                </p>
              </div>
            </div>

            <div className="rounded-lg bg-[#FEF2F2] border border-[#FECACA] p-3.5 text-xs space-y-1">
              <div className="font-semibold text-[#991B1B]">
                [{alertSeverity}] {alertTitle}
              </div>
              <div className="text-[#7F1D1D]">{alertMessage}</div>
              <div className="text-[#991B1B] font-mono-tabular pt-1">
                Target Area: {alertLocality || 'City-Wide'}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEmergencyConfirm(false)}
                className="rounded-lg border border-[#CBD6CD] px-4 py-2 text-xs font-semibold text-[#2F4136] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handlePublishEmergencyAlert}
                className="rounded-lg bg-[#DC2626] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Broadcasting...' : 'Confirm & Broadcast Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
