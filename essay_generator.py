import os
import json
from openai import OpenAI
from chunk_storage import get_document_text_chunks


client = OpenAI(
    api_key=os.getenv("ONE_X_AI_API_KEY"),
    base_url="https://1xai.ir/v1"
)

MODEL_NAME = "deepseek-flash"


def generate_essay_questions(
    document_id: str,
    user_id: str,
    question_count: int = 10,
    difficulty: str = "medium",
    language: str = "fa"
):
    """
    Generate essay questions from an educational document
    stored in ChromaDB, in Persian or English.
    """

    language = "en" if language == "en" else "fa"
    language_name = "English" if language == "en" else "Persian (فارسی)"

    # Retrieve document chunks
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
            "متن قابل استفاده‌ای برای تولید سؤال یافت نشد."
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
            "Medium; requiring understanding and explanation of educational concepts"
            if language == "en"
            else "متوسط؛ نیازمند درک و توضیح مفاهیم آموزشی"
        ),
        "hard": (
            "Hard; requiring analysis, comparison, and connections between concepts"
            if language == "en"
            else "سخت؛ نیازمند تحلیل، مقایسه و ارتباط میان مفاهیم متن"
        )
    }

    difficulty_description = difficulty_map.get(
        difficulty,
        difficulty_map["medium"]
    )

    # Build prompt
    prompt = f"""
You are an expert educational assessment designer.

Your task is to generate exactly {question_count} essay questions
from the provided educational document.

Difficulty level:
{difficulty_description}

IMPORTANT RULES:
- Use only information available in the source text.
- Questions must be clear, accurate, and suitable for exams.
- Questions must require descriptive or explanatory answers.
- Avoid yes/no and multiple-choice questions.
- Avoid repeating questions.
- Write all questions in {language_name}.
- The output language must be {language_name}, regardless
  of the source document language.
- Questions must match the specified difficulty level.
- Write a complete and educational suggested answer for each question.
- Suggested answers must be based only on the source text.
- Specify the main expected key points for each answer.
- Do not add information outside the source text.
- If the text is insufficient for the requested number of questions,
  generate only valid questions that can be extracted.
- Keep the JSON keys exactly as shown below.
- Do not translate or modify the JSON keys.
- Keep each suggested answer concise and focused.
- Each suggested answer must be approximately 60 to 90 words.
- Include only the essential explanation needed to answer the question.
- Each question must have at most 4 key points.
- Each key point must be short and concise.
- Avoid lengthy introductions and repeated explanations.
- Prioritize generating a complete valid JSON object over lengthy answers.

The output must be only a valid JSON object.
Do not write any explanation before or after the JSON.

Required structure:

{{
    "questions": [
        {{
            "question": "Essay question text",
            "suggested_answer": "Complete suggested answer",
            "key_points": [
                "First key point",
                "Second key point"
            ],
            "difficulty": "{difficulty}"
        }}
    ]
}}

Always write the output in {language_name}.

Educational document:

{document_text}
"""

        # Send request to language model
    response = client.chat.completions.create(
        model=MODEL_NAME,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are an expert educational essay-question generator. "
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

    # Extract model response
    result = response.choices[0].message.content

    # Debug model response
    print("\n========== ESSAY MODEL RESPONSE DEBUG ==========")
    print("Language:", language)
    print("Response choices:", len(response.choices))
    print("Finish reason:", response.choices[0].finish_reason)
    print("Message content:", repr(result))
    print("Usage:", response.usage)
    print("================================================\n")

    if not result:
        print("\n========== EMPTY ESSAY MODEL RESPONSE ==========")
        print("Language:", language)
        print("Model:", MODEL_NAME)
        print("Finish reason:", response.choices[0].finish_reason)
        print("Response object:", repr(response))
        print("================================================\n")

        raise ValueError(
            "مدل زبانی خروجی معتبری تولید نکرد."
        )

    # Remove possible Markdown formatting
    result = result.strip()

    if result.startswith("```"):
        result = result.replace("```json", "", 1)
        result = result.replace("```", "")
        result = result.strip()

        # Parse JSON with detailed error information
    try:
        parsed_result = json.loads(result)

    except json.JSONDecodeError as e:
        error_start = max(0, e.pos - 150)
        error_end = min(len(result), e.pos + 150)

        error_preview = result[error_start:error_end]

        print("\n" + "=" * 60)
        print("ESSAY JSON PARSING ERROR")
        print("=" * 60)
        print(f"Error: {e.msg}")
        print(f"Line: {e.lineno}")
        print(f"Column: {e.colno}")
        print(f"Position: {e.pos}")
        print("Error Preview:")
        print(repr(error_preview))

        print("\nLast 1000 characters of model output:")
        print(repr(result[-1000:]))

        print("\nModel finish reason:")
        print(response.choices[0].finish_reason)
        print("=" * 60 + "\n")

        raise ValueError(
            f"خروجی مدل زبانی JSON معتبر نیست. "
            f"خط {e.lineno}، ستون {e.colno}: {e.msg}"
        ) from e

    questions = parsed_result.get("questions", [])

    if not isinstance(questions, list):
        raise ValueError(
            "ساختار سؤالات تولیدشده معتبر نیست."
        )

    # Validate essay questions
    valid_questions = []

    for question in questions:

        if not isinstance(question, dict):
            continue

        question_text = question.get("question")
        suggested_answer = question.get("suggested_answer")
        key_points = question.get("key_points")
        question_difficulty = question.get("difficulty")

        if (
            isinstance(question_text, str)
            and question_text.strip()
            and isinstance(suggested_answer, str)
            and suggested_answer.strip()
            and isinstance(key_points, list)
            and len(key_points) > 0
            and question_difficulty in ["easy", "medium", "hard"]
        ):
            valid_questions.append({
                "question": question_text.strip(),
                "suggested_answer": suggested_answer.strip(),
                "key_points": key_points,
                "difficulty": question_difficulty
            })

    if not valid_questions:
        raise ValueError(
            "هیچ سؤال تشریحی معتبر تولید نشد."
        )

    # Final output
    return {
        "document_id": document_id,
        "chunk_count": len(chunks),
        "requested_question_count": question_count,
        "generated_question_count": len(valid_questions),
        "difficulty": difficulty,
        "language": language,
        "questions": valid_questions
    }
