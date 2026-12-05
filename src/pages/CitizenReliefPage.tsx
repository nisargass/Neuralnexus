import React, { useCallback, useEffect, useState } from 'react';
import { ArrowRight, HeartHandshake, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { Incident, ReliefRequestItem, SEVERITY_TEXT_CLASS, STATUS_LABELS } from '../types';

interface CitizenReliefPageProps {
  incidents: Incident[];
  onOpenIncident: (id: string) => void;
  onRequestRelief: (incident: Incident) => void;
}

export function CitizenReliefPage({
  incidents,
  onOpenIncident,
  onRequestRelief,
}: CitizenReliefPageProps) {
  const [requests, setRequests] = useState<ReliefRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRelief = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getMyReliefRequests();
      setRequests(res.reliefRequests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your relief requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRelief();
  }, [loadRelief]);

  const activeIncidents = incidents
    .filter((inc) => inc.status !== 'RESOLVED' && inc.status !== 'REJECTED')
    .slice(0, 6);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0D2818]">Relief Requests</h1>
          <p className="text-xs text-[#4B5E52] mt-1">
            Monitor municipal relief assistance requests you submitted for hazardous environmental
            incidents, or request support for an active alert.
          </p>
        </div>

        <button
          type="button"
          onClick={loadRelief}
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

      {/* Citizen's Submitted Relief Requests */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#0D2818] flex items-center gap-2">
          <HeartHandshake className="w-4 h-4 text-[#B45309]" />
          My Submitted Relief Requests ({requests.length})
        </h2>

        {loading ? (
          <div className="h-24 rounded-xl bg-white border border-[#DCE4DD] animate-pulse" />
        ) : requests.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#DCE4DD] p-6 text-xs text-[#5E7266]">
            You have no submitted relief requests yet. Use the Request Relief action on any active
            city-wide alert when clean water, masks, or cleanup support is needed.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <article
                key={r.id}
                className="bg-white rounded-xl border border-[#DCE4DD] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono-tabular font-semibold text-[#0D2818]">
                      {r.incident?.trackingId || r.incidentId}
                    </span>
                    <span className="font-mono-tabular font-semibold text-[#B45309] uppercase">
                      {r.status.replace('_', ' ')}
                    </span>
                    <span className="text-[#5E7266] font-mono-tabular">
                      · {new Date(r.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#0D2818]">
                    {r.incident?.title || 'Environmental Incident'}
                  </h3>
                  <p className="text-xs text-[#2F4136]">{r.description}</p>
                  {r.adminRemarks && (
                    <p className="text-xs text-[#156C3B]">
                      <strong>Authority Response:</strong> {r.adminRemarks}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenIncident(r.incidentId)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] px-3.5 py-2 text-xs font-semibold text-[#0D2818] hover:border-[#0D2818] shrink-0 cursor-pointer"
                >
                  Open Incident
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Quick Request Relief on Active Incidents */}
      <section className="space-y-3">
        <h2 className="font-display text-base font-bold text-[#0D2818]">
          Request Relief on Active Environmental Incidents
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeIncidents.map((inc) => (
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
              <button
                type="button"
                onClick={() => onRequestRelief(inc)}
                className="w-full rounded-lg border border-[#D97706] bg-[#FFFBEB] py-2 px-3 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
              >
                Request Relief
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
