import mongoose, { Document, Schema } from 'mongoose';

export interface IAuthorityOffice extends Document {
  name: string;
  code: string;
  address: string;
  locality: string;
  location: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };
  contactPhone: string;
  contactEmail: string;
  officerInCharge: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AuthorityOfficeSchema = new Schema<IAuthorityOffice>(
  {
    name: { type: String, required: true, trim: true, unique: true, maxlength: 140 },
    code: { type: String, required: true, trim: true, unique: true, maxlength: 32 },
    address: { type: String, required: true, trim: true, maxlength: 260 },
    locality: { type: String, required: true, trim: true, maxlength: 120, index: true },
    location: {
      type: { type: String, enum: ['Point'], required: true, default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    contactPhone: { type: String, required: true, trim: true, maxlength: 40 },
    contactEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    officerInCharge: { type: String, default: '', trim: true, maxlength: 120 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

AuthorityOfficeSchema.index({ location: '2dsphere' });

export const AuthorityOfficeModel =
  mongoose.models.AuthorityOffice ||
  mongoose.model<IAuthorityOffice>('AuthorityOffice', AuthorityOfficeSchema);
