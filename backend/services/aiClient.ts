import { GoogleGenAI, Type } from '@google/genai';
import {
  ENVIRONMENTAL_CATEGORIES,
  EnvironmentalCategory,
  SEVERITY_LEVELS,
  SeverityLevel,
} from '../constants.ts';
import {
  CandidateIncidentInput,
  DuplicateDetectionResult,
  runDuplicateDetection,
} from './duplicateDetector.ts';
import {
  computeDeterministicPriority,
  PriorityInput,
  PriorityResult,
} from './priorityEngine.ts';

export interface ClassificationImageInput {
  mimeType: string;
  dataBase64: string;
}

export interface ClassificationResult {
  isEnvironmental: boolean;
  category: EnvironmentalCategory | 'NON_ENVIRONMENTAL';
  subcategory: string;
  suggestedTitle: string;
  preliminarySeverity: SeverityLevel;
  confidence: number;
  explanation: string;
  environmentalImpact: string;
  routingRecommendation?: string;
  humanVerificationRequired: boolean;
  limitationsNote: string;
  provider: 'fastapi-ai-service' | 'server-gemini-sdk';
}

const SYSTEM_INSTRUCTION = `You are EcoTrack AI, an environmental incident triage analyst for a municipal environmental protection platform.

Classify citizen-submitted environmental incident descriptions and optional field photographs into a strict structured JSON report.

Allowed environmental categories (strictly environmental issues ONLY):
- GARBAGE_DUMPING: Garbage dumping, illegal waste piles, overflowing municipal bins.
- PLASTIC_POLLUTION: Accumulated single-use plastic waste, plastic dumping in drains/parks/waterways.
- SEWAGE_WATER_POLLUTION: Raw sewage overflow, greywater discharge, visible effluent entering drains or waterways.
- WATER_LEAKAGE: Ruptured water mains, continuous clean water pipe leakage and wastage.
- AIR_POLLUTION_BURNING: Open waste burning, dense industrial or garbage smoke, visible air pollution plumes.
- LAKE_WATERBODY_POLLUTION: Algae blooms, foaming, floating debris, runoff contaminating lakes, ponds, rivers, or wetlands.
- SOIL_CONTAMINATION: Oil/chemical spills on ground, visibly stained/dumped industrial sludge on soil.
- ILLEGAL_TREE_CUTTING: Unauthorized felling of mature trees, green-space encroachment, park canopy destruction.
- NON_ENVIRONMENTAL: Use ONLY if the report is unrelated to the environment (e.g., potholes, broken streetlights, traffic signals). Set is_environmental=false.

CRITICAL SCIENTIFIC INTEGRITY RULES:
1. NEVER claim that an image alone establishes chemical toxicity, heavy metal levels, bacterial load, or exact pollutant concentrations.
2. Always include an honest limitations_note stating that visual analysis provides preliminary triage only and field/lab testing is required to confirm chemical toxicity or pollutant concentration.
3. Set human_verification_required=true whenever category involves SEWAGE_WATER_POLLUTION, SOIL_CONTAMINATION, LAKE_WATERBODY_POLLUTION, or ILLEGAL_TREE_CUTTING, or when severity is HIGH/CRITICAL, or when confidence < 0.78, or when no photo is attached.
4. Keep suggested_title concise (5-12 words), clear, factual, and plain-language.
5. Provide a concise routing_recommendation (1 sentence) suggesting which municipal field crew or equipment should respond (e.g., water quality sampling unit, solid waste crew, urban forestry patrol). Do NOT guess GPS distances; office jurisdiction is assigned deterministically by GPS coordinates.`;

function getAiServiceUrl(): string | null {
  const url = (process.env.AI_SERVICE_URL || '').trim().replace(/\/+$/, '');
  return url || null;
}

export async function classifyEnvironmentalIncident(params: {
  description: string;
  locality?: string;
  latitude?: number;
  longitude?: number;
  images?: ClassificationImageInput[];
}): Promise<ClassificationResult> {
  const aiServiceUrl = getAiServiceUrl();

  // 1. Primary Architecture: Express Backend -> FastAPI AI Service -> Gemini API
  if (aiServiceUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      const resp = await fetch(`${aiServiceUrl}/ai/classify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: params.description,
          locality: params.locality || null,
          latitude: params.latitude ?? null,
          longitude: params.longitude ?? null,
          images: (params.images || []).slice(0, 4).map((img) => ({
            mime_type: img.mimeType,
            data_base64: img.dataBase64,
          })),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (resp.ok) {
        const data = (await resp.json()) as Record<string, unknown>;
        return {
          isEnvironmental: Boolean(data.is_environmental),
          category: String(data.category) as ClassificationResult['category'],
          subcategory: String(data.subcategory || 'General Environmental Issue'),
          suggestedTitle: String(data.suggested_title || 'Environmental Incident Report'),
          preliminarySeverity: String(data.preliminary_severity) as SeverityLevel,
          confidence: Number(data.confidence ?? 0.7),
          explanation: String(data.explanation || ''),
          environmentalImpact: String(data.environmental_impact || ''),
          routingRecommendation: String(data.routing_recommendation || ''),
          humanVerificationRequired: Boolean(data.human_verification_required),
          limitationsNote: String(
            data.limitations_note ||
              'Visual inspection provides preliminary triage only and cannot establish chemical toxicity or exact pollutant concentration.'
          ),
          provider: 'fastapi-ai-service',
        };
      }

      // If FastAPI explicitly returned a 4xx/5xx (e.g. missing GEMINI_API_KEY), surface it cleanly
      const errBody = await resp.text();
      if (resp.status === 503 || resp.status === 400) {
        throw new Error(`AI Service error (${resp.status}): ${errBody}`);
      }
    } catch (err) {
      // Only fall back to in-process Gemini SDK when FastAPI is unreachable (e.g. single-container sandbox preview)
      const isNetworkFailure =
        err instanceof Error &&
        (err.name === 'AbortError' ||
          err.message.includes('ECONNREFUSED') ||
          err.message.includes('fetch failed'));
      if (!isNetworkFailure) {
        throw err;
      }
      console.warn(
        `[EcoTrack AI] FastAPI service at ${aiServiceUrl} unreachable; using server-side @google/genai SDK.`
      );
    }
  }

  // 2. Server-side @google/genai execution (never exposes GEMINI_API_KEY to browser)
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const configErr = new Error(
      'Gemini AI classification is unavailable because GEMINI_API_KEY is not configured on the server.'
    );
    (configErr as Error & { statusCode?: number }).statusCode = 503;
    throw configErr;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const modelName = (process.env.GEMINI_MODEL || 'gemini-4-hydrogen').trim();
  const parts: Array<
    | { inlineData: { mimeType: string; data: string } }
    | { text: string }
  > = [];

  for (const img of (params.images || []).slice(0, 4)) {
    parts.push({
      inlineData: {
        mimeType: img.mimeType || 'image/jpeg',
        data: img.dataBase64,
      },
    });
  }

  let locationContext = '';
  if (params.locality) locationContext += `\nReported Locality: ${params.locality}`;
  if (typeof params.latitude === 'number' && typeof params.longitude === 'number') {
    locationContext += `\nGPS Coordinates: ${params.latitude.toFixed(6)}, ${params.longitude.toFixed(6)}`;
  }

  parts.push({
    text: `Citizen Incident Description:\n${params.description.trim()}${locationContext}\nAttached Photos Count: ${(params.images || []).length}\n\nAnalyze the description and any attached images, then return the structured JSON classification.`,
  });

  const response = await ai.models.generateContent({
    model: modelName,
    contents: { parts },
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          is_environmental: { type: Type.BOOLEAN },
          category: {
            type: Type.STRING,
            enum: [...ENVIRONMENTAL_CATEGORIES, 'NON_ENVIRONMENTAL'],
          },
          subcategory: { type: Type.STRING },
          suggested_title: { type: Type.STRING },
          preliminary_severity: {
            type: Type.STRING,
            enum: [...SEVERITY_LEVELS],
          },
          confidence: { type: Type.NUMBER },
          explanation: { type: Type.STRING },
          environmental_impact: { type: Type.STRING },
          routing_recommendation: { type: Type.STRING },
          human_verification_required: { type: Type.BOOLEAN },
          limitations_note: { type: Type.STRING },
        },
        required: [
          'is_environmental',
          'category',
          'subcategory',
          'suggested_title',
          'preliminary_severity',
          'confidence',
          'explanation',
          'environmental_impact',
          'routing_recommendation',
          'human_verification_required',
          'limitations_note',
        ],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Gemini API returned an empty classification response.');
  }

  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  const category = String(parsed.category || 'GARBAGE_DUMPING') as ClassificationResult['category'];
  const severity = SEVERITY_LEVELS.includes(String(parsed.preliminary_severity) as SeverityLevel)
    ? (String(parsed.preliminary_severity) as SeverityLevel)
    : 'MODERATE';

  return {
    isEnvironmental: Boolean(parsed.is_environmental),
    category,
    subcategory: String(parsed.subcategory || 'General Environmental Concern'),
    suggestedTitle: String(parsed.suggested_title || 'Reported Environmental Incident'),
    preliminarySeverity: severity,
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence ?? 0.72))),
    explanation: String(parsed.explanation || 'Preliminary environmental triage completed.'),
    environmentalImpact: String(
      parsed.environmental_impact || 'Requires municipal field inspection to assess full environmental impact.'
    ),
    routingRecommendation: String(parsed.routing_recommendation || ''),
    humanVerificationRequired: Boolean(parsed.human_verification_required ?? true),
    limitationsNote: String(
      parsed.limitations_note ||
        'Visual assessment provides preliminary triage only and cannot establish chemical toxicity or exact pollutant concentration.'
    ),
    provider: 'server-gemini-sdk',
  };
}

export async function checkDuplicatesViaAiService(params: {
  latitude: number;
  longitude: number;
  category: string;
  description: string;
  existingIncidents: CandidateIncidentInput[];
}): Promise<DuplicateDetectionResult> {
  const aiServiceUrl = getAiServiceUrl();
  if (aiServiceUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(`${aiServiceUrl}/ai/duplicates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: params.latitude,
          longitude: params.longitude,
          category: params.category,
          description: params.description,
          proximity_threshold_meters: Number(process.env.DUPLICATE_RADIUS_METERS || 100),
          similarity_threshold: Number(process.env.DUPLICATE_SIMILARITY_THRESHOLD || 0.32),
          uncertain_threshold: Number(process.env.DUPLICATE_UNCERTAIN_THRESHOLD || 0.18),
          existing_incidents: params.existingIncidents.map((i) => ({
            incident_id: i.incidentId,
            tracking_id: i.trackingId,
            title: i.title,
            description: i.description,
            category: i.category,
            status: i.status,
            latitude: i.latitude,
            longitude: i.longitude,
            report_count: i.reportCount,
          })),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const data = (await resp.json()) as Record<string, unknown>;
        return {
          isDuplicate: Boolean(data.is_duplicate),
          matchStatus: String(data.match_status) as DuplicateDetectionResult['matchStatus'],
          matchedIncidentId: (data.matched_incident_id as string) || null,
          matchedTrackingId: (data.matched_tracking_id as string) || null,
          distanceMeters: typeof data.distance_meters === 'number' ? data.distance_meters : null,
          textSimilarity: typeof data.text_similarity === 'number' ? data.text_similarity : null,
          reason: String(data.reason || ''),
          candidates: Array.isArray(data.candidates)
            ? data.candidates.map((c: Record<string, unknown>) => ({
                incidentId: String(c.incident_id),
                trackingId: String(c.tracking_id),
                title: String(c.title),
                distanceMeters: Number(c.distance_meters),
                textSimilarity: Number(c.text_similarity),
                categoryCompatible: Boolean(c.category_compatible),
                matchStatus: String(c.match_status) as 'DUPLICATE' | 'UNCERTAIN' | 'UNIQUE',
              }))
            : [],
        };
      }
    } catch {
      // Fallback to identical local TypeScript duplicate detector
    }
  }
  return runDuplicateDetection(params);
}

export async function computePriorityViaAiService(input: PriorityInput): Promise<PriorityResult> {
  const aiServiceUrl = getAiServiceUrl();
  if (aiServiceUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const resp = await fetch(`${aiServiceUrl}/ai/priority`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          severity: input.severity,
          report_count: input.reportCount,
          hours_unresolved: input.hoursUnresolved,
          category: input.category,
          description: input.description || '',
          locality: input.locality || '',
          near_sensitive_location: Boolean(input.nearSensitiveLocation),
          environmental_impact_score: input.environmentalImpactScore ?? null,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (resp.ok) {
        const data = (await resp.json()) as Record<string, unknown>;
        const bd = (data.breakdown || {}) as Record<string, unknown>;
        return {
          priorityScore: Number(data.priority_score),
          severityTierBase: Number(data.severity_tier_base),
          breakdown: {
            severityTierBase: Number(bd.severity_tier_base),
            reportCountBoost: Number(bd.report_count_boost),
            environmentalImpactBoost: Number(bd.environmental_impact_boost),
            durationUnresolvedBoost: Number(bd.duration_unresolved_boost),
            sensitiveLocationBoost: Number(bd.sensitive_location_boost),
            sensitiveLocationDetected: Boolean(bd.sensitive_location_detected),
          },
        };
      }
    } catch {
      // Fallback to identical local deterministic priority engine
    }
  }
  return computeDeterministicPriority(input);
}
