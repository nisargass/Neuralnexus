import { AuthorityOfficeRecord, store } from './store.ts';

export interface NearestOfficeResult {
  office: AuthorityOfficeRecord;
  distanceKm: number;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371.0; // Earth radius in km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Number((R * c).toFixed(2));
}

const INITIAL_AUTHORITY_OFFICES = [
  {
    name: 'Central Municipal Environmental Office',
    code: 'ECO-OFF-CENTRAL',
    address: '14 Kasturba Road, Near Cubbon Park Administrative Complex, Bengaluru',
    locality: 'Central Bengaluru (MG Road / Cubbon Park)',
    location: { type: 'Point' as const, coordinates: [77.5993, 12.9756] as [number, number] },
    contactPhone: '+91-80-2222-4100',
    contactEmail: 'central.office@ecotrack-env.gov.in',
    officerInCharge: 'Dr. Kavita Rao',
    isActive: true,
  },
  {
    name: 'North-West Environmental Control Office',
    code: 'ECO-OFF-NW',
    address: 'Plot 28, Peenya 2nd Stage Industrial Estate Ring Road, Bengaluru',
    locality: 'Peenya / Hebbal / Yelahanka Zone',
    location: { type: 'Point' as const, coordinates: [77.547, 13.0358] as [number, number] },
    contactPhone: '+91-80-2839-5200',
    contactEmail: 'northwest.office@ecotrack-env.gov.in',
    officerInCharge: 'Er. Ramesh Kulkarni',
    isActive: true,
  },
  {
    name: 'South-East Lake & Waste Response Office',
    code: 'ECO-OFF-SE',
    address: '80 Feet Road, Koramangala 4th Block Civic Hub, Bengaluru',
    locality: 'Koramangala / Bellandur / HSR / Whitefield Zone',
    location: { type: 'Point' as const, coordinates: [77.641, 12.9279] as [number, number] },
    contactPhone: '+91-80-2553-6300',
    contactEmail: 'southeast.office@ecotrack-env.gov.in',
    officerInCharge: 'Ms. Deepa Nair',
    isActive: true,
  },
];

/**
 * Ensures the 3 regional Authority Offices exist in MongoDB/local store.
 * Idempotent: never duplicates offices if they already exist.
 */
export async function ensureInitialOffices(): Promise<AuthorityOfficeRecord[]> {
  const existing = await store.listOffices();
  if (existing.length > 0) return existing;

  const created: AuthorityOfficeRecord[] = [];
  for (const spec of INITIAL_AUTHORITY_OFFICES) {
    const off = await store.createOffice(spec);
    created.push(off);
  }
  return created;
}

/**
 * Deterministically selects the nearest ACTIVE Authority Office using Haversine GPS distance.
 * Never relies on an LLM to estimate geographic distances.
 */
export async function findNearestActiveOffice(
  latitude: number,
  longitude: number
): Promise<NearestOfficeResult | null> {
  let offices = await store.listOffices({ activeOnly: true });
  if (offices.length === 0) {
    const all = await store.listOffices();
    if (all.length === 0) {
      offices = await ensureInitialOffices();
    }
  }

  const activeOffices = offices.filter((o) => o.isActive);
  if (activeOffices.length === 0) return null;

  let best: NearestOfficeResult | null = null;
  for (const office of activeOffices) {
    const [offLng, offLat] = office.location.coordinates;
    const distanceKm = haversineDistanceKm(latitude, longitude, offLat, offLng);
    if (!best || distanceKm < best.distanceKm) {
      best = { office, distanceKm };
    }
  }

  return best;
}

/**
 * Recalculates nearest-office assignment for active (non-resolved/non-rejected) incidents
 * when an office is deactivated, reactivated, or has its GPS coordinates updated.
 * Always preserves assignment history on each incident record.
 */
export async function recalculateOpenIncidentAssignments(params: {
  reason: string;
  actorId: string;
  actorName: string;
  onlyOfficeId?: string;
}): Promise<number> {
  const activeIncidents = await store.listActiveIncidents();
  let reassignedCount = 0;

  for (const inc of activeIncidents) {
    if (params.onlyOfficeId && inc.assignedOfficeId !== params.onlyOfficeId) {
      continue;
    }

    const [lng, lat] = inc.location.coordinates;
    const nearest = await findNearestActiveOffice(lat, lng);

    const nextOfficeId = nearest?.office.id || null;
    const nextOfficeName = nearest?.office.name || 'Unassigned (No Active Office)';
    const nextOfficeLocality = nearest?.office.locality || '';
    const nextDistanceKm = nearest ? nearest.distanceKm : null;

    const changed =
      inc.assignedOfficeId !== nextOfficeId ||
      inc.assignedOfficeName !== nextOfficeName ||
      inc.assignedOfficeDistanceKm !== nextDistanceKm;

    if (!changed) continue;

    const historyEntry = {
      officeId: nextOfficeId,
      officeName: nextOfficeName,
      distanceKm: nextDistanceKm,
      reason: params.reason,
      assignedBy: params.actorName,
      timestamp: new Date().toISOString(),
    };

    const existingHistory = Array.isArray(inc.assignmentHistory) ? inc.assignmentHistory : [];
    const shouldUpdateAssignedTo =
      !inc.assignedTo ||
      inc.assignedTo === 'Unassigned' ||
      inc.assignedTo === inc.assignedOfficeName;

    await store.updateIncident(inc.id, {
      assignedOfficeId: nextOfficeId,
      assignedOfficeName: nextOfficeName,
      assignedOfficeLocality: nextOfficeLocality,
      assignedOfficeDistanceKm: nextDistanceKm,
      assignedTo: shouldUpdateAssignedTo ? nextOfficeName : inc.assignedTo,
      assignmentHistory: [...existingHistory, historyEntry],
    });

    await store.createStatusHistory({
      incidentId: inc.id,
      oldStatus: inc.status,
      newStatus: inc.status,
      updatedBy: params.actorId,
      updatedByName: params.actorName,
      remarks: `Office assignment recalculated to ${nextOfficeName}${
        nextDistanceKm !== null ? ` (${nextDistanceKm} km away)` : ''
      }. Reason: ${params.reason}`,
    });

    reassignedCount += 1;
  }

  return reassignedCount;
}
