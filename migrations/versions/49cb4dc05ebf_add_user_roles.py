"""add user roles

Revision ID: 49cb4dc05ebf
Revises: a7c91d2e4f60
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "49cb4dc05ebf"
down_revision: Union[str, Sequence[str], None] = "a7c91d2e4f60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "role",
            sa.String(length=20),
            server_default=sa.text("'user'"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    op.drop_column("users", "role")
