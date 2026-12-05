import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  HandHeart,
  Info,
  LifeBuoy,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import {
  CATEGORY_LABELS,
  Incident,
  IncidentUpdateItem,
  ReportItem,
  ResolutionEvidenceItem,
  SEVERITY_TEXT_CLASS,
  STATUS_LABELS,
  StatusHistoryItem,
  VolunteerItem,
} from '../types';

interface IncidentDetailPageProps {
  incidentId: string;
  onBack: () => void;
  onRequireAuth: () => void;
  onViewLocation: (incident: Incident) => void;
  onRequestRelief: (incident: Incident) => void;
  onVolunteer: (incident: Incident) => void;
}

const PROGRESS_STEPS = [
  { key: 'REPORTED', label: 'Reported', pct: 10 },
  { key: 'VERIFIED', label: 'Verified', pct: 35 },
  { key: 'IN_PROGRESS', label: 'In Progress', pct: 70 },
  { key: 'RESOLVED', label: 'Resolved', pct: 100 },
] as const;

export function IncidentDetailPage({
  incidentId,
  onBack,
  onRequireAuth,
  onViewLocation,
  onRequestRelief,
  onVolunteer,
}: IncidentDetailPageProps) {
  const { user, isAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [incident, setIncident] = useState<Incident | null>(null);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [statusHistory, setStatusHistory] = useState<StatusHistoryItem[]>([]);
  const [updates, setUpdates] = useState<IncidentUpdateItem[]>([]);
  const [resolutionEvidence, setResolutionEvidence] = useState<ResolutionEvidenceItem[]>([]);
  const [volunteersInfo, setVolunteersInfo] = useState<{
    totalCount: number;
    approvedCount: number;
    items: VolunteerItem[];
    currentUserRegistration: VolunteerItem | null;
  } | null>(null);

  // Citizen condition update form
  const [updateMessage, setUpdateMessage] = useState('');
  const [updateFiles, setUpdateFiles] = useState<File[]>([]);
  const [postingUpdate, setPostingUpdate] = useState(false);
  const [updateFeedback, setUpdateFeedback] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getIncidentDetail(incidentId);
      setIncident(data.incident);
      setReports(data.reports);
      setStatusHistory(data.statusHistory);
      setUpdates(data.updates);
      setResolutionEvidence(data.resolutionEvidence);
      setVolunteersInfo(data.volunteers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load incident details.');
    } finally {
      setLoading(false);
    }
  }, [incidentId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handlePostConditionUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!updateMessage.trim() && updateFiles.length === 0) return;

    setPostingUpdate(true);
    setUpdateFeedback(null);
    try {
      const fd = new FormData();
      fd.append('message', updateMessage.trim());
      updateFiles.forEach((f) => fd.append('images', f));
      await api.postIncidentUpdate(incidentId, fd);
      setUpdateMessage('');
      setUpdateFiles([]);
      setUpdateFeedback('Field condition update published.');
      await loadDetail();
    } catch (err) {
      setUpdateFeedback(err instanceof Error ? err.message : 'Failed to post update.');
    } finally {
      setPostingUpdate(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-40 rounded bg-[#E5ECE6] animate-pulse" />
        <div className="h-80 rounded-xl border border-[#DCE4DD] bg-white animate-pulse" />
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="rounded-xl border border-[#DCE4DD] bg-white p-8 space-y-4">
        <p className="text-sm text-[#991B1B]">{error || 'Incident not found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#156C3B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Live Alerts
        </button>
      </div>
    );
  }

  const lat = incident.location.coordinates[1];
  const lng = incident.location.coordinates[0];
  const allResolutionPhotos = resolutionEvidence.flatMap((ev) =>
    ev.imageUrls.map((url) => ({
      url,
      remarks: ev.remarks,
      uploadedByName: ev.uploadedByName || 'Municipal Authority',
      createdAt: ev.createdAt,
    }))
  );

  // Collect all citizen-uploaded photos across reports + updates with uploader & timestamp
  const citizenPhotoRecords = [
    ...reports.flatMap((r) =>
      r.imageUrls.map((url) => ({
        url,
        uploader: r.reporterName || 'Citizen Reporter',
        timestamp: r.createdAt,
        caption: r.description,
      }))
    ),
    ...updates.flatMap((u) =>
      u.images.map((url) => ({
        url,
        uploader: u.uploadedByName || 'Community Member',
        timestamp: u.createdAt,
        caption: u.message,
      }))
    ),
  ];

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5E52] hover:text-[#111C15] cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Live Alerts
      </button>

      {/* Primary Header Card */}
      <section className="rounded-xl border border-[#DCE4DD] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5E52]">
              <span className="font-mono-tabular font-semibold text-[#111C15]">
                {incident.trackingId}
              </span>
              <span aria-hidden="true">·</span>
              <span className={SEVERITY_TEXT_CLASS[incident.severity]}>{incident.severity}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#111C15]">{STATUS_LABELS[incident.status]}</span>
              <span aria-hidden="true">·</span>
              <span>{CATEGORY_LABELS[incident.category]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium text-[#111C15]">
                {incident.reportCount} citizen report{incident.reportCount === 1 ? '' : 's'}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-[#111C15] leading-snug">{incident.title}</h1>
            <p className="text-sm text-[#3C4F43] leading-relaxed">{incident.description}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B5E52] pt-1">
              <span>Locality: {incident.locality}</span>
              {incident.address && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{incident.address}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                Authority Office:{' '}
                <strong className="text-[#0D2818]">
                  {incident.assignedOfficeName || incident.assignedTo || 'Unassigned'}
                </strong>
                {incident.assignedOfficeDistanceKm != null && (
                  <span className="font-mono-tabular text-[#156C3B] ml-1">
                    ({incident.assignedOfficeDistanceKm} km)
                  </span>
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Priority {incident.priority.toFixed(0)}</span>
            </div>
          </div>

          {/* Three Required Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onRequestRelief(incident)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3.5 py-2 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] cursor-pointer whitespace-nowrap"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              Request Relief
            </button>
            <button
              type="button"
              onClick={() => onViewLocation(incident)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3.5 py-2 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] cursor-pointer whitespace-nowrap"
            >
              <MapPin className="w-3.5 h-3.5" />
              View Location
            </button>
            <button
              type="button"
              onClick={() => onVolunteer(incident)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#156C3B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#10572F] cursor-pointer whitespace-nowrap"
            >
              <HandHeart className="w-3.5 h-3.5" />
              {volunteersInfo?.currentUserRegistration
                ? `Volunteered (${volunteersInfo.currentUserRegistration.status})`
                : 'Volunteer'}
            </button>
          </div>
        </div>

        {/* Status Progress Bar */}
        <div className="pt-4 border-t border-[#E8EFE9]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-semibold text-[#111C15]">
              Incident Lifecycle Progress ({STATUS_LABELS[incident.status]})
            </span>
            <span className="font-mono-tabular font-bold text-[#156C3B]">{incident.progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#E5ECE6] overflow-hidden">
            <div
              className={`h-full transition-all ${
                incident.status === 'REJECTED' ? 'bg-[#9CA3AF]' : 'bg-[#156C3B]'
              }`}
              style={{ width: `${incident.progress}%` }}
            />
          </div>
          <div className="grid grid-cols-4 gap-2 mt-2.5 text-xs">
            {PROGRESS_STEPS.map((step) => {
              const reached = incident.status !== 'REJECTED' && incident.progress >= step.pct;
              return (
                <div
                  key={step.key}
                  className={`flex items-center gap-1.5 ${
                    reached ? 'text-[#156C3B] font-semibold' : 'text-[#6B7E72]'
                  }`}
                >
                  <span className="font-mono-tabular">{step.pct}%</span>
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {incident.latestAuthorityRemarks && (
          <div className="rounded-lg border border-[#DCE4DD] bg-[#F6F8F6] p-4 text-xs text-[#2F4136]">
            <span className="font-semibold text-[#111C15]">Latest Authority Remarks: </span>
            {incident.latestAuthorityRemarks}
          </div>
        )}
      </section>

      {/* BEFORE & AFTER — RESOLUTION EVIDENCE (Prominent section when resolved or evidence exists) */}
      {allResolutionPhotos.length > 0 && (
        <section className="rounded-xl border border-[#86EFAC] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#156C3B]" />
            <div>
              <h2 className="text-lg font-bold text-[#111C15]">
                Before &amp; After — Resolution Evidence
              </h2>
              <p className="text-xs text-[#4B5E52]">
                Original citizen-reported site photographs displayed alongside authority-verified
                resolution evidence.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#991B1B]">
                Before — Original Incident Condition
              </div>
              <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#DCE4DD]">
                <SafeImage
                  src={incident.imageUrls[0]}
                  alt={`Before resolution: ${incident.title}`}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-xs text-[#4B5E52] font-mono-tabular">
                Reported {new Date(incident.createdAt).toLocaleString()}
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#156C3B]">
                After — Authority Resolution Verification
              </div>
              <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#BCE0C9]">
                <SafeImage
                  src={allResolutionPhotos[0].url}
                  alt={`After resolution: ${incident.title}`}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-xs text-[#114226] leading-relaxed">
                {allResolutionPhotos[0].remarks}
              </p>
              <p className="text-xs text-[#4B5E52] font-mono-tabular">
                Verified by {allResolutionPhotos[0].uploadedByName} ·{' '}
                {new Date(allResolutionPhotos[0].createdAt).toLocaleString()}
              </p>
            </div>
          </div>

          {allResolutionPhotos.length > 1 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {allResolutionPhotos.slice(1).map((photo, idx) => (
                <div
                  key={`${photo.url}-${idx}`}
                  className="aspect-[4/3] rounded-lg overflow-hidden border border-[#BCE0C9]"
                >
                  <SafeImage src={photo.url} alt={`Resolution photo ${idx + 2}`} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Photos, AI Assessment, Citizen Condition Updates */}
        <div className="lg:col-span-7 space-y-6">
          {/* Citizen Photographs Gallery */}
          <section className="rounded-xl border border-[#DCE4DD] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#111C15]">
                Citizen-Submitted Photographs ({citizenPhotoRecords.length})
              </h2>
              <span className="text-xs text-[#5E7266] tabular-nums">
                Across {reports.length} report(s) &amp; {updates.length} update(s)
              </span>
            </div>

            {citizenPhotoRecords.length === 0 ? (
              <p className="text-xs text-[#4B5E52]">No photographs uploaded yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {citizenPhotoRecords.map((photo, idx) => (
                  <figure
                    key={`${photo.url}-${idx}`}
                    className="rounded-lg border border-[#DCE4DD] overflow-hidden bg-[#FAFBF9]"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <SafeImage src={photo.url} alt={`Evidence ${idx + 1} for ${incident.title}`} />
                    </div>
                    <figcaption className="p-3 text-xs text-[#4B5E52] space-y-0.5">
                      <div className="font-medium text-[#111C15]">{photo.uploader}</div>
                      <div className="font-mono-tabular">
                        {new Date(photo.timestamp).toLocaleString()}
                      </div>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </section>

          {/* AI Triage Assessment */}
          <section className="rounded-xl border border-[#DCE4DD] bg-white p-6 space-y-3">
            <h2 className="text-base font-bold text-[#111C15]">AI Environmental Assessment</h2>
            <div className="text-xs text-[#4B5E52] flex flex-wrap gap-2">
              <span>Subcategory: {incident.subcategory || 'Environmental Incident'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Model Confidence: {Math.round(incident.aiConfidence * 100)}%
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Field Verification: {incident.humanVerificationRequired ? 'Required' : 'Standard'}
              </span>
            </div>
            <p className="text-sm text-[#2F4136] leading-relaxed">{incident.aiExplanation}</p>
            {incident.aiEnvironmentalImpact && (
              <p className="text-sm text-[#2F4136] leading-relaxed">
                <strong className="text-[#111C15]">Projected Impact:</strong>{' '}
                {incident.aiEnvironmentalImpact}
              </p>
            )}
            <div className="rounded-lg bg-[#F6F8F6] border border-[#DCE4DD] p-3 text-xs text-[#4B5E52] flex gap-2">
              <Info className="w-4 h-4 shrink-0 text-[#156C3B] mt-0.5" />
              <span>
                Preliminary visual AI triage assists prioritization and cannot independently verify
                chemical toxicity or exact pollutant concentration without field sampling.
              </span>
            </div>
          </section>

          {/* Citizen & Authority Public Updates + Photo Upload */}
          <section className="rounded-xl border border-[#DCE4DD] bg-white p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#111C15]">
                Field Condition Updates &amp; Additional Evidence
              </h2>
              <p className="text-xs text-[#4B5E52] mt-0.5">
                Signed-in citizens can post current condition notes and upload additional
                photographs with timestamp attribution.
              </p>
            </div>

            <form onSubmit={handlePostConditionUpdate} className="space-y-3 border-b border-[#E8EFE9] pb-5">
              <textarea
                rows={3}
                value={updateMessage}
                onChange={(e) => setUpdateMessage(e.target.value)}
                placeholder={
                  user
                    ? 'Share an update on current site conditions...'
                    : 'Sign in to post a field condition update or attach current photos...'
                }
                className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#156C3B] cursor-pointer hover:underline">
                  <Camera className="w-3.5 h-3.5" />
                  <span>
                    {updateFiles.length > 0
                      ? `${updateFiles.length} photo(s) attached`
                      : 'Attach current condition photos'}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => setUpdateFiles(Array.from(e.target.files || []).slice(0, 5))}
                    className="hidden"
                  />
                </label>

                <button
                  type="submit"
                  disabled={postingUpdate}
                  className="rounded-lg bg-[#156C3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 cursor-pointer"
                >
                  {postingUpdate ? 'Posting...' : user ? 'Post Condition Update' : 'Sign In to Post'}
                </button>
              </div>
              {updateFeedback && (
                <p className="text-xs text-[#156C3B] font-medium">{updateFeedback}</p>
              )}
            </form>

            <div className="space-y-4">
              {updates.length === 0 ? (
                <p className="text-xs text-[#4B5E52]">No additional condition updates posted yet.</p>
              ) : (
                updates.map((u) => (
                  <div key={u.id} className="rounded-lg border border-[#E8EFE9] bg-[#FAFBF9] p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#4B5E52]">
                      <span className="font-semibold text-[#111C15]">
                        {u.uploadedByName || 'Citizen'}
                      </span>
                      {u.uploadedByRole && u.uploadedByRole !== 'citizen' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#156C3B] font-semibold">Authority Officer</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {new Date(u.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-sm text-[#2F4136] leading-relaxed">{u.message}</p>
                    {u.images.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                        {u.images.map((imgUrl, idx) => (
                          <div key={`${imgUrl}-${idx}`} className="aspect-[4/3] rounded overflow-hidden border border-[#DCE4DD]">
                            <SafeImage src={imgUrl} alt={`Update photo ${idx + 1}`} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Map, Progress Timeline, Volunteer Summary */}
        <div className="lg:col-span-5 space-y-6">
          {/* Interactive Location Map */}
          <section className="rounded-xl border border-[#DCE4DD] bg-white p-5 space-y-3">
            <h2 className="text-base font-bold text-[#111C15]">Verified Incident Location</h2>
            <LeafletMap
              center={[lat, lng]}
              zoom={15}
              heightClass="h-64"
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
            />
            <div className="flex items-center justify-between text-xs text-[#4B5E52]">
              <span>{incident.locality}</span>
              <span className="font-mono-tabular text-[#111C15]">
                {lat.toFixed(6)}, {lng.toFixed(6)}
              </span>
            </div>
          </section>

          {/* Progress Timeline */}
          <section className="rounded-xl border border-[#DCE4DD] bg-white p-5 space-y-4">
            <h2 className="text-base font-bold text-[#111C15]">Progress Timeline</h2>
            <ol className="space-y-4">
              {statusHistory.map((item) => (
                <li key={item.id} className="flex gap-3 text-xs">
                  <div className="mt-0.5 shrink-0 text-[#156C3B]">
                    {item.newStatus === 'RESOLVED' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Clock className="w-4 h-4" />
                    )}
                  </div>
                  <div className="space-y-1 flex-1 pb-3 border-b border-[#E8EFE9] last:border-b-0">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#111C15]">
                      <span>{STATUS_LABELS[item.newStatus]}</span>
                      {item.oldStatus !== item.newStatus && (
                        <span className="font-normal text-[#5E7266]">
                          (from {STATUS_LABELS[item.oldStatus]})
                        </span>
                      )}
                    </div>
                    <p className="text-[#3C4F43] leading-relaxed">{item.remarks}</p>
                    <div className="text-[#5E7266] font-mono-tabular">
                      {item.updatedByName || 'Authority'} ·{' '}
                      {new Date(item.timestamp).toLocaleString()}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Volunteers Summary (Privacy-Protected) */}
          <section className="rounded-xl border border-[#DCE4DD] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#156C3B]" />
                <h2 className="text-base font-bold text-[#111C15]">Community Volunteers</h2>
              </div>
              <span className="text-xs font-mono-tabular text-[#4B5E52]">
                {volunteersInfo?.approvedCount ?? 0} approved · {volunteersInfo?.totalCount ?? 0}{' '}
                registered
              </span>
            </div>

            {!volunteersInfo || volunteersInfo.items.length === 0 ? (
              <p className="text-xs text-[#4B5E52]">
                No citizens have volunteered for this site yet. Click Volunteer above to join the
                response effort.
              </p>
            ) : (
              <div className="divide-y divide-[#E8EFE9]">
                {volunteersInfo.items.map((v) => (
                  <div key={v.id} className="py-2.5 text-xs space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111C15]">{v.name}</span>
                      <span className="text-[#4B5E52]">{v.status}</span>
                    </div>
                    <div className="text-[#5E7266]">
                      {v.skills ? `${v.skills} · ` : ''}
                      {v.availability}
                    </div>
                    {isAdmin && v.contactDetails && (
                      <div className="text-[#156C3B] font-mono-tabular">
                        Contact (Admin only): {v.contactDetails}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-[#5E7266]">
              Personal volunteer contact details are protected and visible strictly to authorized
              municipal administrators.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
