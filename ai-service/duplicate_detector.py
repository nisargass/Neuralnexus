import math
import re
from typing import Dict, List, Set

from schemas import DuplicateCandidateScore, DuplicateCheckRequest, DuplicateCheckResponse

STOP_WORDS: Set[str] = {
    "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
    "in", "on", "at", "to", "for", "of", "with", "by", "from", "near",
    "and", "or", "but", "this", "that", "these", "those", "there", "here",
    "very", "much", "many", "lot", "lots", "some", "issue", "problem",
    "report", "reported", "please", "help", "urgent", "area", "place",
}

COMPATIBLE_CATEGORIES: Dict[str, Set[str]] = {
    "GARBAGE_DUMPING": {"GARBAGE_DUMPING", "PLASTIC_POLLUTION"},
    "PLASTIC_POLLUTION": {"PLASTIC_POLLUTION", "GARBAGE_DUMPING", "LAKE_WATERBODY_POLLUTION"},
    "SEWAGE_WATER_POLLUTION": {"SEWAGE_WATER_POLLUTION", "LAKE_WATERBODY_POLLUTION"},
    "LAKE_WATERBODY_POLLUTION": {"LAKE_WATERBODY_POLLUTION", "SEWAGE_WATER_POLLUTION", "PLASTIC_POLLUTION"},
    "WATER_LEAKAGE": {"WATER_LEAKAGE"},
    "AIR_POLLUTION_BURNING": {"AIR_POLLUTION_BURNING"},
    "SOIL_CONTAMINATION": {"SOIL_CONTAMINATION", "GARBAGE_DUMPING"},
    "ILLEGAL_TREE_CUTTING": {"ILLEGAL_TREE_CUTTING"},
}

ACTIVE_STATUSES = {"REPORTED", "VERIFIED", "IN_PROGRESS"}


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_m = 6371000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return earth_radius_m * c


def normalize_tokens(text: str) -> Set[str]:
    words = re.findall(r"[a-z0-9]{3,}", text.lower())
    return {w for w in words if w not in STOP_WORDS}


def char_trigrams(text: str) -> Set[str]:
    cleaned = re.sub(r"[^a-z0-9 ]+", " ", text.lower())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if len(cleaned) < 3:
        return {cleaned} if cleaned else set()
    return {cleaned[i : i + 3] for i in range(len(cleaned) - 2)}


def compute_text_similarity(text_a: str, text_b: str) -> float:
    tokens_a = normalize_tokens(text_a)
    tokens_b = normalize_tokens(text_b)
    if tokens_a and tokens_b:
        token_jaccard = len(tokens_a & tokens_b) / len(tokens_a | tokens_b)
    else:
        token_jaccard = 0.0

    tri_a = char_trigrams(text_a)
    tri_b = char_trigrams(text_b)
    if tri_a and tri_b:
        tri_dice = (2.0 * len(tri_a & tri_b)) / (len(tri_a) + len(tri_b))
    else:
        tri_dice = 0.0

    return round(0.65 * token_jaccard + 0.35 * tri_dice, 4)


def categories_compatible(cat_a: str, cat_b: str) -> bool:
    if cat_a == cat_b:
        return True
    allowed = COMPATIBLE_CATEGORIES.get(cat_a, {cat_a})
    return cat_b in allowed


def hamming_distance_64(hex_a: str, hex_b: str) -> int:
    if not hex_a or not hex_b or len(hex_a) != 16 or len(hex_b) != 16:
        return 64
    try:
        return (int(hex_a, 16) ^ int(hex_b, 16)).bit_count()
    except ValueError:
        return 64


def detect_duplicates(payload: DuplicateCheckRequest) -> DuplicateCheckResponse:
    # 1. Check exact SHA-256 and perceptual dHash image matches across existing incidents
    if payload.uploaded_image_hashes:
        best_similar = None
        for up in payload.uploaded_image_hashes:
            for inc in payload.existing_incidents:
                for ex in inc.image_hashes:
                    if up.sha256 and ex.sha256 and up.sha256 == ex.sha256:
                        return DuplicateCheckResponse(
                            is_duplicate=True,
                            match_status="DUPLICATE",
                            matched_incident_id=inc.incident_id,
                            matched_tracking_id=inc.tracking_id,
                            distance_meters=round(
                                haversine_meters(payload.latitude, payload.longitude, inc.latitude, inc.longitude),
                                2,
                            ),
                            text_similarity=1.0,
                            reason=f"Exact photograph match (SHA-256) with existing incident {inc.tracking_id}.",
                            candidates=[],
                        )
                    dist = hamming_distance_64(up.dhash, ex.dhash)
                    sim = round((64 - dist) / 64.0, 4)
                    if sim >= payload.image_similarity_threshold:
                        if best_similar is None or sim > best_similar[0]:
                            best_similar = (sim, inc)
        if best_similar is not None:
            sim, inc = best_similar
            return DuplicateCheckResponse(
                is_duplicate=True,
                match_status="DUPLICATE",
                matched_incident_id=inc.incident_id,
                matched_tracking_id=inc.tracking_id,
                distance_meters=round(
                    haversine_meters(payload.latitude, payload.longitude, inc.latitude, inc.longitude),
                    2,
                ),
                text_similarity=sim,
                reason=f"Visually similar photograph ({int(sim * 100)}% dHash similarity) matches incident {inc.tracking_id}; flagged for review.",
                candidates=[],
            )

    scored: List[DuplicateCandidateScore] = []

    for inc in payload.existing_incidents:
        if inc.status.upper() not in ACTIVE_STATUSES:
            continue

        distance = round(
            haversine_meters(payload.latitude, payload.longitude, inc.latitude, inc.longitude),
            2,
        )
        if distance > payload.proximity_threshold_meters * 1.5:
            continue

        compatible = categories_compatible(payload.category, inc.category)
        if not compatible:
            continue

        combined_existing = f"{inc.title} {inc.description}"
        similarity = compute_text_similarity(payload.description, combined_existing)

        exact_category = payload.category == inc.category
        within_primary_radius = distance <= payload.proximity_threshold_meters

        if within_primary_radius and (
            similarity >= payload.similarity_threshold
            or (exact_category and distance <= min(35.0, payload.proximity_threshold_meters * 0.4) and similarity >= payload.uncertain_threshold)
        ):
            status = "DUPLICATE"
        elif within_primary_radius and (
            similarity >= payload.uncertain_threshold or (exact_category and distance <= 50.0)
        ):
            status = "UNCERTAIN"
        elif distance <= payload.proximity_threshold_meters * 1.5 and exact_category and similarity >= payload.similarity_threshold + 0.12:
            status = "UNCERTAIN"
        else:
            status = "UNIQUE"

        if status != "UNIQUE":
            scored.append(
                DuplicateCandidateScore(
                    incident_id=inc.incident_id,
                    tracking_id=inc.tracking_id,
                    title=inc.title,
                    distance_meters=distance,
                    text_similarity=similarity,
                    category_compatible=compatible,
                    match_status=status,
                )
            )

    scored.sort(
        key=lambda item: (
            0 if item.match_status == "DUPLICATE" else 1,
            -item.text_similarity,
            item.distance_meters,
        )
    )

    if not scored:
        return DuplicateCheckResponse(
            is_duplicate=False,
            match_status="UNIQUE",
            reason="No active compatible environmental incident found within configured proximity threshold.",
            candidates=[],
        )

    best = scored[0]
    if best.match_status == "DUPLICATE":
        return DuplicateCheckResponse(
            is_duplicate=True,
            match_status="DUPLICATE",
            matched_incident_id=best.incident_id,
            matched_tracking_id=best.tracking_id,
            distance_meters=best.distance_meters,
            text_similarity=best.text_similarity,
            reason=(
                f"Active compatible incident {best.tracking_id} found {best.distance_meters:.1f}m away "
                f"with {int(best.text_similarity * 100)}% textual similarity."
            ),
            candidates=scored[:5],
        )

    return DuplicateCheckResponse(
        is_duplicate=False,
        match_status="UNCERTAIN",
        matched_incident_id=best.incident_id,
        matched_tracking_id=best.tracking_id,
        distance_meters=best.distance_meters,
        text_similarity=best.text_similarity,
        reason=(
            f"Nearby compatible incident {best.tracking_id} ({best.distance_meters:.1f}m away) "
            "has moderate similarity; flagged for admin duplicate review."
        ),
        candidates=scored[:5],
    )
