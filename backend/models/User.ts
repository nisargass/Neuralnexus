import mongoose, { Schema, Document } from 'mongoose';
import { USER_ROLES, UserRole } from '../constants.ts';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone: string;
  locality: string;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: USER_ROLES, default: 'citizen', index: true },
    phone: { type: String, default: '', trim: true, maxlength: 40 },
    locality: { type: String, default: '', trim: true, maxlength: 120 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const UserModel = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
