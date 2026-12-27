import os
from openai import OpenAI
from chunk_storage import get_document_text_chunks


client = OpenAI(
    api_key=os.getenv("ONE_X_AI_API_KEY"),
    base_url="https://1xai.ir/v1"
)

MODEL_NAME = "deepseek-flash"


def extract_key_points(
    document_id: str,
    user_id: str,
    points_count: int = 10,
    language: str = "fa"
):
    """
    استخراج نکات کلیدی یک سند آموزشی از محتوای ذخیره‌شده در ChromaDB.
    زبان خروجی بر اساس زبان انتخاب‌شده در سایت تعیین می‌شود.
    """

    language = "en" if language == "en" else "fa"
    language_name = "English" if language == "en" else "Persian (فارسی)"

    chunks = get_document_text_chunks(document_id=document_id, user_id=user_id)

    if not chunks:
        raise ValueError("No processed content found for this document.")

    batch_size = 20
    batch_key_points = []

    for start in range(0, len(chunks), batch_size):
        batch = chunks[start:start + batch_size]

        batch_text = "\n\n".join(
            chunk["text"] for chunk in batch
            if chunk.get("text")
        )

        if not batch_text.strip():
            continue

        prompt = f"""
You are an intelligent educational assistant.

Your task is to extract important key points from the educational text below.

Rules:
- Use only information available in the provided text.
- Extract important, conceptual, educational, and exam-relevant points.
- Avoid repeating similar points.
- Write all key points in {language_name}.
- Each point must be independent, concise, and understandable.
- Do not add any information outside the text.
- Present the output as a numbered list.
- The output language must be {language_name}, regardless of the source text language.

Educational text:
{batch_text}

Key points:
"""

        response = client.chat.completions.create(
            model=MODEL_NAME,
            messages=[
                {
                    "role": "system",
                    "content": (
                        "You are an expert in extracting key points from "
                        "educational documents. "
                        f"Always write the output in {language_name}."
                    )
                },
                {
                    "role": "user",
                    "content": prompt
                }
            ],
            temperature=0.2,
            max_tokens=4000
        )

        result = response.choices[0].message.content

        if result:
            batch_key_points.append(result.strip())

    if not batch_key_points:
        raise ValueError("Failed to extract key points from the document.")

    combined_points = "\n\n".join(batch_key_points)

    final_prompt = f"""
You are an educational expert.

Review the key points extracted from different sections of an educational
document and prepare a final list of exactly {points_count} key points,
or fewer if the available content does not contain enough information.

Rules:
- Use only the provided extracted points.
- Remove duplicate and similar points.
- Prioritize the most important points.
- Preserve the original meaning.
- Write the entire response in {language_name}.
- Do not add unnecessary explanations.
- Present the output as a numbered list.
- The output language must be {language_name}, regardless of the source text language.

Extracted key points:
{combined_points}

Final key points:
"""

    final_response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a precise educational assistant who faithfully "
                    "uses document content. "
                    f"Always write the output in {language_name}."
                )
            },
            {
                "role": "user",
                "content": final_prompt
            }
        ],
        temperature=0.2,
        max_tokens=4000
    )

    final_points = final_response.choices[0].message.content

    return {
        "document_id": document_id,
        "chunk_count": len(chunks),
        "points_count": points_count,
        "language": language,
        "key_points": final_points.strip() if final_points else ""
    }
