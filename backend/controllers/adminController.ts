import { Response } from 'express';
import {
  INCIDENT_STATUSES,
  IncidentStatus,
  RELIEF_STATUSES,
  ReliefStatus,
  SEVERITY_LEVELS,
  SeverityLevel,
  STATUS_PROGRESS_MAP,
  VOLUNTEER_STATUSES,
  VolunteerStatus,
} from '../constants.ts';
import { AuthenticatedRequest } from '../middleware/auth.ts';
import { computePriorityViaAiService } from '../services/aiClient.ts';
import { uploadImageBuffer } from '../services/cloudinary.ts';
import { store } from '../services/store.ts';

async function getIncidentStakeholderUserIds(incidentId: string): Promise<string[]> {
  const [reports, volunteers] = await Promise.all([
    store.listReportsByIncident(incidentId),
    store.listVolunteersByIncident(incidentId),
  ]);
  return Array.from(
    new Set([...reports.map((r) => r.userId), ...volunteers.map((v) => v.userId)])
  );
}

export async function updateIncidentStatus(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const newStatus = String(req.body?.status || '') as IncidentStatus;
    const remarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';
    const adminOverride = Boolean(req.body?.adminOverride);
    const overrideReason =
      typeof req.body?.overrideReason === 'string' ? req.body.overrideReason.trim() : '';

    if (!INCIDENT_STATUSES.includes(newStatus)) {
      res.status(400).json({ error: 'Invalid incident status supplied.' });
      return;
    }

    // Strictly enforce resolution photo evidence before RESOLVED unless explicit recorded override
    if (newStatus === 'RESOLVED') {
      const existingEvidence = await store.listResolutionEvidenceByIncident(incident.id);
      const hasPhoto = existingEvidence.some((e) => e.imageUrls.length > 0);
      if (!hasPhoto) {
        if (!adminOverride || overrideReason.length < 10) {
          res.status(400).json({
            error:
              'At least one resolution photograph is required before marking an incident RESOLVED. Upload resolution evidence first, or provide an explicit admin override reason (min 10 chars).',
            requiresResolutionPhoto: true,
          });
          return;
        }
      }
    }

    const oldStatus = incident.status;
    const finalRemarks =
      newStatus === 'RESOLVED' && adminOverride && overrideReason
        ? `${remarks ? remarks + ' | ' : ''}[Admin Override Without Photo]: ${overrideReason}`
        : remarks || `Status updated from ${oldStatus} to ${newStatus}.`;

    const updated = await store.updateIncident(incident.id, {
      status: newStatus,
      progress: STATUS_PROGRESS_MAP[newStatus],
      latestAuthorityRemarks: finalRemarks,
      needsDuplicateReview: newStatus === 'VERIFIED' || newStatus === 'REJECTED' ? false : incident.needsDuplicateReview,
    });

    const historyEntry = await store.createStatusHistory({
      incidentId: incident.id,
      oldStatus,
      newStatus,
      updatedBy: req.user!.id,
      updatedByName: req.user!.name,
      remarks: finalRemarks,
    });

    const stakeholders = await getIncidentStakeholderUserIds(incident.id);
    const notifType =
      oldStatus === 'REPORTED' && newStatus === 'VERIFIED'
        ? 'INCIDENT_ACKNOWLEDGED'
        : 'STATUS_CHANGED';

    await store.createNotificationsBulk(
      stakeholders.map((userId) => ({
        userId,
        title: `${incident.trackingId} is now ${newStatus.replace('_', ' ')}`,
        message: `"${incident.title}" moved from ${oldStatus} to ${newStatus} (${STATUS_PROGRESS_MAP[newStatus]}%). Remarks: ${finalRemarks}`,
        incidentId: incident.id,
        type: notifType,
        severity: incident.severity,
        locality: incident.locality,
      }))
    );

    res.json({ incident: updated, statusHistoryEntry: historyEntry });
  } catch (err) {
    console.error('[Admin Update Status]', err);
    res.status(500).json({ error: 'Failed to update incident status.' });
  }
}

export async function updateIncidentSeverity(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const severity = String(req.body?.severity || '') as SeverityLevel;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

    if (!SEVERITY_LEVELS.includes(severity)) {
      res.status(400).json({ error: 'Invalid severity level.' });
      return;
    }
    if (reason.length < 5) {
      res.status(400).json({
        error: 'An explicit override reason (at least 5 characters) is required when changing severity.',
      });
      return;
    }

    const hoursOpen = Math.max(
      0,
      (Date.now() - new Date(incident.createdAt).getTime()) / (3600 * 1000)
    );
    const priorityResult = await computePriorityViaAiService({
      severity,
      reportCount: incident.reportCount,
      hoursUnresolved: incident.status === 'RESOLVED' ? 0 : hoursOpen,
      category: incident.category,
      description: incident.description,
      locality: incident.locality,
    });

    const oldSeverity = incident.severity;
    const updated = await store.updateIncident(incident.id, {
      severity,
      severityOverrideReason: reason,
      priority: priorityResult.priorityScore,
      latestAuthorityRemarks: `Severity changed from ${oldSeverity} to ${severity}: ${reason}`,
    });

    await store.createStatusHistory({
      incidentId: incident.id,
      oldStatus: incident.status,
      newStatus: incident.status,
      updatedBy: req.user!.id,
      updatedByName: req.user!.name,
      remarks: `Severity overridden from ${oldSeverity} to ${severity} (Priority ${priorityResult.priorityScore}). Reason: ${reason}`,
    });

    const stakeholders = await getIncidentStakeholderUserIds(incident.id);
    await store.createNotificationsBulk(
      stakeholders.map((userId) => ({
        userId,
        title: `Severity Updated to ${severity} — ${incident.trackingId}`,
        message: `Authorities updated "${incident.title}" severity from ${oldSeverity} to ${severity}. Reason: ${reason}`,
        incidentId: incident.id,
        type: 'SEVERITY_CHANGED',
        severity,
        locality: incident.locality,
      }))
    );

    res.json({ incident: updated, priorityBreakdown: priorityResult.breakdown });
  } catch (err) {
    console.error('[Admin Update Severity]', err);
    res.status(500).json({ error: 'Failed to update severity.' });
  }
}

export async function assignIncident(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const assignedTo = typeof req.body?.assignedTo === 'string' ? req.body.assignedTo.trim() : '';
    const remarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';
    if (!assignedTo) {
      res.status(400).json({ error: 'Assigned authority or response team name is required.' });
      return;
    }

    const updated = await store.updateIncident(incident.id, {
      assignedTo,
      latestAuthorityRemarks: remarks || `Assigned to ${assignedTo}.`,
    });

    await store.createStatusHistory({
      incidentId: incident.id,
      oldStatus: incident.status,
      newStatus: incident.status,
      updatedBy: req.user!.id,
      updatedByName: req.user!.name,
      remarks: `Assigned to ${assignedTo}.${remarks ? ' ' + remarks : ''}`,
    });

    const stakeholders = await getIncidentStakeholderUserIds(incident.id);
    await store.createNotificationsBulk(
      stakeholders.map((userId) => ({
        userId,
        title: `Response Team Assigned — ${incident.trackingId}`,
        message: `"${incident.title}" has been assigned to ${assignedTo}.`,
        incidentId: incident.id,
        type: 'AUTHORITY_UPDATE',
        severity: incident.severity,
        locality: incident.locality,
      }))
    );

    res.json({ incident: updated });
  } catch (err) {
    console.error('[Admin Assign]', err);
    res.status(500).json({ error: 'Failed to assign incident.' });
  }
}

export async function listAllVolunteers(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const volunteers = await store.listAllVolunteers();
    const enriched = await Promise.all(
      volunteers.map(async (v) => {
        const incident = await store.findIncidentById(v.incidentId);
        return {
          ...v,
          incident: incident
            ? {
                id: incident.id,
                trackingId: incident.trackingId,
                title: incident.title,
                locality: incident.locality,
                severity: incident.severity,
                status: incident.status,
              }
            : null,
        };
      })
    );
    res.json({ volunteers: enriched });
  } catch (err) {
    console.error('[Admin Volunteers List]', err);
    res.status(500).json({ error: 'Failed to fetch volunteer registrations.' });
  }
}

export async function updateVolunteerStatus(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const status = String(req.body?.status || '') as VolunteerStatus;
    const adminRemarks =
      typeof req.body?.adminRemarks === 'string' ? req.body.adminRemarks.trim() : '';

    if (!VOLUNTEER_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid volunteer status.' });
      return;
    }

    const updated = await store.updateVolunteer(id, { status, adminRemarks });
    if (!updated) {
      res.status(404).json({ error: 'Volunteer registration not found.' });
      return;
    }

    const incident = await store.findIncidentById(updated.incidentId);
    await store.createNotification({
      userId: updated.userId,
      title: `Volunteer Application ${status}`,
      message: `Your volunteer registration for ${incident?.trackingId || 'an incident'} ("${incident?.title || ''}") is now ${status}.${adminRemarks ? ' Note: ' + adminRemarks : ''}`,
      incidentId: updated.incidentId,
      type: 'VOLUNTEER_UPDATED',
      locality: incident?.locality || '',
    });

    res.json({ volunteer: updated });
  } catch (err) {
    console.error('[Admin Volunteer Update]', err);
    res.status(500).json({ error: 'Failed to update volunteer status.' });
  }
}

export async function listAllReliefRequests(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const reliefRequests = await store.listAllReliefRequests();
    const enriched = await Promise.all(
      reliefRequests.map(async (r) => {
        const incident = await store.findIncidentById(r.incidentId);
        return {
          ...r,
          incident: incident
            ? {
                id: incident.id,
                trackingId: incident.trackingId,
                title: incident.title,
                locality: incident.locality,
                severity: incident.severity,
                status: incident.status,
              }
            : null,
        };
      })
    );
    res.json({ reliefRequests: enriched });
  } catch (err) {
    console.error('[Admin Relief List]', err);
    res.status(500).json({ error: 'Failed to fetch relief requests.' });
  }
}

export async function updateReliefRequestStatus(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const status = String(req.body?.status || '') as ReliefStatus;
    const adminRemarks =
      typeof req.body?.adminRemarks === 'string' ? req.body.adminRemarks.trim() : '';

    if (!RELIEF_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid relief request status.' });
      return;
    }

    const updated = await store.updateReliefRequest(id, { status, adminRemarks });
    if (!updated) {
      res.status(404).json({ error: 'Relief request not found.' });
      return;
    }

    const incident = await store.findIncidentById(updated.incidentId);
    await store.createNotification({
      userId: updated.userId,
      title: `Relief Request ${status.replace('_', ' ')}`,
      message: `Your relief request for ${incident?.trackingId || 'an incident'} ("${incident?.title || ''}") has been updated to ${status}.${adminRemarks ? ' Remarks: ' + adminRemarks : ''}`,
      incidentId: updated.incidentId,
      type: 'RELIEF_UPDATED',
      severity: incident?.severity || '',
      locality: incident?.locality || '',
    });

    res.json({ reliefRequest: updated });
  } catch (err) {
    console.error('[Admin Relief Update]', err);
    res.status(500).json({ error: 'Failed to update relief request.' });
  }
}

export async function uploadResolutionEvidence(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    const remarks = typeof req.body?.remarks === 'string' ? req.body.remarks.trim() : '';
    const markResolved =
      req.body?.markResolved === 'true' || req.body?.markResolved === true;

    if (files.length === 0) {
      res.status(400).json({
        error: 'At least one resolution photograph is required to record resolution evidence.',
      });
      return;
    }

    const imageUrls: string[] = [];
    for (const file of files.slice(0, 5)) {
      const uploaded = await uploadImageBuffer(file.buffer, file.mimetype, 'ecotrack-resolutions');
      imageUrls.push(uploaded.url);
    }

    const evidence = await store.createResolutionEvidence({
      incidentId: incident.id,
      imageUrls,
      remarks: remarks || 'Resolution photograph uploaded by municipal authority.',
      uploadedBy: req.user!.id,
      uploadedByName: req.user!.name,
    });

    let updatedIncident = incident;
    if (markResolved) {
      const oldStatus = incident.status;
      const result = await store.updateIncident(incident.id, {
        status: 'RESOLVED',
        progress: STATUS_PROGRESS_MAP.RESOLVED,
        latestAuthorityRemarks:
          remarks || 'Incident resolved with verified photographic evidence.',
        needsDuplicateReview: false,
      });
      if (result) updatedIncident = result;

      await store.createStatusHistory({
        incidentId: incident.id,
        oldStatus,
        newStatus: 'RESOLVED',
        updatedBy: req.user!.id,
        updatedByName: req.user!.name,
        remarks:
          remarks ||
          `Resolved with ${imageUrls.length} verification photograph(s) uploaded.`,
      });

      const stakeholders = await getIncidentStakeholderUserIds(incident.id);
      await store.createNotificationsBulk(
        stakeholders.map((userId) => ({
          userId,
          title: `Resolved with Evidence — ${incident.trackingId}`,
          message: `"${incident.title}" has been marked RESOLVED. View the Before & After resolution photographs on the incident page.`,
          incidentId: incident.id,
          type: 'STATUS_CHANGED',
          severity: incident.severity,
          locality: incident.locality,
        }))
      );
    }

    res.status(201).json({ evidence, incident: updatedIncident });
  } catch (err) {
    console.error('[Admin Resolution Evidence]', err);
    res.status(500).json({ error: 'Failed to upload resolution evidence.' });
  }
}

export async function listEmergencyBroadcasts(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const broadcasts = await store.listEmergencyBroadcasts();
    res.json({ broadcasts });
  } catch (err) {
    console.error('[Admin Emergency Broadcasts List]', err);
    res.status(500).json({ error: 'Failed to load emergency broadcast history.' });
  }
}

export async function sendEmergencyAlert(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const severity = String(req.body?.severity || 'CRITICAL') as SeverityLevel;
    const locality =
      typeof req.body?.locality === 'string' && req.body.locality.trim()
        ? req.body.locality.trim()
        : 'City-Wide';
    const confirmed = Boolean(req.body?.confirmed);

    if (!confirmed) {
      res.status(400).json({
        error: 'Explicit confirmation is required before broadcasting a city-wide emergency alert.',
      });
      return;
    }
    if (title.length < 4 || message.length < 10) {
      res.status(400).json({
        error: 'Emergency alert title (min 4 chars) and message (min 10 chars) are required.',
      });
      return;
    }
    if (!SEVERITY_LEVELS.includes(severity)) {
      res.status(400).json({ error: 'Invalid emergency severity level.' });
      return;
    }

    const citizens = await store.listUsersByRole('citizen');
    const notifiedCount = await store.createNotificationsBulk(
      citizens.map((u) => ({
        userId: u.id,
        title: `[EMERGENCY ALERT — ${locality}] ${title}`,
        message,
        incidentId: null,
        type: 'EMERGENCY_ALERT',
        severity,
        locality,
      }))
    );

    const broadcast = await store.createEmergencyBroadcast({
      title,
      message,
      severity,
      locality,
      publishedBy: req.user!.id,
      publishedByName: req.user!.name,
      notifiedCount,
    });

    res.status(201).json({
      broadcast,
      alert: {
        id: broadcast.id,
        title: broadcast.title,
        message: broadcast.message,
        severity: broadcast.severity,
        locality: broadcast.locality,
        timestamp: broadcast.createdAt,
        notifiedUsersCount: notifiedCount,
      },
    });
  } catch (err) {
    console.error('[Admin Emergency Alert]', err);
    res.status(500).json({ error: 'Failed to publish emergency alert.' });
  }
}
