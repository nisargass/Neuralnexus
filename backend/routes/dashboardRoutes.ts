import { Router } from 'express';
import {
  getEmergencyBroadcasts,
  getDashboardHotspots,
  getDashboardStats,
  getNotifications,
  markAllRead,
  markNotificationRead,
} from '../controllers/dashboardController.ts';
import { requireAuth } from '../middleware/auth.ts';

export const notificationRouter = Router();
notificationRouter.get('/', requireAuth, getNotifications);
notificationRouter.get('/emergency-broadcasts', requireAuth, getEmergencyBroadcasts);
notificationRouter.patch('/read-all', requireAuth, markAllRead);
notificationRouter.patch('/:id/read', requireAuth, markNotificationRead);

export const dashboardRouter = Router();
dashboardRouter.get('/stats', requireAuth, getDashboardStats);
dashboardRouter.get('/hotspots', requireAuth, getDashboardHotspots);
