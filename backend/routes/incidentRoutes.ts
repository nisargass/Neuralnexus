import { Router } from 'express';
import {
  getIncidentDetail,
  getIncidentReports,
  getMyReliefRequests,
  getMyVolunteers,
  listIncidents,
  postIncidentUpdate,
  requestReliefForIncident,
  volunteerForIncident,
} from '../controllers/incidentController.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { uploadImagesMiddleware } from '../middleware/upload.ts';

const router = Router();

// All incident routes require authenticated session (private login gate)
router.use(requireAuth);

router.get('/my/volunteers', requireRole('citizen'), getMyVolunteers);
router.get('/my/relief', requireRole('citizen'), getMyReliefRequests);

router.get('/', listIncidents);
router.get('/:id', getIncidentDetail);
router.get('/:id/reports', getIncidentReports);
router.post('/:id/updates', uploadImagesMiddleware.array('images', 5), postIncidentUpdate);
router.post('/:id/volunteer', requireRole('citizen'), volunteerForIncident);
router.post('/:id/relief', requireRole('citizen'), requestReliefForIncident);

export default router;
