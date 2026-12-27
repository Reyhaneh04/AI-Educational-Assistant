from pathlib import Path
from pypdf import PdfReader
import re


def clean_text(text):
    text = text.replace("ÙŠ", "ÛŒ").replace("Ùƒ", "Ú©")

    lines = text.splitlines()
    cleaned_lines = []

    for line in lines:
        cleaned_line = " ".join(line.split())

        if cleaned_line:
            cleaned_lines.append(cleaned_line)

    return "\n".join(cleaned_lines)


def split_long_text(text, chunk_size, overlap):
    chunks = []
    start = 0

    while start < len(text):
        end = min(start + chunk_size, len(text))

        if end < len(text):
            boundary = text.rfind(" ", start, end)

            if boundary > start:
                end = boundary

        chunk = text[start:end].strip()

        if chunk:
            chunks.append(chunk)

        if end >= len(text):
            break

        next_start = max(0, end - overlap)

        while next_start < end and text[next_start] != " ":
            next_start += 1

        start = next_start + 1

    return chunks


def create_chunks(text, chunk_size=600, overlap=100):
    if chunk_size <= 0:
        raise ValueError("chunk_size must be greater than zero")

    if overlap < 0 or overlap >= chunk_size:
        raise ValueError("overlap must be >= 0 and < chunk_size")

    text = re.sub(r"\s+", " ", text).strip()

    if not text:
        return []

    sentences = re.split(r"(?<=[.!?؟؛])\s+", text)

    chunks = []
    current_chunk = ""

    for sentence in sentences:
        sentence = sentence.strip()

        if not sentence:
            continue

        if len(sentence) > chunk_size:
            if current_chunk:
                chunks.append(current_chunk)
                current_chunk = ""

            long_chunks = split_long_text(
                sentence,
                chunk_size=chunk_size,
                overlap=overlap
            )

            chunks.extend(long_chunks)
            continue

        if not current_chunk:
            current_chunk = sentence

        elif len(current_chunk) + len(sentence) + 1 <= chunk_size:
            current_chunk += " " + sentence

        else:
            chunks.append(current_chunk)

            previous_overlap = current_chunk[-overlap:] if overlap else ""

            current_chunk = (
                previous_overlap + " " + sentence
                if previous_overlap
                else sentence
            )

            if len(current_chunk) > chunk_size:
                current_chunk = sentence

    if current_chunk:
        chunks.append(current_chunk)

    return chunks


def process_document(text, filename, document_id, page_number):
    cleaned_text = clean_text(text)

    text_chunks = create_chunks(
        cleaned_text,
        chunk_size=600,
        overlap=100
    )

    results = []

    for index, chunk_text in enumerate(text_chunks, start=1):
        results.append({
            "chunk_id": index,
            "document_id": document_id,
            "filename": filename,
            "page": page_number,
            "text": chunk_text
        })

    return results


def process_pdf(pdf_path, document_id, original_filename=None):
    pdf_path = Path(pdf_path)
    reader = PdfReader(pdf_path)

    if original_filename is None:
        original_filename = pdf_path.name

    all_chunks = []

    for page_number, page in enumerate(reader.pages, start=1):
        page_text = page.extract_text() or ""

        if not page_text.strip():
            continue

        page_chunks = process_document(
            text=page_text,
            filename=original_filename,
            document_id=document_id,
            page_number=page_number
        )

        for chunk in page_chunks:
            chunk_number = len(all_chunks) + 1

            chunk["chunk_number"] = chunk_number
            chunk["chunk_id"] = f"{document_id}_chunk_{chunk_number}"

            all_chunks.append(chunk)

    return all_chunks
