import mongoose, { Schema, Document, Types } from 'mongoose';
import { SEVERITY_LEVELS, SeverityLevel } from '../constants.ts';

export interface IEmergencyBroadcast extends Document {
  title: string;
  message: string;
  severity: SeverityLevel;
  locality: string;
  publishedBy: Types.ObjectId | string;
  publishedByName: string;
  notifiedCount: number;
  createdAt: Date;
}

const EmergencyBroadcastSchema = new Schema<IEmergencyBroadcast>(
  {
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 2500 },
    severity: { type: String, enum: SEVERITY_LEVELS, required: true, default: 'CRITICAL' },
    locality: { type: String, required: true, trim: true, default: 'City-Wide' },
    publishedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    publishedByName: { type: String, default: 'Environmental Authority' },
    notifiedCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

EmergencyBroadcastSchema.index({ createdAt: -1 });

export const EmergencyBroadcastModel =
  mongoose.models.EmergencyBroadcast ||
  mongoose.model<IEmergencyBroadcast>('EmergencyBroadcast', EmergencyBroadcastSchema);
