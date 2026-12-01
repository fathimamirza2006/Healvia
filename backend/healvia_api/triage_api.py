from fastapi import APIRouter
from pydantic import BaseModel, Field

from .triage import assess_symptoms

router = APIRouter(prefix="/api")


class TriageRequest(BaseModel):
    symptoms: list[str] | str = Field(default_factory=list)
    details: str = ""
    language: str = "English"


@router.post("/triage")
def triage(payload: TriageRequest) -> dict[str, object]:
    return assess_symptoms(
        payload.symptoms,
        details=payload.details,
        language=payload.language,
    )
