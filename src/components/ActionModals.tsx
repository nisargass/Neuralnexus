import React, { useState } from 'react';
import { CheckCircle2, HandHeart, LifeBuoy, MapPin, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { CATEGORY_LABELS, Incident } from '../types';
import { LeafletMap } from './LeafletMap';

export function ViewLocationModal({
  incident,
  onClose,
}: {
  incident: Incident | null;
  onClose: () => void;
}) {
  if (!incident) return null;
  const lat = incident.location.coordinates[1];
  const lng = incident.location.coordinates[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2818]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#DCE4DD] bg-white shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#DCE4DD]">
          <div>
            <p className="text-xs font-mono-tabular text-[#4B5E52]">
              {incident.trackingId} · {incident.locality}
            </p>
            <h3 className="text-base font-semibold text-[#111C15] mt-0.5">{incident.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4B5E52] hover:text-[#111C15] rounded-md"
            aria-label="Close map modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <LeafletMap
            center={[lat, lng]}
            zoom={15}
            heightClass="h-96"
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
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B5E52]">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#156C3B]" />
              <span>{incident.address || incident.locality}</span>
            </div>
            <span className="font-mono-tabular text-[#111C15]">
              GPS: {lat.toFixed(6)}, {lng.toFixed(6)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RequestReliefModal({
  incident,
  onClose,
  onRequireAuth,
  onSuccess,
}: {
  incident: Incident | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onSuccess?: () => void;
}) {
  const { user, refreshNotifications } = useAuth();
  const [description, setDescription] = useState('');
  const [contactDetails, setContactDetails] = useState(user?.phone || user?.email || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!incident) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await api.requestRelief(incident.id, { description, contactDetails });
      setSubmitted(true);
      await refreshNotifications();
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit relief request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2818]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#DCE4DD] bg-white shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#DCE4DD]">
          <div className="flex items-center gap-2.5">
            <LifeBuoy className="w-5 h-5 text-[#156C3B]" />
            <div>
              <h3 className="text-base font-semibold text-[#111C15]">Request Relief Assistance</h3>
              <p className="text-xs text-[#4B5E52] font-mono-tabular">
                {incident.trackingId} · {incident.locality}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4B5E52] hover:text-[#111C15] rounded-md"
            aria-label="Close relief modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {!user ? (
            <div className="space-y-4 text-sm text-[#4B5E52]">
              <p>
                Sign in with your citizen account to submit a relief request for{' '}
                <strong className="text-[#111C15]">{incident.title}</strong>. Authorities use your
                verified contact details to coordinate drinking water tankers, cleanup kits, or
                emergency response.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="w-full rounded-lg bg-[#156C3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#10572F] cursor-pointer"
              >
                Sign In to Request Relief
              </button>
            </div>
          ) : submitted ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-[#BCE0C9] bg-[#F0F9F3] p-4 text-sm text-[#114226]">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-[#156C3B] mt-0.5" />
                <div>
                  <p className="font-semibold">Relief request submitted</p>
                  <p className="text-xs mt-1 leading-relaxed">
                    Your assistance request for {incident.trackingId} has been logged for authority
                    review. You will receive an in-app notification whenever its status updates.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg border border-[#CBD6CD] px-4 py-2 text-sm font-medium text-[#111C15] hover:bg-[#F6F8F6] cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg bg-[#F6F8F6] border border-[#DCE4DD] p-3 text-xs text-[#4B5E52]">
                <span className="font-medium text-[#111C15]">{incident.title}</span>
                <div className="mt-1">
                  {CATEGORY_LABELS[incident.category]} · {incident.severity}
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#2F4136] mb-1">
                  Assistance / Relief Needed
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the immediate impact and assistance needed (e.g., emergency potable water delivery, drainage clearing, protective masks for nearby residents)..."
                  className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2F4136] mb-1">
                  Contact Information (Visible to Authorized Authorities Only)
                </label>
                <input
                  type="text"
                  required
                  value={contactDetails}
                  onChange={(e) => setContactDetails(e.target.value)}
                  placeholder="Phone number or direct email"
                  className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#CBD6CD] px-4 py-2 text-sm font-medium text-[#4B5E52] hover:text-[#111C15] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#156C3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Submitting...' : 'Submit Relief Request'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function VolunteerModal({
  incident,
  onClose,
  onRequireAuth,
  onSuccess,
}: {
  incident: Incident | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onSuccess?: () => void;
}) {
  const { user, refreshNotifications } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [contactDetails, setContactDetails] = useState(user?.phone || user?.email || '');
  const [skills, setSkills] = useState('');
  const [availability, setAvailability] = useState('Weekends, 7:00 AM – 11:00 AM');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  if (!incident) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await api.volunteerForIncident(incident.id, {
        name: name || user.name,
        contactDetails,
        skills,
        availability,
        message,
      });
      setSubmitted(true);
      await refreshNotifications();
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit volunteer registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D2818]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#DCE4DD] bg-white shadow-xl overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#DCE4DD]">
          <div className="flex items-center gap-2.5">
            <HandHeart className="w-5 h-5 text-[#156C3B]" />
            <div>
              <h3 className="text-base font-semibold text-[#111C15]">
                Volunteer for Environmental Action
              </h3>
              <p className="text-xs text-[#4B5E52] font-mono-tabular">
                {incident.trackingId} · {incident.locality}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#4B5E52] hover:text-[#111C15] rounded-md"
            aria-label="Close volunteer modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {!user ? (
            <div className="space-y-4 text-sm text-[#4B5E52]">
              <p>
                Sign in with your citizen account to register as a volunteer for{' '}
                <strong className="text-[#111C15]">{incident.title}</strong>. Personal contact
                details are kept private and visible only to authorized environmental officers.
              </p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="w-full rounded-lg bg-[#156C3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#10572F] cursor-pointer"
              >
                Sign In to Volunteer
              </button>
            </div>
          ) : submitted ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-[#BCE0C9] bg-[#F0F9F3] p-4 text-sm text-[#114226]">
                <CheckCircle2 className="w-5 h-5 shrink-0 text-[#156C3B] mt-0.5" />
                <div>
                  <p className="font-semibold">Volunteer registration received</p>
                  <p className="text-xs mt-1 leading-relaxed">
                    Authorities have received your registration for {incident.trackingId}. You will
                    be notified as soon as your participation is approved.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg border border-[#CBD6CD] px-4 py-2 text-sm font-medium text-[#111C15] hover:bg-[#F6F8F6] cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg bg-[#F6F8F6] border border-[#DCE4DD] p-3 text-xs text-[#4B5E52]">
                <span className="font-medium text-[#111C15]">{incident.title}</span>
              </div>

              {error && (
                <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B]">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2F4136] mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2F4136] mb-1">
                    Contact Details (Private to Admin)
                  </label>
                  <input
                    type="text"
                    required
                    value={contactDetails}
                    onChange={(e) => setContactDetails(e.target.value)}
                    placeholder="Phone or email"
                    className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2F4136] mb-1">
                    Skills / Equipment
                  </label>
                  <input
                    type="text"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    placeholder="Cleanup coordination, water sampling, transport"
                    className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2F4136] mb-1">
                    Availability
                  </label>
                  <input
                    type="text"
                    required
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    placeholder="Saturday morning, 2-3 hours"
                    className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2F4136] mb-1">
                  Message to Coordinators
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share how you can assist on site..."
                  className="w-full rounded-lg border border-[#CBD6CD] px-3 py-2 text-sm text-[#111C15] focus:border-[#156C3B] focus:outline-none focus:ring-2 focus:ring-[#156C3B]/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#CBD6CD] px-4 py-2 text-sm font-medium text-[#4B5E52] hover:text-[#111C15] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#156C3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#10572F] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Registering...' : 'Confirm Volunteer Registration'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
