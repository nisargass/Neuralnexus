export const ENVIRONMENTAL_CATEGORIES = [
  'GARBAGE_DUMPING',
  'PLASTIC_POLLUTION',
  'SEWAGE_WATER_POLLUTION',
  'WATER_LEAKAGE',
  'AIR_POLLUTION_BURNING',
  'LAKE_WATERBODY_POLLUTION',
  'SOIL_CONTAMINATION',
  'ILLEGAL_TREE_CUTTING',
] as const;

export type EnvironmentalCategory = (typeof ENVIRONMENTAL_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<EnvironmentalCategory, string> = {
  GARBAGE_DUMPING: 'Garbage Dumping & Overflowing Bins',
  PLASTIC_POLLUTION: 'Plastic Pollution',
  SEWAGE_WATER_POLLUTION: 'Sewage Discharge & Water Pollution',
  WATER_LEAKAGE: 'Water Leakage & Wastage',
  AIR_POLLUTION_BURNING: 'Air Pollution, Smoke & Open Burning',
  LAKE_WATERBODY_POLLUTION: 'Lake & Waterbody Pollution',
  SOIL_CONTAMINATION: 'Soil Contamination',
  ILLEGAL_TREE_CUTTING: 'Illegal Tree Cutting & Green-Space Damage',
};

export const SEVERITY_LEVELS = ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

export const INCIDENT_STATUSES = [
  'REPORTED',
  'VERIFIED',
  'IN_PROGRESS',
  'RESOLVED',
  'REJECTED',
] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const STATUS_PROGRESS_MAP: Record<IncidentStatus, number> = {
  REPORTED: 10,
  VERIFIED: 35,
  IN_PROGRESS: 70,
  RESOLVED: 100,
  REJECTED: 0,
};

export const USER_ROLES = ['citizen', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const VOLUNTEER_STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'COMPLETED'] as const;
export type VolunteerStatus = (typeof VOLUNTEER_STATUSES)[number];

export const RELIEF_STATUSES = ['PENDING', 'IN_REVIEW', 'DISPATCHED', 'FULFILLED', 'DECLINED'] as const;
export type ReliefStatus = (typeof RELIEF_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  // Citizen notifications
  'REPORT_SUBMITTED',
  'INCIDENT_ACKNOWLEDGED',
  'STATUS_CHANGED',
  'SEVERITY_CHANGED',
  'AUTHORITY_UPDATE',
  'RELIEF_UPDATED',
  'VOLUNTEER_UPDATED',
  'EMERGENCY_ALERT',
  // Authority notifications
  'NEW_CITIZEN_REPORT',
  'CRITICAL_INCIDENT_ALERT',
  'DUPLICATE_REPORT',
  'NEW_VOLUNTEER',
  'NEW_RELIEF_REQUEST',
  'CITIZEN_INCIDENT_UPDATE',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const DUPLICATE_WARNING_MESSAGE =
  '⚠️ This issue has already been reported by another citizen. Your report can still help increase its priority. You can follow the existing incident, request relief, or volunteer to help.';
