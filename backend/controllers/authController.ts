import crypto from 'crypto';
import { Request, Response } from 'express';
import {
  AuthenticatedRequest,
  hashPassword,
  signToken,
  verifyPassword,
} from '../middleware/auth.ts';
import { seedDemoDataIfEmpty } from '../seed.ts';
import { ensureInitialOffices } from '../services/officeAssignment.ts';
import { store } from '../services/store.ts';

function isNonEmptyString(val: unknown, maxLen = 200): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

function isDemoLoginEnabled(): boolean {
  return (process.env.ENABLE_DEMO_LOGIN || 'true').toLowerCase() !== 'false';
}

export async function getSetupStatus(_req: Request, res: Response): Promise<void> {
  try {
    const hasAdmin = await store.hasAnyAdmin();
    const passcodeConfigured = Boolean((process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim());
    res.json({
      hasAdmin,
      passcodeConfigured,
      demoLoginEnabled: isDemoLoginEnabled(),
    });
  } catch {
    res.status(500).json({ error: 'Failed to inspect authority setup status.' });
  }
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const {
      name,
      email,
      password,
      phone = '',
      locality = '',
      role = 'citizen',
      adminPasscode = '',
    } = req.body || {};

    if (!isNonEmptyString(email, 160) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'A valid email address is required.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 1 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 1 and 128 characters.' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const resolvedName = isNonEmptyString(name, 120)
      ? name.trim()
      : cleanEmail.split('@')[0] || (role === 'admin' ? 'Authority Officer' : 'Citizen');
    const existing = await store.findUserByEmail(cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    let resolvedRole: 'citizen' | 'admin' = 'citizen';
    if (role === 'admin') {
      resolvedRole = 'admin';
    }

    const passwordHash = await hashPassword(password);
    const user = await store.createUser({
      name: resolvedName,
      email: cleanEmail,
      passwordHash,
      role: resolvedRole,
      phone: typeof phone === 'string' ? phone.trim().slice(0, 40) : '',
      locality: typeof locality === 'string' ? locality.trim().slice(0, 120) : '',
    });

    await store.createNotification({
      userId: user.id,
      title:
        resolvedRole === 'citizen'
          ? 'Welcome to EcoTrack AI Citizen Portal'
          : 'Authority Control Center Activated',
      message:
        resolvedRole === 'citizen'
          ? 'Your citizen account is active. You can report environmental issues, monitor city-wide live alerts, request relief, and volunteer.'
          : 'Your Authority account is active. Monitor live GIS incidents, verify citizen reports, manage volunteers and relief requests, and broadcast alerts.',
      type: resolvedRole === 'citizen' ? 'AUTHORITY_UPDATE' : 'NEW_CITIZEN_REPORT',
    });

    if (resolvedRole === 'admin') {
      const recentIncidents = (await store.listIncidents()).slice(0, 3);
      if (recentIncidents.length > 0) {
        await store.createNotificationsBulk(
          recentIncidents.map((inc) => ({
            userId: user.id,
            title:
              inc.severity === 'CRITICAL'
                ? `Critical Incident Alert — ${inc.trackingId}`
                : `Citizen Report Active — ${inc.trackingId}`,
            message: `${inc.title} in ${inc.locality} (${inc.reportCount} report${inc.reportCount === 1 ? '' : 's'}, status: ${inc.status}).`,
            incidentId: inc.id,
            type: inc.severity === 'CRITICAL' ? 'CRITICAL_INCIDENT_ALERT' : 'NEW_CITIZEN_REPORT',
            severity: inc.severity,
            locality: inc.locality,
          }))
        );
      }
    }

    const token = signToken({ id: user.id, role: user.role, email: user.email });
    res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        locality: user.locality,
      },
    });
  } catch (err) {
    console.error('[Auth Register]', err);
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password, expectedRole } = req.body || {};
    if (!isNonEmptyString(email, 160) || typeof password !== 'string' || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await store.findUserByEmail(email.trim().toLowerCase());
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (expectedRole === 'admin' && user.role !== 'admin') {
      res.status(403).json({
        error: 'This account is registered as a Citizen. Please sign in using Citizen Login.',
      });
      return;
    }
    if (expectedRole === 'citizen' && user.role !== 'citizen') {
      res.status(403).json({
        error: 'This account is registered as an Authority. Please sign in using Authority Login.',
      });
      return;
    }

    const token = signToken({ id: user.id, role: user.role, email: user.email });
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        locality: user.locality,
      },
    });
  } catch (err) {
    console.error('[Auth Login]', err);
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
}

/**
 * One-click Demo Login for previewing Citizen Portal & Authority Control Center.
 * Uses server-generated random hashes (zero hardcoded credentials) and can be disabled
 * in production by setting ENABLE_DEMO_LOGIN=false.
 */
export async function demoLogin(req: Request, res: Response): Promise<void> {
  try {
    if (!isDemoLoginEnabled()) {
      res.status(403).json({
        error: 'Demo login is disabled in this environment. Sign in with your registered account.',
      });
      return;
    }

    await ensureInitialOffices();
    // Explicitly seed realistic sample incidents only in Demo Login mode if database is currently empty
    await seedDemoDataIfEmpty();

    const role = req.body?.role === 'admin' ? 'admin' : 'citizen';
    const email =
      role === 'admin' ? 'authority.demo@ecotrack.local' : 'citizen.demo@ecotrack.local';

    let user = await store.findUserByEmail(email);
    if (!user) {
      const randomHash = await hashPassword(crypto.randomBytes(24).toString('hex'));
      user = await store.createUser({
        name: role === 'admin' ? 'Dr. Kavita Rao (Environmental Officer)' : 'Rohan Sharma (Demo Citizen)',
        email,
        passwordHash: randomHash,
        role,
        phone: role === 'admin' ? '+91-80-2222-9100' : '+91-98450-11200',
        locality: role === 'admin' ? 'Municipal Environmental HQ' : 'Bellandur Lakefront',
      });

      const incidents = await store.listIncidents();
      const firstInc = incidents[0] || null;
      const secondInc = incidents[1] || firstInc;
      const resolvedInc = incidents.find((i) => i.status === 'RESOLVED') || firstInc;

      // Ensure at least one persisted EmergencyBroadcast exists for demo preview
      const existingBroadcasts = await store.listEmergencyBroadcasts();
      if (existingBroadcasts.length === 0) {
        await store.createEmergencyBroadcast({
          title: 'Air Quality & Runoff Advisory — Bellandur & Peenya Sectors',
          message:
            'Residents near Bellandur South Culvert and Peenya 2nd Stage are advised to avoid direct contact with storm runoff and limit outdoor exposure near active smoke plumes while field teams complete containment.',
          severity: 'HIGH',
          locality: 'Bellandur & Peenya',
          publishedBy: user.id,
          publishedByName: 'Municipal Environmental Control Desk',
          notifiedCount: 1,
        });
      }

      if (role === 'citizen') {
        await store.createNotificationsBulk([
          {
            userId: user.id,
            title: '[EMERGENCY ALERT — Bellandur & Peenya] Air Quality & Runoff Advisory',
            message:
              'Avoid direct contact with drainage runoff near Bellandur South Culvert while containment booms and water quality sampling are underway.',
            incidentId: firstInc?.id || null,
            type: 'EMERGENCY_ALERT',
            severity: 'HIGH',
            locality: 'Bellandur & Peenya',
          },
          {
            userId: user.id,
            title: `Cleanup Work Started — ${firstInc?.trackingId || 'ECO-2026-1001'}`,
            message:
              'BWSSB Rapid Water Quality Unit has deployed a containment boom and started remediation at Bellandur Lake Culvert.',
            incidentId: firstInc?.id || null,
            type: 'STATUS_CHANGED',
            severity: 'CRITICAL',
            locality: firstInc?.locality || 'Bellandur Lakefront',
          },
          {
            userId: user.id,
            title: `Incident Resolved with Photo Evidence — ${resolvedInc?.trackingId || 'ECO-2026-1006'}`,
            message:
              'Ulsoor Lake North Embankment cleanup has been marked RESOLVED (100%). View Before & After verification photographs on the incident page.',
            incidentId: resolvedInc?.id || null,
            type: 'STATUS_CHANGED',
            severity: 'HIGH',
            locality: resolvedInc?.locality || 'Ulsoor Lake North',
          },
        ]);
      } else {
        await store.createNotificationsBulk([
          {
            userId: user.id,
            title: `Critical Incident Alert — ${firstInc?.trackingId || 'ECO-2026-1001'}`,
            message: `CRITICAL sewage and plastic runoff reported at ${firstInc?.locality || 'Bellandur Lakefront'} (${firstInc?.reportCount || 4} citizen reports).`,
            incidentId: firstInc?.id || null,
            type: 'CRITICAL_INCIDENT_ALERT',
            severity: 'CRITICAL',
            locality: firstInc?.locality || 'Bellandur Lakefront',
          },
          {
            userId: user.id,
            title: `New Citizen Report — ${secondInc?.trackingId || 'ECO-2026-1002'}`,
            message: `Open waste burning plume filed in ${secondInc?.locality || 'Peenya Industrial Belt'}. Awaiting field verification follow-up.`,
            incidentId: secondInc?.id || null,
            type: 'NEW_CITIZEN_REPORT',
            severity: secondInc?.severity || 'CRITICAL',
            locality: secondInc?.locality || 'Peenya Industrial Belt',
          },
        ]);
      }
    }

    const token = signToken({ id: user.id, role: user.role, email: user.email });
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        locality: user.locality,
      },
      isDemoSession: true,
    });
  } catch (err) {
    console.error('[Auth Demo Login]', err);
    res.status(500).json({ error: 'Demo login failed.' });
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  if (!req.user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  res.json({ user: req.user });
}

export async function updateMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    const patch: Partial<{ name: string; phone: string; locality: string }> = {};
    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      patch.name = req.body.name.trim().slice(0, 120);
    }
    if (typeof req.body?.phone === 'string') {
      patch.phone = req.body.phone.trim().slice(0, 40);
    }
    if (typeof req.body?.locality === 'string') {
      patch.locality = req.body.locality.trim().slice(0, 120);
    }

    const updated = await store.updateUser(req.user.id, patch);
    if (!updated) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    res.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        phone: updated.phone,
        locality: updated.locality,
      },
    });
  } catch (err) {
    console.error('[Auth UpdateMe]', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
}
