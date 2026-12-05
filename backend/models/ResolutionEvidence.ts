import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IResolutionEvidence extends Document {
  incidentId: Types.ObjectId | string;
  imageUrls: string[];
  remarks: string;
  uploadedBy: Types.ObjectId | string;
  uploadedByName?: string;
  createdAt: Date;
}

const ResolutionEvidenceSchema = new Schema<IResolutionEvidence>(
  {
    incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
    imageUrls: { type: [String], required: true, default: [] },
    remarks: { type: String, default: '', trim: true, maxlength: 2000 },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    uploadedByName: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ResolutionEvidenceModel =
  mongoose.models.ResolutionEvidence ||
  mongoose.model<IResolutionEvidence>('ResolutionEvidence', ResolutionEvidenceSchema);
