import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MapPin,
  ShieldAlert,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import { SafeImage } from '../components/SafeImage';
import { api } from '../services/api';
import {
  CATEGORY_LABELS,
  Incident,
  IncidentStatus,
  IncidentUpdateItem,
  ReliefRequestItem,
  ReliefStatus,
  ReportItem,
  ResolutionEvidenceItem,
  SEVERITY_TEXT_CLASS,
  SeverityLevel,
  STATUS_LABELS,
  StatusHistoryItem,
  VolunteerItem,
  VolunteerStatus,
} from '../types';

interface AdminIncidentDetailPageProps {
  incidentId: string;
  onBack: () => void;
  onMutated: () => Promise<void> | void;
}

export function AdminIncidentDetailPage({
  incidentId,
  onBack,
  onMutated,
}: AdminIncidentDetailPageProps) {
  const [incident, setIncident] = useState<Incident | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [statusHistory, setStatusHistory] = useState<StatusHistoryItem[]>([]);
  const [updates, setUpdates] = useState<IncidentUpdateItem[]>([]);
  const [resolutionEvidence, setResolutionEvidence] = useState<ResolutionEvidenceItem[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerItem[]>([]);
  const [reliefRequests, setReliefRequests] = useState<ReliefRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Triage form states
  const [nextStatus, setNextStatus] = useState<IncidentStatus>('VERIFIED');
  const [statusRemarks, setStatusRemarks] = useState('');
  const [adminOverride, setAdminOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');

  const [nextSeverity, setNextSeverity] = useState<SeverityLevel>('HIGH');
  const [severityReason, setSeverityReason] = useState('');

  const [assignedTeam, setAssignedTeam] = useState('');
  const [assignRemarks, setAssignRemarks] = useState('');

  // Resolution evidence upload
  const [resRemarks, setResRemarks] = useState('');
  const [resFiles, setResFiles] = useState<File[]>([]);

  // Authority field update
  const [updateMsg, setUpdateMsg] = useState('');
  const [updateFiles, setUpdateFiles] = useState<File[]>([]);

  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [detail, reportData] = await Promise.all([
        api.getIncidentDetail(incidentId),
        api.getIncidentReports(incidentId),
      ]);
      setIncident(detail.incident);
      setReports(reportData.reports);
      setStatusHistory(detail.statusHistory);
      setUpdates(detail.updates);
      setResolutionEvidence(detail.resolutionEvidence);
      setVolunteers(detail.volunteers.items);
      setReliefRequests(Array.isArray(detail.relief) ? detail.relief : detail.relief.myRequests);

      setNextStatus(detail.incident.status);
      setNextSeverity(detail.incident.severity);
      setAssignedTeam(detail.incident.assignedTo || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load incident details.');
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const runAction = async (key: string, fn: () => Promise<void>, successMessage: string) => {
    setActionBusy(key);
    setActionError(null);
    setActionSuccess(null);
    try {
      await fn();
      setActionSuccess(successMessage);
      await loadDetail();
      await onMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionBusy(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-52 rounded-lg bg-[#E7EDE8] animate-pulse" />
        <div className="h-72 rounded-xl bg-white border border-[#DCE4DD] animate-pulse" />
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="bg-white rounded-xl border border-[#DCE4DD] p-8 text-center space-y-3">
        <p className="text-sm font-semibold text-[#991B1B]">{error || 'Incident not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D2818] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
      </div>
    );
  }

  const lat = incident.location.coordinates[1];
  const lng = incident.location.coordinates[0];
  const beforePhotos = incident.imageUrls || [];
  const afterPhotos = resolutionEvidence.flatMap((e) => e.imageUrls);

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#156C3B] hover:underline mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Authority Workspace
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono-tabular text-xs font-semibold text-[#4B5E52] bg-[#EEF3EF] border border-[#DCE4DD] px-2.5 py-0.5 rounded">
              {incident.trackingId}
            </span>
            <span className={`text-xs uppercase tracking-wide ${SEVERITY_TEXT_CLASS[incident.severity]}`}>
              {incident.severity} SEVERITY
            </span>
            <span className="text-xs text-[#4B5E52]">
              Status: <strong className="text-[#0D2818]">{STATUS_LABELS[incident.status]}</strong>
            </span>
            <span className="text-xs font-mono-tabular text-[#4B5E52]">
              Priority Score: <strong className="text-[#0D2818]">{incident.priority}</strong>
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-[#0D2818]">
            {incident.title}
          </h1>
          <p className="text-xs text-[#4B5E52] mt-1">
            {CATEGORY_LABELS[incident.category]} · {incident.locality} ·{' '}
            <span className="font-mono-tabular">
              {incident.reportCount} linked citizen report(s)
            </span>
          </p>
        </div>

        <div className="text-right text-xs text-[#5E7266] font-mono-tabular">
          <div>Reported: {new Date(incident.createdAt).toLocaleString()}</div>
          <div>Updated: {new Date(incident.updatedAt).toLocaleString()}</div>
        </div>
      </div>

      {actionSuccess && (
        <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-2.5 text-xs text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionSuccess}</span>
        </div>
      )}
      {actionError && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B]">
          {actionError}
        </div>
      )}

      {/* Main Two-Column Authority Detail Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 8 Cols: Evidence, GIS Location, Citizen Reports, Volunteers, Relief, Progress */}
        <div className="xl:col-span-8 space-y-6">
          {/* Incident Summary & AI Assessment */}
          <section className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#0D2818]">
              Incident Overview &amp; AI Triage Assessment
            </h2>
            <p className="text-sm text-[#2F4136] leading-relaxed">{incident.description}</p>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E7EDE8] text-xs">
              <div>
                <span className="text-[#5E7266] block">Assigned Authority Office</span>
                <span className="font-semibold text-[#0D2818]">
                  {incident.assignedOfficeName || 'Unassigned'}
                </span>
                {incident.assignedOfficeDistanceKm != null && (
                  <span className="block font-mono-tabular text-[11px] text-[#156C3B]">
                    {incident.assignedOfficeDistanceKm} km (Haversine GPS)
                  </span>
                )}
              </div>
              <div>
                <span className="text-[#5E7266] block">Assigned Team</span>
                <span className="font-semibold text-[#0D2818]">
                  {incident.assignedTo || 'Unassigned'}
                </span>
              </div>
              <div>
                <span className="text-[#5E7266] block">AI Confidence</span>
                <span className="font-mono-tabular font-semibold text-[#0D2818]">
                  {Math.round((incident.aiConfidence || 0) * 100)}%
                </span>
              </div>
              <div>
                <span className="text-[#5E7266] block">Resolution Progress</span>
                <span className="font-mono-tabular font-semibold text-[#156C3B]">
                  {incident.progress}%
                </span>
              </div>
            </div>

            {incident.aiExplanation && (
              <div className="rounded-lg bg-[#F8FAF8] border border-[#E7EDE8] p-3.5 text-xs text-[#2F4136] space-y-1">
                <p className="font-semibold text-[#0D2818]">AI Classification Rationale</p>
                <p>{incident.aiExplanation}</p>
                {incident.aiEnvironmentalImpact && (
                  <p className="text-[#4B5E52] pt-1">
                    <strong>Ecological Impact:</strong> {incident.aiEnvironmentalImpact}
                  </p>
                )}
                {incident.aiRoutingRecommendation && (
                  <p className="text-[#114226] pt-1">
                    <strong>AI Crew Recommendation:</strong> {incident.aiRoutingRecommendation}
                  </p>
                )}
              </div>
            )}

            {incident.assignmentHistory && incident.assignmentHistory.length > 0 && (
              <div className="rounded-lg border border-[#DCE4DD] bg-[#FAFBF9] p-3.5 text-xs space-y-2">
                <p className="font-semibold text-[#0D2818]">Office Assignment History</p>
                <div className="space-y-1.5">
                  {incident.assignmentHistory.map((entry, idx) => (
                    <div
                      key={`${entry.timestamp}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#3C4F43]"
                    >
                      <span>
                        <strong className="text-[#0D2818]">{entry.officeName}</strong>
                        {entry.distanceKm != null ? ` (${entry.distanceKm} km)` : ''} —{' '}
                        {entry.reason}
                      </span>
                      <span className="font-mono-tabular text-[#5E7266]">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Photographs & Before / After Resolution Evidence */}
          <section className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0D2818]">
                Photographic Evidence (Before &amp; After)
              </h2>
              <span className="text-xs font-mono-tabular text-[#5E7266]">
                {beforePhotos.length} reported · {afterPhotos.length} resolution proof
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-[#4B5E52] mb-2 uppercase tracking-wide">
                  Reported Condition (Before)
                </p>
                {beforePhotos.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {beforePhotos.map((url, idx) => (
                      <SafeImage
                        key={idx}
                        src={url}
                        alt={`Reported photo ${idx + 1}`}
                        className="w-full h-36 object-cover rounded-lg border border-[#DCE4DD]"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="h-36 rounded-lg border border-dashed border-[#CBD6CD] flex items-center justify-center text-xs text-[#5E7266]">
                    No photographs uploaded by citizens
                  </div>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-[#156C3B] mb-2 uppercase tracking-wide">
                  Resolution Evidence (After)
                </p>
                {afterPhotos.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {afterPhotos.map((url, idx) => (
                      <SafeImage
                        key={idx}
                        src={url}
                        alt={`Resolution proof ${idx + 1}`}
                        className="w-full h-36 object-cover rounded-lg border border-[#BBF7D0]"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="h-36 rounded-lg border border-dashed border-[#CBD6CD] bg-[#FAFBF9] flex items-center justify-center text-xs text-[#5E7266] px-4 text-center">
                    No resolution evidence uploaded yet. Upload proof on the right panel before
                    marking Resolved.
                  </div>
                )}
              </div>
            </div>

            {resolutionEvidence.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E7EDE8]">
                {resolutionEvidence.map((ev) => (
                  <div key={ev.id} className="text-xs text-[#2F4136] flex justify-between gap-3">
                    <span>
                      <strong>{ev.uploadedByName || 'Authority'}:</strong> {ev.remarks}
                    </span>
                    <span className="font-mono-tabular text-[#5E7266] shrink-0">
                      {new Date(ev.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* GPS Location Map */}
          <section className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0D2818] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#156C3B]" />
                Incident GPS Location
              </h2>
              <span className="font-mono-tabular text-xs text-[#4B5E52]">
                {lat.toFixed(5)}, {lng.toFixed(5)} · {incident.address || incident.locality}
              </span>
            </div>
            <LeafletMap
              center={[lat, lng]}
              zoom={15}
              tileMode="street"
              fitToMarkers={false}
              markers={[
                {
                  id: incident.id,
                  trackingId: incident.trackingId,
                  title: incident.title,
                  locality: incident.locality,
                  category: incident.category,
                  severity: incident.severity,
                  status: incident.status,
                  reportCount: incident.reportCount,
                  latitude: lat,
                  longitude: lng,
                },
              ]}
              heightClass="h-64"
            />
          </section>

          {/* Linked Citizen Reports */}
          <section className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#0D2818]">
                Linked Citizen Reports ({reports.length})
              </h2>
              <span className="text-xs text-[#5E7266]">
                Deduplicated reports automatically grouped under this incident
              </span>
            </div>
            {reports.length === 0 ? (
              <p className="text-xs text-[#5E7266]">No individual citizen report records attached.</p>
            ) : (
              <div className="divide-y divide-[#E7EDE8]">
                {reports.map((rep) => (
                  <div key={rep.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0D2818]">
                        {rep.reporterName || 'Citizen Reporter'}
                        {rep.reporterEmail && (
                          <span className="font-normal text-[#5E7266] ml-2">
                            {rep.reporterEmail}
                          </span>
                        )}
                        {rep.reporterPhone && (
                          <span className="font-mono-tabular font-normal text-[#5E7266] ml-2">
                            {rep.reporterPhone}
                          </span>
                        )}
                      </span>
                      <span className="font-mono-tabular text-[#5E7266]">
                        {new Date(rep.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-[#2F4136] leading-relaxed">{rep.description}</p>
                    {rep.imageUrls?.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {rep.imageUrls.map((u, idx) => (
                          <SafeImage
                            key={idx}
                            src={u}
                            alt="Citizen report attachment"
                            className="w-20 h-16 object-cover rounded border border-[#DCE4DD]"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Volunteers & Relief Requests side-by-side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Volunteers for this incident */}
            <section className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[#0D2818] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#156C3B]" />
                Volunteers ({volunteers.length})
              </h2>
              {volunteers.length === 0 ? (
                <p className="text-xs text-[#5E7266]">No volunteers registered yet.</p>
              ) : (
                <div className="space-y-3">
                  {volunteers.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-[#E7EDE8] bg-[#FAFBF9] p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0D2818]">{v.name}</span>
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#156C3B]">
                          {v.status}
                        </span>
                      </div>
                      {v.contactDetails && (
                        <p className="text-[#4B5E52] font-mono-tabular">{v.contactDetails}</p>
                      )}
                      <p className="text-[#4B5E52]">
                        <strong>Availability:</strong> {v.availability}
                        {v.skills ? ` · Skills: ${v.skills}` : ''}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(['APPROVED', 'COMPLETED', 'REJECTED'] as VolunteerStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={actionBusy !== null || v.status === st}
                            onClick={() =>
                              runAction(
                                `vol-${v.id}-${st}`,
                                async () => {
                                  await api.adminUpdateVolunteer(v.id, { status: st });
                                },
                                `Volunteer ${v.name} marked ${st}.`
                              )
                            }
                            className="rounded border border-[#CBD6CD] bg-white px-2 py-1 text-[11px] font-semibold text-[#2F4136] hover:border-[#0D2818] disabled:opacity-40 cursor-pointer"
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Relief Requests for this incident */}
            <section className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
              <h2 className="font-display text-base font-bold text-[#0D2818] flex items-center gap-2">
                <HeartHandshake className="w-4 h-4 text-[#B45309]" />
                Relief Requests ({reliefRequests.length})
              </h2>
              {reliefRequests.length === 0 ? (
                <p className="text-xs text-[#5E7266]">No citizen relief requests logged.</p>
              ) : (
                <div className="space-y-3">
                  {reliefRequests.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg border border-[#E7EDE8] bg-[#FAFBF9] p-3 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0D2818]">
                          {r.requesterName || 'Citizen'}
                        </span>
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#B45309]">
                          {r.status}
                        </span>
                      </div>
                      <p className="text-[#2F4136]">{r.description}</p>
                      <p className="font-mono-tabular text-[#4B5E52]">{r.contactDetails}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {(['IN_REVIEW', 'DISPATCHED', 'FULFILLED', 'DECLINED'] as ReliefStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              disabled={actionBusy !== null || r.status === st}
                              onClick={() =>
                                runAction(
                                  `rel-${r.id}-${st}`,
                                  async () => {
                                    await api.adminUpdateReliefRequest(r.id, { status: st });
                                  },
                                  `Relief request updated to ${st}.`
                                )
                              }
                              className="rounded border border-[#CBD6CD] bg-white px-2 py-1 text-[11px] font-semibold text-[#2F4136] hover:border-[#0D2818] disabled:opacity-40 cursor-pointer"
                            >
                              {st.replace('_', ' ')}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Progress History & Field Updates */}
          <section className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-4">
            <h2 className="font-display text-base font-bold text-[#0D2818] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#156C3B]" />
              Progress History &amp; Field Updates
            </h2>

            <div className="space-y-3">
              {statusHistory.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-wrap items-start justify-between gap-2 text-xs border-b border-[#E7EDE8] pb-2.5 last:border-b-0"
                >
                  <div>
                    <span className="font-semibold text-[#0D2818]">
                      {STATUS_LABELS[h.oldStatus]} &rarr; {STATUS_LABELS[h.newStatus]}
                    </span>
                    <span className="text-[#5E7266] ml-2">by {h.updatedByName || 'Authority'}</span>
                    {h.remarks && <p className="text-[#2F4136] mt-0.5">{h.remarks}</p>}
                  </div>
                  <span className="font-mono-tabular text-[#5E7266]">
                    {new Date(h.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            {updates.length > 0 && (
              <div className="pt-3 border-t border-[#E7EDE8] space-y-3">
                <p className="text-xs font-semibold text-[#4B5E52] uppercase tracking-wide">
                  Condition Updates &amp; Photos
                </p>
                {updates.map((u) => (
                  <div key={u.id} className="rounded-lg bg-[#F8FAF8] border border-[#E7EDE8] p-3 text-xs space-y-1.5">
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-[#0D2818]">
                        {u.uploadedByName || 'User'} ({u.uploadedByRole === 'admin' ? 'Authority' : 'Citizen'})
                      </span>
                      <span className="font-mono-tabular text-[#5E7266]">
                        {new Date(u.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[#2F4136]">{u.message}</p>
                    {u.images?.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {u.images.map((img, i) => (
                          <SafeImage
                            key={i}
                            src={img}
                            alt="Field update"
                            className="w-24 h-18 object-cover rounded border border-[#DCE4DD]"
                          />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Cols: Authority Operational Actions */}
        <aside className="xl:col-span-4 space-y-5">
          {/* 1. Verify & Update Status */}
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0D2818] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#156C3B]" />
              Verify &amp; Update Status
            </h3>
            <select
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as IncidentStatus)}
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            >
              {(['REPORTED', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'] as IncidentStatus[]).map(
                (st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                )
              )}
            </select>
            <textarea
              rows={2}
              value={statusRemarks}
              onChange={(e) => setStatusRemarks(e.target.value)}
              placeholder="Official status remarks (notified to citizens)..."
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            />
            {nextStatus === 'RESOLVED' && afterPhotos.length === 0 && (
              <div className="rounded-lg bg-[#FFFBEB] border border-[#FDE68A] p-2.5 space-y-2 text-[11px] text-[#92400E]">
                <p>
                  Resolution photo proof is required before marking RESOLVED unless an official
                  override is documented.
                </p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={adminOverride}
                    onChange={(e) => setAdminOverride(e.target.checked)}
                  />
                  <span>Document admin override (no photo)</span>
                </label>
                {adminOverride && (
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Mandatory justification for override"
                    className="w-full rounded border border-[#FCD34D] bg-white px-2.5 py-1.5 text-xs text-[#111C15]"
                  />
                )}
              </div>
            )}
            <button
              type="button"
              disabled={actionBusy !== null}
              onClick={() =>
                runAction(
                  'status',
                  async () => {
                    await api.adminUpdateStatus(incident.id, {
                      status: nextStatus,
                      remarks: statusRemarks.trim() || `Status updated to ${nextStatus}`,
                      adminOverride,
                      overrideReason: overrideReason.trim() || undefined,
                    });
                    setStatusRemarks('');
                  },
                  `Incident status updated to ${STATUS_LABELS[nextStatus]}.`
                )
              }
              className="w-full rounded-lg bg-[#0D2818] text-white py-2 text-xs font-semibold hover:bg-[#163C26] disabled:opacity-60 cursor-pointer"
            >
              {actionBusy === 'status' ? 'Saving...' : 'Update Incident Status'}
            </button>
          </div>

          {/* 2. Severity Override */}
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0D2818] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
              Severity Override
            </h3>
            <select
              value={nextSeverity}
              onChange={(e) => setNextSeverity(e.target.value as SeverityLevel)}
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            >
              {(['LOW', 'MODERATE', 'HIGH', 'CRITICAL'] as SeverityLevel[]).map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={severityReason}
              onChange={(e) => setSeverityReason(e.target.value)}
              placeholder="Reason for severity change (min 5 chars)"
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            />
            <button
              type="button"
              disabled={actionBusy !== null || severityReason.trim().length < 5}
              onClick={() =>
                runAction(
                  'severity',
                  async () => {
                    await api.adminUpdateSeverity(incident.id, {
                      severity: nextSeverity,
                      reason: severityReason.trim(),
                    });
                    setSeverityReason('');
                  },
                  `Severity changed to ${nextSeverity}.`
                )
              }
              className="w-full rounded-lg border border-[#CBD6CD] bg-[#F8FAF8] py-2 text-xs font-semibold text-[#0D2818] hover:border-[#0D2818] disabled:opacity-50 cursor-pointer"
            >
              {actionBusy === 'severity' ? 'Updating...' : 'Apply Severity Change'}
            </button>
          </div>

          {/* 3. Assign Response Team */}
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0D2818]">Assign Municipal Team</h3>
            <input
              type="text"
              value={assignedTeam}
              onChange={(e) => setAssignedTeam(e.target.value)}
              placeholder="e.g. Solid Waste Rapid Response Unit 4"
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            />
            <input
              type="text"
              value={assignRemarks}
              onChange={(e) => setAssignRemarks(e.target.value)}
              placeholder="Optional dispatch instructions"
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            />
            <button
              type="button"
              disabled={actionBusy !== null || !assignedTeam.trim()}
              onClick={() =>
                runAction(
                  'assign',
                  async () => {
                    await api.adminAssignIncident(incident.id, {
                      assignedTo: assignedTeam.trim(),
                      remarks: assignRemarks.trim() || undefined,
                    });
                    setAssignRemarks('');
                  },
                  `Assigned to ${assignedTeam.trim()}.`
                )
              }
              className="w-full rounded-lg border border-[#CBD6CD] bg-[#F8FAF8] py-2 text-xs font-semibold text-[#0D2818] hover:border-[#0D2818] disabled:opacity-50 cursor-pointer"
            >
              {actionBusy === 'assign' ? 'Assigning...' : 'Save Team Assignment'}
            </button>
          </div>

          {/* 4. Upload Resolution Proof */}
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0D2818] flex items-center gap-2">
              <Upload className="w-4 h-4 text-[#156C3B]" />
              Upload Resolution Evidence
            </h3>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setResFiles(Array.from(e.target.files || []))}
              className="block w-full text-xs text-[#4B5E52]"
            />
            <textarea
              rows={2}
              value={resRemarks}
              onChange={(e) => setResRemarks(e.target.value)}
              placeholder="Describe cleanup/remediation completed..."
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            />
            <button
              type="button"
              disabled={actionBusy !== null || resFiles.length === 0}
              onClick={() =>
                runAction(
                  'resolution',
                  async () => {
                    const fd = new FormData();
                    resFiles.forEach((f) => fd.append('images', f));
                    fd.append('remarks', resRemarks.trim() || 'Remediation completed and verified.');
                    await api.adminUploadResolution(incident.id, fd);
                    setResFiles([]);
                    setResRemarks('');
                  },
                  'Resolution proof uploaded and linked to incident.'
                )
              }
              className="w-full rounded-lg bg-[#156C3B] text-white py-2 text-xs font-semibold hover:bg-[#10572F] disabled:opacity-50 cursor-pointer"
            >
              {actionBusy === 'resolution' ? 'Uploading Proof...' : 'Upload After Photos'}
            </button>
          </div>

          {/* 5. Post Authority Field Update */}
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0D2818] flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#156C3B]" />
              Post Authority Update
            </h3>
            <textarea
              rows={2}
              value={updateMsg}
              onChange={(e) => setUpdateMsg(e.target.value)}
              placeholder="Share progress note with reporting citizens..."
              className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs text-[#111C15]"
            />
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => setUpdateFiles(Array.from(e.target.files || []))}
              className="block w-full text-xs text-[#4B5E52]"
            />
            <button
              type="button"
              disabled={actionBusy !== null || (!updateMsg.trim() && updateFiles.length === 0)}
              onClick={() =>
                runAction(
                  'update',
                  async () => {
                    const fd = new FormData();
                    fd.append('message', updateMsg.trim());
                    updateFiles.forEach((f) => fd.append('images', f));
                    await api.postIncidentUpdate(incident.id, fd);
                    setUpdateMsg('');
                    setUpdateFiles([]);
                  },
                  'Authority update published to citizens.'
                )
              }
              className="w-full rounded-lg border border-[#CBD6CD] bg-[#F8FAF8] py-2 text-xs font-semibold text-[#0D2818] hover:border-[#0D2818] disabled:opacity-50 cursor-pointer"
            >
              {actionBusy === 'update' ? 'Publishing...' : 'Publish Field Update'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
