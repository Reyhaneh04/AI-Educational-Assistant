import os
import logging

from dotenv import load_dotenv
from openai import OpenAI
from retriever import retrieve


logger = logging.getLogger(__name__)

load_dotenv()

api_key = os.getenv("ONE_X_AI_API_KEY")

if not api_key:
    raise ValueError("ONE_X_AI_API_KEY not found!")

client = OpenAI(
    api_key=api_key,
    base_url="https://1xai.ir/v1"
)

COSINE_DISTANCE_THRESHOLD = 0.75


def _require_user_id(user_id):
    if user_id is None or not str(user_id).strip():
        raise ValueError("A valid user_id is required.")

    return str(user_id)


def filter_chunks(chunks, threshold=COSINE_DISTANCE_THRESHOLD):
    return [
        chunk for chunk in chunks
        if chunk.get("distance") is not None
        and chunk["distance"] <= threshold
    ]


def build_context(chunks):
    context_parts = []

    for index, chunk in enumerate(chunks, start=1):
        text = chunk.get("text", "").strip()

        if not text:
            continue

        metadata = chunk.get("metadata") or {}

        source = metadata.get("filename", "نامشخص")
        page = metadata.get("page", "نامشخص")
        chunk_number = metadata.get("chunk_number", "نامشخص")

        context_parts.append(
            f"[منبع {index}]\n"
            f"سند: {source}\n"
            f"صفحه: {page}\n"
            f"شماره بخش: {chunk_number}\n"
            f"متن:\n{text}"
        )

    return "\n----------------------------\n".join(context_parts)


def extract_sources(chunks):
    sources = []
    seen = set()

    for chunk in chunks:
        metadata = chunk.get("metadata") or {}

        source = metadata.get("filename", "نامشخص")
        page = metadata.get("page", "نامشخص")
        chunk_number = metadata.get("chunk_number")

        key = (source, page)

        if key not in seen:
            seen.add(key)
            sources.append({
                "source": source,
                "page": page,
                "chunk_number": chunk_number
            })

    return sources


def build_prompt(question, context, language="fa"):
    language = "en" if language == "en" else "fa"

    if language == "en":
        if not context.strip():
            return (
                "There is not enough information in the uploaded "
                "documents to answer this question."
            )

        return f"""
You are an intelligent educational assistant.

IMPORTANT RULES:
- Answer using only the provided document text.
- Do not use external knowledge.
- Do not fabricate information or quotations.
- Write your entire answer in English.
- The output language must be English regardless of the
  language of the source documents or the user's question.
- If the documents do not contain sufficient information,
  clearly state that there is not enough information.
- Keep the answer clear and educational.

Document text:
{context}

Question:
{question}

Answer:
"""

    if not context.strip():
        return "اطلاعات کافی در اسناد بارگذاری‌شده وجود ندارد."

    return f"""
تو یک دستیار آموزشی هوشمند هستی.

قواعد مهم:
- فقط از متن اسناد ارائه‌شده برای پاسخ استفاده کن.
- از دانش بیرونی استفاده نکن.
- اطلاعات یا نقل‌قول ساختگی ارائه نکن.
- تمام پاسخ را به زبان فارسی روان بنویس.
- زبان خروجی باید فارسی باشد، صرف‌نظر از زبان سند
  یا زبان پرسش کاربر.
- اگر متن اسناد برای پاسخ کافی نیست، صریحاً اعلام کن.
- پاسخ را روشن و آموزشی بنویس.

متن اسناد:
{context}

پرسش:
{question}

پاسخ:
"""


def generate_answer(question, context, language="fa"):
    language = "en" if language == "en" else "fa"

    if language == "en":
        system_prompt = (
            "You are an educational assistant. "
            "Answer only based on the provided document text. "
            "Do not use external knowledge or fabricate information. "
            "Write the entire answer in English, regardless of "
            "the source document language or question language. "
            "If the information is insufficient, clearly state that."
        )
    else:
        system_prompt = (
            "تو یک دستیار آموزشی هستی. "
            "فقط بر اساس متن ارائه‌شده پاسخ بده. "
            "از دانش بیرونی یا اطلاعات ساختگی استفاده نکن. "
            "تمام پاسخ را به زبان فارسی بنویس، صرف‌نظر از زبان "
            "سند منبع یا زبان پرسش. "
            "اگر اطلاعات کافی نیست، اعلام کن."
        )

    try:
        response = client.chat.completions.create(
            model="deepseek-flash",
            messages=[
                {
                    "role": "system",
                    "content": system_prompt
                },
                {
                    "role": "user",
                    "content": build_prompt(question, context, language)
                }
            ],
            temperature=0.2,
            max_tokens=2000
        )
    except Exception:
        logger.exception("LLM API call failed")
        raise RuntimeError(
            "The language model request failed. Please try again later."
        ) from None

    if not response.choices:
        logger.warning(
            "LLM returned no choices. Model=%s Usage=%s",
            getattr(response, "model", None),
            getattr(response, "usage", None)
        )
        raise RuntimeError("LLM returned no choices.")

    choice = response.choices[0]
    message = choice.message
    content = message.content

    if isinstance(content, str):
        content = content.strip()

    if not content:
        logger.warning(
            "Empty LLM response. Model=%s Finish_reason=%s "
            "Usage=%s Message_role=%s Refusal_present=%s",
            getattr(response, "model", None),
            getattr(choice, "finish_reason", None),
            getattr(response, "usage", None),
            getattr(message, "role", None),
            bool(getattr(message, "refusal", None))
        )

        raise RuntimeError("LLM returned an empty response.")

    return content


def run_rag(
    question,
    user_id,
    top_k=5,
    document_id=None,
    language="fa"
):
    """
    Run RAG exclusively over the authenticated user's documents.
    """

    user_id = _require_user_id(user_id)
    language = "en" if language == "en" else "fa"

    chunks = retrieve(
        question=question,
        user_id=user_id,
        top_k=top_k,
        document_id=document_id
    )

    filtered_chunks = filter_chunks(chunks)

    context = build_context(filtered_chunks)
    sources = extract_sources(filtered_chunks)

    prompt = build_prompt(
        question,
        context,
        language
    )

    if not context.strip():
        if language == "en":
            answer = (
                "There is not enough information in the "
                "uploaded documents to answer this question."
            )
        else:
            answer = "اطلاعات کافی در اسناد بارگذاری‌شده وجود ندارد."
    else:
        answer = generate_answer(
            question,
            context,
            language=language
        )

    return {
        "question": question,
        "chunks": filtered_chunks,
        "context": context,
        "prompt": prompt,
        "answer": answer,
        "sources": sources,
        "retrieved_count": len(chunks),
        "filtered_count": len(filtered_chunks),
        "language": language
    }


if __name__ == "__main__":
    print(
        "Direct testing requires an existing authenticated user_id."
    )

    user_id = input("Enter an existing user_id: ").strip()
    question = input("پرسش خود را وارد کنید: ")

    result = run_rag(
        question=question,
        user_id=user_id,
        top_k=5,
        language="fa"
    )

    print("\n========== ANSWER ==========")
    print(result["answer"])

    print("\n========== SOURCES ==========")

    for source in result["sources"]:
        print(
            source["source"],
            "| Page:",
            source["page"],
            "| Chunk:",
            source["chunk_number"]
        )

    print("\nRetrieved:", result["retrieved_count"])
    print("Filtered:", result["filtered_count"])
