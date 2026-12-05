import mongoose, { Schema, Document, Types } from 'mongoose';
import { VOLUNTEER_STATUSES, VolunteerStatus } from '../constants.ts';

export interface IVolunteer extends Document {
  userId: Types.ObjectId | string;
  incidentId: Types.ObjectId | string;
  name: string;
  contactDetails: string;
  message: string;
  skills: string;
  availability: string;
  status: VolunteerStatus;
  adminRemarks?: string;
  createdAt: Date;
}

const VolunteerSchema = new Schema<IVolunteer>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    contactDetails: { type: String, required: true, trim: true, maxlength: 200 },
    message: { type: String, default: '', trim: true, maxlength: 1500 },
    skills: { type: String, default: '', trim: true, maxlength: 500 },
    availability: { type: String, required: true, trim: true, maxlength: 300 },
    status: { type: String, enum: VOLUNTEER_STATUSES, default: 'PENDING', index: true },
    adminRemarks: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Prevent duplicate volunteer registration for the same incident by the same citizen
VolunteerSchema.index({ userId: 1, incidentId: 1 }, { unique: true });

export const VolunteerModel =
  mongoose.models.Volunteer || mongoose.model<IVolunteer>('Volunteer', VolunteerSchema);
