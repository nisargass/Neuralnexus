import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  ensureInitialOffices,
  haversineDistanceKm,
  recalculateOpenIncidentAssignments,
} from '../services/officeAssignment.ts';
import { store } from '../services/store.ts';

function parseCoordinate(val: unknown, min: number, max: number): number | null {
  const num = Number(val);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Number(num.toFixed(6));
}

export async function listAuthorityOffices(
  _req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    let offices = await store.listOffices();
    if (offices.length === 0) {
      offices = await ensureInitialOffices();
    }

    const allIncidents = await store.listIncidents({ sortBy: 'newest' });

    const enriched = offices.map((off) => {
      const assigned = allIncidents.filter((inc) => inc.assignedOfficeId === off.id);
      const activeCount = assigned.filter(
        (inc) => inc.status !== 'RESOLVED' && inc.status !== 'REJECTED'
      ).length;
      return {
        ...off,
        totalIncidentCount: assigned.length,
        activeIncidentCount: activeCount,
      };
    });

    res.json({ offices: enriched });
  } catch (err) {
    console.error('[Offices List]', err);
    res.status(500).json({ error: 'Failed to load authority offices.' });
  }
}

export async function createAuthorityOffice(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const locality = typeof req.body?.locality === 'string' ? req.body.locality.trim() : '';
    const contactPhone =
      typeof req.body?.contactPhone === 'string' ? req.body.contactPhone.trim() : '';
    const contactEmail =
      typeof req.body?.contactEmail === 'string'
        ? req.body.contactEmail.trim().toLowerCase()
        : '';
    const officerInCharge =
      typeof req.body?.officerInCharge === 'string' ? req.body.officerInCharge.trim() : '';
    const isActive = req.body?.isActive !== false;

    const lat = parseCoordinate(req.body?.latitude, -90, 90);
    const lng = parseCoordinate(req.body?.longitude, -180, 180);

    if (name.length < 3) {
      res.status(400).json({ error: 'Office name must be at least 3 characters.' });
      return;
    }
    if (address.length < 5 || locality.length < 2) {
      res.status(400).json({ error: 'Office address and locality are required.' });
      return;
    }
    if (lat === null || lng === null) {
      res.status(400).json({ error: 'Valid GPS latitude and longitude are required.' });
      return;
    }

    const code =
      rawCode ||
      `ECO-OFF-${name
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;

    // Prevent duplicate office entries by name, code, or identical GPS location (< 50m)
    const existing = await store.listOffices();
    for (const off of existing) {
      if (off.name.toLowerCase() === name.toLowerCase()) {
        res.status(409).json({ error: `An authority office named "${off.name}" already exists.` });
        return;
      }
      if (off.code.toLowerCase() === code.toLowerCase()) {
        res.status(409).json({ error: `An authority office with code "${off.code}" already exists.` });
        return;
      }
      const distKm = haversineDistanceKm(
        lat,
        lng,
        off.location.coordinates[1],
        off.location.coordinates[0]
      );
      if (distKm < 0.05) {
        res.status(409).json({
          error: `An authority office ("${off.name}") is already registered at these exact GPS coordinates.`,
        });
        return;
      }
    }

    const created = await store.createOffice({
      name,
      code,
      address,
      locality,
      location: { type: 'Point', coordinates: [lng, lat] },
      contactPhone,
      contactEmail,
      officerInCharge,
      isActive,
    });

    let reassignedCount = 0;
    const shouldRecalculate =
      req.body?.recalculateOpenIncidents !== false &&
      req.body?.recalculateAssignments !== false;
    if (created.isActive && shouldRecalculate) {
      reassignedCount = await recalculateOpenIncidentAssignments({
        reason: `New active office "${created.name}" opened`,
        actorId: req.user!.id,
        actorName: req.user!.name,
      });
    }

    res.status(201).json({
      office: created,
      reassignedCount,
      reassignedIncidents: reassignedCount,
    });
  } catch (err) {
    console.error('[Office Create]', err);
    res.status(500).json({ error: 'Failed to create authority office.' });
  }
}

export async function updateAuthorityOffice(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  try {
    const id = String(req.params.id || '');
    const current = await store.findOfficeById(id);
    if (!current) {
      res.status(404).json({ error: 'Authority office not found.' });
      return;
    }

    const patch: Record<string, unknown> = {};
    let locationChanged = false;
    let statusChanged = false;

    if (typeof req.body?.name === 'string' && req.body.name.trim().length >= 3) {
      const nextName = req.body.name.trim();
      const all = await store.listOffices();
      if (all.some((o) => o.id !== id && o.name.toLowerCase() === nextName.toLowerCase())) {
        res.status(409).json({ error: `Another office named "${nextName}" already exists.` });
        return;
      }
      patch.name = nextName;
    }
    if (typeof req.body?.address === 'string' && req.body.address.trim()) {
      patch.address = req.body.address.trim();
    }
    if (typeof req.body?.locality === 'string' && req.body.locality.trim()) {
      patch.locality = req.body.locality.trim();
    }
    if (typeof req.body?.contactPhone === 'string' && req.body.contactPhone.trim()) {
      patch.contactPhone = req.body.contactPhone.trim();
    }
    if (typeof req.body?.contactEmail === 'string' && req.body.contactEmail.trim()) {
      patch.contactEmail = req.body.contactEmail.trim().toLowerCase();
    }
    if (typeof req.body?.officerInCharge === 'string') {
      patch.officerInCharge = req.body.officerInCharge.trim();
    }
    if (typeof req.body?.isActive === 'boolean' && req.body.isActive !== current.isActive) {
      patch.isActive = req.body.isActive;
      statusChanged = true;
    }

    if (req.body?.latitude !== undefined || req.body?.longitude !== undefined) {
      const lat = parseCoordinate(req.body.latitude, -90, 90);
      const lng = parseCoordinate(req.body.longitude, -180, 180);
      if (lat === null || lng === null) {
        res.status(400).json({ error: 'Invalid GPS coordinates supplied.' });
        return;
      }
      const [curLng, curLat] = current.location.coordinates;
      if (Math.abs(curLat - lat) > 0.00001 || Math.abs(curLng - lng) > 0.00001) {
        const all = await store.listOffices();
        for (const o of all) {
          if (o.id === id) continue;
          const d = haversineDistanceKm(lat, lng, o.location.coordinates[1], o.location.coordinates[0]);
          if (d < 0.05) {
            res.status(409).json({
              error: `Another office ("${o.name}") is already located at those GPS coordinates.`,
            });
            return;
          }
        }
        patch.location = { type: 'Point', coordinates: [lng, lat] };
        locationChanged = true;
      }
    }

    const updated = await store.updateOffice(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Authority office not found.' });
      return;
    }

    let reassignedCount = 0;
    if (statusChanged && !updated.isActive) {
      reassignedCount = await recalculateOpenIncidentAssignments({
        reason: `Office "${updated.name}" deactivated`,
        actorId: req.user!.id,
        actorName: req.user!.name,
        onlyOfficeId: updated.id,
      });
    } else if ((statusChanged && updated.isActive) || locationChanged) {
      reassignedCount = await recalculateOpenIncidentAssignments({
        reason: locationChanged
          ? `Office "${updated.name}" GPS location updated`
          : `Office "${updated.name}" reactivated`,
        actorId: req.user!.id,
        actorName: req.user!.name,
      });
    }

    res.json({
      office: updated,
      reassignedCount,
      reassignedIncidents: reassignedCount,
    });
  } catch (err) {
    console.error('[Office Update]', err);
    res.status(500).json({ error: 'Failed to update authority office.' });
  }
}
