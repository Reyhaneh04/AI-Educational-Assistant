import logging
from datetime import datetime, timezone, timedelta
from pathlib import Path
from uuid import uuid4

from sqlalchemy import and_, or_

from database import SessionLocal
from models import Document, Conversation, DocumentDeletionOutbox
from chunk_storage import delete_document_chunks


logger = logging.getLogger("document_deletion_worker")

UPLOAD_DIR = (Path(__file__).resolve().parent / "uploads").resolve()

LEASE_SECONDS = 300
BASE_RETRY_SECONDS = 5
MAX_RETRY_SECONDS = 3600


class LeaseLostError(RuntimeError):
    pass


def _utcnow():
    return datetime.now(timezone.utc)


def _safe_file_path(document_id: str, stored_path: str) -> Path:
    if not document_id or not stored_path:
        raise RuntimeError("Document deletion contains an empty file reference.")

    expected = (UPLOAD_DIR / f"{document_id}.pdf").resolve()

    if expected.parent != UPLOAD_DIR:
        raise RuntimeError("Resolved document path is outside the upload directory.")

    recorded = Path(stored_path).resolve()

    if recorded != expected:
        raise RuntimeError("Outbox file path does not match the expected document path.")

    return expected


def _claim_one():
    """
    Claim one eligible outbox row.

    PostgreSQL uses FOR UPDATE SKIP LOCKED.
    The conditional UPDATE is retained as a second concurrency guard.
    """

    db = SessionLocal()

    try:
        now = _utcnow()

        retry_due = or_(
            DocumentDeletionOutbox.next_retry_at.is_(None),
            DocumentDeletionOutbox.next_retry_at <= now,
        )

        lease_available = or_(
            DocumentDeletionOutbox.locked_until.is_(None),
            DocumentDeletionOutbox.locked_until <= now,
        )

        eligible_status = or_(
            DocumentDeletionOutbox.status == "pending",
            and_(
                DocumentDeletionOutbox.status == "processing",
                lease_available,
            ),
        )

        eligible = and_(eligible_status, retry_due)

        row = (
            db.query(DocumentDeletionOutbox)
            .filter(eligible)
            .order_by(
                DocumentDeletionOutbox.created_at.asc(),
                DocumentDeletionOutbox.id.asc(),
            )
            .with_for_update(skip_locked=True)
            .first()
        )

        if row is None:
            db.rollback()
            return None

        token = uuid4()
        deadline = now + timedelta(seconds=LEASE_SECONDS)

        claimed = (
            db.query(DocumentDeletionOutbox)
            .filter(
                DocumentDeletionOutbox.id == row.id,
                eligible,
            )
            .update(
                {
                    DocumentDeletionOutbox.status: "processing",
                    DocumentDeletionOutbox.lock_token: token,
                    DocumentDeletionOutbox.locked_until: deadline,
                    DocumentDeletionOutbox.updated_at: now,
                },
                synchronize_session=False,
            )
        )

        if claimed != 1:
            db.rollback()
            return None

        outbox_id = row.id
        db.commit()

        return outbox_id, token

    except Exception:
        db.rollback()
        logger.exception("Could not claim a document deletion job.")
        raise

    finally:
        db.close()


def _get_claimed_job(db, outbox_id, token):
    now = _utcnow()

    row = (
        db.query(DocumentDeletionOutbox)
        .filter(
            DocumentDeletionOutbox.id == outbox_id,
            DocumentDeletionOutbox.status == "processing",
            DocumentDeletionOutbox.lock_token == token,
            DocumentDeletionOutbox.locked_until > now,
        )
        .first()
    )

    if row is None:
        raise LeaseLostError("The deletion job lease is no longer owned by this worker.")

    return row


def _advance_stage(outbox_id, token, expected_stage, next_stage):
    db = SessionLocal()

    try:
        now = _utcnow()

        changed = (
            db.query(DocumentDeletionOutbox)
            .filter(
                DocumentDeletionOutbox.id == outbox_id,
                DocumentDeletionOutbox.status == "processing",
                DocumentDeletionOutbox.lock_token == token,
                DocumentDeletionOutbox.locked_until > now,
                DocumentDeletionOutbox.stage == expected_stage,
            )
            .update(
                {
                    DocumentDeletionOutbox.stage: next_stage,
                    DocumentDeletionOutbox.updated_at: now,
                },
                synchronize_session=False,
            )
        )

        if changed != 1:
            db.rollback()
            raise LeaseLostError("Could not advance stage because the lease or stage changed.")

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def _process_chroma_stage(outbox_id, token):
    db = SessionLocal()

    try:
        row = _get_claimed_job(db, outbox_id, token)

        if row.stage != "chroma_pending":
            return

        document_id = row.document_id
        owner_id = str(row.user_id)

    finally:
        db.close()

    # This operation is owner-scoped and safe to repeat.
    delete_document_chunks(
        document_id=document_id,
        user_id=owner_id,
    )

    _advance_stage(
        outbox_id,
        token,
        "chroma_pending",
        "database_pending",
    )


def _process_database_stage(outbox_id, token):
    db = SessionLocal()

    try:
        row = _get_claimed_job(db, outbox_id, token)

        if row.stage != "database_pending":
            return

        document_id = row.document_id
        owner_id = row.user_id

        safe_path = _safe_file_path(
            document_id,
            row.file_path,
        )

        document = (
            db.query(Document)
            .filter(Document.document_id == document_id)
            .first()
        )

        if document is not None:
            if document.user_id != owner_id:
                raise RuntimeError(
                    "Document owner does not match the deletion job owner."
                )

            if document.status != "deleting":
                raise RuntimeError(
                    "Document is not marked for deletion; refusing to delete it."
                )

            # Validate the database path independently before deleting anything.
            _safe_file_path(
                document.document_id,
                document.file_path,
            )

            db.query(Conversation).filter(
                Conversation.document_id == document_id,
                Conversation.user_id == owner_id,
            ).update(
                {Conversation.document_id: None},
                synchronize_session=False,
            )

            deleted = (
                db.query(Document)
                .filter(
                    Document.document_id == document_id,
                    Document.user_id == owner_id,
                )
                .delete(synchronize_session=False)
            )

            if deleted != 1:
                raise RuntimeError(
                    "Expected exactly one owned document row to be deleted."
                )

        # Advance only while this worker still owns an unexpired lease.
        # If ownership was lost, rollback also restores the document changes.
        now = _utcnow()

        changed = (
            db.query(DocumentDeletionOutbox)
            .filter(
                DocumentDeletionOutbox.id == outbox_id,
                DocumentDeletionOutbox.status == "processing",
                DocumentDeletionOutbox.lock_token == token,
                DocumentDeletionOutbox.locked_until > now,
                DocumentDeletionOutbox.stage == "database_pending",
            )
            .update(
                {
                    DocumentDeletionOutbox.stage: "file_pending",
                    DocumentDeletionOutbox.updated_at: now,
                },
                synchronize_session=False,
            )
        )

        if changed != 1:
            db.rollback()
            raise LeaseLostError(
                "Could not advance database stage because the lease expired or changed."
            )

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def _process_file_stage(outbox_id, token):
    db = SessionLocal()

    try:
        row = _get_claimed_job(db, outbox_id, token)

        if row.stage != "file_pending":
            return

        safe_path = _safe_file_path(
            row.document_id,
            row.file_path,
        )

    finally:
        db.close()

    # Missing file means a previous attempt already completed this operation.
    if safe_path.exists():
        safe_path.unlink()

    if safe_path.exists():
        raise OSError("PDF file still exists after unlink.")

    db = SessionLocal()

    try:
        now = _utcnow()

        changed = (
            db.query(DocumentDeletionOutbox)
            .filter(
                DocumentDeletionOutbox.id == outbox_id,
                DocumentDeletionOutbox.status == "processing",
                DocumentDeletionOutbox.lock_token == token,
                DocumentDeletionOutbox.locked_until > now,
                DocumentDeletionOutbox.stage == "file_pending",
            )
            .update(
                {
                    DocumentDeletionOutbox.status: "completed",
                    DocumentDeletionOutbox.stage: "completed",
                    DocumentDeletionOutbox.completed_at: now,
                    DocumentDeletionOutbox.updated_at: now,
                    DocumentDeletionOutbox.lock_token: None,
                    DocumentDeletionOutbox.locked_until: None,
                    DocumentDeletionOutbox.next_retry_at: None,
                    DocumentDeletionOutbox.last_error: None,
                },
                synchronize_session=False,
            )
        )

        if changed != 1:
            db.rollback()
            raise LeaseLostError("Could not complete job because the lease changed.")

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def _schedule_retry(outbox_id, token, error):
    db = SessionLocal()

    try:
        now = _utcnow()

        row = (
            db.query(DocumentDeletionOutbox)
            .filter(
                DocumentDeletionOutbox.id == outbox_id,
                DocumentDeletionOutbox.status == "processing",
                DocumentDeletionOutbox.lock_token == token,
                DocumentDeletionOutbox.locked_until > now,
            )
            .first()
        )

        if row is None:
            db.rollback()
            return False

        attempts = int(row.attempts or 0) + 1
        delay = min(
            BASE_RETRY_SECONDS * (2 ** min(attempts - 1, 10)),
            MAX_RETRY_SECONDS,
        )

        row.attempts = attempts
        row.status = "pending"
        row.last_error = str(error)[:4000]
        row.next_retry_at = now + timedelta(seconds=delay)
        row.lock_token = None
        row.locked_until = None
        row.updated_at = now

        db.commit()

        logger.error(
            "Deletion job %s scheduled for retry %s in %s seconds.",
            outbox_id,
            attempts,
            delay,
        )

        return True

    except Exception:
        db.rollback()
        logger.exception("Could not schedule deletion retry for %s.", outbox_id)
        raise

    finally:
        db.close()


def _process_claimed_job(outbox_id, token):
    """
    Process all remaining stages for one claimed job.
    Each stage transition is committed independently.
    """

    while True:
        db = SessionLocal()

        try:
            row = _get_claimed_job(db, outbox_id, token)
            stage = row.stage

        finally:
            db.close()

        if stage == "chroma_pending":
            _process_chroma_stage(outbox_id, token)

        elif stage == "database_pending":
            _process_database_stage(outbox_id, token)

        elif stage == "file_pending":
            _process_file_stage(outbox_id, token)
            return

        elif stage == "completed":
            return

        else:
            raise RuntimeError(f"Unknown document deletion stage: {stage}")


def process_pending_deletions(batch_size: int = 10):
    """
    Process up to batch_size eligible deletion jobs.

    This function is suitable for a scheduled worker or an admin-triggered
    retry operation. It does not create background threads.
    """

    if batch_size < 1 or batch_size > 100:
        raise ValueError("batch_size must be between 1 and 100.")

    result = {
        "claimed": 0,
        "completed": 0,
        "retry_scheduled": 0,
        "lease_lost": 0,
    }

    for _ in range(batch_size):
        claimed = _claim_one()

        if claimed is None:
            break

        outbox_id, token = claimed
        result["claimed"] += 1

        try:
            _process_claimed_job(outbox_id, token)
            result["completed"] += 1

        except LeaseLostError:
            result["lease_lost"] += 1
            logger.warning(
                "Worker lost lease for deletion job %s.",
                outbox_id,
            )

        except Exception as exc:
            logger.exception(
                "Document deletion job %s failed.",
                outbox_id,
            )

            if _schedule_retry(outbox_id, token, exc):
                result["retry_scheduled"] += 1

    return result