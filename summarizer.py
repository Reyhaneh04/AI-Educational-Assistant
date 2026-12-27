import os
from openai import OpenAI
from chunk_storage import get_document_text_chunks

client = OpenAI(
    api_key=os.getenv("ONE_X_AI_API_KEY"),
    base_url="https://1xai.ir/v1"
)

MODEL_NAME = "deepseek-flash"

LANGUAGE_NAMES = {
    "fa": "Persian",
    "en": "English"
}

INTERMEDIATE_INSTRUCTIONS = {
    "fa": (
        "از متن زیر یک خلاصه میانی تهیه کن. "
        "مفاهیم اصلی، تعاریف و نکات آموزشی مهم را حفظ کن. "
        "از حذف اطلاعات ضروری خودداری کن. "
        "خروجی باید کاملاً به زبان فارسی باشد."
    ),
    "en": (
        "Create an intermediate summary of the following text. "
        "Preserve the main concepts, definitions, and important educational points. "
        "Do not omit essential information. "
        "The entire output must be in English."
    )
}

FINAL_INSTRUCTIONS = {
    "fa": {
        "short": (
            "خلاصه نهایی کوتاه و در چند پاراگراف باشد. "
            "فقط مهم‌ترین مفاهیم و نکات را حفظ کن."
        ),
        "medium": (
            "خلاصه نهایی متوسط و منسجم باشد و نکات اصلی، "
            "مفاهیم و تعاریف مهم را پوشش دهد."
        ),
        "long": (
            "خلاصه نهایی مفصل، ساختارمند و آموزشی باشد. "
            "جزئیات مهم، مفاهیم، تعاریف و نکات کلیدی را حفظ کن."
        )
    },
    "en": {
        "short": (
            "The final summary must be short and consist of a few paragraphs. "
            "Include only the most important concepts and points."
        ),
        "medium": (
            "The final summary must be moderate in length and coherent. "
            "Cover the main points, concepts, and important definitions."
        ),
        "long": (
            "The final summary must be detailed, structured, and educational. "
            "Preserve important details, concepts, definitions, and key points."
        )
    }
}


def normalize_language(language: str = "fa") -> str:
    language = (language or "fa").strip().lower()

    if language not in LANGUAGE_NAMES:
        return "fa"

    return language


def summarize_text(
    text: str,
    instruction: str,
    language: str = "fa"
) -> str:

    language = normalize_language(language)
    language_name = LANGUAGE_NAMES[language]

    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are an intelligent educational assistant. "
                    f"Generate the entire response strictly in {language_name}. "
                    "The output language must match the requested language, "
                    "regardless of the source document language. "
                    "Use only the provided content. "
                    "Do not introduce unsupported facts. "
                    "Do not translate the output into another language. "
                    "Preserve important concepts, definitions, and educational details."
                )
            },
            {
                "role": "user",
                "content": (
                    f"{instruction}\n\n"
                    f"Source text:\n{text}"
                )
            }
        ],
        temperature=0.2,
        max_tokens=8000
    )

    result = response.choices[0].message.content

    if not result:
        raise ValueError("مدل هوش مصنوعی خلاصه‌ای تولید نکرد.")

    return result.strip()


def summarize_document(
    document_id: str,
    user_id: str,
    summary_length: str = "medium",
    language: str = "fa"
) -> dict:

    language = normalize_language(language)

    if summary_length not in ("short", "medium", "long"):
        summary_length = "medium"

    chunks = get_document_text_chunks(document_id=document_id, user_id=user_id)

    if not chunks:
        raise ValueError("متنی برای این سند پیدا نشد.")

    batch_size = 20
    intermediate_summaries = []

    for start in range(0, len(chunks), batch_size):
        batch = chunks[start:start + batch_size]

        batch_text = "\n\n".join(
            chunk["text"]
            for chunk in batch
            if chunk.get("text")
        )

        if not batch_text.strip():
            continue

        instruction = INTERMEDIATE_INSTRUCTIONS[language]

        intermediate_summary = summarize_text(
            batch_text,
            instruction,
            language
        )

        intermediate_summaries.append(intermediate_summary)

    if not intermediate_summaries:
        raise ValueError("متن قابل خلاصه‌سازی در این سند پیدا نشد.")

    combined_summary = "\n\n".join(intermediate_summaries)

    final_instruction = (
        "Combine the intermediate summaries into one coherent final summary. "
        "Avoid repetition. "
        if language == "en"
        else
        "خلاصه‌های میانی را به یک خلاصه نهایی منسجم تبدیل کن. "
        "از تکرار مطالب جلوگیری کن. "
    )

    final_instruction += FINAL_INSTRUCTIONS[language][summary_length]

    final_summary = summarize_text(
        combined_summary,
        final_instruction,
        language
    )

    return {
        "document_id": document_id,
        "chunk_count": len(chunks),
        "summary_length": summary_length,
        "language": language,
        "summary": final_summary
    }
