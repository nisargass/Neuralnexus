import { Router } from 'express';
import {
  assignIncident,
  listAllReliefRequests,
  listAllVolunteers,
  listEmergencyBroadcasts,
  sendEmergencyAlert,
  updateIncidentSeverity,
  updateIncidentStatus,
  updateReliefRequestStatus,
  updateVolunteerStatus,
  uploadResolutionEvidence,
} from '../controllers/adminController.ts';
import {
  createAuthorityOffice,
  listAuthorityOffices,
  updateAuthorityOffice,
} from '../controllers/officeController.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { uploadImagesMiddleware } from '../middleware/upload.ts';

const router = Router();

// Strictly protect all admin routes behind JWT authentication + Authority role
router.use(requireAuth, requireRole('admin'));

router.patch('/incidents/:id/status', updateIncidentStatus);
router.patch('/incidents/:id/severity', updateIncidentSeverity);
router.patch('/incidents/:id/assign', assignIncident);
router.post(
  '/incidents/:id/resolution',
  uploadImagesMiddleware.array('images', 5),
  uploadResolutionEvidence
);

router.get('/volunteers', listAllVolunteers);
router.patch('/volunteers/:id', updateVolunteerStatus);

router.get('/relief-requests', listAllReliefRequests);
router.patch('/relief-requests/:id', updateReliefRequestStatus);

router.get('/emergency-alerts', listEmergencyBroadcasts);
router.post('/emergency-alert', sendEmergencyAlert);

router.get('/offices', listAuthorityOffices);
router.post('/offices', createAuthorityOffice);
router.patch('/offices/:id', updateAuthorityOffice);

export default router;
