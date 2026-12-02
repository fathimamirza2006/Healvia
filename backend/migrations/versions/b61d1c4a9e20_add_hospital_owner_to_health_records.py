"""add hospital ownership to health records

Revision ID: b61d1c4a9e20
Revises: 72d8b6042c1f
Create Date: 2026-12-02

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b61d1c4a9e20"
down_revision: Union[str, Sequence[str], None] = "72d8b6042c1f"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("health_records", sa.Column("hospital_org", sa.Text(), nullable=True))


def downgrade() -> None:
    op.drop_column("health_records", "hospital_org")
