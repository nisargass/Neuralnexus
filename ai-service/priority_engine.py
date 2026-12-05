import math
from typing import Dict

from schemas import PriorityBreakdown, PriorityRequest, PriorityResponse

# Strict tier bands guarantee CRITICAL > HIGH > MODERATE > LOW at all times.
# Maximum within-tier boost is strictly capped below 980 points.
SEVERITY_TIER_BASE: Dict[str, int] = {
    "CRITICAL": 4000,
    "HIGH": 3000,
    "MODERATE": 2000,
    "LOW": 1000,
}

CATEGORY_IMPACT_WEIGHTS: Dict[str, float] = {
    "SEWAGE_WATER_POLLUTION": 0.95,
    "LAKE_WATERBODY_POLLUTION": 0.92,
    "SOIL_CONTAMINATION": 0.88,
    "AIR_POLLUTION_BURNING": 0.85,
    "WATER_LEAKAGE": 0.72,
    "ILLEGAL_TREE_CUTTING": 0.78,
    "PLASTIC_POLLUTION": 0.65,
    "GARBAGE_DUMPING": 0.60,
}

SENSITIVE_KEYWORDS = (
    "lake",
    "river",
    "pond",
    "reservoir",
    "wetland",
    "drinking water",
    "water source",
    "canal",
    "stream",
    "creek",
    "school",
    "hospital",
    "clinic",
    "sanctuary",
    "reserve",
    "watershed",
    "park",
)


def detect_sensitive_location(description: str, locality: str, category: str) -> bool:
    if category == "LAKE_WATERBODY_POLLUTION":
        return True
    haystack = f"{description} {locality}".lower()
    return any(keyword in haystack for keyword in SENSITIVE_KEYWORDS)


def compute_priority(payload: PriorityRequest) -> PriorityResponse:
    tier_base = SEVERITY_TIER_BASE[payload.severity]

    # Independent citizen reports boost priority within the same severity tier (max 350)
    extra_reports = max(0, payload.report_count - 1)
    report_boost = min(350.0, math.log2(payload.report_count) * 85.0 + extra_reports * 15.0)

    # Environmental impact score (max 240)
    impact_ratio = (
        payload.environmental_impact_score
        if payload.environmental_impact_score is not None
        else CATEGORY_IMPACT_WEIGHTS.get(payload.category, 0.55)
    )
    impact_boost = min(240.0, max(0.0, impact_ratio) * 240.0)

    # Duration unresolved boost (max 200 over ~80 hours)
    duration_boost = min(200.0, max(0.0, payload.hours_unresolved) * 2.5)

    # Sensitive location boost (180)
    sensitive_detected = payload.near_sensitive_location or detect_sensitive_location(
        payload.description, payload.locality, payload.category
    )
    sensitive_boost = 180.0 if sensitive_detected else 0.0

    within_tier_total = min(970.0, report_boost + impact_boost + duration_boost + sensitive_boost)
    priority_score = round(tier_base + within_tier_total, 2)

    return PriorityResponse(
        priority_score=priority_score,
        severity_tier_base=tier_base,
        breakdown=PriorityBreakdown(
            severity_tier_base=tier_base,
            report_count_boost=round(report_boost, 2),
            environmental_impact_boost=round(impact_boost, 2),
            duration_unresolved_boost=round(duration_boost, 2),
            sensitive_location_boost=round(sensitive_boost, 2),
            sensitive_location_detected=sensitive_detected,
        ),
    )
