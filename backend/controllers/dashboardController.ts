import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.ts';
import { store } from '../services/store.ts';

export async function getNotifications(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const notifications = await store.listNotificationsByUser(req.user.id);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error('[Notifications List]', err);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
}

export async function getEmergencyBroadcasts(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const broadcasts = await store.listEmergencyBroadcasts();
    res.json({ broadcasts });
  } catch (err) {
    console.error('[Emergency Broadcasts]', err);
    res.status(500).json({ error: 'Failed to load emergency broadcasts.' });
  }
}

export async function markNotificationRead(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const id = String(req.params.id || '');
    const updated = await store.markNotificationRead(id, req.user.id);
    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: updated });
  } catch (err) {
    console.error('[Notification Read]', err);
    res.status(500).json({ error: 'Failed to mark notification as read.' });
  }
}

export async function markAllRead(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    await store.markAllNotificationsRead(req.user.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('[Notifications Read All]', err);
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
}

export async function getDashboardStats(_req: Request, res: Response): Promise<void> {
  try {
    const [incidents, totalReports, volunteerCount, reliefRequestCount, broadcasts] =
      await Promise.all([
        store.listIncidents(),
        store.countReports(),
        store.countVolunteers(),
        store.countReliefRequests(),
        store.listEmergencyBroadcasts(),
      ]);

    const active = incidents.filter((i) =>
      ['REPORTED', 'VERIFIED', 'IN_PROGRESS'].includes(i.status)
    );
    const critical = active.filter((i) => i.severity === 'CRITICAL');
    const highPriority = active.filter((i) => i.severity === 'HIGH');
    const pendingVerification = incidents.filter((i) => i.status === 'REPORTED');
    const inProgress = incidents.filter((i) => i.status === 'IN_PROGRESS');
    const resolved = incidents.filter((i) => i.status === 'RESOLVED');
    const duplicateReviewQueue = incidents.filter((i) => i.needsDuplicateReview);

    const byCategoryMap = new Map<string, number>();
    const byLocalityMap = new Map<string, number>();
    for (const inc of incidents) {
      byCategoryMap.set(inc.category, (byCategoryMap.get(inc.category) || 0) + 1);
      byLocalityMap.set(inc.locality, (byLocalityMap.get(inc.locality) || 0) + 1);
    }

    const byCategory = Array.from(byCategoryMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    const byLocality = Array.from(byLocalityMap.entries())
      .map(([locality, count]) => ({ locality, count }))
      .sort((a, b) => b.count - a.count);

    res.json({
      stats: {
        totalIncidents: incidents.length,
        activeIncidents: active.length,
        criticalIncidents: critical.length,
        highPriorityIncidents: highPriority.length,
        pendingVerification: pendingVerification.length,
        inProgressIncidents: inProgress.length,
        resolvedIncidents: resolved.length,
        totalReports,
        volunteerRegistrations: volunteerCount,
        reliefRequests: reliefRequestCount,
        duplicateReviewQueue: duplicateReviewQueue.length,
      },
      byCategory,
      byLocality,
      recentEmergencyAlerts: broadcasts.slice(0, 5),
    });
  } catch (err) {
    console.error('[Dashboard Stats]', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics.' });
  }
}

export async function getDashboardHotspots(_req: Request, res: Response): Promise<void> {
  try {
    const incidents = await store.listIncidents();
    const hotspots = incidents.map((inc) => ({
      id: inc.id,
      trackingId: inc.trackingId,
      title: inc.title,
      category: inc.category,
      severity: inc.severity,
      status: inc.status,
      locality: inc.locality,
      priority: inc.priority,
      reportCount: inc.reportCount,
      progress: inc.progress,
      latitude: inc.location.coordinates[1],
      longitude: inc.location.coordinates[0],
      imageUrl: inc.imageUrls[0] || null,
      createdAt: inc.createdAt,
    }));
    res.json({ hotspots });
  } catch (err) {
    console.error('[Dashboard Hotspots]', err);
    res.status(500).json({ error: 'Failed to load geospatial hotspots.' });
  }
}
