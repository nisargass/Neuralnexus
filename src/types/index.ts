export type EnvironmentalCategory =
  | 'GARBAGE_DUMPING'
  | 'PLASTIC_POLLUTION'
  | 'SEWAGE_WATER_POLLUTION'
  | 'WATER_LEAKAGE'
  | 'AIR_POLLUTION_BURNING'
  | 'LAKE_WATERBODY_POLLUTION'
  | 'SOIL_CONTAMINATION'
  | 'ILLEGAL_TREE_CUTTING';

export type SeverityLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
export type IncidentStatus = 'REPORTED' | 'VERIFIED' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED';
export type UserRole = 'citizen' | 'admin';
export type VolunteerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
export type ReliefStatus = 'PENDING' | 'IN_REVIEW' | 'DISPATCHED' | 'FULFILLED' | 'DECLINED';

export const CATEGORY_LABELS: Record<EnvironmentalCategory | 'NON_ENVIRONMENTAL', string> = {
  GARBAGE_DUMPING: 'Garbage Dumping & Overflowing Bins',
  PLASTIC_POLLUTION: 'Plastic Pollution',
  SEWAGE_WATER_POLLUTION: 'Sewage Discharge & Water Pollution',
  WATER_LEAKAGE: 'Water Leakage & Wastage',
  AIR_POLLUTION_BURNING: 'Air Pollution, Smoke & Open Burning',
  LAKE_WATERBODY_POLLUTION: 'Lake & Waterbody Pollution',
  SOIL_CONTAMINATION: 'Soil Contamination',
  ILLEGAL_TREE_CUTTING: 'Illegal Tree Cutting & Green-Space Damage',
  NON_ENVIRONMENTAL: 'Non-Environmental Civic Issue',
};

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  REPORTED: 'Reported',
  VERIFIED: 'Verified',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
};

export const SEVERITY_TEXT_CLASS: Record<SeverityLevel, string> = {
  CRITICAL: 'text-[#DC2626] font-semibold',
  HIGH: 'text-[#EA580C] font-semibold',
  MODERATE: 'text-[#A16207] font-medium',
  LOW: 'text-[#16A34A] font-medium',
};

export const SEVERITY_MARKER_HEX: Record<SeverityLevel, string> = {
  CRITICAL: '#DC2626',
  HIGH: '#EA580C',
  MODERATE: '#EAB308',
  LOW: '#16A34A',
};

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  locality: string;
}

export interface OfficeAssignmentHistoryEntry {
  officeId?: string | null;
  officeName: string;
  distanceKm?: number | null;
  reason: string;
  assignedBy?: string;
  timestamp: string;
}

export interface AuthorityOffice {
  id: string;
  name: string;
  code: string;
  address: string;
  locality: string;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  contactPhone: string;
  contactEmail: string;
  officerInCharge: string;
  isActive: boolean;
  totalIncidentCount?: number;
  activeIncidentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Incident {
  id: string;
  trackingId: string;
  title: string;
  description: string;
  category: EnvironmentalCategory;
  subcategory: string;
  severity: SeverityLevel;
  severityOverrideReason?: string;
  priority: number;
  reportCount: number;
  reportIds: string[];
  imageUrls: string[];
  location: {
    type: 'Point';
    coordinates: [number, number]; // [lng, lat]
  };
  locality: string;
  address?: string;
  status: IncidentStatus;
  assignedTo: string;
  assignedOfficeId?: string | null;
  assignedOfficeName?: string;
  assignedOfficeLocality?: string;
  assignedOfficeDistanceKm?: number | null;
  aiRoutingRecommendation?: string;
  assignmentHistory?: OfficeAssignmentHistoryEntry[];
  progress: number;
  aiConfidence: number;
  aiExplanation: string;
  aiEnvironmentalImpact: string;
  humanVerificationRequired: boolean;
  needsDuplicateReview: boolean;
  possibleDuplicateOf?: string | null;
  latestAuthorityRemarks?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReportItem {
  id: string;
  userId: string;
  reporterName?: string;
  reporterEmail?: string;
  reporterPhone?: string;
  incidentId: string;
  description: string;
  imageUrls: string[];
  location: { type: 'Point'; coordinates: [number, number] };
  aiCategory: string;
  aiSubcategory?: string;
  aiSeverity: string;
  aiConfidence: number;
  aiExplanation?: string;
  aiEnvironmentalImpact?: string;
  isDemo?: boolean;
  createdAt: string;
  incident?: {
    id: string;
    trackingId: string;
    title: string;
    status: IncidentStatus;
    severity: SeverityLevel;
    progress: number;
    locality: string;
    reportCount: number;
    assignedOfficeName?: string;
    assignedOfficeDistanceKm?: number | null;
  } | null;
}

export interface StatusHistoryItem {
  id: string;
  incidentId: string;
  oldStatus: IncidentStatus;
  newStatus: IncidentStatus;
  updatedBy: string;
  updatedByName?: string;
  remarks: string;
  timestamp: string;
}

export interface IncidentUpdateItem {
  id: string;
  incidentId: string;
  message: string;
  images: string[];
  uploadedBy: string;
  uploadedByName?: string;
  uploadedByRole?: string;
  createdAt: string;
}

export interface ResolutionEvidenceItem {
  id: string;
  incidentId: string;
  imageUrls: string[];
  remarks: string;
  uploadedBy: string;
  uploadedByName?: string;
  createdAt: string;
}

export interface VolunteerItem {
  id: string;
  userId: string;
  incidentId: string;
  name: string;
  contactDetails?: string;
  message?: string;
  skills: string;
  availability: string;
  status: VolunteerStatus;
  adminRemarks?: string;
  createdAt: string;
  incident?: {
    id: string;
    trackingId: string;
    title: string;
    locality: string;
    severity: SeverityLevel;
    status: IncidentStatus;
  } | null;
}

export interface ReliefRequestItem {
  id: string;
  userId: string;
  incidentId: string;
  requesterName?: string;
  description: string;
  contactDetails: string;
  status: ReliefStatus;
  adminRemarks?: string;
  createdAt: string;
  incident?: {
    id: string;
    trackingId: string;
    title: string;
    locality: string;
    severity: SeverityLevel;
    status: IncidentStatus;
  } | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  incidentId?: string | null;
  type: string;
  severity?: string;
  locality?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ClassificationPreview {
  isEnvironmental: boolean;
  category: EnvironmentalCategory | 'NON_ENVIRONMENTAL';
  subcategory: string;
  suggestedTitle: string;
  preliminarySeverity: SeverityLevel;
  confidence: number;
  explanation: string;
  environmentalImpact: string;
  routingRecommendation?: string;
  humanVerificationRequired: boolean;
  limitationsNote: string;
  provider: string;
}

export interface ImageMatchPreview {
  matchType: 'EXACT' | 'SIMILAR';
  similarity: number;
  hammingDistance: number;
  incidentId: string;
  reportId?: string | null;
  matchedImageUrl: string;
  uploadedFileName: string;
}

export interface DuplicatePreview {
  isDuplicate: boolean;
  matchStatus: 'DUPLICATE' | 'UNCERTAIN' | 'UNIQUE';
  matchReason?: 'EXACT_IMAGE' | 'SIMILAR_IMAGE' | 'LOCATION_TEXT' | null;
  imageMatch?: ImageMatchPreview | null;
  matchedIncidentId: string | null;
  matchedTrackingId: string | null;
  distanceMeters: number | null;
  textSimilarity: number | null;
  reason: string;
  warningMessage?: string | null;
  matchedIncident?: Incident | null;
}

export interface EmergencyBroadcastItem {
  id: string;
  title: string;
  message: string;
  severity: SeverityLevel;
  locality: string;
  sentBy: string;
  sentByName: string;
  notifiedCount: number;
  createdAt: string;
}

export interface DashboardStatsResponse {
  stats: {
    totalIncidents: number;
    activeIncidents: number;
    criticalIncidents: number;
    highPriorityIncidents: number;
    pendingVerification: number;
    inProgressIncidents: number;
    resolvedIncidents: number;
    totalReports: number;
    volunteerRegistrations: number;
    reliefRequests: number;
    duplicateReviewQueue: number;
  };
  byCategory: Array<{ category: EnvironmentalCategory; count: number }>;
  byLocality: Array<{ locality: string; count: number }>;
  recentEmergencyAlerts: EmergencyBroadcastItem[];
}

export interface HotspotItem {
  id: string;
  trackingId: string;
  title: string;
  category: EnvironmentalCategory;
  severity: SeverityLevel;
  status: IncidentStatus;
  locality: string;
  priority: number;
  reportCount: number;
  progress: number;
  latitude: number;
  longitude: number;
  imageUrl: string | null;
  createdAt: string;
}
