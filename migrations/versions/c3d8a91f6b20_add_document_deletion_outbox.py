"""Add durable document deletion outbox."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c3d8a91f6b20"
down_revision: Union[str, Sequence[str], None] = "49cb4dc05ebf"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "document_deletion_outbox",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("document_id", sa.String(64), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("file_path", sa.Text(), nullable=False),
        sa.Column(
            "status",
            sa.String(20),
            server_default=sa.text("'pending'"),
            nullable=False,
        ),
        sa.Column(
            "stage",
            sa.String(30),
            server_default=sa.text("'chroma_pending'"),
            nullable=False,
        ),
        sa.Column(
            "attempts",
            sa.Integer(),
            server_default=sa.text("0"),
            nullable=False,
        ),
        sa.Column("last_error", sa.Text(), nullable=True),
        sa.Column("next_retry_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("locked_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("lock_token", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "document_id",
            name="uq_document_deletion_outbox_document_id",
        ),
    )

    op.create_index(
        "ix_document_deletion_outbox_status_retry",
        "document_deletion_outbox",
        ["status", "next_retry_at"],
    )

    op.create_index(
        "ix_document_deletion_outbox_user_id",
        "document_deletion_outbox",
        ["user_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_document_deletion_outbox_user_id",
        table_name="document_deletion_outbox",
    )
    op.drop_index(
        "ix_document_deletion_outbox_status_retry",
        table_name="document_deletion_outbox",
    )
    op.drop_table("document_deletion_outbox")
