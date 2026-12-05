import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.ts';
import { uploadImageBuffer } from '../services/cloudinary.ts';
import { notifyAllAuthorities } from '../services/notifier.ts';
import { store } from '../services/store.ts';

export async function listIncidents(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const locality = typeof req.query.locality === 'string' ? req.query.locality : undefined;
    const officeId = typeof req.query.officeId === 'string' ? req.query.officeId : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const needsDuplicateReview =
      req.query.needsDuplicateReview === 'true' ? true : undefined;
    const sortBy =
      req.query.sortBy === 'priority'
        ? 'priority'
        : req.query.sortBy === 'newest'
        ? 'newest'
        : req.user?.role === 'admin'
        ? 'newest'
        : 'priority';

    const incidents = await store.listIncidents({
      category,
      severity,
      status,
      locality,
      officeId,
      search,
      needsDuplicateReview,
      sortBy,
    });

    res.json({ incidents });
  } catch (err) {
    console.error('[Incidents List]', err);
    res.status(500).json({ error: 'Failed to load environmental incidents.' });
  }
}

export async function getIncidentDetail(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const [reports, statusHistory, updates, resolutionEvidence, volunteers, reliefRequests] =
      await Promise.all([
        store.listReportsByIncident(incident.id),
        store.listStatusHistoryByIncident(incident.id),
        store.listIncidentUpdatesByIncident(incident.id),
        store.listResolutionEvidenceByIncident(incident.id),
        store.listVolunteersByIncident(incident.id),
        store.listReliefRequestsByIncident(incident.id),
      ]);

    const isAdmin = req.user?.role === 'admin';

    // Protect personal contact information: strip phone/email/contactDetails for non-admins
    const safeVolunteers = volunteers.map((v) => ({
      id: v.id,
      userId: v.userId,
      name: v.name,
      skills: v.skills,
      availability: v.availability,
      status: v.status,
      createdAt: v.createdAt,
      ...(isAdmin ? { contactDetails: v.contactDetails, message: v.message } : {}),
    }));

    const userVolunteerRecord = req.user
      ? volunteers.find((v) => v.userId === req.user!.id) || null
      : null;

    const safeReliefSummary = isAdmin
      ? reliefRequests
      : {
          totalCount: reliefRequests.length,
          myRequests: req.user
            ? reliefRequests.filter((r) => r.userId === req.user!.id)
            : [],
        };

    res.json({
      incident,
      reports,
      statusHistory,
      updates,
      resolutionEvidence,
      volunteers: {
        totalCount: volunteers.length,
        approvedCount: volunteers.filter((v) => v.status === 'APPROVED' || v.status === 'COMPLETED').length,
        items: safeVolunteers,
        currentUserRegistration: userVolunteerRecord,
      },
      relief: safeReliefSummary,
    });
  } catch (err) {
    console.error('[Incident Detail]', err);
    res.status(500).json({ error: 'Failed to fetch incident details.' });
  }
}

export async function getIncidentReports(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const reports = await store.listReportsByIncident(incident.id);
    const isAdmin = req.user?.role === 'admin';

    const enriched = await Promise.all(
      reports.map(async (r) => {
        const author = await store.findUserById(r.userId);
        return {
          ...r,
          reporterName: r.reporterName || author?.name || 'Citizen Reporter',
          ...(isAdmin && author
            ? { reporterEmail: author.email, reporterPhone: author.phone, reporterLocality: author.locality }
            : {}),
        };
      })
    );

    res.json({ reports: enriched });
  } catch (err) {
    console.error('[Incident Reports]', err);
    res.status(500).json({ error: 'Failed to load incident reports.' });
  }
}

export async function postIncidentUpdate(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Sign in to post an incident update.' });
      return;
    }
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];

    if (!message && files.length === 0) {
      res.status(400).json({
        error: 'Provide an update note or attach at least one condition photograph.',
      });
      return;
    }

    const imageUrls: string[] = [];
    for (const file of files.slice(0, 5)) {
      const uploaded = await uploadImageBuffer(file.buffer, file.mimetype, 'ecotrack-updates');
      imageUrls.push(uploaded.url);
    }

    const update = await store.createIncidentUpdate({
      incidentId: incident.id,
      message: message || 'Uploaded updated field photograph.',
      images: imageUrls,
      uploadedBy: req.user.id,
      uploadedByName: req.user.name,
      uploadedByRole: req.user.role,
    });

    // Notify involved reporters if an authority posted an update, or notify authorities if a citizen posted an update
    if (req.user.role === 'admin') {
      const reports = await store.listReportsByIncident(incident.id);
      const recipientIds = Array.from(new Set(reports.map((r) => r.userId))).filter(
        (uid) => uid !== req.user!.id
      );
      await store.createNotificationsBulk(
        recipientIds.map((userId) => ({
          userId,
          title: `Authority Update on ${incident.trackingId}`,
          message: update.message,
          incidentId: incident.id,
          type: 'AUTHORITY_UPDATE',
          severity: incident.severity,
          locality: incident.locality,
        }))
      );
    } else {
      await notifyAllAuthorities({
        title: `Citizen Update & Photos — ${incident.trackingId}`,
        message: `${req.user.name} posted a condition update (${imageUrls.length} photo(s)) on "${incident.title}": ${update.message}`,
        incidentId: incident.id,
        type: 'CITIZEN_INCIDENT_UPDATE',
        severity: incident.severity,
        locality: incident.locality,
      });
    }

    res.status(201).json({ update });
  } catch (err) {
    console.error('[Incident Update]', err);
    res.status(500).json({ error: 'Failed to post incident update.' });
  }
}

export async function volunteerForIncident(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Sign in to volunteer for this incident.' });
      return;
    }
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const existing = await store.findVolunteerByUserAndIncident(req.user.id, incident.id);
    if (existing) {
      res.status(409).json({
        error: 'You have already registered as a volunteer for this environmental incident.',
        volunteer: existing,
      });
      return;
    }

    const name =
      typeof req.body?.name === 'string' && req.body.name.trim()
        ? req.body.name.trim()
        : req.user.name;
    const contactDetails =
      typeof req.body?.contactDetails === 'string' && req.body.contactDetails.trim()
        ? req.body.contactDetails.trim()
        : req.user.phone || req.user.email;
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const skills = typeof req.body?.skills === 'string' ? req.body.skills.trim() : '';
    const availability =
      typeof req.body?.availability === 'string' ? req.body.availability.trim() : '';

    if (!contactDetails) {
      res.status(400).json({ error: 'Contact details (phone or email) are required.' });
      return;
    }
    if (!availability) {
      res.status(400).json({ error: 'Please provide your availability.' });
      return;
    }

    const volunteer = await store.createVolunteer({
      userId: req.user.id,
      incidentId: incident.id,
      name,
      contactDetails,
      message,
      skills,
      availability,
      status: 'PENDING',
    });

    await store.createNotification({
      userId: req.user.id,
      title: `Volunteer Registration Received — ${incident.trackingId}`,
      message: `Thank you for volunteering for "${incident.title}". Authorities will review and confirm your participation.`,
      incidentId: incident.id,
      type: 'VOLUNTEER_UPDATED',
      locality: incident.locality,
    });

    await notifyAllAuthorities({
      title: `New Volunteer Registration — ${incident.trackingId}`,
      message: `${name} registered to volunteer for "${incident.title}" in ${incident.locality} (Availability: ${availability}).`,
      incidentId: incident.id,
      type: 'NEW_VOLUNTEER',
      severity: incident.severity,
      locality: incident.locality,
    });

    res.status(201).json({ volunteer });
  } catch (err) {
    console.error('[Volunteer Register]', err);
    res.status(500).json({ error: 'Failed to submit volunteer registration.' });
  }
}

export async function requestReliefForIncident(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Sign in to submit a relief request.' });
      return;
    }
    const id = String(req.params.id || '');
    const incident = await store.findIncidentById(id);
    if (!incident) {
      res.status(404).json({ error: 'Incident not found.' });
      return;
    }

    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const contactDetails =
      typeof req.body?.contactDetails === 'string' && req.body.contactDetails.trim()
        ? req.body.contactDetails.trim()
        : req.user.phone || req.user.email;

    if (description.length < 10) {
      res.status(400).json({
        error: 'Please describe the relief or assistance needed (at least 10 characters).',
      });
      return;
    }
    if (!contactDetails) {
      res.status(400).json({ error: 'Contact information is required for relief coordination.' });
      return;
    }

    const reliefRequest = await store.createReliefRequest({
      userId: req.user.id,
      incidentId: incident.id,
      requesterName: req.user.name,
      description,
      contactDetails,
      status: 'PENDING',
    });

    await store.createNotification({
      userId: req.user.id,
      title: `Relief Request Logged — ${incident.trackingId}`,
      message: `Your relief request for "${incident.title}" has been queued for authority review.`,
      incidentId: incident.id,
      type: 'RELIEF_UPDATED',
      severity: incident.severity,
      locality: incident.locality,
    });

    await notifyAllAuthorities({
      title: `New Relief Request — ${incident.trackingId}`,
      message: `${req.user.name} requested relief assistance for "${incident.title}" in ${incident.locality}: ${description}`,
      incidentId: incident.id,
      type: 'NEW_RELIEF_REQUEST',
      severity: incident.severity,
      locality: incident.locality,
    });

    res.status(201).json({ reliefRequest });
  } catch (err) {
    console.error('[Relief Request]', err);
    res.status(500).json({ error: 'Failed to submit relief request.' });
  }
}

export async function getMyVolunteers(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const items = await store.listVolunteersByUser(req.user.id);
    const enriched = await Promise.all(
      items.map(async (v) => {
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
    console.error('[My Volunteers]', err);
    res.status(500).json({ error: 'Failed to load your volunteer activities.' });
  }
}

export async function getMyReliefRequests(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const items = await store.listReliefRequestsByUser(req.user.id);
    const enriched = await Promise.all(
      items.map(async (r) => {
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
    console.error('[My Relief Requests]', err);
    res.status(500).json({ error: 'Failed to load your relief requests.' });
  }
}
