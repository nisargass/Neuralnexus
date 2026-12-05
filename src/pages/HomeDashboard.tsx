import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  HandHeart,
  LifeBuoy,
  MapPin,
  PlusCircle,
  ShieldAlert,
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
import {
  CATEGORY_LABELS,
  DashboardStatsResponse,
  Incident,
  SEVERITY_TEXT_CLASS,
  STATUS_LABELS,
} from '../types';
import { SafeImage } from '../components/SafeImage';

interface HomeDashboardProps {
  statsData: DashboardStatsResponse | null;
  incidents: Incident[];
  loading: boolean;
  onNavigate: (page: 'alerts' | 'report' | 'notifications' | 'my_reports') => void;
  onOpenIncident: (incidentId: string) => void;
  onViewLocation: (incident: Incident) => void;
  onRequestRelief: (incident: Incident) => void;
  onVolunteer: (incident: Incident) => void;
}

export function HomeDashboard({
  statsData,
  incidents,
  loading,
  onNavigate,
  onOpenIncident,
  onViewLocation,
  onRequestRelief,
  onVolunteer,
}: HomeDashboardProps) {
  const stats = statsData?.stats;
  const recentEmergencyAlerts = statsData?.recentEmergencyAlerts || [];

  const chartData = (statsData?.byCategory || []).map((row) => ({
    name: CATEGORY_LABELS[row.category]?.split('&')[0]?.trim() || row.category,
    count: row.count,
  }));

  const priorityIncidents = incidents.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Emergency Broadcast Banner (live from authority emergency-alert API) */}
      {recentEmergencyAlerts.length > 0 && (
        <section className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#991B1B]">
                <span className="font-semibold">City-Wide Environmental Emergency Alert</span>
                <span aria-hidden="true">·</span>
                <span>{recentEmergencyAlerts[0].locality || 'City-Wide'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {new Date(recentEmergencyAlerts[0].createdAt).toLocaleString()}
                </span>
              </div>
              <h2 className="text-base font-semibold text-[#7F1D1D]">
                {recentEmergencyAlerts[0].title}
              </h2>
              <p className="text-sm text-[#7F1D1D]/90 leading-relaxed">
                {recentEmergencyAlerts[0].message}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Hero Operational Overview */}
      <section className="rounded-xl bg-[#0D2818] text-white p-8 lg:p-10 border border-[#1B432C]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-medium tracking-wide text-[#9CD3B0]">
              Municipal Environmental Incident Intelligence
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight text-white max-w-2xl">
              Report, track, and resolve environmental hazards across your city.
            </h1>
            <p className="text-sm lg:text-base text-[#CFE4D6] max-w-2xl leading-relaxed">
              Submit geotagged environmental incidents for Gemini multimodal triage, inspect live
              city-wide alerts prioritized by deterministic severity rules, coordinate citizen
              volunteers, and verify cleanup completion with before-and-after photographic evidence.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#22A055] hover:bg-[#1C8847] px-5 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Report Environmental Issue
              </button>
              <button
                type="button"
                onClick={() => onNavigate('alerts')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 hover:bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Live Alerts
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/15 pt-6 lg:pt-0 lg:pl-8 space-y-4">
            <div className="text-xs text-[#9CD3B0] font-medium">City Response Snapshot</div>
            <dl className="grid grid-cols-2 gap-y-4 gap-x-6">
              <div>
                <dt className="text-xs text-[#B5D2BE]">Active Incidents</dt>
                <dd className="text-2xl font-bold font-mono-tabular text-white mt-0.5">
                  {loading ? '—' : stats?.activeIncidents ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B5D2BE]">Critical Priority</dt>
                <dd className="text-2xl font-bold font-mono-tabular text-[#FCA5A5] mt-0.5">
                  {loading ? '—' : stats?.criticalIncidents ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B5D2BE]">Resolved Cases</dt>
                <dd className="text-2xl font-bold font-mono-tabular text-[#86EFAC] mt-0.5">
                  {loading ? '—' : stats?.resolvedIncidents ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#B5D2BE]">Total Citizen Reports</dt>
                <dd className="text-2xl font-bold font-mono-tabular text-white mt-0.5">
                  {loading ? '—' : stats?.totalReports ?? 0}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* KPI Metrics Row (Clean hairline border grid, tabular numerals) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Environmental Incidents',
            value: stats?.totalIncidents ?? 0,
            detail: `${stats?.totalReports ?? 0} citizen submissions`,
          },
          {
            label: 'Active & Open Incidents',
            value: stats?.activeIncidents ?? 0,
            detail: `${stats?.inProgressIncidents ?? 0} in active remediation`,
          },
          {
            label: 'Critical Incidents',
            value: stats?.criticalIncidents ?? 0,
            detail: `${stats?.highPriorityIncidents ?? 0} high priority`,
            critical: (stats?.criticalIncidents ?? 0) > 0,
          },
          {
            label: 'Resolved with Verification',
            value: stats?.resolvedIncidents ?? 0,
            detail: `${stats?.volunteerRegistrations ?? 0} citizen volunteers`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-[#DCE4DD] bg-white p-5 flex flex-col justify-between"
          >
            <span className="text-xs font-medium text-[#4B5E52]">{kpi.label}</span>
            <div
              className={`text-3xl font-bold font-mono-tabular mt-2 ${
                kpi.critical ? 'text-[#B91C1C]' : 'text-[#111C15]'
              }`}
            >
              {loading ? '—' : kpi.value}
            </div>
            <span className="text-xs text-[#5E7266] mt-2 tabular-nums">{kpi.detail}</span>
          </div>
        ))}
      </section>

      {/* City-Wide Priority Live Alerts Preview */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#111C15]">Priority City-Wide Live Alerts</h2>
            <p className="text-sm text-[#4B5E52] mt-0.5">
              Public feed of active environmental incidents across all localities, ranked by
              severity tier and citizen report density.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('alerts')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#156C3B] hover:text-[#0D4A27] cursor-pointer whitespace-nowrap"
          >
            View all live alerts
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-64 rounded-xl border border-[#DCE4DD] bg-white animate-pulse"
              />
            ))}
          </div>
        ) : priorityIncidents.length === 0 ? (
          <div className="rounded-xl border border-[#DCE4DD] bg-white p-10 text-center">
            <p className="text-sm text-[#4B5E52]">
              No environmental incidents have been reported yet.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('report')}
              className="mt-4 rounded-lg bg-[#156C3B] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              Submit First Report
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {priorityIncidents.map((inc) => (
              <article
                key={inc.id}
                className="rounded-xl border border-[#DCE4DD] bg-white overflow-hidden flex flex-col justify-between hover:border-[#B5C9B9] transition-colors"
              >
                <div>
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#EAF0EB] relative">
                    <SafeImage
                      src={inc.imageUrls[0]}
                      alt={inc.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5E52]">
                      <span className="font-mono-tabular font-medium text-[#111C15]">
                        {inc.trackingId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={SEVERITY_TEXT_CLASS[inc.severity]}>{inc.severity}</span>
                      <span aria-hidden="true">·</span>
                      <span>{STATUS_LABELS[inc.status]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {inc.reportCount} report{inc.reportCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenIncident(inc.id)}
                      className="text-left block group cursor-pointer"
                    >
                      <h3 className="text-base font-semibold text-[#111C15] group-hover:text-[#156C3B] transition-colors leading-snug">
                        {inc.title}
                      </h3>
                    </button>

                    <p className="text-sm text-[#4B5E52] line-clamp-2 leading-relaxed">
                      {inc.description}
                    </p>

                    <div className="text-xs text-[#5E7266] flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{CATEGORY_LABELS[inc.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{inc.locality}</span>
                    </div>

                    <div className="pt-1">
                      <div className="flex items-center justify-between text-xs text-[#4B5E52] mb-1">
                        <span>Resolution progress</span>
                        <span className="font-mono-tabular font-medium text-[#111C15]">
                          {inc.progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E5ECE6] overflow-hidden">
                        <div
                          className="h-full bg-[#156C3B] transition-all"
                          style={{ width: `${inc.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-[#E8EFE9] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRequestRelief(inc)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD6CD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <LifeBuoy className="w-3.5 h-3.5" />
                      Request Relief
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewLocation(inc)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD6CD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      View Location
                    </button>
                    <button
                      type="button"
                      onClick={() => onVolunteer(inc)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD6CD] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <HandHeart className="w-3.5 h-3.5" />
                      Volunteer
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenIncident(inc.id)}
                    className="text-xs font-semibold text-[#156C3B] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Full details
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* City-Wide Environmental Activity Breakdown (Live Data Visualization) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-[#DCE4DD] bg-white p-6">
          <div className="mb-4">
            <h2 className="text-base font-bold text-[#111C15]">
              Incidents by Environmental Category
            </h2>
            <p className="text-xs text-[#4B5E52] mt-0.5">
              Live counts computed directly from stored environmental incident records.
            </p>
          </div>
          {chartData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-sm text-[#4B5E52]">
              No category data available yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE6" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#4B5E52' }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={150}
                    tick={{ fontSize: 11, fill: '#111C15' }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #DCE4DD',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" fill="#156C3B" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[#DCE4DD] bg-white p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-[#111C15]">Most Active Localities</h2>
            <p className="text-xs text-[#4B5E52] mt-0.5">
              Neighborhoods with active environmental monitoring and citizen participation.
            </p>
            <div className="mt-4 divide-y divide-[#E8EFE9]">
              {(statsData?.byLocality || []).slice(0, 6).map((row) => (
                <div key={row.locality} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="text-[#111C15] font-medium truncate pr-4">{row.locality}</span>
                  <span className="font-mono-tabular text-xs text-[#4B5E52] shrink-0">
                    {row.count} incident{row.count === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
              {(statsData?.byLocality || []).length === 0 && (
                <p className="py-6 text-xs text-[#4B5E52]">No localities recorded yet.</p>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[#E8EFE9] flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-[#4B5E52]">
              <AlertTriangle className="w-4 h-4 text-[#B45309]" />
              <span>Track your submitted reports &amp; alerts</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('my_reports')}
              className="text-xs font-semibold text-[#156C3B] hover:underline cursor-pointer"
            >
              My Reports &amp; Tracking
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
