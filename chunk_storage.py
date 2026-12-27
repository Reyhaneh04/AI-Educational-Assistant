import hashlib
import logging
from pathlib import Path

import chromadb


logger = logging.getLogger(__name__)

CHROMA_PATH = "./chroma_db"

SOURCE_COLLECTION_NAME = "AI_Chunks"
PRODUCTION_COLLECTION_NAME = "AI_Chunks_Multilingual_Production"

EMBEDDING_MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"

client = chromadb.PersistentClient(path=CHROMA_PATH)

collection = client.get_or_create_collection(
    name=SOURCE_COLLECTION_NAME
)

production_collection = client.get_collection(
    name=PRODUCTION_COLLECTION_NAME
)

_embedding_model = None


def _require_user_id(user_id):
    if user_id is None or not str(user_id).strip():
        raise ValueError("A valid user_id is required.")

    return str(user_id)


def _build_owner_filter(user_id, document_id=None):
    user_id = _require_user_id(user_id)

    filters = [
        {"user_id": user_id}
    ]

    if document_id is not None:
        if not str(document_id).strip():
            raise ValueError("A valid document_id is required.")

        filters.append({
            "document_id": str(document_id)
        })

    if len(filters) == 1:
        return filters[0]

    return {"$and": filters}


def _invalidate_bm25_cache():
    """Invalidate the shared BM25 cache without importing retriever."""
    from bm25_cache import clear_bm25_cache

    clear_bm25_cache()


def get_embedding_model():
    global _embedding_model

    if _embedding_model is None:
        from sentence_transformers import SentenceTransformer

        _embedding_model = SentenceTransformer(
            EMBEDDING_MODEL_NAME
        )

    return _embedding_model


def _delete_chunks_from_collections(where):
    """
    Attempt owner-scoped deletion from both collections independently.
    Raise only after both deletion attempts have completed.
    """
    errors = []

    for collection_name, target_collection in (
        (SOURCE_COLLECTION_NAME, collection),
        (PRODUCTION_COLLECTION_NAME, production_collection),
    ):
        try:
            target_collection.delete(where=where)
            logger.info(
                "Deleted matching chunks from collection %s.",
                collection_name,
            )
        except Exception as exc:
            errors.append((collection_name, exc))
            logger.exception(
                "Chunk deletion failed for collection %s.",
                collection_name,
            )

    if errors:
        failed_names = ", ".join(name for name, _ in errors)
        raise RuntimeError(
            "Chunk deletion failed in: " + failed_names
        ) from errors[0][1]


def store_chunks(chunks, user_id):
    user_id = _require_user_id(user_id)

    if not chunks:
        return 0

    ids = []
    documents = []
    metadatas = []
    document_ids = set()

    for chunk in chunks:
        document_id = str(chunk["document_id"]).strip()

        if not document_id:
            raise ValueError("A valid document_id is required.")

        document_ids.add(document_id)
        ids.append(str(chunk["chunk_id"]))
        documents.append(chunk["text"])

        metadatas.append({
            "user_id": user_id,
            "document_id": document_id,
            "filename": str(chunk["filename"]),
            "page": int(chunk["page"]),
            "chunk_number": int(chunk["chunk_number"])
        })

    # One store operation must belong to exactly one document.
    if len(document_ids) != 1:
        raise ValueError(
            "All chunks in one store operation must belong to one document."
        )

    document_id = next(iter(document_ids))
    owner_filter = _build_owner_filter(
        user_id=user_id,
        document_id=document_id,
    )

    # Generate embeddings before writing to either collection.
    model = get_embedding_model()

    embeddings = model.encode(
        documents,
        normalize_embeddings=True,
        batch_size=32,
        show_progress_bar=True
    ).tolist()

    try:
        # Write source first, then production.
        collection.upsert(
            ids=ids,
            documents=documents,
            metadatas=metadatas
        )

        production_collection.upsert(
            ids=ids,
            documents=documents,
            metadatas=metadatas,
            embeddings=embeddings
        )

    except Exception:
        logger.exception(
            "Chunk storage failed. Attempting owner-scoped rollback."
        )

        try:
            _delete_chunks_from_collections(owner_filter)
        except Exception:
            logger.exception(
                "One or more collections could not be cleaned after storage failure."
            )
        finally:
            _invalidate_bm25_cache()

        raise

    _invalidate_bm25_cache()
    return len(ids)

def get_document_chunks(document_id, user_id):
    where = _build_owner_filter(user_id, document_id)

    return collection.get(
        where=where,
        include=["metadatas"]
    )


def count_document_chunks(document_id, user_id):
    where = _build_owner_filter(user_id, document_id)

    results = collection.get(
        where=where,
        include=[]
    )

    return len(results.get("ids") or [])


def delete_document_chunks(document_id, user_id):
    where = _build_owner_filter(user_id, document_id)

    # Preserve the existing return contract: source collection count.
    chunk_count = count_document_chunks(
        document_id=document_id,
        user_id=user_id
    )

    try:
        # Both collections are attempted even if one deletion fails.
        _delete_chunks_from_collections(where)
    finally:
        # Clear retrieval cache after any attempted deletion.
        _invalidate_bm25_cache()

    return chunk_count

def list_documents(user_id):
    user_id = _require_user_id(user_id)

    results = collection.get(
        where=_build_owner_filter(user_id),
        include=["metadatas"]
    )

    documents = {}

    for metadata in results.get("metadatas") or []:
        if not metadata or "document_id" not in metadata:
            continue

        # Defense in depth: ignore metadata without the expected owner.
        if str(metadata.get("user_id")) != user_id:
            continue

        document_id = metadata["document_id"]

        if document_id not in documents:
            documents[document_id] = {
                "document_id": document_id,
                "filename": metadata.get("filename", "Unknown"),
                "chunk_count": 0,
                "pages": set()
            }

        documents[document_id]["chunk_count"] += 1

        page = metadata.get("page")

        if page is not None:
            documents[document_id]["pages"].add(page)

    document_list = []

    for document in documents.values():
        document["page_count"] = len(document["pages"])
        del document["pages"]
        document_list.append(document)

    return document_list


def find_duplicate_document(file_hash, upload_dir, user_id):
    """
    Find duplicate processed PDFs only among this user's documents.
    """
    user_id = _require_user_id(user_id)

    if not file_hash or not str(file_hash).strip():
        raise ValueError("A valid file hash is required.")

    processed_documents = list_documents(user_id=user_id)

    for document in processed_documents:
        document_id = document["document_id"]

        pdf_path = Path(upload_dir) / f"{document_id}.pdf"

        if not pdf_path.is_file():
            continue

        try:
            existing_hash = hashlib.sha256(
                pdf_path.read_bytes()
            ).hexdigest()

        except OSError:
            logger.warning(
                "Could not read a stored PDF during duplicate detection."
            )
            continue

        if existing_hash == file_hash:
            return document

    return None


def get_document_text_chunks(document_id, user_id):
    """
    Retrieve text chunks only when both document_id and user_id match.
    """
    where = _build_owner_filter(user_id, document_id)

    results = collection.get(
        where=where,
        include=["documents", "metadatas"]
    )

    documents = results.get("documents") or []
    metadatas = results.get("metadatas") or []

    chunks = []

    for text, metadata in zip(documents, metadatas):
        if not text or not metadata:
            continue

        if str(metadata.get("user_id")) != str(user_id):
            continue

        chunks.append({
            "text": text,
            "document_id": metadata.get("document_id"),
            "filename": metadata.get("filename", "Unknown"),
            "page": metadata.get("page"),
            "chunk_number": metadata.get("chunk_number", 0)
        })

    chunks.sort(
        key=lambda chunk: chunk["chunk_number"]
    )

    return chunks
