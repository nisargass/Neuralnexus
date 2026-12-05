import React, { useMemo, useState } from 'react';
import { HandHeart, LifeBuoy, MapPin, Search, SlidersHorizontal } from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import {
  CATEGORY_LABELS,
  EnvironmentalCategory,
  Incident,
  IncidentStatus,
  SEVERITY_TEXT_CLASS,
  SeverityLevel,
  STATUS_LABELS,
} from '../types';

interface LiveAlertsPageProps {
  incidents: Incident[];
  loading: boolean;
  onRefresh: () => void;
  onOpenIncident: (incidentId: string) => void;
  onViewLocation: (incident: Incident) => void;
  onRequestRelief: (incident: Incident) => void;
  onVolunteer: (incident: Incident) => void;
}

const CATEGORIES: Array<EnvironmentalCategory | 'ALL'> = [
  'ALL',
  'GARBAGE_DUMPING',
  'PLASTIC_POLLUTION',
  'SEWAGE_WATER_POLLUTION',
  'WATER_LEAKAGE',
  'AIR_POLLUTION_BURNING',
  'LAKE_WATERBODY_POLLUTION',
  'SOIL_CONTAMINATION',
  'ILLEGAL_TREE_CUTTING',
];

const SEVERITIES: Array<SeverityLevel | 'ALL'> = ['ALL', 'CRITICAL', 'HIGH', 'MODERATE', 'LOW'];
const STATUSES: Array<IncidentStatus | 'ALL'> = [
  'ALL',
  'REPORTED',
  'VERIFIED',
  'IN_PROGRESS',
  'RESOLVED',
  'REJECTED',
];

export function LiveAlertsPage({
  incidents,
  loading,
  onRefresh,
  onOpenIncident,
  onViewLocation,
  onRequestRelief,
  onVolunteer,
}: LiveAlertsPageProps) {
  const [category, setCategory] = useState<string>('ALL');
  const [severity, setSeverity] = useState<string>('ALL');
  const [status, setStatus] = useState<string>('ALL');
  const [locality, setLocality] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');

  const localities = useMemo(() => {
    const unique = Array.from(new Set(incidents.map((i) => i.locality).filter(Boolean))).sort();
    return ['ALL', ...unique];
  }, [incidents]);

  const filtered = useMemo(() => {
    return incidents.filter((inc) => {
      if (category !== 'ALL' && inc.category !== category) return false;
      if (severity !== 'ALL' && inc.severity !== severity) return false;
      if (status !== 'ALL' && inc.status !== status) return false;
      if (locality !== 'ALL' && inc.locality !== locality) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const match =
          inc.title.toLowerCase().includes(q) ||
          inc.description.toLowerCase().includes(q) ||
          inc.locality.toLowerCase().includes(q) ||
          inc.trackingId.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [incidents, category, severity, status, locality, search]);

  const resetFilters = () => {
    setCategory('ALL');
    setSeverity('ALL');
    setStatus('ALL');
    setLocality('ALL');
    setSearch('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111C15]">City-Wide Live Alerts</h1>
          <p className="text-sm text-[#4B5E52] mt-1">
            All environmental incidents reported by citizens across the city, ordered by critical
            and high priority first.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-lg border border-[#CBD6CD] bg-white px-3.5 py-2 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] transition-colors cursor-pointer"
        >
          Refresh Feed
        </button>
      </div>

      {/* Filter Bar */}
      <section className="rounded-xl border border-[#DCE4DD] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#4B5E52]">
          <div className="flex items-center gap-1.5 font-medium text-[#111C15]">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#156C3B]" />
            Filter Public Feed
          </div>
          <span className="font-mono-tabular">
            Showing {filtered.length} of {incidents.length} incidents
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5E7266] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, ID, locality..."
              className="w-full rounded-lg border border-[#CBD6CD] pl-9 pr-3 py-2 text-xs text-[#111C15] focus:border-[#156C3B] focus:outline-none"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs text-[#111C15] focus:border-[#156C3B] focus:outline-none"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>

          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            aria-label="Filter by severity"
            className="rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs text-[#111C15] focus:border-[#156C3B] focus:outline-none"
          >
            {SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {s === 'ALL' ? 'All Severities' : s}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs text-[#111C15] focus:border-[#156C3B] focus:outline-none"
          >
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st === 'ALL' ? 'All Statuses' : STATUS_LABELS[st]}
              </option>
            ))}
          </select>

          <select
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            aria-label="Filter by locality"
            className="rounded-lg border border-[#CBD6CD] bg-white px-3 py-2 text-xs text-[#111C15] focus:border-[#156C3B] focus:outline-none"
          >
            {localities.map((loc) => (
              <option key={loc} value={loc}>
                {loc === 'ALL' ? 'All Localities' : loc}
              </option>
            ))}
          </select>
        </div>

        {(category !== 'ALL' ||
          severity !== 'ALL' ||
          status !== 'ALL' ||
          locality !== 'ALL' ||
          search) && (
          <div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[#156C3B] hover:underline cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        )}
      </section>

      {/* Incident List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-xl border border-[#DCE4DD] bg-white animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#DCE4DD] bg-white p-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#111C15]">No incidents match your current filters.</p>
          <p className="text-xs text-[#4B5E52]">
            Try widening your category, severity, status, or locality filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-lg border border-[#CBD6CD] px-4 py-2 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] cursor-pointer"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((inc) => (
            <article
              key={inc.id}
              className="rounded-xl border border-[#DCE4DD] bg-white overflow-hidden hover:border-[#B5C9B9] transition-colors"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12">
                <div className="lg:col-span-4 aspect-[4/3] lg:aspect-auto lg:h-full bg-[#EAF0EB] overflow-hidden">
                  <SafeImage
                    src={inc.imageUrls[0]}
                    alt={inc.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="lg:col-span-8 p-5 lg:p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#4B5E52]">
                      <span className="font-mono-tabular font-semibold text-[#111C15]">
                        {inc.trackingId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={SEVERITY_TEXT_CLASS[inc.severity]}>{inc.severity}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#111C15]">{STATUS_LABELS[inc.status]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[inc.category]}</span>
                      {inc.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#5E7266]">Sample Record</span>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenIncident(inc.id)}
                      className="text-left block group cursor-pointer"
                    >
                      <h2 className="text-lg font-bold text-[#111C15] group-hover:text-[#156C3B] transition-colors leading-snug">
                        {inc.title}
                      </h2>
                    </button>

                    <p className="text-sm text-[#3C4F43] leading-relaxed line-clamp-3">
                      {inc.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B5E52] pt-1">
                      <span>{inc.locality}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        Reported {new Date(inc.createdAt).toLocaleString()}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#111C15] tabular-nums">
                        {inc.reportCount} citizen report{inc.reportCount === 1 ? '' : 's'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">Priority {inc.priority.toFixed(0)}</span>
                    </div>

                    <div className="pt-1 max-w-md">
                      <div className="flex items-center justify-between text-xs text-[#4B5E52] mb-1">
                        <span>Progress ({STATUS_LABELS[inc.status]})</span>
                        <span className="font-mono-tabular font-medium text-[#111C15]">
                          {inc.progress}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#E5ECE6] overflow-hidden">
                        <div
                          className="h-full bg-[#156C3B]"
                          style={{ width: `${inc.progress}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Three Required Actions + Full Details */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8EFE9]">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onRequestRelief(inc)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <LifeBuoy className="w-3.5 h-3.5" />
                        Request Relief
                      </button>
                      <button
                        type="button"
                        onClick={() => onViewLocation(inc)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        View Location
                      </button>
                      <button
                        type="button"
                        onClick={() => onVolunteer(inc)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#111C15] hover:border-[#156C3B] hover:text-[#156C3B] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <HandHeart className="w-3.5 h-3.5" />
                        Volunteer
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenIncident(inc.id)}
                      className="rounded-lg bg-[#156C3B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#10572F] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Open Details
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
