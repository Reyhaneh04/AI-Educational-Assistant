import argparse
import json
import logging
import sys
from logging.handlers import RotatingFileHandler
from pathlib import Path


ROOT = Path(__file__).resolve().parent
LOG_DIR = ROOT / "logs"
LOG_FILE = LOG_DIR / "document_deletion_worker.log"

if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def configure_logging():
    LOG_DIR.mkdir(parents=True, exist_ok=True)

    formatter = logging.Formatter(
        "%(asctime)s | %(levelname)s | %(name)s | %(message)s"
    )

    file_handler = RotatingFileHandler(
        LOG_FILE,
        maxBytes=5 * 1024 * 1024,
        backupCount=5,
        encoding="utf-8",
    )
    file_handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.setLevel(logging.INFO)
    root_logger.handlers.clear()
    root_logger.addHandler(file_handler)

    if sys.stderr is not None:
        console_handler = logging.StreamHandler(sys.stderr)
        console_handler.setFormatter(formatter)
        root_logger.addHandler(console_handler)


def main():
    parser = argparse.ArgumentParser(
        description="Run one batch of document deletion Outbox jobs."
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=10,
        help="Maximum jobs to process in one run (1-100).",
    )

    args = parser.parse_args()

    if not 1 <= args.batch_size <= 100:
        parser.error("--batch-size must be between 1 and 100.")

    configure_logging()
    logger = logging.getLogger("document_deletion_runner")

    try:
        from document_deletion_worker import process_pending_deletions

        logger.info(
            "Starting document deletion worker. batch_size=%s",
            args.batch_size,
        )

        result = process_pending_deletions(
            batch_size=args.batch_size
        )

        logger.info(
            "Worker run completed: %s",
            json.dumps(result, ensure_ascii=False),
        )

        if sys.stdout is not None:
            print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0

    except KeyboardInterrupt:
        logger.warning("Worker run interrupted.")
        return 130

    except Exception:
        logger.exception("Worker runner failed.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())