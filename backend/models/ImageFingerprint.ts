import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IImageFingerprint extends Document {
  incidentId: Types.ObjectId | string;
  reportId?: Types.ObjectId | string | null;
  imageUrl: string;
  fileName: string;
  sha256: string;
  dhash: string;
  uploadedBy?: Types.ObjectId | string | null;
  createdAt: Date;
}

const ImageFingerprintSchema = new Schema<IImageFingerprint>(
  {
    incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', required: true, index: true },
    reportId: { type: Schema.Types.ObjectId, ref: 'Report', default: null, index: true },
    imageUrl: { type: String, required: true },
    fileName: { type: String, default: '' },
    sha256: { type: String, required: true, index: true },
    dhash: { type: String, required: true, index: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ImageFingerprintModel =
  mongoose.models.ImageFingerprint ||
  mongoose.model<IImageFingerprint>('ImageFingerprint', ImageFingerprintSchema);
