import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IIncidentUpdate extends Document {
  incidentId: Types.ObjectId | string;
  message: string;
  images: string[];
  uploadedBy: Types.ObjectId | string;
  uploadedByName?: string;
  uploadedByRole?: string;
  createdAt: Date;
}

const IncidentUpdateSchema = new Schema<IIncidentUpdate>(
  {
    incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    images: { type: [String], default: [] },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedByName: { type: String, default: '' },
    uploadedByRole: { type: String, default: 'citizen' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const IncidentUpdateModel =
  mongoose.models.IncidentUpdate ||
  mongoose.model<IIncidentUpdate>('IncidentUpdate', IncidentUpdateSchema);
