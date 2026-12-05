import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Crosshair,
  FileImage,
  Info,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Send,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { LeafletMap } from '../components/LeafletMap';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';
import {
  CATEGORY_LABELS,
  ClassificationPreview,
  DuplicatePreview,
  Incident,
  ReportItem,
  SEVERITY_TEXT_CLASS,
  STATUS_LABELS,
} from '../types';

interface ReportIssuePageProps {
  onRequireAuth: () => void;
  onReportCreated: () => void;
  onOpenIncident: (incidentId: string) => void;
  onRequestRelief: (incident: Incident) => void;
  onVolunteer: (incident: Incident) => void;
}

const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946];
const MAX_FILES = 5;
const MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024; // 8MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ReportIssuePage({
  onRequireAuth,
  onReportCreated,
  onOpenIncident,
  onRequestRelief,
  onVolunteer,
}: ReportIssuePageProps) {
  const { user, refreshNotifications } = useAuth();

  const [description, setDescription] = useState('');
  const [locality, setLocality] = useState(user?.locality || '');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<[number, number]>(DEFAULT_CENTER);
  const [hasPickedLocation, setHasPickedLocation] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [submitStage, setSubmitStage] = useState<string>('');
  const submitLockRef = useRef(false);

  const [error, setError] = useState<string | null>(null);

  const [classification, setClassification] = useState<ClassificationPreview | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicatePreview | null>(null);

  const [receipt, setReceipt] = useState<{
    mode: 'created' | 'attached';
    trackingId: string;
    incident: Incident;
    assignedOffice?: {
      id: string;
      name: string;
      locality: string;
      distanceKm: number | null;
    } | null;
    duplicateReviewFlagged?: boolean;
  } | null>(null);

  const [myReports, setMyReports] = useState<ReportItem[]>([]);

  useEffect(() => {
    if (!user) {
      setMyReports([]);
      return;
    }
    if (!locality && user.locality) {
      setLocality(user.locality);
    }
    api
      .getMyReports()
      .then((res) => setMyReports(res.reports))
      .catch(() => {});
  }, [user, receipt]);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  const handleCaptureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported in this browser. Click the map to place a pin.');
      return;
    }
    setLocating(true);
    setGpsStatus('Requesting GPS coordinates...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setCoords([lat, lng]);
        setHasPickedLocation(true);
        setGpsStatus(`GPS locked (±${Math.round(pos.coords.accuracy)}m accuracy)`);
        setLocating(false);
      },
      (err) => {
        setGpsStatus(
          `GPS unavailable (${err.message}). Click anywhere on the map below to set the exact location.`
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const appendSelectedFiles = (incoming: File[]) => {
    if (incoming.length === 0) return;
    setPhotoError(null);

    const validationIssues: string[] = [];
    const accepted: File[] = [];

    for (const file of incoming) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        validationIssues.push(
          `"${file.name}" has unsupported format (${file.type || 'unknown'}). Use JPG, PNG, WEBP, or GIF.`
        );
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        validationIssues.push(
          `"${file.name}" exceeds the 8MB size limit (${formatBytes(file.size)}).`
        );
        continue;
      }
      accepted.push(file);
    }

    setFiles((prev) => {
      const remainingSlots = MAX_FILES - prev.length;
      if (remainingSlots <= 0) {
        validationIssues.push(`Maximum of ${MAX_FILES} photographs reached.`);
        return prev;
      }
      if (accepted.length > remainingSlots) {
        validationIssues.push(
          `Only ${remainingSlots} additional photo(s) could be added (maximum ${MAX_FILES} per report).`
        );
      }
      return [...prev, ...accepted.slice(0, remainingSlots)];
    });

    if (validationIssues.length > 0) {
      setPhotoError(validationIssues.join(' '));
    }

    setClassification(null);
    setDuplicate(null);
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    appendSelectedFiles(selected);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    appendSelectedFiles(dropped);
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
    setPhotoError(null);
    setClassification(null);
    setDuplicate(null);
  };

  const buildFormData = (extra?: { attachToIncidentId?: string; forceNewIncident?: boolean }) => {
    const fd = new FormData();
    fd.append('description', description.trim());
    fd.append('locality', locality.trim() || 'City Sector');
    fd.append('address', address.trim());
    fd.append('latitude', String(coords[0]));
    fd.append('longitude', String(coords[1]));
    files.forEach((file) => fd.append('images', file));
    if (classification && (extra?.attachToIncidentId || extra?.forceNewIncident)) {
      fd.append('aiClassificationJson', JSON.stringify(classification));
    }
    if (extra?.attachToIncidentId) {
      fd.append('attachToIncidentId', extra.attachToIncidentId);
    }
    if (extra?.forceNewIncident) {
      fd.append('forceNewIncident', 'true');
    }
    return fd;
  };

  const handleAnalyzeAndSubmit = async (options?: {
    attachToIncidentId?: string;
    forceNewIncident?: boolean;
  }) => {
    if (submitLockRef.current || submitting) return;

    if (!user) {
      onRequireAuth();
      return;
    }
    if (description.trim().length < 10) {
      setError('Please describe the environmental problem in at least 10 characters.');
      return;
    }
    if (!Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) {
      setError('Please set a valid GPS location on the map before submitting.');
      return;
    }

    submitLockRef.current = true;
    setError(null);
    setPhotoError(null);
    setSubmitting(true);
    setUploadProgress(files.length > 0 ? 5 : 40);
    setSubmitStage(
      options?.attachToIncidentId
        ? 'Linking report & photos to existing incident...'
        : files.length > 0
        ? `Uploading ${files.length} photograph(s)...`
        : 'Running Gemini AI classification & duplicate checks...'
    );

    try {
      const res = await api.submitReportWithProgress(buildFormData(options), (pct) => {
        setUploadProgress(pct);
        if (pct >= 100) {
          setSubmitStage(
            options?.attachToIncidentId
              ? 'Updating existing incident priority & records...'
              : 'Analyzing with Gemini AI, checking duplicate photos & assigning nearest office...'
          );
        }
      });

      setClassification(res.classification);
      setReceipt({
        mode: res.mode,
        trackingId: res.trackingId,
        incident: res.incident,
        assignedOffice: res.assignedOffice || (res.incident.assignedOfficeId
          ? {
              id: res.incident.assignedOfficeId,
              name: res.incident.assignedOfficeName || res.incident.assignedTo,
              locality: res.incident.assignedOfficeLocality || '',
              distanceKm: res.incident.assignedOfficeDistanceKm ?? null,
            }
          : null),
        duplicateReviewFlagged: res.duplicateReviewFlagged,
      });
      setDescription('');
      setAddress('');
      setFiles([]);
      setDuplicate(null);
      onReportCreated();
      await refreshNotifications();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.data?.code === 'DUPLICATE_DETECTED') {
        setClassification((err.data.classification as ClassificationPreview) || classification);
        setDuplicate({
          ...(err.data.duplicate as DuplicatePreview),
          matchReason: (err.data.matchReason as DuplicatePreview['matchReason']) || undefined,
          imageMatch: (err.data.imageMatch as DuplicatePreview['imageMatch']) || null,
          warningMessage: String(err.data.warningMessage || ''),
          matchedIncident: err.data.matchedIncident as Incident,
        });
      } else if (err instanceof ApiError && err.status === 422 && err.data?.classification) {
        setClassification(err.data.classification as ClassificationPreview);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : 'Report analysis and submission failed.');
      }
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
      setSubmitStage('');
      submitLockRef.current = false;
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[#111C15]">Report an Environmental Issue</h1>
        <p className="text-sm text-[#4B5E52] mt-1 max-w-2xl">
          Submit waste dumping, plastic/sewage/lake/soil/air pollution, water wastage, or illegal
          tree cutting. Clicking <strong>Analyze &amp; Submit Report</strong> automatically validates
          your photos, runs Gemini AI classification, checks duplicate incidents &amp; photographs,
          and assigns the nearest active authority office.
        </p>
      </div>

      {!user && (
        <div className="rounded-xl border border-[#BCE0C9] bg-[#F0F9F3] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="text-sm text-[#114226]">
            <p className="font-semibold">Sign in required to submit reports</p>
            <p className="text-xs mt-0.5">
              Sign in or create a free citizen account so you receive tracking IDs and live progress
              notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="rounded-lg bg-[#156C3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#10572F] cursor-pointer whitespace-nowrap"
          >
            Sign In / Register
          </button>
        </div>
      )}

      {/* Submission Confirmation Receipt */}
      {receipt && (
        <section className="rounded-xl border border-[#86EFAC] bg-[#F0FDF4] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#156C3B] shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <h2 className="text-lg font-bold text-[#114226]">
                {receipt.mode === 'attached'
                  ? 'Additional Report Linked to Existing Incident'
                  : 'Environmental Incident Logged Successfully'}
              </h2>
              <p className="text-sm text-[#14532D]">
                Tracking ID:{' '}
                <strong className="font-mono-tabular text-[#0D2818]">{receipt.trackingId}</strong> ·
                Severity:{' '}
                <strong className={SEVERITY_TEXT_CLASS[receipt.incident.severity]}>
                  {receipt.incident.severity}
                </strong>{' '}
                · Total citizen reports:{' '}
                <strong className="font-mono-tabular">{receipt.incident.reportCount}</strong>
              </p>

              {(receipt.assignedOffice || receipt.incident.assignedOfficeName) && (
                <div className="mt-2 rounded-lg border border-[#BBF7D0] bg-white/90 px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs text-[#114226]">
                  <Building2 className="w-4 h-4 text-[#156C3B] shrink-0" />
                  <span>
                    Assigned Nearest Authority Office:{' '}
                    <strong className="text-[#0D2818]">
                      {receipt.assignedOffice?.name || receipt.incident.assignedOfficeName}
                    </strong>
                    {(receipt.assignedOffice?.locality || receipt.incident.assignedOfficeLocality) && (
                      <span className="text-[#4B5E52]">
                        {' '}
                        ({receipt.assignedOffice?.locality || receipt.incident.assignedOfficeLocality})
                      </span>
                    )}
                    {(receipt.assignedOffice?.distanceKm ?? receipt.incident.assignedOfficeDistanceKm) !=
                      null && (
                      <span className="font-mono-tabular font-semibold text-[#156C3B] ml-1.5">
                        ·{' '}
                        {receipt.assignedOffice?.distanceKm ??
                          receipt.incident.assignedOfficeDistanceKm}{' '}
                        km from incident GPS
                      </span>
                    )}
                  </span>
                </div>
              )}

              {receipt.duplicateReviewFlagged && (
                <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2 mt-1">
                  Note: Because a similar existing incident or photograph was detected, this report
                  has been saved and flagged for municipal authority duplicate review.
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenIncident(receipt.incident.id)}
              className="rounded-lg bg-[#156C3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#10572F] cursor-pointer"
            >
              Track Incident Progress
            </button>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="rounded-lg border border-[#BCE0C9] bg-white px-4 py-2 text-xs font-medium text-[#114226] cursor-pointer"
            >
              Submit Another Report
            </button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Reporting Form */}
        <section className="lg:col-span-7 rounded-xl border border-[#DCE4DD] bg-white p-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B] leading-relaxed">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#111C15] mb-1.5">
              1. Describe the Environmental Problem
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setClassification(null);
                setDuplicate(null);
              }}
              placeholder="Describe what you observed, scale of impact, water/air/soil signs, and any nearby sensitive areas such as lakes, schools, or drains..."
              className="w-full rounded-lg border border-[#CBD6CD] px-3.5 py-2.5 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#111C15] mb-1.5">
                Locality / Neighborhood
              </label>
              <input
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="e.g., Bellandur Lakefront, Indiranagar"
                className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111C15] mb-1.5">
                Nearest Landmark / Street
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Optional street or culvert reference"
                className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none"
              />
            </div>
          </div>

          {/* Upgraded Multi-Photo Upload Interface */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#111C15]">
                2. Upload Field Photographs
              </label>
              <span className="text-xs font-mono-tabular text-[#5E7266]">
                {files.length}/{MAX_FILES} selected
              </span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
            />

            {/* Full Clickable + Drag-and-Drop Upload Box */}
            <div
              role="button"
              tabIndex={0}
              onClick={openFilePicker}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openFilePicker();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDragging(false);
              }}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed px-5 py-7 text-center cursor-pointer transition-colors select-none ${
                isDragging
                  ? 'border-[#156C3B] bg-[#EAF5EE]'
                  : 'border-[#B5C9B9] bg-[#F8FAF8] hover:border-[#156C3B] hover:bg-[#F2F8F4]'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-[#EAF5EE] text-[#156C3B] flex items-center justify-center mx-auto mb-2.5">
                <UploadCloud className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-[#0D2818]">
                Click anywhere here to upload photographs, or drag &amp; drop
              </p>
              <p className="text-xs text-[#4B5E52] mt-1">
                Supported formats: <strong>JPG, PNG, WEBP, GIF</strong> · Up to {MAX_FILES} photos ·
                Max 8 MB each
              </p>
              <p className="text-[11px] text-[#5E7266] mt-1">
                Photos are fingerprinted for duplicate detection and analyzed with your description by
                Gemini AI.
              </p>
            </div>

            {photoError && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                {photoError}
              </div>
            )}

            {/* Selected Photo List with Thumbnails, Filenames, Sizes, Remove + Add Another Photo */}
            {files.length > 0 && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {files.map((file, idx) => (
                    <div
                      key={`${file.name}-${file.size}-${idx}`}
                      className="flex items-center gap-3 rounded-lg border border-[#DCE4DD] bg-[#FAFBF9] p-2.5"
                    >
                      <div className="w-14 h-14 rounded-md overflow-hidden border border-[#CBD6CD] shrink-0 bg-white">
                        {previews[idx] ? (
                          <img
                            src={previews[idx]}
                            alt={file.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#5E7266]">
                            <FileImage className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#111C15] truncate" title={file.name}>
                          {file.name}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-[#5E7266] mt-0.5">
                          {formatBytes(file.size)} · Photo #{idx + 1}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        disabled={submitting}
                        className="inline-flex items-center gap-1 rounded-md border border-[#FECACA] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer shrink-0"
                        aria-label={`Remove ${file.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  ))}
                </div>

                {files.length < MAX_FILES && (
                  <button
                    type="button"
                    onClick={openFilePicker}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#156C3B] bg-[#F0F9F3] px-3.5 py-2 text-xs font-semibold text-[#114226] hover:bg-[#E1F3E7] disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Another Photo ({MAX_FILES - files.length} remaining)
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Location Picker (GPS + Interactive Leaflet Map) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#111C15]">
                3. Pin Incident GPS Location (Capture GPS or Click Map)
              </label>
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={locating}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#156C3B] bg-[#F0F9F3] px-3 py-1.5 text-xs font-semibold text-[#114226] hover:bg-[#E1F3E7] cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5" />
                {locating ? 'Locating...' : 'Use Current GPS'}
              </button>
            </div>

            <LeafletMap
              center={coords}
              zoom={hasPickedLocation ? 15 : 12}
              selectable
              selectedPosition={coords}
              heightClass="h-64"
              onSelectPosition={(lat, lng) => {
                setCoords([lat, lng]);
                setHasPickedLocation(true);
                setGpsStatus('Location pinned on map.');
                setDuplicate(null);
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5E52]">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#156C3B]" />
                {gpsStatus || 'Click the map to fine-tune the exact incident spot.'}
              </span>
              <span className="font-mono-tabular text-[#111C15]">
                {coords[0].toFixed(6)}, {coords[1].toFixed(6)}
              </span>
            </div>
          </div>

          {/* Live Upload & AI Processing Progress Bar */}
          {submitting && (
            <div className="rounded-lg border border-[#BCE0C9] bg-[#F0F9F3] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#114226]">
                <span className="font-semibold flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {submitStage || 'Processing report...'}
                </span>
                <span className="font-mono-tabular font-bold">{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#DCE4DD] overflow-hidden">
                <div
                  className="h-full bg-[#156C3B] transition-all duration-200"
                  style={{ width: `${Math.max(8, uploadProgress)}%` }}
                />
              </div>
            </div>
          )}

          {/* SINGLE Report Submission Button */}
          <div className="pt-3 border-t border-[#E8EFE9] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleAnalyzeAndSubmit()}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#156C3B] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {submitting ? 'Analyzing & Submitting...' : 'Analyze & Submit Report'}
            </button>
            <span className="text-[11px] text-[#5E7266]">
              Auto-validates photos, checks duplicates &amp; routes to nearest authority office
            </span>
          </div>
        </section>

        {/* Right Column: Duplicate Detection Warning & AI Triage Summary */}
        <aside className="lg:col-span-5 space-y-5">
          {/* Duplicate Incident / Duplicate Image Warning Panel */}
          {duplicate && duplicate.matchStatus === 'DUPLICATE' && duplicate.matchedIncident && (
            <div className="rounded-xl border-2 border-[#F59E0B] bg-[#FFFBEB] p-5 space-y-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <h2 className="text-sm font-bold text-[#78350F]">
                    {duplicate.matchReason === 'EXACT_IMAGE'
                      ? 'Duplicate Photograph Detected'
                      : duplicate.matchReason === 'SIMILAR_IMAGE'
                      ? 'Visually Similar Photograph Flagged'
                      : 'Similar Active Incident Found'}
                  </h2>
                  <p className="text-xs text-[#78350F] leading-relaxed">
                    {duplicate.warningMessage ||
                      'This issue has already been reported by another citizen. Your report can still help increase its priority.'}
                  </p>
                </div>
              </div>

              {duplicate.imageMatch && (
                <div className="rounded-lg border border-[#FDE68A] bg-white/80 p-3 flex items-center gap-3 text-xs">
                  <div className="w-16 h-14 rounded overflow-hidden border border-[#FDE68A] shrink-0">
                    <SafeImage
                      src={duplicate.imageMatch.matchedImageUrl}
                      alt="Existing matched photograph"
                    />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-[#78350F]">
                      {duplicate.imageMatch.matchType === 'EXACT'
                        ? 'Exact Image Match (100% SHA-256)'
                        : `Visual Similarity: ${Math.round(duplicate.imageMatch.similarity * 100)}% (Perceptual Hash)`}
                    </div>
                    <div className="text-[#92400E] truncate">
                      Uploaded file: {duplicate.imageMatch.uploadedFileName}
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-[#FDE68A] bg-white p-3.5 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#4B5E52]">
                  <span className="font-mono-tabular font-semibold text-[#111C15]">
                    {duplicate.matchedIncident.trackingId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={SEVERITY_TEXT_CLASS[duplicate.matchedIncident.severity]}>
                    {duplicate.matchedIncident.severity}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{STATUS_LABELS[duplicate.matchedIncident.status]}</span>
                </div>
                <p className="text-sm font-semibold text-[#111C15]">
                  {duplicate.matchedIncident.title}
                </p>
                <p className="text-xs text-[#4B5E52] font-mono-tabular">
                  {duplicate.matchedIncident.locality}
                  {duplicate.distanceMeters !== null
                    ? ` · ${duplicate.distanceMeters.toFixed(1)}m away`
                    : ''}{' '}
                  · {duplicate.matchedIncident.reportCount} existing report(s)
                </p>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    handleAnalyzeAndSubmit({ attachToIncidentId: duplicate.matchedIncident!.id })
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#156C3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {submitting
                    ? 'Linking report...'
                    : 'Link My Report & Photos to Existing Incident'}
                </button>

                {duplicate.matchReason !== 'EXACT_IMAGE' && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleAnalyzeAndSubmit({ forceNewIncident: true })}
                    className="w-full rounded-lg border border-[#D97706] bg-white px-4 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] disabled:opacity-60 cursor-pointer"
                  >
                    Different Angle or New Issue — Submit Flagged for Review
                  </button>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenIncident(duplicate.matchedIncident!.id)}
                    className="rounded-lg border border-[#CBD6CD] bg-white px-2 py-1.5 text-xs font-medium text-[#111C15] hover:border-[#156C3B] cursor-pointer"
                  >
                    View Case
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestRelief(duplicate.matchedIncident!)}
                    className="rounded-lg border border-[#CBD6CD] bg-white px-2 py-1.5 text-xs font-medium text-[#111C15] hover:border-[#156C3B] cursor-pointer"
                  >
                    Request Relief
                  </button>
                  <button
                    type="button"
                    onClick={() => onVolunteer(duplicate.matchedIncident!)}
                    className="rounded-lg border border-[#CBD6CD] bg-white px-2 py-1.5 text-xs font-medium text-[#111C15] hover:border-[#156C3B] cursor-pointer"
                  >
                    Volunteer
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Gemini AI Classification Summary */}
          <div className="rounded-xl border border-[#DCE4DD] bg-white p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#111C15]">AI Triage Classification</h2>
              <p className="text-xs text-[#4B5E52] mt-0.5">
                Automated Gemini image &amp; text classification, duplicate check, and office routing.
              </p>
            </div>

            {!classification ? (
              <div className="rounded-lg bg-[#F6F8F6] border border-[#E5ECE6] p-5 text-xs text-[#4B5E52] space-y-2 leading-relaxed">
                <p>
                  Fill in the incident description, attach your photographs, pin the GPS location,
                  and click <strong>Analyze &amp; Submit Report</strong>.
                </p>
                <p>
                  EcoTrack AI automatically verifies that the report is an environmental issue,
                  checks for duplicate incidents and duplicate images, and routes unique reports to
                  the nearest active authority office.
                </p>
              </div>
            ) : !classification.isEnvironmental ||
              classification.category === 'NON_ENVIRONMENTAL' ? (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 space-y-2 text-xs text-[#991B1B]">
                <p className="font-semibold">Non-Environmental Issue Detected</p>
                <p>{classification.explanation}</p>
                <p>
                  EcoTrack AI strictly tracks environmental incidents and does not accept general
                  road or streetlight reports.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                <div>
                  <span className="text-[#5E7266]">Classified Incident Title</span>
                  <p className="text-sm font-semibold text-[#111C15] mt-0.5">
                    {classification.suggestedTitle}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E8EFE9]">
                  <div>
                    <dt className="text-[#5E7266]">Category</dt>
                    <dd className="font-semibold text-[#111C15] mt-0.5">
                      {CATEGORY_LABELS[classification.category]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5E7266]">Subcategory</dt>
                    <dd className="font-medium text-[#111C15] mt-0.5">
                      {classification.subcategory}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5E7266]">Preliminary Severity</dt>
                    <dd className={`mt-0.5 ${SEVERITY_TEXT_CLASS[classification.preliminarySeverity]}`}>
                      {classification.preliminarySeverity}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5E7266]">Confidence</dt>
                    <dd className="font-mono-tabular font-semibold text-[#111C15] mt-0.5">
                      {Math.round(classification.confidence * 100)}%
                    </dd>
                  </div>
                </dl>

                <div className="pt-2 border-t border-[#E8EFE9] space-y-2">
                  <div>
                    <span className="text-[#5E7266] font-medium">Assessment Explanation</span>
                    <p className="text-[#2F4136] mt-0.5 leading-relaxed">
                      {classification.explanation}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#5E7266] font-medium">Environmental Impact</span>
                    <p className="text-[#2F4136] mt-0.5 leading-relaxed">
                      {classification.environmentalImpact}
                    </p>
                  </div>
                  {classification.routingRecommendation && (
                    <div>
                      <span className="text-[#5E7266] font-medium">Recommended Response Unit</span>
                      <p className="text-[#2F4136] mt-0.5 leading-relaxed">
                        {classification.routingRecommendation}
                      </p>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[#5E7266]">Human Field Verification</span>
                    <span className="font-semibold text-[#111C15]">
                      {classification.humanVerificationRequired ? 'Required' : 'Recommended'}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-[#DCE4DD] bg-[#F6F8F6] p-3 flex gap-2 text-[#4B5E52] leading-relaxed">
                  <Info className="w-4 h-4 shrink-0 text-[#156C3B] mt-0.5" />
                  <span>{classification.limitationsNote}</span>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Citizen's Personal Report History */}
      {user && (
        <section className="rounded-xl border border-[#DCE4DD] bg-white p-6 space-y-4">
          <h2 className="text-base font-bold text-[#111C15]">My Submitted Reports</h2>
          {myReports.length === 0 ? (
            <p className="text-xs text-[#4B5E52]">
              You have not filed any environmental reports yet. Submitted reports and their live
              resolution progress will appear here.
            </p>
          ) : (
            <div className="divide-y divide-[#E8EFE9]">
              {myReports.map((rep) => (
                <div
                  key={rep.id}
                  className="py-3.5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-14 h-12 rounded-md overflow-hidden border border-[#DCE4DD] shrink-0">
                      <SafeImage src={rep.imageUrls[0]} alt="Report photo" fallbackLabel="No photo" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#4B5E52]">
                        <span className="font-mono-tabular font-semibold text-[#111C15]">
                          {rep.incident?.trackingId || 'Linked'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {rep.incident ? STATUS_LABELS[rep.incident.status] : 'Submitted'}
                        </span>
                        {rep.incident?.assignedOfficeName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#156C3B] font-medium">
                              {rep.incident.assignedOfficeName}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {new Date(rep.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#111C15] truncate mt-0.5">
                        {rep.incident?.title || rep.description}
                      </p>
                    </div>
                  </div>
                  {rep.incident && (
                    <button
                      type="button"
                      onClick={() => onOpenIncident(rep.incident!.id)}
                      className="text-xs font-semibold text-[#156C3B] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      View Progress ({rep.incident.progress}%)
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
