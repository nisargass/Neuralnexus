import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, HandHeart, RefreshCw, Users } from 'lucide-react';
import { api } from '../services/api';
import { Incident, SEVERITY_TEXT_CLASS, STATUS_LABELS, VolunteerItem } from '../types';

interface CitizenVolunteersPageProps {
  incidents: Incident[];
  onOpenIncident: (id: string) => void;
  onVolunteer: (incident: Incident) => void;
}

export function CitizenVolunteersPage({
  incidents,
  onOpenIncident,
  onVolunteer,
}: CitizenVolunteersPageProps) {
  const [volunteers, setVolunteers] = useState<VolunteerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMyVolunteers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMyVolunteers();
      setVolunteers(res.volunteers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your volunteer activities.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyVolunteers();
  }, [loadMyVolunteers]);

  const registeredIncidentIds = new Set(volunteers.map((v) => v.incidentId));
  const openForVolunteers = incidents
    .filter(
      (inc) =>
        inc.status !== 'RESOLVED' &&
        inc.status !== 'REJECTED' &&
        !registeredIncidentIds.has(inc.id)
    )
    .slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0D2818]">Volunteer Activities</h1>
          <p className="text-xs text-[#4B5E52] mt-1">
            View your active environmental cleanup registrations and sign up to assist verified
            incidents across the city.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMyVolunteers}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
          {error}
        </div>
      )}

      {/* My Registered Volunteer Commitments */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#0D2818] flex items-center gap-2">
          <Users className="w-4 h-4 text-[#156C3B]" />
          My Volunteer Registrations ({volunteers.length})
        </h2>

        {loading ? (
          <div className="h-24 rounded-xl bg-white border border-[#DCE4DD] animate-pulse" />
        ) : volunteers.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-6 text-xs text-[#5E7266]">
            You have not joined any cleanup drives yet. Select an active environmental incident
            below to volunteer.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {volunteers.map((v) => (
              <div
                key={v.id}
                className="bg-white rounded-xl border border-[#DCE4DD] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono-tabular font-semibold text-[#0D2818]">
                    {v.incident?.trackingId || v.incidentId}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#156C3B] uppercase">
                    {v.status}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold text-[#0D2818]">
                  {v.incident?.title || 'Environmental Incident'}
                </h3>
                <div className="text-xs text-[#4B5E52] space-y-1">
                  <p>
                    <strong>Availability:</strong> {v.availability}
                  </p>
                  {v.skills && (
                    <p>
                      <strong>Skills:</strong> {v.skills}
                    </p>
                  )}
                  {v.adminRemarks && (
                    <p className="text-[#156C3B]">
                      <strong>Authority Note:</strong> {v.adminRemarks}
                    </p>
                  )}
                </div>
                <div className="pt-2 border-t border-[#E7EDE8] flex items-center justify-between">
                  <span className="text-[11px] font-mono-tabular text-[#5E7266]">
                    Joined {new Date(v.createdAt).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenIncident(v.incidentId)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#156C3B] hover:underline cursor-pointer"
                  >
                    Open Incident
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active City Incidents Needing Volunteers */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#0D2818] flex items-center gap-2">
          <HandHeart className="w-4 h-4 text-[#156C3B]" />
          Active City-Wide Environmental Incidents Seeking Volunteers
        </h2>

        {openForVolunteers.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-6 text-xs text-[#5E7266]">
            No additional open incidents available right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {openForVolunteers.map((inc) => (
              <div
                key={inc.id}
                className="bg-white rounded-xl border border-[#DCE4DD] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular font-semibold text-[#4B5E52]">
                      {inc.trackingId}
                    </span>
                    <span className={`uppercase ${SEVERITY_TEXT_CLASS[inc.severity]}`}>
                      {inc.severity}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#0D2818] line-clamp-2">
                    {inc.title}
                  </h3>
                  <p className="text-xs text-[#4B5E52]">
                    {inc.locality} · {STATUS_LABELS[inc.status]}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#E7EDE8]">
                  <button
                    type="button"
                    onClick={() => onVolunteer(inc)}
                    className="flex-1 rounded-lg bg-[#156C3B] py-2 px-3 text-xs font-semibold text-white hover:bg-[#10572F] cursor-pointer"
                  >
                    Volunteer Now
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenIncident(inc.id)}
                    className="rounded-lg border border-[#CBD6CD] px-3 py-2 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] cursor-pointer"
                  >
                    Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
