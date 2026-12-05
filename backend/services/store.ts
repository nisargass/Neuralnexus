import crypto from 'crypto';
import fs from 'fs';
import mongoose from 'mongoose';
import path from 'path';
import { isUsingMongo } from '../config/db.ts';
import {
  EnvironmentalCategory,
  IncidentStatus,
  NotificationType,
  ReliefStatus,
  SeverityLevel,
  UserRole,
  VolunteerStatus,
} from '../constants.ts';
import { AuthorityOfficeModel } from '../models/AuthorityOffice.ts';
import { EmergencyBroadcastModel } from '../models/EmergencyBroadcast.ts';
import { ImageFingerprintModel } from '../models/ImageFingerprint.ts';
import {
  IncidentModel,
  OfficeAssignmentHistoryEntry,
  StoredImageHashMeta,
} from '../models/Incident.ts';
import { IncidentUpdateModel } from '../models/IncidentUpdate.ts';
import { NotificationModel } from '../models/Notification.ts';
import { ReliefRequestModel } from '../models/ReliefRequest.ts';
import { ReportModel } from '../models/Report.ts';
import { ResolutionEvidenceModel } from '../models/ResolutionEvidence.ts';
import { StatusHistoryModel } from '../models/StatusHistory.ts';
import { UserModel } from '../models/User.ts';
import { VolunteerModel } from '../models/Volunteer.ts';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  phone: string;
  locality: string;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  userId: string;
  reporterName?: string;
  incidentId: string;
  description: string;
  imageUrls: string[];
  imageHashes?: StoredImageHashMeta[];
  location: { type: 'Point'; coordinates: [number, number] };
  aiCategory: string;
  aiSubcategory?: string;
  aiSeverity: string;
  aiConfidence: number;
  aiExplanation?: string;
  aiEnvironmentalImpact?: string;
  aiHumanVerificationRequired?: boolean;
  isDemo?: boolean;
  createdAt: string;
}

export interface IncidentRecord {
  id: string;
  trackingId: string;
  title: string;
  description: string;
  category: EnvironmentalCategory;
  subcategory: string;
  severity: SeverityLevel;
  severityOverrideReason?: string;
  priority: number;
  reportCount: number;
  reportIds: string[];
  imageUrls: string[];
  imageHashes?: StoredImageHashMeta[];
  location: { type: 'Point'; coordinates: [number, number] };
  locality: string;
  address?: string;
  status: IncidentStatus;
  assignedTo: string;
  assignedOfficeId?: string | null;
  assignedOfficeName?: string;
  assignedOfficeLocality?: string;
  assignedOfficeDistanceKm?: number | null;
  aiRoutingRecommendation?: string;
  assignmentHistory?: OfficeAssignmentHistoryEntry[];
  progress: number;
  aiConfidence: number;
  aiExplanation: string;
  aiEnvironmentalImpact: string;
  humanVerificationRequired: boolean;
  needsDuplicateReview: boolean;
  possibleDuplicateOf?: string | null;
  latestAuthorityRemarks?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StatusHistoryRecord {
  id: string;
  incidentId: string;
  oldStatus: IncidentStatus;
  newStatus: IncidentStatus;
  updatedBy: string;
  updatedByName?: string;
  remarks: string;
  timestamp: string;
}

export interface VolunteerRecord {
  id: string;
  userId: string;
  incidentId: string;
  name: string;
  contactDetails: string;
  message: string;
  skills: string;
  availability: string;
  status: VolunteerStatus;
  adminRemarks?: string;
  createdAt: string;
}

export interface ReliefRequestRecord {
  id: string;
  userId: string;
  incidentId: string;
  requesterName?: string;
  description: string;
  contactDetails: string;
  status: ReliefStatus;
  adminRemarks?: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  incidentId?: string | null;
  type: NotificationType;
  severity?: string;
  locality?: string;
  isRead: boolean;
  createdAt: string;
}

export interface IncidentUpdateRecord {
  id: string;
  incidentId: string;
  message: string;
  images: string[];
  uploadedBy: string;
  uploadedByName?: string;
  uploadedByRole?: string;
  createdAt: string;
}

export interface ResolutionEvidenceRecord {
  id: string;
  incidentId: string;
  imageUrls: string[];
  remarks: string;
  uploadedBy: string;
  uploadedByName?: string;
  createdAt: string;
}

export interface EmergencyBroadcastRecord {
  id: string;
  title: string;
  message: string;
  severity: SeverityLevel;
  locality: string;
  publishedBy: string;
  publishedByName: string;
  notifiedCount: number;
  createdAt: string;
}

export interface AuthorityOfficeRecord {
  id: string;
  name: string;
  code: string;
  address: string;
  locality: string;
  location: { type: 'Point'; coordinates: [number, number] };
  contactPhone: string;
  contactEmail: string;
  officerInCharge: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ImageFingerprintRecord {
  id: string;
  incidentId: string;
  reportId?: string | null;
  imageUrl: string;
  fileName: string;
  sha256: string;
  dhash: string;
  uploadedBy?: string | null;
  createdAt: string;
}

interface LocalDbSchema {
  users: UserRecord[];
  reports: ReportRecord[];
  incidents: IncidentRecord[];
  statusHistory: StatusHistoryRecord[];
  volunteers: VolunteerRecord[];
  reliefRequests: ReliefRequestRecord[];
  notifications: NotificationRecord[];
  incidentUpdates: IncidentUpdateRecord[];
  resolutionEvidence: ResolutionEvidenceRecord[];
  emergencyBroadcasts: EmergencyBroadcastRecord[];
  offices: AuthorityOfficeRecord[];
  imageFingerprints: ImageFingerprintRecord[];
}

const LOCAL_DATA_DIR = path.resolve(process.cwd(), 'backend', '.data');
const LOCAL_DATA_FILE = path.resolve(LOCAL_DATA_DIR, 'ecotrack-dev-store.json');

function createEmptyLocalDb(): LocalDbSchema {
  return {
    users: [],
    reports: [],
    incidents: [],
    statusHistory: [],
    volunteers: [],
    reliefRequests: [],
    notifications: [],
    incidentUpdates: [],
    resolutionEvidence: [],
    emergencyBroadcasts: [],
    offices: [],
    imageFingerprints: [],
  };
}

let localDb: LocalDbSchema | null = null;

function loadLocalDb(): LocalDbSchema {
  if (localDb) return localDb;
  try {
    if (fs.existsSync(LOCAL_DATA_FILE)) {
      const raw = fs.readFileSync(LOCAL_DATA_FILE, 'utf-8');
      localDb = { ...createEmptyLocalDb(), ...JSON.parse(raw) };
      return localDb!;
    }
  } catch (err) {
    console.warn('[EcoTrack LocalStore] Failed to load local store, initializing clean store:', err);
  }
  localDb = createEmptyLocalDb();
  persistLocalDb();
  return localDb;
}

function persistLocalDb(): void {
  if (!localDb) return;
  try {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DATA_FILE, JSON.stringify(localDb, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[EcoTrack LocalStore] Persist error:', err);
  }
}

function newId(): string {
  return crypto.randomBytes(12).toString('hex');
}

function isValidObjectId(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function serializeDoc<T>(doc: any): T {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const id = obj._id ? String(obj._id) : String(obj.id || '');
  delete obj._id;
  delete obj.__v;

  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val instanceof Date) {
      obj[key] = val.toISOString();
    } else if (val && typeof val === 'object' && val._bsontype === 'ObjectId') {
      obj[key] = String(val);
    } else if (Array.isArray(val)) {
      obj[key] = val.map((item) =>
        item && typeof item === 'object' && item._bsontype === 'ObjectId'
          ? String(item)
          : item
      );
    }
  }
  return { ...obj, id } as T;
}

export interface IncidentFilter {
  category?: string;
  severity?: string;
  status?: string;
  locality?: string;
  officeId?: string;
  search?: string;
  needsDuplicateReview?: boolean;
  sortBy?: 'newest' | 'priority';
}

export const store = {
  // ---------------- USERS ----------------
  async createUser(input: Omit<UserRecord, 'id' | 'createdAt'>): Promise<UserRecord> {
    if (isUsingMongo()) {
      const created = await UserModel.create(input);
      return serializeDoc<UserRecord>(created);
    }
    const db = loadLocalDb();
    const record: UserRecord = {
      ...input,
      email: input.email.toLowerCase().trim(),
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    db.users.push(record);
    persistLocalDb();
    return record;
  },

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const clean = email.toLowerCase().trim();
    if (isUsingMongo()) {
      const found = await UserModel.findOne({ email: clean });
      return found ? serializeDoc<UserRecord>(found) : null;
    }
    const db = loadLocalDb();
    return db.users.find((u) => u.email === clean) || null;
  },

  async findUserById(id: string): Promise<UserRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const found = await UserModel.findById(id);
      return found ? serializeDoc<UserRecord>(found) : null;
    }
    const db = loadLocalDb();
    return db.users.find((u) => u.id === id) || null;
  },

  async listUsers(): Promise<UserRecord[]> {
    if (isUsingMongo()) {
      const docs = await UserModel.find().sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<UserRecord>(d));
    }
    return [...loadLocalDb().users];
  },

  async listUsersByRole(role: UserRole): Promise<UserRecord[]> {
    if (isUsingMongo()) {
      const docs = await UserModel.find({ role }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<UserRecord>(d));
    }
    return loadLocalDb().users.filter((u) => u.role === role);
  },

  async updateUser(
    id: string,
    patch: Partial<Pick<UserRecord, 'name' | 'phone' | 'locality'>>
  ): Promise<UserRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const updated = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return updated ? serializeDoc<UserRecord>(updated) : null;
    }
    const db = loadLocalDb();
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) return null;
    db.users[idx] = { ...db.users[idx], ...patch };
    persistLocalDb();
    return db.users[idx];
  },

  async hasAnyAdmin(): Promise<boolean> {
    if (isUsingMongo()) {
      const count = await UserModel.countDocuments({ role: 'admin' });
      return count > 0;
    }
    return loadLocalDb().users.some((u) => u.role === 'admin');
  },

  // ---------------- INCIDENTS ----------------
  async createIncident(
    input: Omit<IncidentRecord, 'id' | 'createdAt' | 'updatedAt'> & {
      createdAt?: string;
      updatedAt?: string;
    }
  ): Promise<IncidentRecord> {
    if (isUsingMongo()) {
      const created = await IncidentModel.create(input);
      return serializeDoc<IncidentRecord>(created);
    }
    const db = loadLocalDb();
    const now = new Date().toISOString();
    const record: IncidentRecord = {
      ...input,
      id: newId(),
      createdAt: input.createdAt || now,
      updatedAt: input.updatedAt || now,
    };
    db.incidents.push(record);
    persistLocalDb();
    return record;
  },

  async findIncidentById(id: string): Promise<IncidentRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const found = await IncidentModel.findById(id);
      return found ? serializeDoc<IncidentRecord>(found) : null;
    }
    return loadLocalDb().incidents.find((i) => i.id === id) || null;
  },

  async listIncidents(filter: IncidentFilter = {}): Promise<IncidentRecord[]> {
    const sortBy = filter.sortBy || 'priority';

    if (isUsingMongo()) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const query: Record<string, any> = {};
      if (filter.category && filter.category !== 'ALL') query.category = filter.category;
      if (filter.severity && filter.severity !== 'ALL') query.severity = filter.severity;
      if (filter.status && filter.status !== 'ALL') query.status = filter.status;
      if (filter.officeId && filter.officeId !== 'ALL') {
        if (filter.officeId === 'UNASSIGNED') {
          query.assignedOfficeId = null;
        } else if (isValidObjectId(filter.officeId)) {
          query.assignedOfficeId = filter.officeId;
        } else {
          return [];
        }
      }
      if (filter.locality && filter.locality !== 'ALL') {
        query.locality = { $regex: filter.locality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      }
      if (typeof filter.needsDuplicateReview === 'boolean') {
        query.needsDuplicateReview = filter.needsDuplicateReview;
      }
      if (filter.search) {
        const escaped = filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { title: { $regex: escaped, $options: 'i' } },
          { description: { $regex: escaped, $options: 'i' } },
          { locality: { $regex: escaped, $options: 'i' } },
          { trackingId: { $regex: escaped, $options: 'i' } },
          { assignedOfficeName: { $regex: escaped, $options: 'i' } },
        ];
      }
      const sortSpec: Record<string, 1 | -1> =
        sortBy === 'newest' ? { createdAt: -1 } : { priority: -1, createdAt: -1 };
      const docs = await IncidentModel.find(query).sort(sortSpec);
      return docs.map((d) => serializeDoc<IncidentRecord>(d));
    }

    const db = loadLocalDb();
    return db.incidents
      .filter((i) => {
        if (filter.category && filter.category !== 'ALL' && i.category !== filter.category) {
          return false;
        }
        if (filter.severity && filter.severity !== 'ALL' && i.severity !== filter.severity) {
          return false;
        }
        if (filter.status && filter.status !== 'ALL' && i.status !== filter.status) {
          return false;
        }
        if (filter.officeId && filter.officeId !== 'ALL') {
          if (filter.officeId === 'UNASSIGNED') {
            if (i.assignedOfficeId) return false;
          } else if (i.assignedOfficeId !== filter.officeId) {
            return false;
          }
        }
        if (
          filter.locality &&
          filter.locality !== 'ALL' &&
          !i.locality.toLowerCase().includes(filter.locality.toLowerCase())
        ) {
          return false;
        }
        if (
          typeof filter.needsDuplicateReview === 'boolean' &&
          i.needsDuplicateReview !== filter.needsDuplicateReview
        ) {
          return false;
        }
        if (filter.search) {
          const q = filter.search.toLowerCase();
          const hit =
            i.title.toLowerCase().includes(q) ||
            i.description.toLowerCase().includes(q) ||
            i.locality.toLowerCase().includes(q) ||
            i.trackingId.toLowerCase().includes(q) ||
            (i.assignedOfficeName || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        if (b.priority !== a.priority) return b.priority - a.priority;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  },

  async listActiveIncidents(): Promise<IncidentRecord[]> {
    if (isUsingMongo()) {
      const docs = await IncidentModel.find({
        status: { $in: ['REPORTED', 'VERIFIED', 'IN_PROGRESS'] },
      }).sort({ priority: -1 });
      return docs.map((d) => serializeDoc<IncidentRecord>(d));
    }
    return loadLocalDb().incidents.filter((i) =>
      ['REPORTED', 'VERIFIED', 'IN_PROGRESS'].includes(i.status)
    );
  },

  async attachReportToIncident(params: {
    incidentId: string;
    reportId: string;
    newImageUrls: string[];
    newImageHashes?: StoredImageHashMeta[];
    newPriority: number;
  }): Promise<IncidentRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(params.incidentId)) return null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const updateOp: Record<string, any> = {
        $inc: { reportCount: 1 },
        $addToSet: {
          reportIds: params.reportId,
          ...(params.newImageUrls.length > 0 ? { imageUrls: { $each: params.newImageUrls } } : {}),
        },
        $set: { priority: params.newPriority, updatedAt: new Date() },
      };
      if (params.newImageHashes && params.newImageHashes.length > 0) {
        updateOp.$push = { imageHashes: { $each: params.newImageHashes } };
      }
      const updated = await IncidentModel.findByIdAndUpdate(params.incidentId, updateOp, {
        new: true,
      });
      return updated ? serializeDoc<IncidentRecord>(updated) : null;
    }

    const db = loadLocalDb();
    const inc = db.incidents.find((i) => i.id === params.incidentId);
    if (!inc) return null;
    inc.reportCount += 1;
    if (!inc.reportIds.includes(params.reportId)) {
      inc.reportIds.push(params.reportId);
    }
    for (const url of params.newImageUrls) {
      if (!inc.imageUrls.includes(url)) inc.imageUrls.push(url);
    }
    if (params.newImageHashes && params.newImageHashes.length > 0) {
      inc.imageHashes = [...(inc.imageHashes || []), ...params.newImageHashes];
    }
    inc.priority = params.newPriority;
    inc.updatedAt = new Date().toISOString();
    persistLocalDb();
    return inc;
  },

  async updateIncident(
    id: string,
    patch: Partial<Omit<IncidentRecord, 'id' | 'createdAt'>>
  ): Promise<IncidentRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const updated = await IncidentModel.findByIdAndUpdate(
        id,
        { $set: { ...patch, updatedAt: new Date() } },
        { new: true }
      );
      return updated ? serializeDoc<IncidentRecord>(updated) : null;
    }

    const db = loadLocalDb();
    const idx = db.incidents.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    db.incidents[idx] = {
      ...db.incidents[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistLocalDb();
    return db.incidents[idx];
  },

  // ---------------- REPORTS ----------------
  async createReport(
    input: Omit<ReportRecord, 'id' | 'createdAt'> & { createdAt?: string }
  ): Promise<ReportRecord> {
    if (isUsingMongo()) {
      const created = await ReportModel.create(input);
      return serializeDoc<ReportRecord>(created);
    }
    const db = loadLocalDb();
    const record: ReportRecord = {
      ...input,
      id: newId(),
      createdAt: input.createdAt || new Date().toISOString(),
    };
    db.reports.push(record);
    persistLocalDb();
    return record;
  },

  async listReportsByUser(userId: string): Promise<ReportRecord[]> {
    if (isUsingMongo()) {
      const docs = await ReportModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<ReportRecord>(d));
    }
    return loadLocalDb()
      .reports.filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listReportsByIncident(incidentId: string): Promise<ReportRecord[]> {
    if (isUsingMongo()) {
      const docs = await ReportModel.find({ incidentId }).sort({ createdAt: 1 });
      return docs.map((d) => serializeDoc<ReportRecord>(d));
    }
    return loadLocalDb()
      .reports.filter((r) => r.incidentId === incidentId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  },

  async countReports(): Promise<number> {
    if (isUsingMongo()) return ReportModel.countDocuments();
    return loadLocalDb().reports.length;
  },

  // ---------------- STATUS HISTORY ----------------
  async createStatusHistory(
    input: Omit<StatusHistoryRecord, 'id' | 'timestamp'> & { timestamp?: string }
  ): Promise<StatusHistoryRecord> {
    if (isUsingMongo()) {
      const created = await StatusHistoryModel.create({
        ...input,
        timestamp: input.timestamp ? new Date(input.timestamp) : new Date(),
      });
      return serializeDoc<StatusHistoryRecord>(created);
    }
    const db = loadLocalDb();
    const record: StatusHistoryRecord = {
      ...input,
      id: newId(),
      timestamp: input.timestamp || new Date().toISOString(),
    };
    db.statusHistory.push(record);
    persistLocalDb();
    return record;
  },

  async listStatusHistoryByIncident(incidentId: string): Promise<StatusHistoryRecord[]> {
    if (isUsingMongo()) {
      const docs = await StatusHistoryModel.find({ incidentId }).sort({ timestamp: 1 });
      return docs.map((d) => serializeDoc<StatusHistoryRecord>(d));
    }
    return loadLocalDb()
      .statusHistory.filter((s) => s.incidentId === incidentId)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  },

  // ---------------- VOLUNTEERS ----------------
  async findVolunteerByUserAndIncident(
    userId: string,
    incidentId: string
  ): Promise<VolunteerRecord | null> {
    if (isUsingMongo()) {
      const doc = await VolunteerModel.findOne({ userId, incidentId });
      return doc ? serializeDoc<VolunteerRecord>(doc) : null;
    }
    return (
      loadLocalDb().volunteers.find((v) => v.userId === userId && v.incidentId === incidentId) ||
      null
    );
  },

  async createVolunteer(
    input: Omit<VolunteerRecord, 'id' | 'createdAt'>
  ): Promise<VolunteerRecord> {
    if (isUsingMongo()) {
      const created = await VolunteerModel.create(input);
      return serializeDoc<VolunteerRecord>(created);
    }
    const db = loadLocalDb();
    const record: VolunteerRecord = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    db.volunteers.push(record);
    persistLocalDb();
    return record;
  },

  async listVolunteersByIncident(incidentId: string): Promise<VolunteerRecord[]> {
    if (isUsingMongo()) {
      const docs = await VolunteerModel.find({ incidentId }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<VolunteerRecord>(d));
    }
    return loadLocalDb()
      .volunteers.filter((v) => v.incidentId === incidentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listVolunteersByUser(userId: string): Promise<VolunteerRecord[]> {
    if (isUsingMongo()) {
      const docs = await VolunteerModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<VolunteerRecord>(d));
    }
    return loadLocalDb()
      .volunteers.filter((v) => v.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listAllVolunteers(): Promise<VolunteerRecord[]> {
    if (isUsingMongo()) {
      const docs = await VolunteerModel.find().sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<VolunteerRecord>(d));
    }
    return [...loadLocalDb().volunteers].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async updateVolunteer(
    id: string,
    patch: Partial<Pick<VolunteerRecord, 'status' | 'adminRemarks'>>
  ): Promise<VolunteerRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const updated = await VolunteerModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return updated ? serializeDoc<VolunteerRecord>(updated) : null;
    }
    const db = loadLocalDb();
    const idx = db.volunteers.findIndex((v) => v.id === id);
    if (idx === -1) return null;
    db.volunteers[idx] = { ...db.volunteers[idx], ...patch };
    persistLocalDb();
    return db.volunteers[idx];
  },

  async countVolunteers(): Promise<number> {
    if (isUsingMongo()) return VolunteerModel.countDocuments();
    return loadLocalDb().volunteers.length;
  },

  // ---------------- RELIEF REQUESTS ----------------
  async createReliefRequest(
    input: Omit<ReliefRequestRecord, 'id' | 'createdAt'>
  ): Promise<ReliefRequestRecord> {
    if (isUsingMongo()) {
      const created = await ReliefRequestModel.create(input);
      return serializeDoc<ReliefRequestRecord>(created);
    }
    const db = loadLocalDb();
    const record: ReliefRequestRecord = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    db.reliefRequests.push(record);
    persistLocalDb();
    return record;
  },

  async listReliefRequestsByIncident(incidentId: string): Promise<ReliefRequestRecord[]> {
    if (isUsingMongo()) {
      const docs = await ReliefRequestModel.find({ incidentId }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<ReliefRequestRecord>(d));
    }
    return loadLocalDb()
      .reliefRequests.filter((r) => r.incidentId === incidentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listReliefRequestsByUser(userId: string): Promise<ReliefRequestRecord[]> {
    if (isUsingMongo()) {
      const docs = await ReliefRequestModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<ReliefRequestRecord>(d));
    }
    return loadLocalDb()
      .reliefRequests.filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async listAllReliefRequests(): Promise<ReliefRequestRecord[]> {
    if (isUsingMongo()) {
      const docs = await ReliefRequestModel.find().sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<ReliefRequestRecord>(d));
    }
    return [...loadLocalDb().reliefRequests].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  async updateReliefRequest(
    id: string,
    patch: Partial<Pick<ReliefRequestRecord, 'status' | 'adminRemarks'>>
  ): Promise<ReliefRequestRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const updated = await ReliefRequestModel.findByIdAndUpdate(
        id,
        { $set: patch },
        { new: true }
      );
      return updated ? serializeDoc<ReliefRequestRecord>(updated) : null;
    }
    const db = loadLocalDb();
    const idx = db.reliefRequests.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    db.reliefRequests[idx] = { ...db.reliefRequests[idx], ...patch };
    persistLocalDb();
    return db.reliefRequests[idx];
  },

  async countReliefRequests(): Promise<number> {
    if (isUsingMongo()) return ReliefRequestModel.countDocuments();
    return loadLocalDb().reliefRequests.length;
  },

  // ---------------- NOTIFICATIONS ----------------
  async createNotification(
    input: Omit<NotificationRecord, 'id' | 'createdAt' | 'isRead'>
  ): Promise<NotificationRecord> {
    if (isUsingMongo()) {
      const created = await NotificationModel.create({ ...input, isRead: false });
      return serializeDoc<NotificationRecord>(created);
    }
    const db = loadLocalDb();
    const record: NotificationRecord = {
      ...input,
      id: newId(),
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    db.notifications.push(record);
    persistLocalDb();
    return record;
  },

  async createNotificationsBulk(
    inputs: Array<Omit<NotificationRecord, 'id' | 'createdAt' | 'isRead'>>
  ): Promise<number> {
    if (inputs.length === 0) return 0;
    if (isUsingMongo()) {
      const res = await NotificationModel.insertMany(
        inputs.map((i) => ({ ...i, isRead: false }))
      );
      return res.length;
    }
    const db = loadLocalDb();
    const now = new Date().toISOString();
    for (const item of inputs) {
      db.notifications.push({
        ...item,
        id: newId(),
        isRead: false,
        createdAt: now,
      });
    }
    persistLocalDb();
    return inputs.length;
  },

  async listNotificationsByUser(userId: string): Promise<NotificationRecord[]> {
    if (isUsingMongo()) {
      const docs = await NotificationModel.find({ userId })
        .sort({ createdAt: -1 })
        .limit(80);
      return docs.map((d) => serializeDoc<NotificationRecord>(d));
    }
    return loadLocalDb()
      .notifications.filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 80);
  },

  async listRecentEmergencyAlerts(): Promise<NotificationRecord[]> {
    if (isUsingMongo()) {
      const docs = await NotificationModel.find({ type: 'EMERGENCY_ALERT' })
        .sort({ createdAt: -1 })
        .limit(20);
      const seen = new Set<string>();
      return docs
        .map((d) => serializeDoc<NotificationRecord>(d))
        .filter((n) => {
          const key = `${n.title}|${n.message}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 5);
    }
    const seen = new Set<string>();
    return loadLocalDb()
      .notifications.filter((n) => n.type === 'EMERGENCY_ALERT')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((n) => {
        const key = `${n.title}|${n.message}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 5);
  },

  async markNotificationRead(id: string, userId: string): Promise<NotificationRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const updated = await NotificationModel.findOneAndUpdate(
        { _id: id, userId },
        { $set: { isRead: true } },
        { new: true }
      );
      return updated ? serializeDoc<NotificationRecord>(updated) : null;
    }
    const db = loadLocalDb();
    const item = db.notifications.find((n) => n.id === id && n.userId === userId);
    if (!item) return null;
    item.isRead = true;
    persistLocalDb();
    return item;
  },

  async markAllNotificationsRead(userId: string): Promise<void> {
    if (isUsingMongo()) {
      await NotificationModel.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
      return;
    }
    const db = loadLocalDb();
    for (const n of db.notifications) {
      if (n.userId === userId) n.isRead = true;
    }
    persistLocalDb();
  },

  // ---------------- INCIDENT UPDATES ----------------
  async createIncidentUpdate(
    input: Omit<IncidentUpdateRecord, 'id' | 'createdAt'> & { createdAt?: string }
  ): Promise<IncidentUpdateRecord> {
    if (isUsingMongo()) {
      const created = await IncidentUpdateModel.create(input);
      return serializeDoc<IncidentUpdateRecord>(created);
    }
    const db = loadLocalDb();
    const record: IncidentUpdateRecord = {
      ...input,
      id: newId(),
      createdAt: input.createdAt || new Date().toISOString(),
    };
    db.incidentUpdates.push(record);
    persistLocalDb();
    return record;
  },

  async listIncidentUpdatesByIncident(incidentId: string): Promise<IncidentUpdateRecord[]> {
    if (isUsingMongo()) {
      const docs = await IncidentUpdateModel.find({ incidentId }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<IncidentUpdateRecord>(d));
    }
    return loadLocalDb()
      .incidentUpdates.filter((u) => u.incidentId === incidentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // ---------------- RESOLUTION EVIDENCE ----------------
  async createResolutionEvidence(
    input: Omit<ResolutionEvidenceRecord, 'id' | 'createdAt'> & { createdAt?: string }
  ): Promise<ResolutionEvidenceRecord> {
    if (isUsingMongo()) {
      const created = await ResolutionEvidenceModel.create(input);
      return serializeDoc<ResolutionEvidenceRecord>(created);
    }
    const db = loadLocalDb();
    const record: ResolutionEvidenceRecord = {
      ...input,
      id: newId(),
      createdAt: input.createdAt || new Date().toISOString(),
    };
    db.resolutionEvidence.push(record);
    persistLocalDb();
    return record;
  },

  async listResolutionEvidenceByIncident(incidentId: string): Promise<ResolutionEvidenceRecord[]> {
    if (isUsingMongo()) {
      const docs = await ResolutionEvidenceModel.find({ incidentId }).sort({ createdAt: -1 });
      return docs.map((d) => serializeDoc<ResolutionEvidenceRecord>(d));
    }
    return loadLocalDb()
      .resolutionEvidence.filter((r) => r.incidentId === incidentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  // ---------------- EMERGENCY BROADCASTS ----------------
  async createEmergencyBroadcast(
    input: Omit<EmergencyBroadcastRecord, 'id' | 'createdAt'>
  ): Promise<EmergencyBroadcastRecord> {
    if (isUsingMongo()) {
      const created = await EmergencyBroadcastModel.create(input);
      return serializeDoc<EmergencyBroadcastRecord>(created);
    }
    const db = loadLocalDb();
    const record: EmergencyBroadcastRecord = {
      ...input,
      id: newId(),
      createdAt: new Date().toISOString(),
    };
    db.emergencyBroadcasts.push(record);
    persistLocalDb();
    return record;
  },

  async listEmergencyBroadcasts(): Promise<EmergencyBroadcastRecord[]> {
    if (isUsingMongo()) {
      const docs = await EmergencyBroadcastModel.find().sort({ createdAt: -1 }).limit(50);
      return docs.map((d) => serializeDoc<EmergencyBroadcastRecord>(d));
    }
    return [...loadLocalDb().emergencyBroadcasts]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 50);
  },

  // ---------------- AUTHORITY OFFICES ----------------
  async createOffice(
    input: Omit<AuthorityOfficeRecord, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<AuthorityOfficeRecord> {
    if (isUsingMongo()) {
      const created = await AuthorityOfficeModel.create(input);
      return serializeDoc<AuthorityOfficeRecord>(created);
    }
    const db = loadLocalDb();
    const now = new Date().toISOString();
    const record: AuthorityOfficeRecord = {
      ...input,
      id: newId(),
      createdAt: now,
      updatedAt: now,
    };
    db.offices.push(record);
    persistLocalDb();
    return record;
  },

  async listOffices(opts?: { activeOnly?: boolean }): Promise<AuthorityOfficeRecord[]> {
    if (isUsingMongo()) {
      const query = opts?.activeOnly ? { isActive: true } : {};
      const docs = await AuthorityOfficeModel.find(query).sort({ createdAt: 1 });
      return docs.map((d) => serializeDoc<AuthorityOfficeRecord>(d));
    }
    const list = loadLocalDb().offices;
    return (opts?.activeOnly ? list.filter((o) => o.isActive) : [...list]).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  },

  async findOfficeById(id: string): Promise<AuthorityOfficeRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const found = await AuthorityOfficeModel.findById(id);
      return found ? serializeDoc<AuthorityOfficeRecord>(found) : null;
    }
    return loadLocalDb().offices.find((o) => o.id === id) || null;
  },

  async updateOffice(
    id: string,
    patch: Partial<Omit<AuthorityOfficeRecord, 'id' | 'createdAt'>>
  ): Promise<AuthorityOfficeRecord | null> {
    if (isUsingMongo()) {
      if (!isValidObjectId(id)) return null;
      const updated = await AuthorityOfficeModel.findByIdAndUpdate(
        id,
        { $set: { ...patch, updatedAt: new Date() } },
        { new: true }
      );
      return updated ? serializeDoc<AuthorityOfficeRecord>(updated) : null;
    }
    const db = loadLocalDb();
    const idx = db.offices.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    db.offices[idx] = {
      ...db.offices[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    persistLocalDb();
    return db.offices[idx];
  },

  // ---------------- IMAGE FINGERPRINTS ----------------
  async createImageFingerprints(
    inputs: Array<Omit<ImageFingerprintRecord, 'id' | 'createdAt'>>
  ): Promise<ImageFingerprintRecord[]> {
    if (inputs.length === 0) return [];
    if (isUsingMongo()) {
      const created = await ImageFingerprintModel.insertMany(inputs);
      return created.map((d) => serializeDoc<ImageFingerprintRecord>(d));
    }
    const db = loadLocalDb();
    const now = new Date().toISOString();
    const records: ImageFingerprintRecord[] = inputs.map((item) => ({
      ...item,
      id: newId(),
      createdAt: now,
    }));
    db.imageFingerprints.push(...records);
    persistLocalDb();
    return records;
  },

  async listImageFingerprints(): Promise<ImageFingerprintRecord[]> {
    if (isUsingMongo()) {
      const docs = await ImageFingerprintModel.find().sort({ createdAt: -1 }).limit(1000);
      return docs.map((d) => serializeDoc<ImageFingerprintRecord>(d));
    }
    return [...loadLocalDb().imageFingerprints].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },
};
