import os
import json
from dotenv import load_dotenv
from openai import OpenAI
from chunk_storage import get_document_text_chunks

load_dotenv()

client = OpenAI(
    api_key=os.getenv("ONE_X_AI_API_KEY"),
    base_url="https://1xai.ir/v1"
)

MODEL_NAME = "deepseek-flash"


def generate_flashcards(
    document_id: str,
    user_id: str,
    card_count: int = 10,
    difficulty: str = "medium",
    language: str = "fa"
):
    """
    Generate educational flashcards from a document stored in ChromaDB,
    in Persian or English.
    """

    language = "en" if language == "en" else "fa"
    language_name = "English" if language == "en" else "Persian (فارسی)"

    chunks = get_document_text_chunks(document_id=document_id, user_id=user_id)

    if not chunks:
        raise ValueError(
            "هیچ محتوای پردازش‌شده‌ای برای این سند یافت نشد."
        )

    # Combine document chunks
    document_text = "\n\n".join(
        chunk["text"]
        for chunk in chunks
        if chunk.get("text")
    )

    if not document_text.strip():
        raise ValueError(
            "متن قابل استفاده‌ای برای تولید فلش‌کارت یافت نشد."
        )

    # Limit input size
    document_text = document_text[:50000]

    # Determine difficulty
    difficulty_map = {
        "easy": (
            "Easy; based on directly stated concepts and explicit information"
            if language == "en"
            else "آسان؛ مبتنی بر مفاهیم مستقیم و اطلاعات صریح متن"
        ),
        "medium": (
            "Medium; based on understanding concepts and relationships"
            if language == "en"
            else "متوسط؛ مبتنی بر درک مفاهیم و ارتباط میان مطالب"
        ),
        "hard": (
            "Hard; based on analysis and deep understanding of concepts"
            if language == "en"
            else "سخت؛ مبتنی بر تحلیل و درک عمیق مفاهیم متن"
        )
    }

    difficulty_description = difficulty_map.get(
        difficulty,
        difficulty_map["medium"]
    )

    prompt = f"""
You are an expert educational flashcard designer and learning assistant.

Your task is to generate exactly {card_count} educational flashcards
from the provided educational document.

Difficulty level:
{difficulty_description}

IMPORTANT RULES:
- Use only information available in the source text.
- Each flashcard must have a question or concept on its Front.
- Each flashcard must have an accurate and educational answer on its Back.
- Questions must be clear, concise, and suitable for study review.
- Answers must be brief, accurate, and understandable.
- Avoid duplicate questions.
- Write all flashcards in {language_name}.
- The output language must be {language_name}, regardless
  of the source document language.
- Each card must cover one specific concept.
- Every answer must be directly extractable from the source text.
- Do not add information outside the source text.
- If the text is insufficient for the requested number of cards,
  generate only valid cards that can be extracted.
- Avoid ambiguous cards or cards with multiple possible answers.
- Keep the JSON keys exactly as shown below.
- Do not translate or modify the JSON keys.

The output must be only a valid JSON object.
Do not write any explanation before or after the JSON.

Required structure:

{{
    "flashcards": [
        {{
            "front": "Question or concept on the front",
            "back": "Answer or explanation on the back"
        }}
    ]
}}

Always write the output in {language_name}.

Educational document:

{document_text}
"""

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are an expert educational flashcard generator. "
                    "Remain faithful to the source text. "
                    f"Write all generated content in {language_name}. "
                    "Return valid JSON only."
                )
            },
            {
                "role": "user",
                "content": prompt
            }
        ],
        temperature=0.3,
        max_tokens=5000
    )

    result = response.choices[0].message.content

    if not result:
        raise ValueError(
            "مدل زبانی خروجی معتبری تولید نکرد."
        )

    # Remove possible Markdown formatting
    result = result.strip()

    if result.startswith("```"):
        result = result.replace("```json", "", 1)
        result = result.replace("```", "")
        result = result.strip()

    # Parse JSON
    try:
        parsed_result = json.loads(result)

    except json.JSONDecodeError:
        raise ValueError(
            "خروجی مدل زبانی JSON معتبر نیست."
        )

    flashcards = parsed_result.get("flashcards", [])

    if not isinstance(flashcards, list):
        raise ValueError(
            "ساختار فلش‌کارت‌های تولیدشده معتبر نیست."
        )

    # Validate flashcards
    valid_flashcards = []

    for flashcard in flashcards:

        if not isinstance(flashcard, dict):
            continue

        front = flashcard.get("front")
        back = flashcard.get("back")

        if (
            isinstance(front, str)
            and front.strip()
            and isinstance(back, str)
            and back.strip()
        ):
            valid_flashcards.append({
                "front": front.strip(),
                "back": back.strip()
            })

    if not valid_flashcards:
        raise ValueError(
            "هیچ فلش‌کارت آموزشی معتبر تولید نشد."
        )

    return {
        "document_id": document_id,
        "chunk_count": len(chunks),
        "requested_card_count": card_count,
        "generated_card_count": len(valid_flashcards),
        "difficulty": difficulty,
        "language": language,
        "flashcards": valid_flashcards
    }
