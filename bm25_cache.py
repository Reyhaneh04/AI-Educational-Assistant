import logging

logger = logging.getLogger(__name__)

_bm25_cache = {}


def clear_bm25_cache():
    """Clear all cached BM25 indexes."""
    _bm25_cache.clear()
    logger.info("BM25 cache cleared.")
