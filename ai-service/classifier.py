import base64
import json
import os
from typing import Any, List

from fastapi import HTTPException
from google import genai
from google.genai import types

from schemas import ClassifyRequest, ClassifyResponse

SYSTEM_INSTRUCTION = """You are EcoTrack AI, an environmental incident triage analyst for a municipal environmental protection platform.

Your task is to classify citizen-submitted environmental incident descriptions and optional field photographs into a strict structured JSON report.

Allowed environmental categories (strictly environmental issues ONLY):
- GARBAGE_DUMPING: Garbage dumping, illegal waste piles, overflowing municipal bins.
- PLASTIC_POLLUTION: Accumulated single-use plastic waste, plastic dumping in drains/parks/waterways.
- SEWAGE_WATER_POLLUTION: Raw sewage overflow, greywater discharge, visible effluent entering drains or waterways.
- WATER_LEAKAGE: Ruptured water mains, continuous clean water pipe leakage and wastage.
- AIR_POLLUTION_BURNING: Open waste burning, dense industrial or garbage smoke, visible air pollution plumes.
- LAKE_WATERBODY_POLLUTION: Algae blooms, foaming, floating debris, runoff contaminating lakes, ponds, rivers, or wetlands.
- SOIL_CONTAMINATION: Oil/chemical spills on ground, visibly stained/dumped industrial sludge on soil.
- ILLEGAL_TREE_CUTTING: Unauthorized felling of mature trees, green-space encroachment, park canopy destruction.
- NON_ENVIRONMENTAL: Use ONLY if the report is unrelated to the environment (e.g., road potholes, broken streetlights, traffic signals). Set is_environmental=false.

CRITICAL SCIENTIFIC INTEGRITY RULES:
1. NEVER claim that a photograph alone proves chemical toxicity, heavy metal levels, bacterial load, or exact pollutant concentrations (ppm/mg/L).
2. Always include an honest limitations_note stating that visual assessment provides preliminary triage only and laboratory/field testing is required to confirm chemical toxicity or pollutant concentration.
3. Set human_verification_required=true whenever:
   - Category involves SEWAGE_WATER_POLLUTION, SOIL_CONTAMINATION, LAKE_WATERBODY_POLLUTION, or ILLEGAL_TREE_CUTTING, OR
   - Preliminary severity is HIGH or CRITICAL, OR
   - No photo was provided, OR
   - Confidence is below 0.78.
4. Severity guidelines:
   - CRITICAL: Active contamination of drinking water/lakes/rivers, heavy toxic smoke near residences/schools, large raw sewage discharge, or large-scale illegal clearing.
   - HIGH: Major water main wastage, large overflowing waste heaps, active open burning, significant drain blockage with sewage/plastic.
   - MODERATE: Localized garbage pile, moderate plastic littering, smaller leak, localized green-space damage.
   - LOW: Minor litter accumulation, early-stage overflowing bin, minor localized issue with low immediate spread risk.
5. Keep suggested_title concise (5-12 words), clear, factual, and free of sensationalism.
6. Provide a concise routing_recommendation (1 sentence) suggesting which municipal unit or field equipment should respond (e.g., water sampling unit, solid waste crew, urban forestry patrol). Do NOT guess GPS distances; regional office jurisdiction is assigned deterministically by GPS coordinates.
"""


def classify_incident(payload: ClassifyRequest) -> ClassifyResponse:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key or api_key == "MY_GEMINI_API_KEY":
        raise HTTPException(
            status_code=503,
            detail=(
                "Gemini AI service is not configured: GEMINI_API_KEY environment variable "
                "is missing. Configure GEMINI_API_KEY on the AI service to enable multimodal classification."
            ),
        )

    model_name = (os.getenv("GEMINI_MODEL") or "gemini-4-hydrogen").strip()
    client = genai.Client(api_key=api_key)

    parts: List[Any] = []
    for img in payload.images[:4]:
        try:
            raw_bytes = base64.b64decode(img.data_base64)
            parts.append(
                types.Part.from_bytes(
                    data=raw_bytes,
                    mime_type=img.mime_type or "image/jpeg",
                )
            )
        except Exception as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid base64 image payload supplied for classification: {exc}",
            )

    location_context = ""
    if payload.locality:
        location_context += f"\nReported Locality: {payload.locality}"
    if payload.latitude is not None and payload.longitude is not None:
        location_context += f"\nGPS Coordinates: {payload.latitude:.6f}, {payload.longitude:.6f}"

    prompt = (
        f"Citizen Incident Description:\n{payload.description.strip()}"
        f"{location_context}\n"
        f"Attached Photos Count: {len(payload.images)}\n\n"
        "Analyze the description and any attached images, then return the structured JSON classification."
    )
    parts.append(prompt)

    try:
        response = client.models.generate_content(
            model=model_name,
            contents=parts,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                response_mime_type="application/json",
                response_schema=ClassifyResponse,
            ),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini API classification request failed: {str(exc)}",
        )

    raw_text = (response.text or "").strip()
    if not raw_text:
        raise HTTPException(
            status_code=502,
            detail="Gemini API returned an empty classification response.",
        )

    try:
        parsed = json.loads(raw_text)
        result = ClassifyResponse.model_validate(parsed)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini API response did not match required classification schema: {exc}",
        )

    return result
