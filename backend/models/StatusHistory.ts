import mongoose, { Schema, Document, Types } from 'mongoose';
import { INCIDENT_STATUSES, IncidentStatus } from '../constants.ts';

export interface IStatusHistory extends Document {
  incidentId: Types.ObjectId | string;
  oldStatus: IncidentStatus;
  newStatus: IncidentStatus;
  updatedBy: Types.ObjectId | string;
  updatedByName?: string;
  remarks: string;
  timestamp: Date;
}

const StatusHistorySchema = new Schema<IStatusHistory>({
  incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
  oldStatus: { type: String, enum: INCIDENT_STATUSES, required: true },
  newStatus: { type: String, enum: INCIDENT_STATUSES, required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  updatedByName: { type: String, default: '' },
  remarks: { type: String, default: '', trim: true, maxlength: 1500 },
  timestamp: { type: Date, default: Date.now, index: true },
});

export const StatusHistoryModel =
  mongoose.models.StatusHistory ||
  mongoose.model<IStatusHistory>('StatusHistory', StatusHistorySchema);
