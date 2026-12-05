import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CATEGORY_LABELS, SEVERITY_MARKER_HEX, SeverityLevel, STATUS_LABELS, IncidentStatus } from '../types';

export interface MapMarkerItem {
  id: string;
  trackingId?: string;
  title: string;
  locality?: string;
  category?: string;
  severity: SeverityLevel;
  status?: string;
  reportCount?: number;
  latitude: number;
  longitude: number;
}

export type MapTileMode = 'street' | 'dark' | 'satellite';

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  selectable?: boolean;
  selectedPosition?: [number, number] | null;
  userLocation?: [number, number] | null;
  tileMode?: MapTileMode;
  fitToMarkers?: boolean;
  actionLabel?: string;
  onSelectPosition?: (lat: number, lng: number) => void;
  onMarkerAction?: (incidentId: string) => void;
  heightClass?: string;
}

const TILE_CONFIGS: Record<MapTileMode, { url: string; attribution: string; maxZoom: number }> = {
  street: {
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxZoom: 19,
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
};

function createPinIcon(color: string, emphasized = false, darkMode = false): L.DivIcon {
  const size = emphasized ? 34 : 28;
  const ring = emphasized
    ? `<circle cx="12" cy="10" r="8.5" fill="${color}" fill-opacity="${darkMode ? '0.28' : '0.18'}"/>`
    : '';
  return L.divIcon({
    className: 'ecotrack-map-pin',
    html: `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 5px rgba(0,0,0,0.42));">
      ${ring}
      <path d="M12 2C7.58 2 4 5.58 4 10C4 15.25 12 22 12 22C12 22 20 15.25 20 10C20 5.58 16.42 2 12 2Z" fill="${color}" stroke="#FFFFFF" stroke-width="1.8"/>
      <circle cx="12" cy="10" r="3.2" fill="#FFFFFF"/>
    </svg>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'ecotrack-user-pin',
    html: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="10" fill="#2563EB" fill-opacity="0.22"/>
      <circle cx="12" cy="12" r="5.5" fill="#2563EB" stroke="#FFFFFF" stroke-width="2.2"/>
    </svg>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function LeafletMap({
  center,
  zoom = 12,
  markers = [],
  selectable = false,
  selectedPosition = null,
  userLocation = null,
  tileMode = 'street',
  fitToMarkers = true,
  actionLabel = 'View Full Details',
  onSelectPosition,
  onMarkerAction,
  heightClass = 'h-80',
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelectPosition);
  const onMarkerActionRef = useRef(onMarkerAction);

  onSelectRef.current = onSelectPosition;
  onMarkerActionRef.current = onMarkerAction;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
      zoomControl: true,
    });

    const initialTile = TILE_CONFIGS[tileMode] || TILE_CONFIGS.street;
    tileLayerRef.current = L.tileLayer(initialTile.url, {
      attribution: initialTile.attribution,
      maxZoom: initialTile.maxZoom,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (selectable) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onSelectRef.current?.(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      });
    }

    const timer = setTimeout(() => map.invalidateSize(), 160);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
      userMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Swap tile layer dynamically (Street / Dark GIS / Satellite)
  useEffect(() => {
    if (!mapRef.current) return;
    if (tileLayerRef.current) {
      tileLayerRef.current.remove();
    }
    const cfg = TILE_CONFIGS[tileMode] || TILE_CONFIGS.street;
    tileLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
    }).addTo(mapRef.current);
  }, [tileMode]);

  // Recenter when center prop changes
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom, { animate: true });
  }, [center[0], center[1], zoom]);

  // Update My Location GPS pin
  useEffect(() => {
    if (!mapRef.current) return;
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (userLocation) {
      userMarkerRef.current = L.marker(userLocation, {
        icon: createUserLocationIcon(),
        zIndexOffset: 1000,
      })
        .bindPopup(
          `<div style="font-size:12px;font-weight:600;color:#0D2818;">Your Current Location</div>
           <div style="font-size:11px;font-family:IBM Plex Mono,monospace;color:#4B5E52;margin-top:2px;">
             ${userLocation[0].toFixed(5)}, ${userLocation[1].toFixed(5)}
           </div>`
        )
        .addTo(mapRef.current);
      mapRef.current.flyTo(userLocation, 14, { animate: true, duration: 0.9 });
    }
  }, [userLocation?.[0], userLocation?.[1]]);

  // Update selected marker in location-picker mode
  useEffect(() => {
    if (!mapRef.current || !selectable) return;
    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }
    if (selectedPosition) {
      pickerMarkerRef.current = L.marker(selectedPosition, {
        icon: createPinIcon('#156C3B', true, tileMode === 'dark'),
      }).addTo(mapRef.current);
    }
  }, [selectable, selectedPosition?.[0], selectedPosition?.[1], tileMode]);

  // Update incident markers
  useEffect(() => {
    if (!mapRef.current || !layerGroupRef.current) return;
    layerGroupRef.current.clearLayers();

    for (const item of markers) {
      const color = SEVERITY_MARKER_HEX[item.severity] || '#16A34A';
      const marker = L.marker([item.latitude, item.longitude], {
        icon: createPinIcon(
          color,
          item.severity === 'CRITICAL' || item.severity === 'HIGH',
          tileMode === 'dark' || tileMode === 'satellite'
        ),
        zIndexOffset:
          item.severity === 'CRITICAL'
            ? 500
            : item.severity === 'HIGH'
            ? 300
            : item.severity === 'MODERATE'
            ? 150
            : 0,
      });

      const catLabel =
        item.category && item.category in CATEGORY_LABELS
          ? CATEGORY_LABELS[item.category as keyof typeof CATEGORY_LABELS]
          : item.category || '';

      const statusLabel =
        item.status && item.status in STATUS_LABELS
          ? STATUS_LABELS[item.status as IncidentStatus]
          : item.status?.replace('_', ' ') || '';

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '235px';
      popupEl.style.maxWidth = '270px';
      popupEl.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:5px;">
          <span style="font-size:11px;color:#4B5E52;font-family:IBM Plex Mono,monospace;font-weight:600;">
            ${escapeHtml(item.trackingId || '')}
          </span>
          <span style="font-size:11px;font-weight:700;color:${color};text-transform:uppercase;letter-spacing:0.03em;">
            ${escapeHtml(item.severity)}
          </span>
        </div>
        <div style="font-size:13px;font-weight:700;color:#0D2818;line-height:1.35;margin-bottom:5px;">
          ${escapeHtml(item.title)}
        </div>
        <div style="font-size:11.5px;color:#2F4136;margin-bottom:4px;">
          ${escapeHtml(catLabel)}
        </div>
        <div style="font-size:11px;color:#5E7266;margin-bottom:2px;">
          ${escapeHtml(item.locality || '')}${statusLabel ? ' &middot; Status: ' + escapeHtml(statusLabel) : ''}
        </div>
        ${
          typeof item.reportCount === 'number'
            ? `<div style="font-size:11px;color:#5E7266;font-family:IBM Plex Mono,monospace;">${item.reportCount} citizen report(s)</div>`
            : ''
        }
      `;

      if (onMarkerActionRef.current) {
        const btn = document.createElement('button');
        btn.textContent = actionLabel;
        btn.style.marginTop = '10px';
        btn.style.width = '100%';
        btn.style.padding = '7px 12px';
        btn.style.background = '#0D2818';
        btn.style.color = '#FFFFFF';
        btn.style.border = 'none';
        btn.style.borderRadius = '6px';
        btn.style.fontSize = '12px';
        btn.style.fontWeight = '600';
        btn.style.cursor = 'pointer';
        btn.addEventListener('click', () => onMarkerActionRef.current?.(item.id));
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.addTo(layerGroupRef.current);
    }

    if (fitToMarkers && markers.length > 0 && !selectable && !userLocation) {
      if (markers.length === 1) {
        mapRef.current.setView([markers[0].latitude, markers[0].longitude], 14, {
          animate: true,
        });
      } else {
        const bounds = L.latLngBounds(
          markers.map((m) => [m.latitude, m.longitude] as [number, number])
        );
        mapRef.current.fitBounds(bounds, { padding: [44, 44], maxZoom: 14 });
      }
    }
  }, [markers, selectable, tileMode, actionLabel, fitToMarkers, userLocation]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#DCE4DD] bg-[#0F172A]`}
    />
  );
}
