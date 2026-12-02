from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth import require_roles
from .database import get_db
from .triage import assess_symptoms
from .triage_demo_model import predict_demo_text
from .models import Notification, TriageReview, User

router = APIRouter(prefix="/api")
DatabaseSession = Annotated[Session, Depends(get_db)]
AdminUser = Annotated[User, Depends(require_roles("admin"))]


class TriageRequest(BaseModel):
    symptoms: list[str] | str = Field(default_factory=list)
    details: str = ""
    language: str = "English"


class DemoModelRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Text must contain at least one word.")
        return value.strip()


class TriageReviewRequest(BaseModel):
    symptom_text: str = Field(min_length=1, max_length=2000)
    language: str = Field(default="English", min_length=1, max_length=32)
    consent: bool = False

    @field_validator("symptom_text")
    @classmethod
    def symptom_text_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Symptom text must contain at least one character.")
        return value.strip()


class TriageReviewLabelRequest(BaseModel):
    label: Literal["low", "consultation", "urgent"]
    clinician_reviewed: bool


@router.post("/triage")
def triage(payload: TriageRequest) -> dict[str, object]:
    return assess_symptoms(
        payload.symptoms,
        details=payload.details,
        language=payload.language,
    )


@router.post("/triage/demo-ml")
def demo_ml_triage(payload: DemoModelRequest) -> dict[str, object]:
    return predict_demo_text(payload.text)


@router.post("/triage/reviews")
def submit_triage_review(
    payload: TriageReviewRequest,
    db: DatabaseSession,
) -> dict[str, object]:
    if not payload.consent:
        raise HTTPException(
            status_code=400,
            detail="Explicit consent is required before submitting symptom text.",
        )
    assessment = assess_symptoms([], payload.symptom_text, payload.language)
    if not assessment["needs_review"]:
        raise HTTPException(
            status_code=409,
            detail="Only unrecognized symptom text can be submitted for review.",
        )
    timestamp = datetime.now().isoformat(timespec="seconds")
    review = TriageReview(
        symptom_text=payload.symptom_text,
        language=assessment["language"],
        status="pending",
        consented_at=timestamp,
        created_at=timestamp,
        clinician_reviewed=False,
    )
    db.add(review)
    db.add(
        Notification(
            title="New symptom review request",
            message="A user consented to share an unrecognized symptom for review.",
            type="Triage Review",
            date=timestamp.replace("T", " "),
            status="Unread",
            target_role="admin",
            created_at=timestamp,
        )
    )
    db.commit()
    return {"success": True, "review_id": review.id, "status": review.status}


@router.get("/admin/triage/reviews")
def list_triage_reviews(
    user: AdminUser,
    db: DatabaseSession,
) -> dict[str, object]:
    rows = db.scalars(
        select(TriageReview).order_by(TriageReview.status, TriageReview.id.desc())
    ).all()
    return {
        "success": True,
        "reviews": [
            {
                "id": row.id,
                "symptom_text": row.symptom_text,
                "language": row.language,
                "status": row.status,
                "label": row.label,
                "created_at": row.created_at,
                "reviewed_at": row.reviewed_at,
                "clinician_reviewed": row.clinician_reviewed,
            }
            for row in rows
        ],
    }


@router.patch("/admin/triage/reviews/{review_id}")
def label_triage_review(
    review_id: int,
    payload: TriageReviewLabelRequest,
    user: AdminUser,
    db: DatabaseSession,
) -> dict[str, object]:
    if not payload.clinician_reviewed:
        raise HTTPException(
            status_code=400,
            detail="A category can only be saved after qualified clinician review.",
        )
    review = db.get(TriageReview, review_id)
    if review is None:
        raise HTTPException(status_code=404, detail="Triage review not found.")
    review.label = payload.label
    review.status = "reviewed"
    review.clinician_reviewed = True
    review.reviewer_id = user.id
    review.reviewed_at = datetime.now().isoformat(timespec="seconds")
    db.commit()
    return {"success": True, "status": review.status, "label": review.label}
