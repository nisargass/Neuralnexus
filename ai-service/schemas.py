from typing import List, Literal, Optional
from pydantic import BaseModel, Field

EnvironmentalCategory = Literal[
    "GARBAGE_DUMPING",
    "PLASTIC_POLLUTION",
    "SEWAGE_WATER_POLLUTION",
    "WATER_LEAKAGE",
    "AIR_POLLUTION_BURNING",
    "LAKE_WATERBODY_POLLUTION",
    "SOIL_CONTAMINATION",
    "ILLEGAL_TREE_CUTTING",
    "NON_ENVIRONMENTAL",
]

SeverityLevel = Literal["LOW", "MODERATE", "HIGH", "CRITICAL"]


class ImageInput(BaseModel):
    mime_type: str = Field(default="image/jpeg", description="MIME type of uploaded image")
    data_base64: str = Field(..., description="Base64-encoded image bytes without data URL prefix")


class ClassifyRequest(BaseModel):
    description: str = Field(..., min_length=5, max_length=4000)
    locality: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    images: List[ImageInput] = Field(default_factory=list)


class ClassifyResponse(BaseModel):
    is_environmental: bool = Field(
        ...,
        description="False if the report describes a non-environmental civic issue such as potholes or streetlights.",
    )
    category: EnvironmentalCategory
    subcategory: str = Field(..., min_length=2, max_length=120)
    suggested_title: str = Field(..., min_length=5, max_length=140)
    preliminary_severity: SeverityLevel
    confidence: float = Field(..., ge=0.0, le=1.0)
    explanation: str = Field(..., min_length=10, max_length=600)
    environmental_impact: str = Field(..., min_length=10, max_length=600)
    routing_recommendation: str = Field(
        default="",
        max_length=400,
        description="Advisory recommendation of municipal crew or field equipment needed; does not replace GPS nearest-office routing.",
    )
    human_verification_required: bool
    limitations_note: str = Field(
        ...,
        description="Explicit note stating that visual inspection alone cannot verify chemical toxicity or pollutant concentration.",
    )


class ImageHashInput(BaseModel):
    sha256: str = ""
    dhash: str = ""
    file_name: str = ""


class CandidateIncident(BaseModel):
    incident_id: str
    tracking_id: str
    title: str
    description: str
    category: str
    status: str
    latitude: float
    longitude: float
    report_count: int = 1
    image_hashes: List[ImageHashInput] = Field(default_factory=list)


class DuplicateCheckRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    category: str
    description: str
    uploaded_image_hashes: List[ImageHashInput] = Field(default_factory=list)
    existing_incidents: List[CandidateIncident] = Field(default_factory=list)
    proximity_threshold_meters: float = Field(default=100.0, gt=0.0, le=5000.0)
    similarity_threshold: float = Field(default=0.32, ge=0.0, le=1.0)
    uncertain_threshold: float = Field(default=0.18, ge=0.0, le=1.0)
    image_similarity_threshold: float = Field(default=0.86, ge=0.5, le=1.0)


class DuplicateCandidateScore(BaseModel):
    incident_id: str
    tracking_id: str
    title: str
    distance_meters: float
    text_similarity: float
    category_compatible: bool
    match_status: Literal["DUPLICATE", "UNCERTAIN", "UNIQUE"]


class DuplicateCheckResponse(BaseModel):
    is_duplicate: bool
    match_status: Literal["DUPLICATE", "UNCERTAIN", "UNIQUE"]
    matched_incident_id: Optional[str] = None
    matched_tracking_id: Optional[str] = None
    distance_meters: Optional[float] = None
    text_similarity: Optional[float] = None
    reason: str
    candidates: List[DuplicateCandidateScore] = Field(default_factory=list)


class PriorityRequest(BaseModel):
    severity: SeverityLevel
    report_count: int = Field(default=1, ge=1)
    hours_unresolved: float = Field(default=0.0, ge=0.0)
    category: str
    description: str = ""
    locality: str = ""
    near_sensitive_location: bool = False
    environmental_impact_score: Optional[float] = Field(default=None, ge=0.0, le=1.0)


class PriorityBreakdown(BaseModel):
    severity_tier_base: int
    report_count_boost: float
    environmental_impact_boost: float
    duration_unresolved_boost: float
    sensitive_location_boost: float
    sensitive_location_detected: bool


class PriorityResponse(BaseModel):
    priority_score: float
    severity_tier_base: int
    breakdown: PriorityBreakdown
