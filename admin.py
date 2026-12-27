from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from database import get_db
from models import User, Document, Conversation, Message
from auth import require_admin


router = APIRouter(
    prefix="/admin",
    tags=["Administration"],
)


@router.get("/stats")
def get_admin_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    total_users = db.query(func.count(User.user_id)).scalar() or 0

    total_documents = (
        db.query(func.count(Document.document_id)).scalar() or 0
    )

    document_status_rows = (
        db.query(
            Document.status,
            func.count(Document.document_id),
        )
        .group_by(Document.status)
        .all()
    )

    document_status_counts = {
        status: count
        for status, count in document_status_rows
    }

    total_conversations = (
        db.query(func.count(Conversation.conversation_id)).scalar() or 0
    )

    total_messages = (
        db.query(func.count(Message.message_id)).scalar() or 0
    )

    return {
        "users": {
            "total": total_users,
        },
        "documents": {
            "total": total_documents,
            "uploaded": document_status_counts.get("uploaded", 0),
            "processing": document_status_counts.get("processing", 0),
            "processed": document_status_counts.get("processed", 0),
            "by_status": document_status_counts,
        },
        "conversations": {
            "total": total_conversations,
        },
        "messages": {
            "total": total_messages,
        },
    }


@router.get("/users")
def get_admin_users(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    admin: User = Depends(require_admin),
):
    total = db.query(func.count(User.user_id)).scalar() or 0

    users = (
        db.query(User)
        .order_by(User.created_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "users": [
            {
                "user_id": str(user.user_id),
                "username": user.username,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "role": user.role,
                "created_at": user.created_at,
            }
            for user in users
        ],
    }
