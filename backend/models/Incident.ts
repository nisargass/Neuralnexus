import mongoose, { Schema, Document, Types } from 'mongoose';
import {
  ENVIRONMENTAL_CATEGORIES,
  EnvironmentalCategory,
  INCIDENT_STATUSES,
  IncidentStatus,
  SEVERITY_LEVELS,
  SeverityLevel,
} from '../constants.ts';

export interface OfficeAssignmentHistoryEntry {
  officeId: string | null;
  officeName: string;
  distanceKm: number | null;
  reason: string;
  assignedBy: string;
  timestamp: string;
}

export interface StoredImageHashMeta {
  url: string;
  sha256: string;
  dhash: string;
  fileName?: string;
}

export interface IIncident extends Document {
  trackingId: string;
  title: string;
  description: string;
  category: EnvironmentalCategory;
  subcategory: string;
  severity: SeverityLevel;
  severityOverrideReason?: string;
  priority: number;
  reportCount: number;
  reportIds: (Types.ObjectId | string)[];
  imageUrls: string[];
  imageHashes?: StoredImageHashMeta[];
  location: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  locality: string;
  address?: string;
  status: IncidentStatus;
  assignedTo: string;
  assignedOfficeId?: Types.ObjectId | string | null;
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
  possibleDuplicateOf?: Types.ObjectId | string | null;
  latestAuthorityRemarks?: string;
  isDemo?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const IncidentSchema = new Schema<IIncident>(
  {
    trackingId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    category: { type: String, enum: ENVIRONMENTAL_CATEGORIES, required: true, index: true },
    subcategory: { type: String, default: '', trim: true },
    severity: { type: String, enum: SEVERITY_LEVELS, required: true, index: true },
    severityOverrideReason: { type: String, default: '' },
    priority: { type: Number, required: true, default: 1000, index: true },
    reportCount: { type: Number, required: true, default: 1, min: 1 },
    reportIds: [{ type: Schema.Types.ObjectId, ref: 'Report' }],
    imageUrls: { type: [String], default: [] },
    imageHashes: {
      type: [
        {
          url: String,
          sha256: String,
          dhash: String,
          fileName: String,
        },
      ],
      default: [],
    },
    location: {
      type: { type: String, enum: ['Point'], required: true, default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    locality: { type: String, required: true, trim: true, index: true },
    address: { type: String, default: '', trim: true },
    status: { type: String, enum: INCIDENT_STATUSES, default: 'REPORTED', index: true },
    assignedTo: { type: String, default: 'Unassigned', trim: true },
    assignedOfficeId: { type: Schema.Types.ObjectId, ref: 'AuthorityOffice', default: null, index: true },
    assignedOfficeName: { type: String, default: '', trim: true },
    assignedOfficeLocality: { type: String, default: '', trim: true },
    assignedOfficeDistanceKm: { type: Number, default: null },
    aiRoutingRecommendation: { type: String, default: '' },
    assignmentHistory: {
      type: [
        {
          officeId: { type: String, default: null },
          officeName: { type: String, required: true },
          distanceKm: { type: Number, default: null },
          reason: { type: String, default: '' },
          assignedBy: { type: String, default: 'EcoTrack Nearest-Office Engine' },
          timestamp: { type: String, required: true },
        },
      ],
      default: [],
    },
    progress: { type: Number, default: 10, min: 0, max: 100 },
    aiConfidence: { type: Number, default: 0.75, min: 0, max: 1 },
    aiExplanation: { type: String, default: '' },
    aiEnvironmentalImpact: { type: String, default: '' },
    humanVerificationRequired: { type: Boolean, default: true },
    needsDuplicateReview: { type: Boolean, default: false, index: true },
    possibleDuplicateOf: { type: Schema.Types.ObjectId, ref: 'Incident', default: null },
    latestAuthorityRemarks: { type: String, default: '' },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

IncidentSchema.index({ location: '2dsphere' });
IncidentSchema.index({ createdAt: -1 });
IncidentSchema.index({ assignedOfficeId: 1, createdAt: -1 });
IncidentSchema.index({ status: 1, priority: -1, createdAt: -1 });

export const IncidentModel =
  mongoose.models.Incident || mongoose.model<IIncident>('Incident', IncidentSchema);
