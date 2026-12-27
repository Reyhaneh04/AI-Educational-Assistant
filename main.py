import hashlib

import logging

import re

from logging.handlers import RotatingFileHandler

from pathlib import Path

from uuid import UUID, uuid4



from fastapi import (

    FastAPI,

    UploadFile,

    File,

    HTTPException,

    Depends,

)

from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from pydantic import BaseModel, Field

from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError



from database import get_db

from models import User, Document, Conversation, Message, DocumentDeletionOutbox



from auth import router as auth_router

from auth import get_current_user

from admin import router as admin_router



from document_pipeline import process_pdf



from chunk_storage import (

    store_chunks,

    list_documents,

    find_duplicate_document,

    delete_document_chunks,

)



from rag_pipeline import run_rag

from summarizer import summarize_document

from key_points import extract_key_points

from mcq_generator import generate_mcq

from essay_generator import generate_essay_questions

from flashcard_generator import generate_flashcards





# ============================================================

# LOGGING

# ============================================================



LOG_DIR = Path("logs")

LOG_DIR.mkdir(exist_ok=True)



LOG_FILE = LOG_DIR / "app.log"



file_handler = RotatingFileHandler(

    LOG_FILE,

    maxBytes=5 * 1024 * 1024,

    backupCount=3,

    encoding="utf-8",

)



console_handler = logging.StreamHandler()



logging.basicConfig(

    level=logging.INFO,

    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",

    handlers=[file_handler, console_handler],

    force=True,

)



logger = logging.getLogger(__name__)





# ============================================================

# APP CONFIGURATION

# ============================================================



app = FastAPI(

    title="AI Educational Assistant",

    version="1.0",

)



app.add_middleware(

    CORSMiddleware,

    allow_origins=[

        "http://localhost:5173",

        "http://127.0.0.1:5173",

        "http://localhost:5174",

        "http://127.0.0.1:5174",

    ],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"],

)



app.include_router(auth_router)

app.include_router(admin_router)



UPLOAD_DIR = Path("uploads").resolve()

UPLOAD_DIR.mkdir(exist_ok=True)



MAX_UPLOAD_SIZE = 25 * 1024 * 1024

ALLOWED_LANGUAGES = {"fa", "en"}





# ============================================================

# COMMON SECURITY HELPERS

# ============================================================



def _user_id(current_user: User) -> str:

    if not current_user or not current_user.user_id:

        raise HTTPException(

            status_code=401,

            detail="Authentication required.",

        )



    return str(current_user.user_id)





def _validate_language(language: str) -> str:

    if language not in ALLOWED_LANGUAGES:

        raise HTTPException(

            status_code=422,

            detail="Language must be fa or en.",

        )



    return language





def _get_owned_document(

    db: Session,

    document_id: str,

    current_user: User,

) -> Document:

    """

    Return a document only if it belongs to the authenticated user.

    Return the same 404 response for missing and foreign documents.

    """



    if not document_id or not document_id.strip():

        raise HTTPException(

            status_code=422,

            detail="document_id is required.",

        )



    document = (

        db.query(Document)

        .filter(

            Document.document_id == document_id.strip(),

            Document.user_id == current_user.user_id,

        )

        .first()

    )



    if document is None:

        raise HTTPException(

            status_code=404,

            detail="Document not found.",

        )



    if document.status == "deleting":
        raise HTTPException(
            status_code=409,
            detail="Document is being deleted.",
        )

    return document





def _document_file_path(document: Document) -> Path:

    """

    Derive the expected file path from the document ID.

    Never trust a path supplied by a request or stored in a row.

    """



    expected_path = (

        UPLOAD_DIR / f"{document.document_id}.pdf"

    ).resolve()



    if expected_path.parent != UPLOAD_DIR:

        raise HTTPException(

            status_code=400,

            detail="Invalid document path.",

        )



    if document.file_path:

        stored_path = Path(document.file_path).resolve()



        if stored_path != expected_path:

            raise HTTPException(

                status_code=400,

                detail="Invalid document file reference.",

            )



    return expected_path





async def _read_pdf_upload(file: UploadFile) -> tuple[str, bytes]:

    """

    Validate filename, extension, size and PDF signature.

    """



    if not file.filename:

        raise HTTPException(

            status_code=400,

            detail="A filename is required.",

        )



    original_name = Path(file.filename.replace("\\", "/")).name

    original_name = re.sub(r"[\x00-\x1f\x7f]", "", original_name)

    original_name = original_name.strip()



    if not original_name or not original_name.lower().endswith(".pdf"):

        raise HTTPException(

            status_code=400,

            detail="Only PDF files are allowed.",

        )



    original_name = original_name[:255]



    content = await file.read(MAX_UPLOAD_SIZE + 1)



    if not content:

        raise HTTPException(

            status_code=400,

            detail="The uploaded file is empty.",

        )



    if len(content) > MAX_UPLOAD_SIZE:

        raise HTTPException(

            status_code=413,

            detail="PDF size must not exceed 25 MB.",

        )



    if not content.startswith(b"%PDF-"):

        raise HTTPException(

            status_code=400,

            detail="The uploaded file is not a valid PDF.",

        )



    return original_name, content





def _create_document_record(

    db: Session,

    document_id: str,

    user: User,

    original_filename: str,

    file_path: Path,

    status: str,

) -> Document:



    document = Document(

        document_id=document_id,

        user_id=user.user_id,

        document_name=original_filename,

        file_path=str(file_path.resolve()),

        status=status,

    )



    db.add(document)

    db.commit()

    db.refresh(document)



    return document





def _cleanup_failed_document(

    db: Session,

    document_id: str,

    user: User,

    file_path: Path,

) -> None:

    """

    Fail-safe cleanup after failed document processing.



    Do not remove the database record or PDF file unless

    owner-scoped Chroma cleanup succeeds.

    """



    # STEP 1: Remove only this owner's chunks for this document.

    try:

        delete_document_chunks(

            document_id=document_id,

            user_id=_user_id(user),

        )



    except Exception:

        logger.exception(

            "Chroma cleanup failed. Preserving document record and PDF "

            "for safe recovery."

        )

        return



    # STEP 2: Remove only this owner's database record.

    try:

        db.rollback()



        deleted_count = (

            db.query(Document)

            .filter(

                Document.document_id == document_id,

                Document.user_id == user.user_id,

            )

            .delete(synchronize_session=False)

        )



        db.commit()



    except Exception:

        db.rollback()

        logger.exception(

            "Database cleanup failed. Preserving PDF file."

        )

        return



    # STEP 3: Remove the PDF only after successful Chroma and DB cleanup.

    try:

        if file_path.exists():

            file_path.unlink()



    except OSError:

        logger.exception(

            "PDF cleanup failed after database cleanup. "

            "An orphan file may require manual cleanup."

        )





# ============================================================

# REQUEST MODELS

# ============================================================



class QuestionRequest(BaseModel):

    question: str = Field(

        min_length=1,

        max_length=10000,

        description="User question",

    )



    top_k: int = Field(

        default=3,

        ge=1,

        le=10,

    )



    document_id: str | None = None

    conversation_id: str | None = Field(
        default=None,
        description="Existing conversation ID, if continuing a conversation",
    )



    language: str = Field(

        default="fa",

        description="Output language: fa or en",

    )





class SummaryRequest(BaseModel):

    document_id: str = Field(

        min_length=1,

        max_length=64,

    )



    summary_length: str = Field(

        default="medium",

    )



    language: str = Field(

        default="fa",

        description="Output language: fa or en",

    )





class KeyPointsRequest(BaseModel):

    document_id: str = Field(

        min_length=1,

        max_length=64,

    )



    points_count: int = Field(

        default=10,

        ge=3,

        le=30,

    )



    language: str = Field(default="fa")





class MCQRequest(BaseModel):

    document_id: str = Field(

        min_length=1,

        max_length=64,

    )



    question_count: int = Field(

        default=10,

        ge=3,

        le=20,

    )



    difficulty: str = Field(default="medium")



    language: str = Field(default="fa")





class EssayRequest(BaseModel):

    document_id: str = Field(

        min_length=1,

        max_length=64,

    )



    question_count: int = Field(

        default=10,

        ge=1,

        le=30,

    )



    difficulty: str = Field(default="medium")



    language: str = Field(default="fa")





class FlashcardRequest(BaseModel):

    document_id: str = Field(

        min_length=1,

        max_length=64,

    )



    card_count: int = Field(

        default=10,

        ge=1,

        le=30,

    )



    difficulty: str = Field(default="medium")



    language: str = Field(default="fa")





# ============================================================

# PUBLIC ROUTES

# ============================================================



@app.get("/")

def home():

    return {

        "message": "AI Educational Assistant is running!"

    }





@app.get("/about")

def about():

    return {

        "project": "AI Educational Assistant",

        "purpose": "Answering questions about educational documents",

        "version": "1.0",

    }





@app.get("/health")

def health_check():

    return {

        "status": "healthy",

        "message": "The API is working correctly",

    }





@app.get("/greet")

def greet(name: str = "Ø¯ÙˆØ³Øª Ø¹Ø²ÛŒØ²"):

    if not name.strip():

        name = "Ø¯ÙˆØ³Øª Ø¹Ø²ÛŒØ²"



    return {

        "message": f"Ø³Ù„Ø§Ù… {name}!"

    }





@app.get("/subject")

def get_subject(topic: str = "python"):

    if not topic.strip():

        topic = "python"



    return {

        "subject": topic,

        "message": f"You are learning {topic}!",

    }





@app.get("/branch-test")

def branch_test():

    return {

        "message": "My first Git branch is working!"

    }





# ============================================================

# AUTHENTICATED DOCUMENT ROUTES

# ============================================================





@app.delete("/documents/{document_id}")
def delete_document_endpoint(
    document_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Queue an owned document deletion using the durable Outbox.
    A separate worker performs physical cleanup.
    """

    normalized_document_id = document_id.strip()

    if not normalized_document_id:
        raise HTTPException(
            status_code=422,
            detail="Document ID cannot be empty.",
        )

    owner_id = _user_id(current_user)

    def existing_job_response(job):
        if str(job.user_id) != owner_id:
            raise HTTPException(
                status_code=404,
                detail="Document not found.",
            )

        completed = job.status == "completed"

        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message": (
                    "Document deletion has already completed."
                    if completed
                    else "Document deletion is already queued."
                ),
                "document_id": normalized_document_id,
                "deletion_status": job.status,
                "stage": job.stage,
                "attempts": job.attempts,
                "already_requested": True,
            },
        )

    # Initial idempotency check.
    existing_job = (
        db.query(DocumentDeletionOutbox)
        .filter(
            DocumentDeletionOutbox.document_id
            == normalized_document_id
        )
        .first()
    )

    if existing_job is not None:
        return existing_job_response(existing_job)

    # Lock the owned document row.
    document = (
        db.query(Document)
        .filter(
            Document.document_id == normalized_document_id,
            Document.user_id == current_user.user_id,
        )
        .with_for_update()
        .first()
    )

    if document is None:
        raise HTTPException(
            status_code=404,
            detail="Document not found.",
        )

    # Recheck after acquiring the lock.
    existing_job = (
        db.query(DocumentDeletionOutbox)
        .filter(
            DocumentDeletionOutbox.document_id
            == normalized_document_id
        )
        .first()
    )

    if existing_job is not None:
        return existing_job_response(existing_job)

    if document.status == "processing":
        raise HTTPException(
            status_code=409,
            detail=(
                "Document is currently being processed. "
                "Retry deletion after processing has finished."
            ),
        )

    if document.status == "deleting":
        raise HTTPException(
            status_code=409,
            detail=(
                "Document is marked for deletion but has no Outbox job. "
                "Manual consistency review is required."
            ),
        )

    file_path = _document_file_path(document)

    job = DocumentDeletionOutbox(
        document_id=normalized_document_id,
        user_id=current_user.user_id,
        file_path=str(file_path),
        status="pending",
        stage="chroma_pending",
        attempts=0,
    )

    # The state transition and Outbox insert are one transaction.
    document.status = "deleting"
    db.add(job)

    try:
        db.commit()

    except IntegrityError as exc:
        db.rollback()

        # Recover an idempotent response if another request won the race.
        existing_job = (
            db.query(DocumentDeletionOutbox)
            .filter(
                DocumentDeletionOutbox.document_id
                == normalized_document_id
            )
            .first()
        )

        if existing_job is not None:
            return existing_job_response(existing_job)

        logger.exception(
            "Outbox uniqueness conflict without a recoverable job."
        )
        raise HTTPException(
            status_code=409,
            detail="A concurrent deletion request conflicted. Retry safely.",
        ) from exc

    except Exception as exc:
        db.rollback()
        logger.exception(
            "Could not queue document deletion in the Outbox."
        )
        raise HTTPException(
            status_code=500,
            detail="Could not queue document deletion.",
        ) from exc

    return JSONResponse(
        status_code=202,
        content={
            "success": True,
            "message": "Document deletion has been queued.",
            "document_id": normalized_document_id,
            "deletion_status": "pending",
            "stage": "chroma_pending",
            "attempts": 0,
            "already_requested": False,
        },
    )


@app.get("/documents")

def get_documents(

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    user_documents = (

        db.query(Document)

        .filter(Document.user_id == current_user.user_id)

        .order_by(Document.created_at.desc())

        .all()

    )



    documents = []



    for document in user_documents:

        path = _document_file_path(document)



        if not path.is_file():

            continue



        documents.append({

            "document_id": document.document_id,

            "filename": document.document_name,

            "size_bytes": path.stat().st_size,

            "status": document.status,

        })



    return {

        "documents": documents,

        "count": len(documents),

        "message": "List of your uploaded educational documents",

    }





@app.get("/documents/processed")

def get_processed_documents(

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    owner_id = _user_id(current_user)



    # ChromaDB is queried only with this user's owner filter.

    chroma_documents = list_documents(user_id=owner_id)



    # Database ownership is checked independently.

    owned_documents = (

        db.query(Document)

        .filter(

            Document.user_id == current_user.user_id,

            Document.status == "processed",

        )

        .all()

    )



    owned_ids = {

        document.document_id: document

        for document in owned_documents

    }



    documents = []



    for item in chroma_documents:

        document_id = item.get("document_id")



        if document_id not in owned_ids:

            continue



        db_document = owned_ids[document_id]



        documents.append({

            "document_id": document_id,

            "filename": db_document.document_name,

            "chunk_count": item.get("chunk_count", 0),

            "page_count": item.get("page_count", 0),

        })



    return {

        "documents": documents,

        "count": len(documents),

        "message": "List of your processed educational documents",

    }





# ============================================================

# UPLOAD DOCUMENT

# ============================================================



@app.post("/documents/upload")

async def upload_documents(

    file: UploadFile = File(...),

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    original_name, content = await _read_pdf_upload(file)



    document_id = uuid4().hex

    unique_name = f"{document_id}.pdf"

    file_path = (UPLOAD_DIR / unique_name).resolve()



    try:

        file_path.write_bytes(content)



        _create_document_record(

            db=db,

            document_id=document_id,

            user=current_user,

            original_filename=original_name,

            file_path=file_path,

            status="uploaded",

        )



    except Exception:

        db.rollback()



        try:

            if file_path.exists():

                file_path.unlink()

        except OSError:

            logger.exception("Upload cleanup failed.")



        logger.exception("Document upload failed.")



        raise HTTPException(

            status_code=500,

            detail="Document upload failed. Please try again later.",

        )



    return {

        "document_id": document_id,

        "filename": original_name,

        "saves_as": unique_name,

        "sized_bytes": len(content),

        "message": "PDF uploaded and saved successfully",

    }





# ============================================================

# PROCESS DOCUMENT

# ============================================================



@app.post("/documents/process")

async def process_uploaded_document(

    file: UploadFile = File(...),

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    original_name, content = await _read_pdf_upload(file)



    owner_id = _user_id(current_user)

    file_hash = hashlib.sha256(content).hexdigest()



    # Duplicate search is restricted to this user.

    duplicate = find_duplicate_document(

        file_hash=file_hash,

        upload_dir=UPLOAD_DIR,

        user_id=owner_id,

    )



    if duplicate is not None:

        duplicate_id = duplicate["document_id"]



        existing_document = (

            db.query(Document)

            .filter(

                Document.document_id == duplicate_id,

                Document.user_id == current_user.user_id,

                Document.status == "processed",

            )

            .first()

        )



        # Never expose a Chroma record without a matching owner row.

        if existing_document is not None:

            return {

                "document_id": duplicate_id,

                "filename": existing_document.document_name,

                "saved_as": f"{duplicate_id}.pdf",

                "chunk_count": duplicate.get("chunk_count", 0),

                "stored_count": 0,

                "is_duplicate": True,

                "message": "This PDF has already been processed.",

            }



    document_id = uuid4().hex

    unique_name = f"{document_id}.pdf"

    file_path = (UPLOAD_DIR / unique_name).resolve()



    try:

        file_path.write_bytes(content)



        _create_document_record(

            db=db,

            document_id=document_id,

            user=current_user,

            original_filename=original_name,

            file_path=file_path,

            status="processing",

        )



        chunks = process_pdf(

            file_path,

            document_id=document_id,

            original_filename=original_name,

        )



        stored_count = store_chunks(

            chunks,

            user_id=owner_id,

        )



        document = _get_owned_document(

            db=db,

            document_id=document_id,

            current_user=current_user,

        )



        document.status = "processed"

        db.commit()



        return {

            "document_id": document_id,

            "filename": original_name,

            "saved_as": unique_name,

            "chunk_count": len(chunks),

            "stored_count": stored_count,

            "is_duplicate": False,

            "message": "PDF processed and stored successfully",

        }



    except Exception:

        logger.exception("Document processing failed.")



        _cleanup_failed_document(

            db=db,

            document_id=document_id,

            user=current_user,

            file_path=file_path,

        )



        raise HTTPException(

            status_code=500,

            detail="Document processing failed. Please try again later.",

        )





# ============================================================

# ASK - OWNER SCOPED RAG

# ============================================================



@app.post("/ask")
def ask_question(
    request: QuestionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    owner_id = _user_id(current_user)
    language = _validate_language(request.language)

    if request.document_id:
        _get_owned_document(
            db=db,
            document_id=request.document_id,
            current_user=current_user,
        )

    # Validate ownership of an existing conversation.
    conversation = None

    if request.conversation_id:
        try:
            conversation_uuid = UUID(request.conversation_id)
        except (ValueError, TypeError):
            raise HTTPException(
                status_code=400,
                detail="Invalid conversation ID.",
            )

        conversation = (
            db.query(Conversation)
            .filter(
                Conversation.conversation_id == conversation_uuid,
                Conversation.user_id == current_user.user_id,
            )
            .first()
        )

        if conversation is None:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found.",
            )

        if conversation.document_id != request.document_id:
            raise HTTPException(
                status_code=400,
                detail="Conversation document does not match the request.",
            )

    try:
        result = run_rag(
            question=request.question,
            user_id=owner_id,
            top_k=request.top_k,
            document_id=request.document_id,
            language=language,
        )

    except ValueError:
        raise HTTPException(
            status_code=404,
            detail="No accessible document content was found.",
        )

    except Exception:
        logger.exception("RAG request failed.")
        raise HTTPException(
            status_code=500,
            detail="RAG request failed. Please try again later.",
        )

    # Persist only after RAG has successfully generated an answer.
    try:
        if conversation is None:
            conversation = Conversation(
                user_id=current_user.user_id,
                document_id=request.document_id,
                title=request.question.strip()[:255] or "New Conversation",
            )
            db.add(conversation)
            db.flush()

        user_message = Message(
            conversation_id=conversation.conversation_id,
            role="user",
            content=request.question,
        )

        assistant_message = Message(
            conversation_id=conversation.conversation_id,
            role="assistant",
            content=result["answer"],
        )

        db.add_all([user_message, assistant_message])
        db.commit()

    except Exception:
        db.rollback()
        logger.exception("Failed to persist conversation messages.")
        raise HTTPException(
            status_code=500,
            detail="The answer was generated, but saving the conversation failed.",
        )

    return {
        "question": result["question"],
        "answer": result["answer"],
        "context": result["context"],
        "prompt": result["prompt"],
        "sources": result["sources"],
        "retrieved_count": len(result["chunks"]),
        "conversation_id": str(conversation.conversation_id),
        "message": "RAG retrieval completed successfully",
    }


@app.get("/dashboard/stats")
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    question_count = (
        db.query(func.count(Message.message_id))
        .join(
            Conversation,
            Message.conversation_id == Conversation.conversation_id,
        )
        .filter(
            Conversation.user_id == current_user.user_id,
            Message.role == "user",
        )
        .scalar()
        or 0
    )

    return {
        "questions": question_count,
    }

# ============================================================

# SUMMARIZATION

# ============================================================



@app.post("/documents/summarize")

def summarize_document_endpoint(

    request: SummaryRequest,

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    if request.summary_length not in ["short", "medium", "long"]:

        raise HTTPException(

            status_code=400,

            detail="summary_length must be short, medium, or long",

        )



    document = _get_owned_document(

        db=db,

        document_id=request.document_id,

        current_user=current_user,

    )



    if document.status != "processed":

        raise HTTPException(

            status_code=409,

            detail="Document has not been processed.",

        )



    try:

        result = summarize_document(

            document_id=request.document_id,

            user_id=_user_id(current_user),

            summary_length=request.summary_length,

            language=_validate_language(request.language),

        )



        return {

            "success": True,

            "message": "Document summarized successfully",

            **result,

        }



    except ValueError:

        raise HTTPException(

            status_code=404,

            detail="Document content not found.",

        )



    except Exception:

        logger.exception("Summarization failed.")



        raise HTTPException(

            status_code=500,

            detail="Summarization failed. Please try again later.",

        )





# ============================================================

# KEY POINTS

# ============================================================



@app.post("/documents/key-points")

def extract_key_points_endpoint(

    request: KeyPointsRequest,

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    document = _get_owned_document(

        db=db,

        document_id=request.document_id,

        current_user=current_user,

    )



    if document.status != "processed":

        raise HTTPException(

            status_code=409,

            detail="Document has not been processed.",

        )



    try:

        result = extract_key_points(

            document_id=request.document_id,

            user_id=_user_id(current_user),

            points_count=request.points_count,

            language=_validate_language(request.language),

        )



        return {

            "success": True,

            "message": "Key points extracted successfully",

            **result,

        }



    except ValueError:

        raise HTTPException(

            status_code=404,

            detail="Document content not found.",

        )



    except Exception:

        logger.exception("Key points extraction failed.")



        raise HTTPException(

            status_code=500,

            detail="Key points extraction failed. Please try again later.",

        )





# ============================================================

# MULTIPLE CHOICE QUESTIONS

# ============================================================



@app.post("/documents/generate-mcq")

def generate_mcq_endpoint(

    request: MCQRequest,

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    if request.difficulty not in ["easy", "medium", "hard"]:

        raise HTTPException(

            status_code=400,

            detail="difficulty must be easy, medium, or hard",

        )



    document = _get_owned_document(

        db=db,

        document_id=request.document_id,

        current_user=current_user,

    )



    if document.status != "processed":

        raise HTTPException(

            status_code=409,

            detail="Document has not been processed.",

        )



    try:

        result = generate_mcq(

            document_id=request.document_id,

            user_id=_user_id(current_user),

            question_count=request.question_count,

            difficulty=request.difficulty,

            language=_validate_language(request.language),

        )



        return {

            "success": True,

            "message": "MCQ questions generated successfully",

            **result,

        }



    except ValueError:

        raise HTTPException(

            status_code=404,

            detail="Document content not found.",

        )



    except Exception:

        logger.exception("MCQ generation failed.")



        raise HTTPException(

            status_code=500,

            detail="MCQ generation failed. Please try again later.",

        )





# ============================================================

# ESSAY QUESTIONS

# ============================================================



@app.post("/documents/essay-questions")

def generate_essay_questions_endpoint(

    request: EssayRequest,

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    if request.difficulty not in ["easy", "medium", "hard"]:

        raise HTTPException(

            status_code=400,

            detail="difficulty must be easy, medium, or hard",

        )



    document = _get_owned_document(

        db=db,

        document_id=request.document_id,

        current_user=current_user,

    )



    if document.status != "processed":

        raise HTTPException(

            status_code=409,

            detail="Document has not been processed.",

        )



    try:

        result = generate_essay_questions(

            document_id=request.document_id,

            user_id=_user_id(current_user),

            question_count=request.question_count,

            difficulty=request.difficulty,

            language=_validate_language(request.language),

        )



        return {

            "success": True,

            "message": "Essay questions generated successfully",

            **result,

        }



    except ValueError:

        raise HTTPException(

            status_code=404,

            detail="Document content not found.",

        )



    except Exception:

        logger.exception("Essay questions generation failed.")



        raise HTTPException(

            status_code=500,

            detail="Essay questions generation failed. Please try again later.",

        )





# ============================================================

# FLASHCARDS

# ============================================================



@app.post("/documents/generate-flashcards")

def generate_flashcards_endpoint(

    request: FlashcardRequest,

    current_user: User = Depends(get_current_user),

    db: Session = Depends(get_db),

):

    if request.difficulty not in ["easy", "medium", "hard"]:

        raise HTTPException(

            status_code=400,

            detail="Difficulty must be easy, medium, or hard",

        )



    document = _get_owned_document(

        db=db,

        document_id=request.document_id,

        current_user=current_user,

    )



    if document.status != "processed":

        raise HTTPException(

            status_code=409,

            detail="Document has not been processed.",

        )



    try:

        result = generate_flashcards(

            document_id=request.document_id,

            user_id=_user_id(current_user),

            card_count=request.card_count,

            difficulty=request.difficulty,

            language=_validate_language(request.language),

        )



        return {

            "success": True,

            "message": "Flashcards generated successfully",

            **result,

        }



    except ValueError:

        raise HTTPException(

            status_code=404,

            detail="Document content not found.",

        )



    except Exception:

        logger.exception("Flashcard generation failed.")



        raise HTTPException(

            status_code=500,

            detail="Flashcard generation failed. Please try again later.",

        )
