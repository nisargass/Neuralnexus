import React, { useMemo, useState } from 'react';
import {
  Crosshair,
  Globe,
  Layers,
  Map as MapIcon,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { LeafletMap, MapTileMode } from '../components/LeafletMap';
import {
  CATEGORY_LABELS,
  EnvironmentalCategory,
  Incident,
  SEVERITY_MARKER_HEX,
  SeverityLevel,
} from '../types';

interface AuthorityGisMapPageProps {
  incidents: Incident[];
  loading: boolean;
  onRefresh: () => Promise<void> | void;
  onOpenIncident: (id: string) => void;
}

const ALL_SEVERITIES: SeverityLevel[] = ['CRITICAL', 'HIGH', 'MODERATE', 'LOW'];
const ALL_CATEGORIES: EnvironmentalCategory[] = [
  'GARBAGE_DUMPING',
  'PLASTIC_POLLUTION',
  'SEWAGE_WATER_POLLUTION',
  'WATER_LEAKAGE',
  'AIR_POLLUTION_BURNING',
  'LAKE_WATERBODY_POLLUTION',
  'SOIL_CONTAMINATION',
  'ILLEGAL_TREE_CUTTING',
];

const SEVERITY_LABELS: Record<SeverityLevel, string> = {
  CRITICAL: 'Critical Severity',
  HIGH: 'High Severity',
  MODERATE: 'Moderate Severity',
  LOW: 'Low Severity',
};

export function AuthorityGisMapPage({
  incidents,
  loading,
  onRefresh,
  onOpenIncident,
}: AuthorityGisMapPageProps) {
  const [selectedSeverities, setSelectedSeverities] = useState<Set<SeverityLevel>>(
    () => new Set(ALL_SEVERITIES)
  );
  const [selectedCategories, setSelectedCategories] = useState<Set<EnvironmentalCategory>>(
    () => new Set(ALL_CATEGORIES)
  );
  const [includeClosed, setIncludeClosed] = useState<boolean>(true);
  const [tileMode, setTileMode] = useState<MapTileMode>('dark');
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);

  const toggleSeverity = (sev: SeverityLevel) => {
    setSelectedSeverities((prev) => {
      const next = new Set(prev);
      if (next.has(sev)) next.delete(sev);
      else next.add(sev);
      return next;
    });
  };

  const toggleCategory = (cat: EnvironmentalCategory) => {
    setSelectedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const resetFilters = () => {
    setSelectedSeverities(new Set(ALL_SEVERITIES));
    setSelectedCategories(new Set(ALL_CATEGORIES));
    setIncludeClosed(true);
    setUserLocation(null);
    setGeoNotice(null);
  };

  const handleMyLocation = () => {
    setGeoNotice(null);
    if (!('geolocation' in navigator)) {
      setGeoNotice('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation([pos.coords.latitude, pos.coords.longitude]);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGeoNotice('Location permission denied. Enable browser location to center on your GPS.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Live counts from MongoDB incidents
  const severityCounts = useMemo(() => {
    const counts: Record<SeverityLevel, number> = {
      CRITICAL: 0,
      HIGH: 0,
      MODERATE: 0,
      LOW: 0,
    };
    for (const inc of incidents) {
      if (!includeClosed && (inc.status === 'RESOLVED' || inc.status === 'REJECTED')) continue;
      counts[inc.severity] = (counts[inc.severity] || 0) + 1;
    }
    return counts;
  }, [incidents, includeClosed]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const inc of incidents) {
      if (!includeClosed && (inc.status === 'RESOLVED' || inc.status === 'REJECTED')) continue;
      counts[inc.category] = (counts[inc.category] || 0) + 1;
    }
    return counts;
  }, [incidents, includeClosed]);

  const filteredIncidents = useMemo(() => {
    return incidents.filter((inc) => {
      if (!includeClosed && (inc.status === 'RESOLVED' || inc.status === 'REJECTED')) {
        return false;
      }
      if (!selectedSeverities.has(inc.severity)) return false;
      if (!selectedCategories.has(inc.category)) return false;
      const coords = inc.location?.coordinates;
      return Array.isArray(coords) && coords.length === 2 && Number.isFinite(coords[0]) && Number.isFinite(coords[1]);
    });
  }, [incidents, includeClosed, selectedSeverities, selectedCategories]);

  const mapMarkers = useMemo(
    () =>
      filteredIncidents.map((inc) => ({
        id: inc.id,
        trackingId: inc.trackingId,
        title: inc.title,
        locality: inc.locality,
        category: inc.category,
        severity: inc.severity,
        status: inc.status,
        reportCount: inc.reportCount,
        latitude: inc.location.coordinates[1],
        longitude: inc.location.coordinates[0],
      })),
    [filteredIncidents]
  );

  const defaultCenter: [number, number] =
    userLocation ||
    (mapMarkers.length > 0
      ? [mapMarkers[0].latitude, mapMarkers[0].longitude]
      : [12.9716, 77.5946]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#0D2818]">
            City Environmental Incident GIS Map
          </h1>
          <p className="text-xs text-[#4B5E52] mt-0.5">
            Live GPS markers plotted directly from MongoDB. Click any marker to inspect summary
            data and open full incident controls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono-tabular text-[#4B5E52] bg-white border border-[#DCE4DD] rounded-lg px-3 py-1.5">
            Showing <strong className="text-[#0D2818]">{mapMarkers.length}</strong> /{' '}
            {incidents.length} incidents
          </span>
          <button
            type="button"
            onClick={() => onRefresh()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD6CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F4136] hover:border-[#0D2818] hover:text-[#0D2818] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync Live DB
          </button>
        </div>
      </div>

      {geoNotice && (
        <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-2 text-xs text-[#92400E] flex items-center justify-between gap-3">
          <span>{geoNotice}</span>
          <button
            type="button"
            onClick={() => setGeoNotice(null)}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Split GIS Workspace matching reference architecture: Left Layer Controls + Main GIS Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left GIS Layer Controls Sidebar */}
        <aside className="lg:col-span-3 bg-white rounded-xl border border-[#DCE4DD] p-4 flex flex-col justify-between max-h-[680px] overflow-y-auto">
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-[#E7EDE8] pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0D2818]" />
                <h2 className="font-display text-sm font-bold text-[#0D2818]">
                  GIS Layer Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#156C3B] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            {/* Severity Layer Checkboxes */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5E7266] mb-2.5">
                Severity Filters
              </p>
              <div className="space-y-2">
                {ALL_SEVERITIES.map((sev) => {
                  const checked = selectedSeverities.has(sev);
                  const hex = SEVERITY_MARKER_HEX[sev];
                  return (
                    <label
                      key={sev}
                      className="flex items-center justify-between gap-2 text-xs text-[#111C15] cursor-pointer select-none py-0.5"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSeverity(sev)}
                          className="rounded border-[#CBD6CD] text-[#156C3B] focus:ring-[#156C3B] cursor-pointer"
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: hex }}
                        />
                        <span className="font-medium">{SEVERITY_LABELS[sev]}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#5E7266]">
                        ({severityCounts[sev]})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Environmental Category Checkboxes */}
            <div className="border-t border-[#E7EDE8] pt-4">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5E7266]">
                  Environmental Categories
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCategories(
                      selectedCategories.size === ALL_CATEGORIES.length
                        ? new Set()
                        : new Set(ALL_CATEGORIES)
                    )
                  }
                  className="text-[11px] font-semibold text-[#156C3B] hover:underline cursor-pointer"
                >
                  {selectedCategories.size === ALL_CATEGORIES.length ? 'Clear' : 'All'}
                </button>
              </div>
              <div className="space-y-1.5">
                {ALL_CATEGORIES.map((cat) => {
                  const checked = selectedCategories.has(cat);
                  return (
                    <label
                      key={cat}
                      className="flex items-start justify-between gap-2 text-xs text-[#2F4136] cursor-pointer select-none py-0.5"
                    >
                      <span className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat)}
                          className="mt-0.5 rounded border-[#CBD6CD] text-[#156C3B] focus:ring-[#156C3B] cursor-pointer"
                        />
                        <span className="leading-snug">{CATEGORY_LABELS[cat]}</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#5E7266] shrink-0">
                        ({categoryCounts[cat] || 0})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Status Visibility Toggle */}
            <div className="border-t border-[#E7EDE8] pt-4">
              <label className="flex items-center gap-2 text-xs text-[#2F4136] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeClosed}
                  onChange={(e) => setIncludeClosed(e.target.checked)}
                  className="rounded border-[#CBD6CD] text-[#156C3B] focus:ring-[#156C3B] cursor-pointer"
                />
                <span>Include Resolved &amp; Rejected Incidents</span>
              </label>
            </div>
          </div>

          {/* Map Legend Card */}
          <div className="mt-5 rounded-xl border border-[#E7EDE8] bg-[#F8FAF8] p-3.5">
            <p className="text-[11px] font-semibold text-[#0D2818] mb-2">Map Legend</p>
            <div className="space-y-1.5 text-[11.5px] text-[#2F4136]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] shrink-0" />
                <span>Critical Environmental Hazard</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C] shrink-0" />
                <span>High Priority Incident</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EAB308] shrink-0" />
                <span>Moderate Environmental Issue</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] shrink-0" />
                <span>Low Severity / Monitored</span>
              </div>
              <div className="flex items-center gap-2 pt-1 border-t border-[#E7EDE8]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] shrink-0" />
                <span>Authority GPS Position</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Interactive GIS Map Container */}
        <div className="lg:col-span-9 relative rounded-xl overflow-hidden">
          {/* Top-right floating GIS Map Controls (My Location + Satellite / Dark GIS / Street) */}
          <div className="absolute top-3.5 right-3.5 z-[500] flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={handleMyLocation}
              disabled={locating}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D2818] text-white px-3.5 py-2 text-xs font-semibold shadow-md hover:bg-[#163C26] disabled:opacity-70 transition-colors cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#4ADE80]" />
              {locating ? 'Locating GPS...' : 'My Location'}
            </button>

            <div className="inline-flex rounded-lg bg-white border border-[#DCE4DD] shadow-md overflow-hidden">
              <button
                type="button"
                onClick={() => setTileMode('dark')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  tileMode === 'dark'
                    ? 'bg-[#0D2818] text-white'
                    : 'text-[#2F4136] hover:bg-[#F4F7F4]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                GIS Dark
              </button>
              <button
                type="button"
                onClick={() => setTileMode('satellite')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border-l border-[#DCE4DD] transition-colors cursor-pointer ${
                  tileMode === 'satellite'
                    ? 'bg-[#0D2818] text-white'
                    : 'text-[#2F4136] hover:bg-[#F4F7F4]'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Satellite View
              </button>
              <button
                type="button"
                onClick={() => setTileMode('street')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border-l border-[#DCE4DD] transition-colors cursor-pointer ${
                  tileMode === 'street'
                    ? 'bg-[#0D2818] text-white'
                    : 'text-[#2F4136] hover:bg-[#F4F7F4]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                Street Map
              </button>
            </div>
          </div>

          <LeafletMap
            center={defaultCenter}
            zoom={12}
            markers={mapMarkers}
            userLocation={userLocation}
            tileMode={tileMode}
            actionLabel="View Full Details"
            onMarkerAction={(id) => onOpenIncident(id)}
            heightClass="h-[580px] lg:h-[680px]"
          />

          {mapMarkers.length === 0 && !loading && (
            <div className="absolute inset-x-0 bottom-5 z-[500] flex justify-center pointer-events-none">
              <div className="pointer-events-auto rounded-lg bg-white/95 border border-[#DCE4DD] px-4 py-2 text-xs text-[#2F4136] shadow-md">
                No environmental incidents match the active GIS layer filters.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
