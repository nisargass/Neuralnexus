import { Router } from 'express';
import { analyzeReport, getMyReports, submitReport } from '../controllers/reportController.ts';
import { requireAuth, requireRole } from '../middleware/auth.ts';
import { uploadImagesMiddleware } from '../middleware/upload.ts';

const router = Router();

router.use(requireAuth, requireRole('citizen'));

router.post('/analyze', uploadImagesMiddleware.array('images', 5), analyzeReport);
router.post('/', uploadImagesMiddleware.array('images', 5), submitReport);
router.get('/my', getMyReports);

export default router;
