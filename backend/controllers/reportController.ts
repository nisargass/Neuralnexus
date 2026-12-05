import crypto from 'crypto';
import { Response } from 'express';
import {
  DUPLICATE_WARNING_MESSAGE,
  ENVIRONMENTAL_CATEGORIES,
  EnvironmentalCategory,
  SEVERITY_LEVELS,
  SeverityLevel,
  STATUS_PROGRESS_MAP,
} from '../constants.ts';
import { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  checkDuplicatesViaAiService,
  ClassificationResult,
  classifyEnvironmentalIncident,
  computePriorityViaAiService,
} from '../services/aiClient.ts';
import { uploadImageBuffer } from '../services/cloudinary.ts';
import {
  ComputedImageHash,
  computeImageHashes,
  findBestImageDuplicate,
  getImageSimilarityThreshold,
} from '../services/imageHasher.ts';
import { notifyAllAuthorities } from '../services/notifier.ts';
import { findNearestActiveOffice } from '../services/officeAssignment.ts';
import { store } from '../services/store.ts';

function generateTrackingId(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(1000, 9999);
  const tag = crypto.randomBytes(1).toString('hex').toUpperCase();
  return `ECO-${year}-${suffix}${tag}`;
}

function parseCoords(rawLat: unknown, rawLng: unknown): { lat: number; lng: number } | null {
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

async function computeHashesForFiles(files: Express.Multer.File[]): Promise<ComputedImageHash[]> {
  const results: ComputedImageHash[] = [];
  for (const file of files.slice(0, 5)) {
    const hash = await computeImageHashes(file.buffer, file.originalname || 'photo.jpg');
    results.push(hash);
  }
  return results;
}

export async function analyzeReport(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const locality = typeof req.body?.locality === 'string' ? req.body.locality.trim() : '';
    const coords = parseCoords(req.body?.latitude, req.body?.longitude);

    if (description.length < 10) {
      res.status(400).json({
        error: 'Please enter a clear environmental incident description (at least 10 characters).',
      });
      return;
    }
    if (!coords) {
      res.status(400).json({
        error: 'Valid GPS coordinates (latitude and longitude) are required before analysis.',
      });
      return;
    }

    const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    const images = files.slice(0, 4).map((f) => ({
      mimeType: f.mimetype,
      dataBase64: f.buffer.toString('base64'),
    }));

    const computedHashes = await computeHashesForFiles(files);

    let classification: ClassificationResult;
    try {
      classification = await classifyEnvironmentalIncident({
        description,
        locality,
        latitude: coords.lat,
        longitude: coords.lng,
        images,
      });
    } catch (aiErr) {
      const status = (aiErr as Error & { statusCode?: number }).statusCode || 502;
      res.status(status).json({
        error:
          aiErr instanceof Error
            ? aiErr.message
            : 'AI classification service failed to analyze this report.',
      });
      return;
    }

    let duplicateResult = null;
    let matchedIncident = null;
    let imageMatch = null;

    if (classification.isEnvironmental && classification.category !== 'NON_ENVIRONMENTAL') {
      // 1. Check uploaded photo hashes (SHA-256 exact + perceptual dHash similarity)
      if (computedHashes.length > 0) {
        const storedFingerprints = await store.listImageFingerprints();
        const foundImg = findBestImageDuplicate(
          computedHashes,
          storedFingerprints,
          getImageSimilarityThreshold()
        );
        if (foundImg) {
          const imgIncident = await store.findIncidentById(foundImg.incidentId);
          if (imgIncident) {
            imageMatch = foundImg;
            matchedIncident = imgIncident;
          }
        }
      }

      // 2. Check spatial GPS + textual similarity duplicates
      const activeIncidents = await store.listActiveIncidents();
      duplicateResult = await checkDuplicatesViaAiService({
        latitude: coords.lat,
        longitude: coords.lng,
        category: classification.category,
        description,
        existingIncidents: activeIncidents.map((inc) => ({
          incidentId: inc.id,
          trackingId: inc.trackingId,
          title: inc.title,
          description: inc.description,
          category: inc.category,
          status: inc.status,
          latitude: inc.location.coordinates[1],
          longitude: inc.location.coordinates[0],
          reportCount: inc.reportCount,
        })),
      });

      if (!matchedIncident && duplicateResult.matchedIncidentId) {
        matchedIncident = await store.findIncidentById(duplicateResult.matchedIncidentId);
      }
    }

    const nearestOffice = await findNearestActiveOffice(coords.lat, coords.lng);

    const warningMessage = imageMatch
      ? imageMatch.matchType === 'EXACT'
        ? 'An identical photograph has already been submitted for an existing environmental incident. You can link your report to that incident so authorities prioritize it.'
        : `A visually similar photograph (${Math.round(
            imageMatch.similarity * 100
          )}% similarity) already exists on an active incident. You may link your submission to that incident or proceed as a new report flagged for authority review.`
      : duplicateResult?.matchStatus === 'DUPLICATE'
        ? DUPLICATE_WARNING_MESSAGE
        : null;

    res.json({
      classification,
      nearestOffice: nearestOffice
        ? {
            id: nearestOffice.office.id,
            name: nearestOffice.office.name,
            locality: nearestOffice.office.locality,
            distanceKm: nearestOffice.distanceKm,
          }
        : null,
      duplicate:
        duplicateResult || imageMatch
          ? {
              ...(duplicateResult || {
                isDuplicate: true,
                matchStatus: 'DUPLICATE',
                matchedIncidentId: matchedIncident?.id || null,
                matchedTrackingId: matchedIncident?.trackingId || null,
                distanceMeters: null,
                textSimilarity: null,
                reason: warningMessage || '',
                candidates: [],
              }),
              isDuplicate: Boolean(imageMatch || duplicateResult?.isDuplicate),
              matchStatus: imageMatch ? 'DUPLICATE' : duplicateResult?.matchStatus || 'UNIQUE',
              matchReason: imageMatch
                ? imageMatch.matchType === 'EXACT'
                  ? 'EXACT_IMAGE'
                  : 'SIMILAR_IMAGE'
                : duplicateResult?.matchStatus === 'DUPLICATE'
                  ? 'LOCATION_TEXT'
                  : null,
              imageMatch,
              warningMessage,
              matchedIncident,
            }
          : null,
    });
  } catch (err) {
    console.error('[Reports Analyze]', err);
    res.status(500).json({ error: 'Unable to analyze report right now.' });
  }
}

export async function submitReport(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Please sign in to submit an environmental report.' });
      return;
    }

    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const locality =
      typeof req.body?.locality === 'string' && req.body.locality.trim()
        ? req.body.locality.trim()
        : req.user.locality || 'City Sector';
    const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
    const coords = parseCoords(req.body?.latitude, req.body?.longitude);
    const attachToIncidentId =
      typeof req.body?.attachToIncidentId === 'string' && req.body.attachToIncidentId.trim()
        ? req.body.attachToIncidentId.trim()
        : null;
    const forceNewIncident =
      req.body?.forceNewIncident === 'true' || req.body?.forceNewIncident === true;

    if (description.length < 10) {
      res.status(400).json({
        error: 'Incident description must be at least 10 characters.',
      });
      return;
    }
    if (!coords) {
      res.status(400).json({
        error: 'Valid GPS coordinates are required. Use GPS capture or click the map.',
      });
      return;
    }

    const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    const computedHashes = await computeHashesForFiles(files);

    // Use pre-analyzed AI classification if passed & valid, otherwise invoke Gemini classification now
    let classification: ClassificationResult | null = null;
    if (typeof req.body?.aiClassificationJson === 'string' && req.body.aiClassificationJson.trim()) {
      try {
        const parsed = JSON.parse(req.body.aiClassificationJson) as ClassificationResult;
        if (
          parsed &&
          typeof parsed.category === 'string' &&
          SEVERITY_LEVELS.includes(parsed.preliminarySeverity)
        ) {
          classification = parsed;
        }
      } catch {
        // Ignore malformed preview JSON and re-classify cleanly
      }
    }

    if (!classification && attachToIncidentId) {
      const existingTarget = await store.findIncidentById(attachToIncidentId);
      if (existingTarget) {
        classification = {
          isEnvironmental: true,
          category: existingTarget.category,
          subcategory: existingTarget.subcategory || existingTarget.category,
          suggestedTitle: existingTarget.title,
          preliminarySeverity: existingTarget.severity,
          confidence: existingTarget.aiConfidence || 0.9,
          explanation: `Linked directly to existing incident ${existingTarget.trackingId}.`,
          environmentalImpact: existingTarget.aiEnvironmentalImpact || '',
          routingRecommendation: existingTarget.aiRoutingRecommendation || '',
          humanVerificationRequired: false,
          limitationsNote: 'Matched to an active environmental incident record.',
          provider: 'server-gemini-sdk',
        };
      }
    }

    if (!classification) {
      try {
        classification = await classifyEnvironmentalIncident({
          description,
          locality,
          latitude: coords.lat,
          longitude: coords.lng,
          images: files.slice(0, 4).map((f) => ({
            mimeType: f.mimetype,
            dataBase64: f.buffer.toString('base64'),
          })),
        });
      } catch (aiErr) {
        const status = (aiErr as Error & { statusCode?: number }).statusCode || 502;
        res.status(status).json({
          error:
            aiErr instanceof Error
              ? aiErr.message
              : 'Gemini AI classification failed. Please try again.',
        });
        return;
      }
    }

    if (!classification.isEnvironmental || classification.category === 'NON_ENVIRONMENTAL') {
      res.status(422).json({
        error:
          'EcoTrack AI strictly tracks environmental incidents (waste dumping, plastic/water/lake/air/soil pollution, water leakage, illegal tree cutting). Non-environmental civic issues such as potholes or streetlights are not accepted.',
        classification,
      });
      return;
    }

    const validCategory: EnvironmentalCategory = ENVIRONMENTAL_CATEGORIES.includes(
      classification.category as EnvironmentalCategory
    )
      ? (classification.category as EnvironmentalCategory)
      : 'GARBAGE_DUMPING';

    // Step 1: Duplicate Image Detection (SHA-256 exact + perceptual dHash similarity)
    let imageDuplicateMatch = null;
    if (computedHashes.length > 0) {
      const storedFingerprints = await store.listImageFingerprints();
      imageDuplicateMatch = findBestImageDuplicate(
        computedHashes,
        storedFingerprints,
        getImageSimilarityThreshold()
      );
    }

    if (!attachToIncidentId && !forceNewIncident && imageDuplicateMatch) {
      const matchedIncident = await store.findIncidentById(imageDuplicateMatch.incidentId);
      if (matchedIncident) {
        const isExact = imageDuplicateMatch.matchType === 'EXACT';
        const warningMessage = isExact
          ? `This exact photograph ("${imageDuplicateMatch.uploadedFileName}") has already been uploaded for incident ${matchedIncident.trackingId}. Please link your report to that existing incident so authorities can prioritize it.`
          : `The photograph "${imageDuplicateMatch.uploadedFileName}" appears visually similar (${Math.round(
              imageDuplicateMatch.similarity * 100
            )}% match) to an existing photograph on incident ${matchedIncident.trackingId}. You can link your submission to that incident, or if this is a genuinely different angle or new incident, submit it flagged for authority review.`;

        res.status(409).json({
          code: 'DUPLICATE_DETECTED',
          matchReason: isExact ? 'EXACT_IMAGE' : 'SIMILAR_IMAGE',
          allowFlaggedNewSubmission: true,
          warningMessage,
          imageMatch: imageDuplicateMatch,
          duplicate: {
            isDuplicate: true,
            matchStatus: 'DUPLICATE',
            matchReason: isExact ? 'EXACT_IMAGE' : 'SIMILAR_IMAGE',
            matchedIncidentId: matchedIncident.id,
            matchedTrackingId: matchedIncident.trackingId,
            distanceMeters: null,
            textSimilarity: null,
            reason: warningMessage,
            imageMatch: imageDuplicateMatch,
            candidates: [],
          },
          matchedIncident,
          classification,
        });
        return;
      }
    }

    // Step 2: Spatial GPS + Textual Duplicate Detection
    const activeIncidents = await store.listActiveIncidents();
    const duplicateCheck = await checkDuplicatesViaAiService({
      latitude: coords.lat,
      longitude: coords.lng,
      category: validCategory,
      description,
      existingIncidents: activeIncidents.map((inc) => ({
        incidentId: inc.id,
        trackingId: inc.trackingId,
        title: inc.title,
        description: inc.description,
        category: inc.category,
        status: inc.status,
        latitude: inc.location.coordinates[1],
        longitude: inc.location.coordinates[0],
        reportCount: inc.reportCount,
      })),
    });

    if (
      !attachToIncidentId &&
      !forceNewIncident &&
      duplicateCheck.matchStatus === 'DUPLICATE' &&
      duplicateCheck.matchedIncidentId
    ) {
      const matchedIncident = await store.findIncidentById(duplicateCheck.matchedIncidentId);
      if (matchedIncident) {
        res.status(409).json({
          code: 'DUPLICATE_DETECTED',
          matchReason: 'LOCATION_TEXT',
          allowFlaggedNewSubmission: true,
          warningMessage: DUPLICATE_WARNING_MESSAGE,
          imageMatch: null,
          duplicate: {
            ...duplicateCheck,
            matchReason: 'LOCATION_TEXT',
            imageMatch: null,
          },
          matchedIncident,
          classification,
        });
        return;
      }
    }

    // Step 3: Upload photos via Cloudinary (or local dev fallback)
    const uploadedImageUrls: string[] = [];
    for (const file of files.slice(0, 5)) {
      const uploaded = await uploadImageBuffer(file.buffer, file.mimetype, 'ecotrack-reports');
      uploadedImageUrls.push(uploaded.url);
    }

    const storedImageHashes = uploadedImageUrls.map((url, idx) => ({
      url,
      sha256: computedHashes[idx]?.sha256 || '',
      dhash: computedHashes[idx]?.dhash || '',
      fileName: computedHashes[idx]?.fileName || `photo-${idx + 1}.jpg`,
    }));

    // MODE A: Attach as additional citizen report to existing incident
    if (attachToIncidentId) {
      const targetIncident = await store.findIncidentById(attachToIncidentId);
      if (!targetIncident) {
        res.status(404).json({ error: 'Target existing incident not found.' });
        return;
      }

      const report = await store.createReport({
        userId: req.user.id,
        reporterName: req.user.name,
        incidentId: targetIncident.id,
        description,
        imageUrls: uploadedImageUrls,
        imageHashes: storedImageHashes,
        location: { type: 'Point', coordinates: [coords.lng, coords.lat] },
        aiCategory: validCategory,
        aiSubcategory: classification.subcategory,
        aiSeverity: classification.preliminarySeverity,
        aiConfidence: classification.confidence,
        aiExplanation: classification.explanation,
        aiEnvironmentalImpact: classification.environmentalImpact,
        aiHumanVerificationRequired: classification.humanVerificationRequired,
        isDemo: false,
      });

      if (storedImageHashes.length > 0) {
        await store.createImageFingerprints(
          storedImageHashes.map((h) => ({
            incidentId: targetIncident.id,
            reportId: report.id,
            imageUrl: h.url,
            fileName: h.fileName,
            sha256: h.sha256,
            dhash: h.dhash,
          }))
        );
      }

      const hoursOpen = Math.max(
        0,
        (Date.now() - new Date(targetIncident.createdAt).getTime()) / (3600 * 1000)
      );
      const priorityResult = await computePriorityViaAiService({
        severity: targetIncident.severity,
        reportCount: targetIncident.reportCount + 1,
        hoursUnresolved: hoursOpen,
        category: targetIncident.category,
        description: targetIncident.description,
        locality: targetIncident.locality,
      });

      const updatedIncident = await store.attachReportToIncident({
        incidentId: targetIncident.id,
        reportId: report.id,
        newImageUrls: uploadedImageUrls,
        newImageHashes: storedImageHashes,
        newPriority: priorityResult.priorityScore,
      });

      await store.createNotification({
        userId: req.user.id,
        title: `Report Linked to ${targetIncident.trackingId}`,
        message: `Your environmental report and ${uploadedImageUrls.length} photo(s) were added to "${targetIncident.title}", raising its citizen report count to ${updatedIncident?.reportCount ?? targetIncident.reportCount + 1}.`,
        incidentId: targetIncident.id,
        type: 'REPORT_SUBMITTED',
        severity: targetIncident.severity,
        locality: targetIncident.locality,
      });

      await notifyAllAuthorities({
        title: `Duplicate Report Linked — ${targetIncident.trackingId}`,
        message: `${req.user.name} linked an additional report (${uploadedImageUrls.length} photo(s)) to "${targetIncident.title}" in ${targetIncident.locality}. Total citizen reports: ${updatedIncident?.reportCount ?? targetIncident.reportCount + 1}.`,
        incidentId: targetIncident.id,
        type: 'DUPLICATE_REPORT',
        severity: targetIncident.severity,
        locality: targetIncident.locality,
      });

      const finalInc = updatedIncident || targetIncident;
      res.status(201).json({
        mode: 'attached',
        trackingId: finalInc.trackingId,
        incident: finalInc,
        assignedOffice: finalInc.assignedOfficeId
          ? {
              id: finalInc.assignedOfficeId,
              name: finalInc.assignedOfficeName,
              locality: finalInc.assignedOfficeLocality,
              distanceKm: finalInc.assignedOfficeDistanceKm,
            }
          : null,
        report,
        classification,
        priorityBreakdown: priorityResult.breakdown,
      });
      return;
    }

    // MODE B: Create brand-new incident + deterministic nearest active office assignment
    const trackingId = generateTrackingId();
    const severity: SeverityLevel = classification.preliminarySeverity;
    const priorityResult = await computePriorityViaAiService({
      severity,
      reportCount: 1,
      hoursUnresolved: 0,
      category: validCategory,
      description,
      locality,
    });

    const nearestOffice = await findNearestActiveOffice(coords.lat, coords.lng);
    const assignedOfficeId = nearestOffice?.office.id || null;
    const assignedOfficeName = nearestOffice?.office.name || 'Unassigned';
    const assignedOfficeLocality = nearestOffice?.office.locality || '';
    const assignedOfficeDistanceKm = nearestOffice ? nearestOffice.distanceKm : null;

    const flaggedByImage = Boolean(forceNewIncident && imageDuplicateMatch);
    const flaggedByLocation =
      duplicateCheck.matchStatus === 'UNCERTAIN' ||
      Boolean(forceNewIncident && duplicateCheck.matchStatus === 'DUPLICATE');
    const needsDuplicateReview = flaggedByImage || flaggedByLocation;
    const possibleDuplicateOf = flaggedByImage
      ? imageDuplicateMatch?.incidentId || null
      : flaggedByLocation
        ? duplicateCheck.matchedIncidentId
        : null;

    const assignmentHistory = nearestOffice
      ? [
          {
            officeId: nearestOffice.office.id,
            officeName: nearestOffice.office.name,
            distanceKm: nearestOffice.distanceKm,
            reason: 'Automatic Haversine GPS nearest active office assignment on report submission',
            assignedBy: 'EcoTrack Nearest-Office Engine',
            timestamp: new Date().toISOString(),
          },
        ]
      : [];

    const incident = await store.createIncident({
      trackingId,
      title: classification.suggestedTitle,
      description,
      category: validCategory,
      subcategory: classification.subcategory,
      severity,
      priority: priorityResult.priorityScore,
      reportCount: 1,
      reportIds: [],
      imageUrls: uploadedImageUrls,
      imageHashes: storedImageHashes,
      location: { type: 'Point', coordinates: [coords.lng, coords.lat] },
      locality,
      address,
      status: 'REPORTED',
      assignedTo: assignedOfficeName,
      assignedOfficeId,
      assignedOfficeName,
      assignedOfficeLocality,
      assignedOfficeDistanceKm,
      aiRoutingRecommendation: classification.routingRecommendation || '',
      assignmentHistory,
      progress: STATUS_PROGRESS_MAP.REPORTED,
      aiConfidence: classification.confidence,
      aiExplanation: classification.explanation,
      aiEnvironmentalImpact: classification.environmentalImpact,
      humanVerificationRequired: classification.humanVerificationRequired,
      needsDuplicateReview,
      possibleDuplicateOf,
      latestAuthorityRemarks: '',
      isDemo: false,
    });

    const report = await store.createReport({
      userId: req.user.id,
      reporterName: req.user.name,
      incidentId: incident.id,
      description,
      imageUrls: uploadedImageUrls,
      imageHashes: storedImageHashes,
      location: { type: 'Point', coordinates: [coords.lng, coords.lat] },
      aiCategory: validCategory,
      aiSubcategory: classification.subcategory,
      aiSeverity: severity,
      aiConfidence: classification.confidence,
      aiExplanation: classification.explanation,
      aiEnvironmentalImpact: classification.environmentalImpact,
      aiHumanVerificationRequired: classification.humanVerificationRequired,
      isDemo: false,
    });

    if (storedImageHashes.length > 0) {
      await store.createImageFingerprints(
        storedImageHashes.map((h) => ({
          incidentId: incident.id,
          reportId: report.id,
          imageUrl: h.url,
          fileName: h.fileName,
          sha256: h.sha256,
          dhash: h.dhash,
        }))
      );
    }

    const finalizedIncident = await store.updateIncident(incident.id, {
      reportIds: [report.id],
    });

    const officeRemark = nearestOffice
      ? ` Auto-assigned to nearest office: ${nearestOffice.office.name} (${nearestOffice.distanceKm} km away).`
      : '';

    const reviewRemark = flaggedByImage
      ? ` Flagged for authority review due to ${
          imageDuplicateMatch?.matchType === 'EXACT' ? 'exact' : 'visual'
        } image similarity (${Math.round((imageDuplicateMatch?.similarity || 0) * 100)}%).`
      : flaggedByLocation && duplicateCheck.matchedTrackingId
        ? ` Flagged for authority duplicate review against nearby incident ${duplicateCheck.matchedTrackingId}.`
        : '';

    await store.createStatusHistory({
      incidentId: incident.id,
      oldStatus: 'REPORTED',
      newStatus: 'REPORTED',
      updatedBy: req.user.id,
      updatedByName: req.user.name,
      remarks: `Incident submitted (${trackingId}) and triaged by EcoTrack AI.${officeRemark}${reviewRemark}`,
    });

    await store.createNotification({
      userId: req.user.id,
      title: `Your report has been received — ${trackingId}`,
      message: `Your environmental report "${incident.title}" was logged with preliminary severity ${severity} and routed to ${assignedOfficeName}${
        assignedOfficeDistanceKm !== null ? ` (${assignedOfficeDistanceKm} km away)` : ''
      }.`,
      incidentId: incident.id,
      type: 'REPORT_SUBMITTED',
      severity,
      locality,
    });

    await notifyAllAuthorities({
      title: `New Citizen Report — ${trackingId}`,
      message: `${req.user.name} reported "${incident.title}" in ${locality} (${severity} severity). Assigned to ${assignedOfficeName}${
        assignedOfficeDistanceKm !== null ? ` (${assignedOfficeDistanceKm} km)` : ''
      }.`,
      incidentId: incident.id,
      type: 'NEW_CITIZEN_REPORT',
      severity,
      locality,
    });

    if (severity === 'CRITICAL') {
      await notifyAllAuthorities({
        title: `Critical Incident Alert — ${trackingId}`,
        message: `CRITICAL environmental incident "${incident.title}" reported in ${locality}. Assigned to ${assignedOfficeName} for immediate dispatch.`,
        incidentId: incident.id,
        type: 'CRITICAL_INCIDENT_ALERT',
        severity,
        locality,
      });
    }

    if (needsDuplicateReview) {
      await notifyAllAuthorities({
        title: `Possible Duplicate Flagged — ${trackingId}`,
        message: flaggedByImage
          ? `Report ${trackingId} in ${locality} uploaded a photograph flagged for duplicate review (${Math.round(
              (imageDuplicateMatch?.similarity || 0) * 100
            )}% visual similarity).`
          : `New report ${trackingId} in ${locality} was flagged for duplicate review against nearby incident ${duplicateCheck.matchedTrackingId || 'on record'}.`,
        incidentId: incident.id,
        type: 'DUPLICATE_REPORT',
        severity,
        locality,
      });
    }

    res.status(201).json({
      mode: 'created',
      trackingId,
      incident: finalizedIncident || incident,
      assignedOffice: nearestOffice
        ? {
            id: nearestOffice.office.id,
            name: nearestOffice.office.name,
            locality: nearestOffice.office.locality,
            distanceKm: nearestOffice.distanceKm,
          }
        : null,
      report,
      classification,
      duplicateReviewFlagged: needsDuplicateReview,
      priorityBreakdown: priorityResult.breakdown,
    });
  } catch (err) {
    console.error('[Reports Submit]', err);
    res.status(500).json({ error: 'Failed to submit environmental report.' });
  }
}

export async function getMyReports(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const reports = await store.listReportsByUser(req.user.id);
    const enriched = await Promise.all(
      reports.map(async (r) => {
        const incident = await store.findIncidentById(r.incidentId);
        return {
          ...r,
          incident: incident
            ? {
                id: incident.id,
                trackingId: incident.trackingId,
                title: incident.title,
                status: incident.status,
                severity: incident.severity,
                progress: incident.progress,
                locality: incident.locality,
                reportCount: incident.reportCount,
                assignedOfficeName: incident.assignedOfficeName,
                assignedOfficeDistanceKm: incident.assignedOfficeDistanceKm,
              }
            : null,
        };
      })
    );

    res.json({ reports: enriched });
  } catch (err) {
    console.error('[Reports My]', err);
    res.status(500).json({ error: 'Failed to fetch your reports.' });
  }
}
