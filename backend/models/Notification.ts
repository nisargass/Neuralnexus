import mongoose, { Schema, Document, Types } from 'mongoose';
import { NOTIFICATION_TYPES, NotificationType, SEVERITY_LEVELS } from '../constants.ts';

export interface INotification extends Document {
  userId: Types.ObjectId | string;
  title: string;
  message: string;
  incidentId?: Types.ObjectId | string | null;
  type: NotificationType;
  severity?: string;
  locality?: string;
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    incidentId: { type: Schema.Types.ObjectId, ref: 'Incident', default: null },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true, index: true },
    severity: { type: String, enum: [...SEVERITY_LEVELS, ''], default: '' },
    locality: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

NotificationSchema.index({ userId: 1, createdAt: -1 });

export const NotificationModel =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', NotificationSchema);
