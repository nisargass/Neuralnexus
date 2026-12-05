import mongoose, { Schema, Document, Types } from 'mongoose';
import { RELIEF_STATUSES, ReliefStatus } from '../constants.ts';

export interface IReliefRequest extends Document {
  userId: Types.ObjectId | string;
  incidentId: Types.ObjectId | string;
  requesterName?: string;
  description: string;
  contactDetails: string;
  status: ReliefStatus;
  adminRemarks?: string;
  createdAt: Date;
}

const ReliefRequestSchema = new Schema<IReliefRequest>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
    requesterName: { type: String, default: '', trim: true },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    contactDetails: { type: String, required: true, trim: true, maxlength: 200 },
    status: { type: String, enum: RELIEF_STATUSES, default: 'PENDING', index: true },
    adminRemarks: { type: String, default: '', trim: true, maxlength: 1000 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ReliefRequestModel =
  mongoose.models.ReliefRequest ||
  mongoose.model<IReliefRequest>('ReliefRequest', ReliefRequestSchema);
