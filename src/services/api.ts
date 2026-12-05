import {
  AuthorityOffice,
  ClassificationPreview,
  DashboardStatsResponse,
  DuplicatePreview,
  EmergencyBroadcastItem,
  HotspotItem,
  Incident,
  IncidentStatus,
  IncidentUpdateItem,
  NotificationItem,
  ReliefRequestItem,
  ReliefStatus,
  ReportItem,
  ResolutionEvidenceItem,
  SeverityLevel,
  StatusHistoryItem,
  User,
  VolunteerItem,
  VolunteerStatus,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

// Keep auth JWT strictly in JS memory (never localStorage/sessionStorage)
let authTokenMemory: string | null = null;

export function setAuthToken(token: string | null): void {
  authTokenMemory = token;
}

export function getAuthToken(): string | null {
  return authTokenMemory;
}

export function resolveMediaUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/uploads/') && API_BASE) {
    return `${API_BASE}${url}`;
  }
  return url;
}

export class ApiError extends Error {
  status: number;
  data?: Record<string, unknown>;
  constructor(message: string, status: number, data?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export interface SubmitReportResponse {
  mode: 'created' | 'attached';
  trackingId: string;
  incident: Incident;
  assignedOffice?: {
    id: string;
    name: string;
    locality: string;
    distanceKm: number | null;
  } | null;
  report: ReportItem;
  classification: ClassificationPreview;
  duplicateReviewFlagged?: boolean;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authTokenMemory) {
    headers.set('Authorization', `Bearer ${authTokenMemory}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    parsed = { error: text || `Request failed (${response.status})` };
  }

  if (!response.ok) {
    const msg =
      typeof parsed.error === 'string'
        ? parsed.error
        : typeof parsed.warningMessage === 'string'
        ? parsed.warningMessage
        : `Request failed with status ${response.status}`;
    throw new ApiError(msg, response.status, parsed);
  }

  return parsed as T;
}

function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE}${path}`);
    if (authTokenMemory) {
      xhr.setRequestHeader('Authorization', `Bearer ${authTokenMemory}`);
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      const text = xhr.responseText || '';
      let parsed: Record<string, unknown> = {};
      try {
        parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        parsed = { error: text || `Request failed (${xhr.status})` };
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        if (onProgress) onProgress(100);
        resolve(parsed as T);
      } else {
        const msg =
          typeof parsed.error === 'string'
            ? parsed.error
            : typeof parsed.warningMessage === 'string'
            ? parsed.warningMessage
            : `Request failed with status ${xhr.status}`;
        reject(new ApiError(msg, xhr.status, parsed));
      }
    };

    xhr.onerror = () => {
      reject(new ApiError('Network error while uploading report. Please try again.', 0));
    };

    xhr.send(formData);
  });
}

export const api = {
  // Auth
  getSetupStatus: () =>
    request<{ hasAdmin: boolean; passcodeConfigured: boolean; demoLoginEnabled: boolean }>(
      '/api/auth/setup-status'
    ),

  register: (body: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    locality?: string;
    role?: 'citizen' | 'admin';
    adminPasscode?: string;
  }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string; expectedRole?: 'citizen' | 'admin' }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  demoLogin: (role: 'citizen' | 'admin') =>
    request<{ token: string; user: User; demo: boolean }>('/api/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  getMe: () => request<{ user: User }>('/api/auth/me'),

  updateProfile: (body: { name?: string; phone?: string; locality?: string }) =>
    request<{ user: User }>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  // Dashboard
  getDashboardStats: () => request<DashboardStatsResponse>('/api/dashboard/stats'),
  getHotspots: () => request<{ hotspots: HotspotItem[] }>('/api/dashboard/hotspots'),

  // Incidents (Public & Citizen & Authority)
  listIncidents: (params?: {
    category?: string;
    severity?: string;
    status?: string;
    locality?: string;
    officeId?: string;
    sortBy?: 'newest' | 'priority';
    search?: string;
    needsDuplicateReview?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.severity && params.severity !== 'ALL') qs.set('severity', params.severity);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.locality && params.locality !== 'ALL') qs.set('locality', params.locality);
    if (params?.officeId && params.officeId !== 'ALL') qs.set('officeId', params.officeId);
    if (params?.sortBy) qs.set('sortBy', params.sortBy);
    if (params?.search) qs.set('search', params.search);
    if (params?.needsDuplicateReview) qs.set('needsDuplicateReview', 'true');
    const query = qs.toString();
    return request<{ incidents: Incident[] }>(`/api/incidents${query ? `?${query}` : ''}`);
  },

  getIncidentDetail: (id: string) =>
    request<{
      incident: Incident;
      reports: ReportItem[];
      statusHistory: StatusHistoryItem[];
      updates: IncidentUpdateItem[];
      resolutionEvidence: ResolutionEvidenceItem[];
      volunteers: {
        totalCount: number;
        approvedCount: number;
        items: VolunteerItem[];
        currentUserRegistration: VolunteerItem | null;
      };
      relief:
        | ReliefRequestItem[]
        | { totalCount: number; myRequests: ReliefRequestItem[] };
    }>(`/api/incidents/${encodeURIComponent(id)}`),

  getIncidentReports: (id: string) =>
    request<{ reports: ReportItem[] }>(`/api/incidents/${encodeURIComponent(id)}/reports`),

  postIncidentUpdate: (id: string, formData: FormData) =>
    request<{ update: IncidentUpdateItem }>(`/api/incidents/${encodeURIComponent(id)}/updates`, {
      method: 'POST',
      body: formData,
    }),

  volunteerForIncident: (
    id: string,
    body: {
      name: string;
      contactDetails: string;
      skills: string;
      availability: string;
      message: string;
    }
  ) =>
    request<{ volunteer: VolunteerItem }>(`/api/incidents/${encodeURIComponent(id)}/volunteer`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  requestRelief: (id: string, body: { description: string; contactDetails: string }) =>
    request<{ reliefRequest: ReliefRequestItem }>(
      `/api/incidents/${encodeURIComponent(id)}/relief`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  getMyVolunteers: () => request<{ volunteers: VolunteerItem[] }>('/api/incidents/my/volunteers'),

  getMyReliefRequests: () =>
    request<{ reliefRequests: ReliefRequestItem[] }>('/api/incidents/my/relief'),

  // Reports
  analyzeReport: (formData: FormData) =>
    request<{
      classification: ClassificationPreview;
      duplicate: DuplicatePreview | null;
    }>('/api/reports/analyze', {
      method: 'POST',
      body: formData,
    }),

  submitReport: (formData: FormData) =>
    request<SubmitReportResponse>('/api/reports', {
      method: 'POST',
      body: formData,
    }),

  submitReportWithProgress: (formData: FormData, onProgress?: (percent: number) => void) =>
    uploadWithProgress<SubmitReportResponse>('/api/reports', formData, onProgress),

  getMyReports: () => request<{ reports: ReportItem[] }>('/api/reports/my'),

  // Notifications
  getNotifications: () =>
    request<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    request<{ notification: NotificationItem }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'PATCH' }
    ),

  markAllNotificationsRead: () =>
    request<{ ok: boolean }>('/api/notifications/read-all', { method: 'PATCH' }),

  getEmergencyBroadcasts: () =>
    request<{ broadcasts: EmergencyBroadcastItem[] }>('/api/notifications/emergency-broadcasts'),

  // Admin — Incidents
  adminUpdateStatus: (
    id: string,
    body: {
      status: IncidentStatus;
      remarks: string;
      adminOverride?: boolean;
      overrideReason?: string;
    }
  ) =>
    request<{ incident: Incident; statusHistoryEntry: StatusHistoryItem }>(
      `/api/admin/incidents/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  adminUpdateSeverity: (id: string, body: { severity: SeverityLevel; reason: string }) =>
    request<{ incident: Incident }>(
      `/api/admin/incidents/${encodeURIComponent(id)}/severity`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  adminAssignIncident: (id: string, body: { assignedTo: string; remarks?: string }) =>
    request<{ incident: Incident }>(
      `/api/admin/incidents/${encodeURIComponent(id)}/assign`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  adminUploadResolution: (id: string, formData: FormData) =>
    request<{ evidence: ResolutionEvidenceItem; incident: Incident }>(
      `/api/admin/incidents/${encodeURIComponent(id)}/resolution`,
      {
        method: 'POST',
        body: formData,
      }
    ),

  // Admin — Authority Offices
  adminListOffices: () => request<{ offices: AuthorityOffice[] }>('/api/admin/offices'),

  adminCreateOffice: (body: {
    name: string;
    code?: string;
    address: string;
    locality: string;
    latitude: number;
    longitude: number;
    contactPhone?: string;
    contactEmail?: string;
    officerInCharge?: string;
    isActive?: boolean;
    recalculateOpenIncidents?: boolean;
  }) =>
    request<{ office: AuthorityOffice; reassignedIncidents: number }>('/api/admin/offices', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminUpdateOffice: (
    id: string,
    body: {
      name?: string;
      code?: string;
      address?: string;
      locality?: string;
      latitude?: number;
      longitude?: number;
      contactPhone?: string;
      contactEmail?: string;
      officerInCharge?: string;
      isActive?: boolean;
    }
  ) =>
    request<{ office: AuthorityOffice; reassignedIncidents: number }>(
      `/api/admin/offices/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  // Admin — Volunteers, Relief, Emergency Broadcasts
  adminListVolunteers: () => request<{ volunteers: VolunteerItem[] }>('/api/admin/volunteers'),

  adminUpdateVolunteer: (
    id: string,
    body: { status: VolunteerStatus; adminRemarks?: string }
  ) =>
    request<{ volunteer: VolunteerItem }>(`/api/admin/volunteers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  adminListReliefRequests: () =>
    request<{ reliefRequests: ReliefRequestItem[] }>('/api/admin/relief-requests'),

  adminUpdateReliefRequest: (
    id: string,
    body: { status: ReliefStatus; adminRemarks?: string }
  ) =>
    request<{ reliefRequest: ReliefRequestItem }>(
      `/api/admin/relief-requests/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  adminListEmergencyBroadcasts: () =>
    request<{ broadcasts: EmergencyBroadcastItem[] }>('/api/admin/emergency-alerts'),

  adminSendEmergencyAlert: (body: {
    title: string;
    message: string;
    severity: SeverityLevel;
    locality: string;
    confirmed: boolean;
  }) =>
    request<{
      alert: EmergencyBroadcastItem & {
        timestamp: string;
        notifiedUsersCount: number;
      };
    }>('/api/admin/emergency-alert', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};
