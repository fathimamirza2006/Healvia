"""allow one email to have separate role accounts

Revision ID: c09f2a7816d4
Revises: b61d1c4a9e20
Create Date: 2026-12-02

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c09f2a7816d4"
down_revision: Union[str, Sequence[str], None] = "b61d1c4a9e20"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    connection = op.get_bind()
    unique_constraints = sa.inspect(connection).get_unique_constraints("users")
    email_only = [
        constraint.get("name") or "uq_users_email"
        for constraint in unique_constraints
        if constraint.get("column_names") == ["email"]
    ]
    with op.batch_alter_table(
        "users",
        naming_convention={"uq": "uq_%(table_name)s_%(column_0_name)s"},
    ) as batch:
        for name in email_only:
            batch.drop_constraint(name, type_="unique")
    op.create_index(
        "uq_users_email_role",
        "users",
        [sa.text("lower(email)"), "role"],
        unique=True,
    )


def downgrade() -> None:
    connection = op.get_bind()
    duplicate = connection.execute(
        sa.text(
            "SELECT 1 FROM users GROUP BY lower(email) HAVING COUNT(DISTINCT role) > 1 LIMIT 1"
        )
    ).first()
    if duplicate:
        raise RuntimeError(
            "Cannot restore unique email accounts while users have multiple roles."
        )
    op.drop_index("uq_users_email_role", table_name="users")
    with op.batch_alter_table("users") as batch:
        batch.create_unique_constraint("uq_users_email", ["email"])
