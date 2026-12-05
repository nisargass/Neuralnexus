import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { connectDatabase } from './config/db.ts';
import { STATUS_PROGRESS_MAP } from './constants.ts';
import { hashPassword } from './middleware/auth.ts';
import { ComputedImageHash, computeImageHashes } from './services/imageHasher.ts';
import { ensureInitialOffices, findNearestActiveOffice } from './services/officeAssignment.ts';
import { computeDeterministicPriority } from './services/priorityEngine.ts';
import { store } from './services/store.ts';

async function hashLocalAsset(assetUrl: string): Promise<ComputedImageHash | null> {
  try {
    const cleanRel = assetUrl.replace(/^\/+/, '');
    const fullPath = path.resolve(process.cwd(), cleanRel);
    if (!fs.existsSync(fullPath)) return null;
    const buffer = fs.readFileSync(fullPath);
    return await computeImageHashes(buffer, path.basename(fullPath));
  } catch {
    return null;
  }
}

/**
 * Explicit demo/development seed script for EcoTrack AI.
 * Only runs when triggered explicitly (`SEED_DEMO_DATA=true`, Demo Login, or `npm run seed`).
 * Every sample incident has its own unique, distinct photograph (zero image reuse)
 * and real deterministic Haversine nearest-office assignment.
 */
export async function seedDemoDataIfEmpty(): Promise<{ seeded: boolean; count: number }> {
  await ensureInitialOffices();

  const existing = await store.listIncidents();
  if (existing.length > 0) {
    return { seeded: false, count: existing.length };
  }

  const makePlaceholderHash = () => hashPassword(crypto.randomBytes(24).toString('hex'));

  let citizen1 = await store.findUserByEmail('maya.patel@demo.ecotrack.local');
  if (!citizen1) {
    citizen1 = await store.createUser({
      name: 'Maya Patel',
      email: 'maya.patel@demo.ecotrack.local',
      passwordHash: await makePlaceholderHash(),
      role: 'citizen',
      phone: '+91-98000-11223',
      locality: 'Bellandur Lakefront',
    });
  }

  let citizen2 = await store.findUserByEmail('arjun.mehta@demo.ecotrack.local');
  if (!citizen2) {
    citizen2 = await store.createUser({
      name: 'Arjun Mehta',
      email: 'arjun.mehta@demo.ecotrack.local',
      passwordHash: await makePlaceholderHash(),
      role: 'citizen',
      phone: '+91-98000-44556',
      locality: 'Indiranagar 12th Main',
    });
  }

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

  // Strictly 5 sample incidents — each with its own unique, non-reused photograph
  const demoSpecs = [
    {
      trackingId: 'ECO-2026-1001',
      title: 'Bellandur Lake Culvert Algae, Sewage Runoff & Shoreline Cleanup',
      description:
        'Heavy dark green effluent, surface foaming, and floating plastic debris accumulated at the concrete stormwater culvert along the south shoreline of Bellandur Lake after heavy rainfall.',
      category: 'LAKE_WATERBODY_POLLUTION' as const,
      subcategory: 'Stormwater Culvert Runoff & Shoreline Debris',
      severity: 'CRITICAL' as const,
      locality: 'Bellandur Lakefront',
      address: 'South Culvert Path, Bellandur Lake, Bengaluru',
      lat: 12.9304,
      lng: 77.6744,
      status: 'RESOLVED' as const,
      assignedTeam: 'Lake Restoration & Water Quality Unit',
      reportCount: 5,
      hoursOpen: 36,
      imageUrls: ['/src/assets/images/incident_lake_algae_1796445640255.jpg'],
      aiConfidence: 0.94,
      aiExplanation:
        'Visual evidence shows discolored discharge exiting a concrete drainage culvert into an open waterbody with visible surface foaming and floating plastic debris.',
      aiEnvironmentalImpact:
        'Direct inflow posed high ecological risk to urban lake oxygen levels and aquatic fauna. Laboratory water sampling was paired with shoreline remediation.',
      aiRoutingRecommendation:
        'Deploy lake skimming crew, silt mesh filtration team, and municipal water quality lab unit.',
      remarks:
        'Complete mechanical skimming, culvert mesh filter installation, and embankment restoration verified on site.',
      reporter: citizen1,
      withResolution: true,
    },
    {
      trackingId: 'ECO-2026-1002',
      title: 'Dense Open Waste Burning Near Peenya Industrial Buffer Zone',
      description:
        'Thick dark smoke plume rising from an unauthorized pile of mixed cardboard, plastic packaging, and municipal waste being burned on a fenced vacant lot adjacent to residential apartments.',
      category: 'AIR_POLLUTION_BURNING' as const,
      subcategory: 'Illegal Open Refuse Burning',
      severity: 'CRITICAL' as const,
      locality: 'Peenya Industrial Belt',
      address: '2nd Stage Buffer Lot, Peenya, Bengaluru',
      lat: 13.0285,
      lng: 77.5197,
      status: 'VERIFIED' as const,
      assignedTeam: 'Pollution Control Board Air Patrol',
      reportCount: 3,
      hoursOpen: 6,
      imageUrls: ['/src/assets/images/incident_open_burning_1796445640939.jpg'],
      aiConfidence: 0.92,
      aiExplanation:
        'Image captures a dense vertical smoke plume rising from mixed solid waste combustion near residential structures.',
      aiEnvironmentalImpact:
        'Localized particulate matter (PM2.5/PM10) and respiratory irritant dispersion affecting nearby residents. Air quality sensor testing needed to quantify toxic gas concentrations.',
      aiRoutingRecommendation:
        'Dispatch regional air patrol, fire suppression tender, and solid waste enforcement officer.',
      remarks: 'Verified by field inspector; fire suppression and municipal notice dispatched.',
      reporter: citizen2,
      withResolution: false,
    },
    {
      trackingId: 'ECO-2026-1003',
      title: 'Ruptured Municipal Water Main Flooding Indiranagar Curb',
      description:
        'High-pressure underground water supply line burst through cracked asphalt near 12th Main, continuously discharging clean drinking water into storm drains for over four hours.',
      category: 'WATER_LEAKAGE' as const,
      subcategory: 'Pressurized Supply Main Rupture',
      severity: 'HIGH' as const,
      locality: 'Indiranagar 12th Main',
      address: '12th Main Road Junction, Indiranagar, Bengaluru',
      lat: 12.9718,
      lng: 77.6412,
      status: 'IN_PROGRESS' as const,
      assignedTeam: 'Zone-4 Water Distribution Crew',
      reportCount: 3,
      hoursOpen: 5,
      imageUrls: ['/src/assets/images/incident_water_leak_1796445640388.jpg'],
      aiConfidence: 0.95,
      aiExplanation:
        'Active pressurized water jet erupting through fractured road surface and draining continuously into roadside storm grates.',
      aiEnvironmentalImpact:
        'Substantial potable water wastage estimated in thousands of liters per hour and potential localized urban water pressure drop.',
      aiRoutingRecommendation:
        'Dispatch pressurized pipeline isolation valve technician and municipal water excavation crew.',
      remarks: 'Upstream isolation valve partially closed; excavation crew on site.',
      reporter: citizen2,
      withResolution: false,
    },
    {
      trackingId: 'ECO-2026-1004',
      title: 'Overflowing Roadside Municipal Bin & Scattered Plastic Litter',
      description:
        'Public waste receptacle along Koramangala 4th Block sidewalk has not been cleared for three days, with torn black refuse bags and single-use plastic food containers spilling into the roadway gutter.',
      category: 'GARBAGE_DUMPING' as const,
      subcategory: 'Overflowing Municipal Waste Receptacle',
      severity: 'MODERATE' as const,
      locality: 'Koramangala 4th Block',
      address: '80 Feet Road Curb, Koramangala, Bengaluru',
      lat: 12.9352,
      lng: 77.6245,
      status: 'REPORTED' as const,
      assignedTeam: '',
      reportCount: 2,
      hoursOpen: 3,
      imageUrls: ['/src/assets/images/incident_waste_dump_1796445640529.jpg'],
      aiConfidence: 0.91,
      aiExplanation:
        'Overflowing municipal trash bin surrounded by multiple stacked refuse bags and scattered single-use packaging along a pedestrian sidewalk.',
      aiEnvironmentalImpact:
        'Risk of stormwater drain clogging, plastic dispersion into nearby waterways, and local sanitation hazard.',
      aiRoutingRecommendation:
        'Dispatch ward solid waste compactor vehicle and sidewalk sanitation sweepers.',
      remarks: '',
      reporter: citizen1,
      withResolution: false,
    },
    {
      trackingId: 'ECO-2026-1005',
      title: 'Unauthorized Felling of Mature Canopy Trees Along Park Perimeter',
      description:
        'Three mature hardwood trees were sawed down overnight along the eastern walking trail buffer of Cubbon Park edge with fresh stumps and scattered leafy branches left behind.',
      category: 'ILLEGAL_TREE_CUTTING' as const,
      subcategory: 'Unauthorized Mature Tree Felling',
      severity: 'HIGH' as const,
      locality: 'Cubbon Park East Edge',
      address: 'East Buffer Trail, Central Green Belt, Bengaluru',
      lat: 12.9763,
      lng: 77.5929,
      status: 'VERIFIED' as const,
      assignedTeam: 'Urban Forestry Enforcement Cell',
      reportCount: 2,
      hoursOpen: 10,
      imageUrls: ['/src/assets/images/incident_tree_felling_1796445642627.jpg'],
      aiConfidence: 0.93,
      aiExplanation:
        'Freshly cut hardwood tree stumps, sawdust, and felled leafy branches visible adjacent to a public green-space trail.',
      aiEnvironmentalImpact:
        'Permanent loss of mature urban shade canopy, bird habitat disruption, and localized soil erosion exposure.',
      aiRoutingRecommendation:
        'Dispatch urban forestry inspector and municipal green-cover enforcement officer.',
      remarks: 'Confirmed no municipal felling permit was issued; forestry investigation initiated.',
      reporter: citizen1,
      withResolution: false,
    },
  ];

  for (const spec of demoSpecs) {
    const priorityResult = computeDeterministicPriority({
      severity: spec.severity,
      reportCount: spec.reportCount,
      hoursUnresolved: spec.status === 'RESOLVED' ? 0 : spec.hoursOpen,
      category: spec.category,
      description: spec.description,
      locality: spec.locality,
    });

    const nearestOffice = await findNearestActiveOffice(spec.lat, spec.lng);
    const createdAt = hoursAgo(spec.hoursOpen);

    // Compute real SHA-256 + dHash fingerprints for each unique asset photo
    const hashes: Array<ComputedImageHash & { url: string }> = [];
    for (const imgUrl of spec.imageUrls) {
      const h = await hashLocalAsset(imgUrl);
      if (h) hashes.push({ ...h, url: imgUrl });
    }

    const assignedOfficeName = nearestOffice?.office.name || 'Unassigned';
    const assignedTo = spec.assignedTeam || assignedOfficeName;

    const incident = await store.createIncident({
      trackingId: spec.trackingId,
      title: spec.title,
      description: spec.description,
      category: spec.category,
      subcategory: spec.subcategory,
      severity: spec.severity,
      priority: priorityResult.priorityScore,
      reportCount: spec.reportCount,
      reportIds: [],
      imageUrls: spec.imageUrls,
      imageHashes: hashes,
      location: { type: 'Point', coordinates: [spec.lng, spec.lat] },
      locality: spec.locality,
      address: spec.address,
      status: spec.status,
      assignedTo,
      assignedOfficeId: nearestOffice?.office.id || null,
      assignedOfficeName,
      assignedOfficeLocality: nearestOffice?.office.locality || '',
      assignedOfficeDistanceKm: nearestOffice ? nearestOffice.distanceKm : null,
      aiRoutingRecommendation: spec.aiRoutingRecommendation,
      assignmentHistory: nearestOffice
        ? [
            {
              officeId: nearestOffice.office.id,
              officeName: nearestOffice.office.name,
              distanceKm: nearestOffice.distanceKm,
              reason: 'Automatic Haversine GPS nearest active office assignment',
              assignedBy: 'EcoTrack Nearest-Office Engine',
              timestamp: createdAt,
            },
          ]
        : [],
      progress: STATUS_PROGRESS_MAP[spec.status],
      aiConfidence: spec.aiConfidence,
      aiExplanation: spec.aiExplanation,
      aiEnvironmentalImpact: spec.aiEnvironmentalImpact,
      humanVerificationRequired: true,
      needsDuplicateReview: false,
      latestAuthorityRemarks: spec.remarks,
      isDemo: true,
      createdAt,
      updatedAt: hoursAgo(Math.max(1, Math.floor(spec.hoursOpen / 3))),
    });

    const report = await store.createReport({
      userId: spec.reporter.id,
      reporterName: spec.reporter.name,
      incidentId: incident.id,
      description: spec.description,
      imageUrls: spec.imageUrls,
      imageHashes: hashes,
      location: { type: 'Point', coordinates: [spec.lng, spec.lat] },
      aiCategory: spec.category,
      aiSubcategory: spec.subcategory,
      aiSeverity: spec.severity,
      aiConfidence: spec.aiConfidence,
      aiExplanation: spec.aiExplanation,
      aiEnvironmentalImpact: spec.aiEnvironmentalImpact,
      aiHumanVerificationRequired: true,
      isDemo: true,
      createdAt,
    });

    if (hashes.length > 0) {
      await store.createImageFingerprints(
        spec.imageUrls.map((url, idx) => ({
          incidentId: incident.id,
          reportId: report.id,
          imageUrl: url,
          fileName: hashes[idx]?.fileName || `seed-photo-${idx + 1}.jpg`,
          sha256: hashes[idx]?.sha256 || '',
          dhash: hashes[idx]?.dhash || '',
        }))
      );
    }

    await store.updateIncident(incident.id, { reportIds: [report.id] });

    await store.createStatusHistory({
      incidentId: incident.id,
      oldStatus: 'REPORTED',
      newStatus: 'REPORTED',
      updatedBy: spec.reporter.id,
      updatedByName: spec.reporter.name,
      remarks: `Initial citizen environmental report filed and routed to ${assignedOfficeName}${
        nearestOffice ? ` (${nearestOffice.distanceKm} km away)` : ''
      }.`,
      timestamp: createdAt,
    });

    if (spec.status !== 'REPORTED') {
      await store.createStatusHistory({
        incidentId: incident.id,
        oldStatus: 'REPORTED',
        newStatus: 'VERIFIED',
        updatedBy: spec.reporter.id,
        updatedByName: assignedOfficeName,
        remarks: 'Site coordinates and environmental evidence verified for dispatch.',
        timestamp: hoursAgo(Math.max(1, spec.hoursOpen - 2)),
      });
    }

    if (spec.status === 'IN_PROGRESS' || spec.status === 'RESOLVED') {
      await store.createStatusHistory({
        incidentId: incident.id,
        oldStatus: 'VERIFIED',
        newStatus: 'IN_PROGRESS',
        updatedBy: spec.reporter.id,
        updatedByName: assignedTo,
        remarks: spec.remarks || 'Field response team deployed on site.',
        timestamp: hoursAgo(Math.max(1, Math.floor(spec.hoursOpen / 2))),
      });
    }

    if (spec.withResolution) {
      await store.createResolutionEvidence({
        incidentId: incident.id,
        imageUrls: ['/src/assets/images/resolution_clean_shoreline_1796445643783.jpg'],
        remarks:
          'Shoreline fully cleared of floating plastics, silt screen installed at stormwater inlet, and stone embankment inspected by municipal environmental engineers.',
        uploadedBy: spec.reporter.id,
        uploadedByName: 'Lake Restoration & Water Quality Unit',
        createdAt: hoursAgo(2),
      });

      await store.createStatusHistory({
        incidentId: incident.id,
        oldStatus: 'IN_PROGRESS',
        newStatus: 'RESOLVED',
        updatedBy: spec.reporter.id,
        updatedByName: 'Lake Restoration & Water Quality Unit',
        remarks:
          'Resolution photographs uploaded and site restoration verified. Case closed.',
        timestamp: hoursAgo(2),
      });
    }
  }

  // Seed baseline city-wide emergency broadcast, volunteer, and relief entries (owned by demo accounts,
  // never newly registered users so personal My Reports / My History stay private to each user)
  const seededIncidents = await store.listIncidents();
  const firstSeeded = seededIncidents[0];
  const secondSeeded = seededIncidents[1] || firstSeeded;

  const existingBroadcasts = await store.listEmergencyBroadcasts();
  if (existingBroadcasts.length === 0) {
    await store.createEmergencyBroadcast({
      title: 'Air Quality & Runoff Advisory — Bellandur & Peenya Sectors',
      message:
        'Residents near Bellandur South Culvert and Peenya 2nd Stage are advised to avoid direct contact with storm runoff and limit outdoor exposure near active smoke plumes while field teams complete containment.',
      severity: 'HIGH',
      locality: 'Bellandur & Peenya',
      publishedBy: citizen1.id,
      publishedByName: 'Municipal Environmental Control Desk',
      notifiedCount: 1,
    });
  }

  if (firstSeeded) {
    const existingVolunteers = await store.listAllVolunteers();
    if (existingVolunteers.length === 0) {
      await store.createVolunteer({
        userId: citizen1.id,
        incidentId: firstSeeded.id,
        name: citizen1.name,
        contactDetails: citizen1.phone,
        message: 'Available with protective gloves and shoreline waste collection sacks.',
        skills: 'Lake Shoreline Cleanup & Waste Sorting',
        availability: 'Weekends 7 AM - 12 PM',
        status: 'APPROVED',
        adminRemarks: 'Assigned to Bellandur South Culvert restoration crew.',
      });
    }
  }

  if (secondSeeded) {
    const existingRelief = await store.listAllReliefRequests();
    if (existingRelief.length === 0) {
      await store.createReliefRequest({
        userId: citizen2.id,
        incidentId: secondSeeded.id,
        requesterName: citizen2.name,
        description:
          'Requesting N95 particulate masks and mobile air quality monitoring for elderly residents adjacent to Peenya 2nd Stage.',
        contactDetails: citizen2.phone,
        status: 'IN_REVIEW',
        adminRemarks: 'Forwarded to Peenya Environmental Field Desk for distribution.',
      });
    }
  }

  return { seeded: true, count: demoSpecs.length };
}

// Allow standalone CLI execution: `npm run seed`
const isDirectRun = process.argv[1] && process.argv[1].endsWith('seed.ts');
if (isDirectRun) {
  connectDatabase()
    .then(() => seedDemoDataIfEmpty())
    .then((res) => {
      console.log(`[EcoTrack Seed] Done. seeded=${res.seeded}, totalIncidents=${res.count}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[EcoTrack Seed] Failed:', err);
      process.exit(1);
    });
}
