import mongoose, { Schema, Document, Types } from 'mongoose';
import { ENVIRONMENTAL_CATEGORIES, SEVERITY_LEVELS } from '../constants.ts';
import { StoredImageHashMeta } from './Incident.ts';

export interface IReport extends Document {
  userId: Types.ObjectId | string;
  incidentId: Types.ObjectId | string;
  description: string;
  imageUrls: string[];
  imageHashes?: StoredImageHashMeta[];
  location: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  aiCategory: string;
  aiSubcategory?: string;
  aiSeverity: string;
  aiConfidence: number;
  aiExplanation?: string;
  aiEnvironmentalImpact?: string;
  aiHumanVerificationRequired?: boolean;
  isDemo?: boolean;
  createdAt: Date;
}

const ReportSchema = new Schema<IReport>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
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
    aiCategory: { type: String, enum: ENVIRONMENTAL_CATEGORIES, required: true },
    aiSubcategory: { type: String, default: '' },
    aiSeverity: { type: String, enum: SEVERITY_LEVELS, required: true },
    aiConfidence: { type: Number, min: 0, max: 1, default: 0.5 },
    aiExplanation: { type: String, default: '' },
    aiEnvironmentalImpact: { type: String, default: '' },
    aiHumanVerificationRequired: { type: Boolean, default: true },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ReportSchema.index({ location: '2dsphere' });
ReportSchema.index({ createdAt: -1 });

export const ReportModel = mongoose.models.Report || mongoose.model<IReport>('Report', ReportSchema);
