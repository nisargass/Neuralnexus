import React, { useMemo, useState } from 'react';
import { LeafletMap } from '../components/LeafletMap';
import {
  CATEGORY_LABELS,
  HotspotItem,
  SEVERITY_MARKER_HEX,
  SEVERITY_TEXT_CLASS,
  SeverityLevel,
  STATUS_LABELS,
} from '../types';

interface HotspotsMapPageProps {
  hotspots: HotspotItem[];
  loading: boolean;
  onOpenIncident: (incidentId: string) => void;
}

export function HotspotsMapPage({
  hotspots,
  loading,
  onOpenIncident,
}: HotspotsMapPageProps) {
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [onlyActive, setOnlyActive] = useState<boolean>(true);

  const filtered = useMemo(() => {
    return hotspots.filter((h) => {
      if (onlyActive && (h.status === 'RESOLVED' || h.status === 'REJECTED')) return false;
      if (severityFilter !== 'ALL' && h.severity !== severityFilter) return false;
      return true;
    });
  }, [hotspots, severityFilter, onlyActive]);

  const center: [number, number] =
    filtered.length > 0 ? [filtered[0].latitude, filtered[0].longitude] : [12.9716, 77.5946];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111C15]">City Environmental Hotspot Map</h1>
          <p className="text-sm text-[#4B5E52] mt-1">
            Interactive OpenStreetMap view of geocoded environmental incidents across the city.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#E8EFE9] rounded-lg">
            {(['ALL', 'CRITICAL', 'HIGH', 'MODERATE', 'LOW'] as const).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  severityFilter === sev
                    ? 'bg-white text-[#111C15] shadow-xs'
                    : 'text-[#4B5E52] hover:text-[#111C15]'
                }`}
              >
                {sev === 'ALL' ? 'All' : sev}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111C15] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="rounded border-[#CBD6CD] text-[#156C3B]"
            />
            Active only
          </label>
        </div>
      </div>

      {/* Map + Legend */}
      <div className="rounded-xl border border-[#DCE4DD] bg-white p-4 space-y-3">
        {loading ? (
          <div className="h-[460px] rounded-lg bg-[#EAF0EB] animate-pulse" />
        ) : (
          <LeafletMap
            center={center}
            zoom={12}
            heightClass="h-[460px]"
            markers={filtered}
            onMarkerAction={onOpenIncident}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B5E52] px-1">
          <div className="flex flex-wrap items-center gap-4">
            {(['CRITICAL', 'HIGH', 'MODERATE', 'LOW'] as SeverityLevel[]).map((sev) => (
              <span key={sev} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: SEVERITY_MARKER_HEX[sev] }}
                  aria-hidden="true"
                />
                <span>{sev}</span>
              </span>
            ))}
          </div>
          <span className="font-mono-tabular">
            {filtered.length} plotted hotspot{filtered.length === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Hotspot Directory Table */}
      <section className="rounded-xl border border-[#DCE4DD] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DCE4DD] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#111C15]">Mapped Locations</h2>
          <span className="text-xs text-[#5E7266] font-mono-tabular">Sorted by priority</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6F8F6] text-[#4B5E52] border-b border-[#DCE4DD]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Tracking ID</th>
                <th className="px-4 py-2.5 font-semibold">Incident</th>
                <th className="px-4 py-2.5 font-semibold">Locality</th>
                <th className="px-4 py-2.5 font-semibold">Severity</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Reports</th>
                <th className="px-4 py-2.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8EFE9]">
              {filtered.map((h) => (
                <tr key={h.id} className="hover:bg-[#FAFBF9]">
                  <td className="px-4 py-3 font-mono-tabular font-semibold text-[#111C15] whitespace-nowrap">
                    {h.trackingId}
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <div className="font-medium text-[#111C15] truncate">{h.title}</div>
                    <div className="text-[#5E7266]">{CATEGORY_LABELS[h.category]}</div>
                  </td>
                  <td className="px-4 py-3 text-[#3C4F43] whitespace-nowrap">{h.locality}</td>
                  <td className={`px-4 py-3 whitespace-nowrap ${SEVERITY_TEXT_CLASS[h.severity]}`}>
                    {h.severity}
                  </td>
                  <td className="px-4 py-3 text-[#3C4F43] whitespace-nowrap">
                    {STATUS_LABELS[h.status]} ({h.progress}%)
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-[#111C15]">
                    {h.reportCount}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenIncident(h.id)}
                      className="font-semibold text-[#156C3B] hover:underline cursor-pointer"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#5E7266]">
                    No environmental hotspots match the selected filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
