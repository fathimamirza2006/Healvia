"""add consent-based triage review queue

Revision ID: 72d8b6042c1f
Revises: 1e820e31f594
Create Date: 2026-12-02 01:20:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "72d8b6042c1f"
down_revision: Union[str, Sequence[str], None] = "1e820e31f594"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "triage_reviews",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("symptom_text", sa.Text(), nullable=False),
        sa.Column("language", sa.String(length=32), nullable=False),
        sa.Column(
            "status",
            sa.String(length=16),
            server_default=sa.text("'pending'"),
            nullable=False,
        ),
        sa.Column("label", sa.String(length=32), nullable=True),
        sa.Column("consented_at", sa.Text(), nullable=False),
        sa.Column("created_at", sa.Text(), nullable=False),
        sa.Column("reviewed_at", sa.Text(), nullable=True),
        sa.Column("reviewer_id", sa.Integer(), nullable=True),
        sa.Column(
            "clinician_reviewed",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('pending', 'reviewed')",
            name="ck_triage_reviews_status",
        ),
        sa.CheckConstraint(
            "label IS NULL OR label IN ('low', 'consultation', 'urgent')",
            name="ck_triage_reviews_label",
        ),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("triage_reviews")
