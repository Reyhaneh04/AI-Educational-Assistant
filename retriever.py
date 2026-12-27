import re
import logging

import chromadb
from rank_bm25 import BM25Okapi

from bm25_cache import _bm25_cache, clear_bm25_cache


logger = logging.getLogger(__name__)


# ============================================================
# CONFIG
# ============================================================

CHROMA_PATH = "./chroma_db"
COLLECTION_NAME = "AI_Chunks_Multilingual_Production"

MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"

RRF_K = 60

DENSE_CANDIDATES = 50
BM25_CANDIDATES = 50


# ============================================================
# INITIALIZATION
# ============================================================

client = chromadb.PersistentClient(path=CHROMA_PATH)

collection = client.get_collection(
    name=COLLECTION_NAME
)

_model = None


def get_embedding_model():
    """Load the embedding model only when dense retrieval needs it."""
    global _model

    if _model is None:
        from sentence_transformers import SentenceTransformer

        _model = SentenceTransformer(MODEL_NAME)

    return _model



# ============================================================
# OWNER VALIDATION
# ============================================================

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


# ============================================================
# TOKENIZATION
# ============================================================

def tokenize(text):
    """
    Basic Persian/English tokenization for BM25.
    """

    if not text:
        return []

    text = str(text).lower()

    text = re.sub(
        r"[^\w\s]",
        " ",
        text,
        flags=re.UNICODE
    )

    return text.split()


# ============================================================
# BM25 INDEX
# ============================================================


def load_bm25_index(user_id, document_id=None):
    """
    Load only the authenticated user's chunks.

    Cache is isolated by user_id and document_id.
    """

    user_id = _require_user_id(user_id)

    cache_key = (
        user_id,
        str(document_id) if document_id is not None
        else "__all_user_documents__"
    )

    if cache_key in _bm25_cache:
        return _bm25_cache[cache_key]

    where = _build_owner_filter(
        user_id=user_id,
        document_id=document_id
    )

    data = collection.get(
        where=where,
        include=[
            "documents",
            "metadatas"
        ]
    )

    ids = data.get("ids") or []
    documents = data.get("documents") or []
    metadatas = data.get("metadatas") or []

    valid_chunks = []

    for chunk_id, text, metadata in zip(
        ids,
        documents,
        metadatas
    ):

        metadata = metadata or {}

        # Defense in depth: never trust unowned metadata.
        if str(metadata.get("user_id")) != user_id:
            continue

        if document_id is not None:
            if str(metadata.get("document_id")) != str(document_id):
                continue

        if not text:
            continue

        valid_chunks.append({
            "id": chunk_id,
            "text": text,
            "metadata": metadata
        })

    if not valid_chunks:
        raise ValueError(
            "No chunks found for this user's BM25 index."
        )

    tokenized_corpus = [
        tokenize(chunk["text"])
        for chunk in valid_chunks
    ]

    bm25 = BM25Okapi(tokenized_corpus)

    index_data = {
        "bm25": bm25,
        "chunks": valid_chunks
    }

    _bm25_cache[cache_key] = index_data

    logger.info(
        "BM25 index loaded for authenticated user: %d chunks",
        len(valid_chunks)
    )

    return index_data


# ============================================================
# DENSE RETRIEVAL
# ============================================================

def dense_retrieve(
    question,
    user_id,
    top_k=50,
    document_id=None
):
    """
    Dense retrieval restricted to the authenticated user's chunks.
    """

    user_id = _require_user_id(user_id)

    if not question or not question.strip() or top_k <= 0:
        return []

    where = _build_owner_filter(
        user_id=user_id,
        document_id=document_id
    )

    # Count only chunks matching the owner filter.
    owner_data = collection.get(
        where=where,
        include=[]
    )

    owner_chunk_count = len(
        owner_data.get("ids") or []
    )

    if owner_chunk_count == 0:
        return []

    query_embedding = get_embedding_model().encode(
        question,
        normalize_embeddings=True
    ).tolist()

    query_options = {
        "query_embeddings": [
            query_embedding
        ],
        "n_results": min(
            int(top_k),
            owner_chunk_count
        ),
        "where": where,
        "include": [
            "documents",
            "metadatas",
            "distances"
        ]
    }

    results = collection.query(
        **query_options
    )

    retrieved = []

    ids = (results.get("ids") or [[]])[0]
    documents = (results.get("documents") or [[]])[0]
    metadatas = (results.get("metadatas") or [[]])[0]
    distances = (results.get("distances") or [[]])[0]

    for chunk_id, text, metadata, distance in zip(
        ids,
        documents,
        metadatas,
        distances
    ):

        metadata = metadata or {}

        if str(metadata.get("user_id")) != user_id:
            continue

        if document_id is not None:
            if str(metadata.get("document_id")) != str(document_id):
                continue

        if not text:
            continue

        retrieved.append({
            "id": chunk_id,
            "text": text,
            "metadata": metadata,
            "distance": distance
        })

    return retrieved


# ============================================================
# BM25 RETRIEVAL
# ============================================================

def bm25_retrieve(
    question,
    user_id,
    top_k=50,
    document_id=None
):
    """
    BM25 retrieval restricted to the authenticated user's chunks.
    """

    user_id = _require_user_id(user_id)

    if not question or not question.strip() or top_k <= 0:
        return []

    index_data = load_bm25_index(
        user_id=user_id,
        document_id=document_id
    )

    bm25 = index_data["bm25"]
    chunks = index_data["chunks"]

    query_tokens = tokenize(question)

    scores = bm25.get_scores(
        query_tokens
    )

    ranked_indices = sorted(
        range(len(scores)),
        key=lambda i: scores[i],
        reverse=True
    )

    retrieved = []

    for index in ranked_indices[:top_k]:

        chunk = chunks[index]

        # Additional owner validation before returning results.
        if str(chunk["metadata"].get("user_id")) != user_id:
            continue

        retrieved.append({
            "id": chunk["id"],
            "text": chunk["text"],
            "metadata": chunk["metadata"],
            "distance": None,
            "bm25_score": float(scores[index])
        })

    return retrieved


# ============================================================
# RECIPROCAL RANK FUSION
# ============================================================

def reciprocal_rank_fusion(
    dense_results,
    bm25_results,
    top_k=5
):
    fused = {}

    # Dense rankings
    for rank, chunk in enumerate(
        dense_results,
        start=1
    ):

        chunk_id = chunk["id"]

        if chunk_id not in fused:
            fused[chunk_id] = {
                **chunk,
                "rrf_score": 0.0,
                "dense_rank": None,
                "bm25_rank": None
            }

        fused[chunk_id]["rrf_score"] += (
            1.0 / (RRF_K + rank)
        )

        fused[chunk_id]["dense_rank"] = rank

    # BM25 rankings
    for rank, chunk in enumerate(
        bm25_results,
        start=1
    ):

        chunk_id = chunk["id"]

        if chunk_id not in fused:
            fused[chunk_id] = {
                **chunk,
                "rrf_score": 0.0,
                "dense_rank": None,
                "bm25_rank": None
            }

        fused[chunk_id]["rrf_score"] += (
            1.0 / (RRF_K + rank)
        )

        fused[chunk_id]["bm25_rank"] = rank

    ranked_results = sorted(
        fused.values(),
        key=lambda item: item["rrf_score"],
        reverse=True
    )

    return ranked_results[:top_k]


# ============================================================
# MAIN RETRIEVAL FUNCTION
# ============================================================

def retrieve(
    question,
    user_id,
    top_k=5,
    document_id=None
):
    """
    Hybrid retrieval with mandatory user isolation.
    """

    user_id = _require_user_id(user_id)

    if not question or not question.strip():
        return []

    if top_k <= 0:
        return []

    dense_results = dense_retrieve(
        question=question,
        user_id=user_id,
        top_k=DENSE_CANDIDATES,
        document_id=document_id
    )

    try:
        bm25_results = bm25_retrieve(
            question=question,
            user_id=user_id,
            top_k=BM25_CANDIDATES,
            document_id=document_id
        )

    except ValueError as exc:
        # No BM25 chunks for this owner/document.
        # Do not fall back to global retrieval.
        logger.info(
            "BM25 retrieval unavailable for requested owner scope: %s",
            exc
        )
        bm25_results = []

    final_results = reciprocal_rank_fusion(
        dense_results=dense_results,
        bm25_results=bm25_results,
        top_k=top_k
    )

    return final_results


# ============================================================
# MANUAL TEST
# ============================================================

if __name__ == "__main__":

    print(
        "This module requires an authenticated user_id."
    )

    user_id = input(
        "Enter an existing user_id: "
    ).strip()

    question = input(
        "Enter your question: "
    )

    chunks = retrieve(
        question=question,
        user_id=user_id,
        top_k=5
    )

    print(
        f"\nRetrieved {len(chunks)} chunks"
    )

    for chunk in chunks:
        print(
            "ID:", chunk["id"],
            "| RRF Score:", round(chunk["rrf_score"], 6),
            "| Dense Rank:", chunk["dense_rank"],
            "| BM25 Rank:", chunk["bm25_rank"],
            "| Distance:", chunk["distance"]
        )
