export interface CandidateIncidentInput {
  incidentId: string;
  trackingId: string;
  title: string;
  description: string;
  category: string;
  status: string;
  latitude: number;
  longitude: number;
  reportCount: number;
}

export interface DuplicateCandidateResult {
  incidentId: string;
  trackingId: string;
  title: string;
  distanceMeters: number;
  textSimilarity: number;
  categoryCompatible: boolean;
  matchStatus: 'DUPLICATE' | 'UNCERTAIN' | 'UNIQUE';
}

export interface DuplicateDetectionResult {
  isDuplicate: boolean;
  matchStatus: 'DUPLICATE' | 'UNCERTAIN' | 'UNIQUE';
  matchedIncidentId: string | null;
  matchedTrackingId: string | null;
  distanceMeters: number | null;
  textSimilarity: number | null;
  reason: string;
  candidates: DuplicateCandidateResult[];
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'near',
  'and', 'or', 'but', 'this', 'that', 'these', 'those', 'there', 'here',
  'very', 'much', 'many', 'lot', 'lots', 'some', 'issue', 'problem',
  'report', 'reported', 'please', 'help', 'urgent', 'area', 'place',
]);

const COMPATIBLE_CATEGORIES: Record<string, Set<string>> = {
  GARBAGE_DUMPING: new Set(['GARBAGE_DUMPING', 'PLASTIC_POLLUTION']),
  PLASTIC_POLLUTION: new Set(['PLASTIC_POLLUTION', 'GARBAGE_DUMPING', 'LAKE_WATERBODY_POLLUTION']),
  SEWAGE_WATER_POLLUTION: new Set(['SEWAGE_WATER_POLLUTION', 'LAKE_WATERBODY_POLLUTION']),
  LAKE_WATERBODY_POLLUTION: new Set(['LAKE_WATERBODY_POLLUTION', 'SEWAGE_WATER_POLLUTION', 'PLASTIC_POLLUTION']),
  WATER_LEAKAGE: new Set(['WATER_LEAKAGE']),
  AIR_POLLUTION_BURNING: new Set(['AIR_POLLUTION_BURNING']),
  SOIL_CONTAMINATION: new Set(['SOIL_CONTAMINATION', 'GARBAGE_DUMPING']),
  ILLEGAL_TREE_CUTTING: new Set(['ILLEGAL_TREE_CUTTING']),
};

const ACTIVE_STATUSES = new Set(['REPORTED', 'VERIFIED', 'IN_PROGRESS']);

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dPhi = toRad(lat2 - lat1);
  const dLambda = toRad(lon2 - lon1);
  const a =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return R * c;
}

function normalizeTokens(text: string): Set<string> {
  const matches = text.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  return new Set(matches.filter((w) => !STOP_WORDS.has(w)));
}

function charTrigrams(text: string): Set<string> {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length < 3) return cleaned ? new Set([cleaned]) : new Set();
  const tris = new Set<string>();
  for (let i = 0; i <= cleaned.length - 3; i++) {
    tris.add(cleaned.slice(i, i + 3));
  }
  return tris;
}

export function computeTextSimilarity(textA: string, textB: string): number {
  const tokA = normalizeTokens(textA);
  const tokB = normalizeTokens(textB);
  let tokenJaccard = 0;
  if (tokA.size > 0 && tokB.size > 0) {
    let intersection = 0;
    tokA.forEach((t) => {
      if (tokB.has(t)) intersection++;
    });
    const union = tokA.size + tokB.size - intersection;
    tokenJaccard = union > 0 ? intersection / union : 0;
  }

  const triA = charTrigrams(textA);
  const triB = charTrigrams(textB);
  let triDice = 0;
  if (triA.size > 0 && triB.size > 0) {
    let intersection = 0;
    triA.forEach((t) => {
      if (triB.has(t)) intersection++;
    });
    triDice = (2 * intersection) / (triA.size + triB.size);
  }

  return Number((0.65 * tokenJaccard + 0.35 * triDice).toFixed(4));
}

export function areCategoriesCompatible(catA: string, catB: string): boolean {
  if (catA === catB) return true;
  const allowed = COMPATIBLE_CATEGORIES[catA];
  return allowed ? allowed.has(catB) : false;
}

export function runDuplicateDetection(params: {
  latitude: number;
  longitude: number;
  category: string;
  description: string;
  existingIncidents: CandidateIncidentInput[];
  proximityThresholdMeters?: number;
  similarityThreshold?: number;
  uncertainThreshold?: number;
}): DuplicateDetectionResult {
  const proximityThreshold =
    params.proximityThresholdMeters ??
    Number(process.env.DUPLICATE_RADIUS_METERS || 100);
  const similarityThreshold =
    params.similarityThreshold ??
    Number(process.env.DUPLICATE_SIMILARITY_THRESHOLD || 0.32);
  const uncertainThreshold =
    params.uncertainThreshold ??
    Number(process.env.DUPLICATE_UNCERTAIN_THRESHOLD || 0.18);

  const scored: DuplicateCandidateResult[] = [];

  for (const inc of params.existingIncidents) {
    if (!ACTIVE_STATUSES.has(inc.status.toUpperCase())) continue;

    const distance = Number(
      haversineMeters(params.latitude, params.longitude, inc.latitude, inc.longitude).toFixed(2)
    );
    if (distance > proximityThreshold * 1.5) continue;

    const compatible = areCategoriesCompatible(params.category, inc.category);
    if (!compatible) continue;

    const similarity = computeTextSimilarity(
      params.description,
      `${inc.title} ${inc.description}`
    );

    const exactCategory = params.category === inc.category;
    const withinPrimary = distance <= proximityThreshold;

    let matchStatus: 'DUPLICATE' | 'UNCERTAIN' | 'UNIQUE' = 'UNIQUE';
    if (
      withinPrimary &&
      (similarity >= similarityThreshold ||
        (exactCategory &&
          distance <= Math.min(35, proximityThreshold * 0.4) &&
          similarity >= uncertainThreshold))
    ) {
      matchStatus = 'DUPLICATE';
    } else if (
      withinPrimary &&
      (similarity >= uncertainThreshold || (exactCategory && distance <= 50))
    ) {
      matchStatus = 'UNCERTAIN';
    } else if (
      distance <= proximityThreshold * 1.5 &&
      exactCategory &&
      similarity >= similarityThreshold + 0.12
    ) {
      matchStatus = 'UNCERTAIN';
    }

    if (matchStatus !== 'UNIQUE') {
      scored.push({
        incidentId: inc.incidentId,
        trackingId: inc.trackingId,
        title: inc.title,
        distanceMeters: distance,
        textSimilarity: similarity,
        categoryCompatible: compatible,
        matchStatus,
      });
    }
  }

  scored.sort((a, b) => {
    if (a.matchStatus !== b.matchStatus) {
      return a.matchStatus === 'DUPLICATE' ? -1 : 1;
    }
    if (b.textSimilarity !== a.textSimilarity) {
      return b.textSimilarity - a.textSimilarity;
    }
    return a.distanceMeters - b.distanceMeters;
  });

  if (scored.length === 0) {
    return {
      isDuplicate: false,
      matchStatus: 'UNIQUE',
      matchedIncidentId: null,
      matchedTrackingId: null,
      distanceMeters: null,
      textSimilarity: null,
      reason: 'No active compatible environmental incident found within configured proximity threshold.',
      candidates: [],
    };
  }

  const best = scored[0];
  if (best.matchStatus === 'DUPLICATE') {
    return {
      isDuplicate: true,
      matchStatus: 'DUPLICATE',
      matchedIncidentId: best.incidentId,
      matchedTrackingId: best.trackingId,
      distanceMeters: best.distanceMeters,
      textSimilarity: best.textSimilarity,
      reason: `Active compatible incident ${best.trackingId} found ${best.distanceMeters.toFixed(1)}m away with ${Math.round(best.textSimilarity * 100)}% textual similarity.`,
      candidates: scored.slice(0, 5),
    };
  }

  return {
    isDuplicate: false,
    matchStatus: 'UNCERTAIN',
    matchedIncidentId: best.incidentId,
    matchedTrackingId: best.trackingId,
    distanceMeters: best.distanceMeters,
    textSimilarity: best.textSimilarity,
    reason: `Nearby compatible incident ${best.trackingId} (${best.distanceMeters.toFixed(1)}m away) has moderate similarity; flagged for admin duplicate review.`,
    candidates: scored.slice(0, 5),
  };
}
