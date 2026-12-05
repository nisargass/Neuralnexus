import { SeverityLevel } from '../constants.ts';

export interface PriorityInput {
  severity: SeverityLevel;
  reportCount: number;
  hoursUnresolved: number;
  category: string;
  description?: string;
  locality?: string;
  nearSensitiveLocation?: boolean;
  environmentalImpactScore?: number;
}

export interface PriorityResult {
  priorityScore: number;
  severityTierBase: number;
  breakdown: {
    severityTierBase: number;
    reportCountBoost: number;
    environmentalImpactBoost: number;
    durationUnresolvedBoost: number;
    sensitiveLocationBoost: number;
    sensitiveLocationDetected: boolean;
  };
}

// Strict tier bands guarantee CRITICAL > HIGH > MODERATE > LOW regardless of report count.
const SEVERITY_TIER_BASE: Record<SeverityLevel, number> = {
  CRITICAL: 4000,
  HIGH: 3000,
  MODERATE: 2000,
  LOW: 1000,
};

const CATEGORY_IMPACT_WEIGHTS: Record<string, number> = {
  SEWAGE_WATER_POLLUTION: 0.95,
  LAKE_WATERBODY_POLLUTION: 0.92,
  SOIL_CONTAMINATION: 0.88,
  AIR_POLLUTION_BURNING: 0.85,
  WATER_LEAKAGE: 0.72,
  ILLEGAL_TREE_CUTTING: 0.78,
  PLASTIC_POLLUTION: 0.65,
  GARBAGE_DUMPING: 0.60,
};

const SENSITIVE_KEYWORDS = [
  'lake',
  'river',
  'pond',
  'reservoir',
  'wetland',
  'drinking water',
  'water source',
  'canal',
  'stream',
  'creek',
  'school',
  'hospital',
  'clinic',
  'sanctuary',
  'reserve',
  'watershed',
  'park',
];

export function detectSensitiveLocation(
  description = '',
  locality = '',
  category = ''
): boolean {
  if (category === 'LAKE_WATERBODY_POLLUTION') return true;
  const haystack = `${description} ${locality}`.toLowerCase();
  return SENSITIVE_KEYWORDS.some((kw) => haystack.includes(kw));
}

export function computeDeterministicPriority(input: PriorityInput): PriorityResult {
  const tierBase = SEVERITY_TIER_BASE[input.severity] ?? 1000;
  const reportCount = Math.max(1, input.reportCount || 1);
  const extraReports = Math.max(0, reportCount - 1);
  const reportBoost = Math.min(350, Math.log2(reportCount) * 85 + extraReports * 15);

  const impactRatio =
    typeof input.environmentalImpactScore === 'number'
      ? input.environmentalImpactScore
      : CATEGORY_IMPACT_WEIGHTS[input.category] ?? 0.55;
  const impactBoost = Math.min(240, Math.max(0, impactRatio) * 240);

  const durationBoost = Math.min(200, Math.max(0, input.hoursUnresolved || 0) * 2.5);

  const sensitiveDetected =
    Boolean(input.nearSensitiveLocation) ||
    detectSensitiveLocation(input.description, input.locality, input.category);
  const sensitiveBoost = sensitiveDetected ? 180 : 0;

  const withinTier = Math.min(
    970,
    reportBoost + impactBoost + durationBoost + sensitiveBoost
  );
  const priorityScore = Number((tierBase + withinTier).toFixed(2));

  return {
    priorityScore,
    severityTierBase: tierBase,
    breakdown: {
      severityTierBase: tierBase,
      reportCountBoost: Number(reportBoost.toFixed(2)),
      environmentalImpactBoost: Number(impactBoost.toFixed(2)),
      durationUnresolvedBoost: Number(durationBoost.toFixed(2)),
      sensitiveLocationBoost: Number(sensitiveBoost.toFixed(2)),
      sensitiveLocationDetected: sensitiveDetected,
    },
  };
}
