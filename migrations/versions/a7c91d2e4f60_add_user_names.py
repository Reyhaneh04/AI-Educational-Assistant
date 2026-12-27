"""add_user_names

Revision ID: a7c91d2e4f60
Revises: 94b15a7c3f08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a7c91d2e4f60"
down_revision: Union[str, Sequence[str], None] = "94b15a7c3f08"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column("first_name", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "users",
        sa.Column("last_name", sa.String(length=100), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "last_name")
    op.drop_column("users", "first_name")
