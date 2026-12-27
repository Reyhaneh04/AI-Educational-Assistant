import os
import json
from openai import OpenAI
from chunk_storage import get_document_text_chunks


client = OpenAI(
    api_key=os.getenv("ONE_X_AI_API_KEY"),
    base_url="https://1xai.ir/v1"
)

MODEL_NAME = "deepseek-flash"


def generate_mcq(
    document_id: str,
    user_id: str,
    question_count: int = 10,
    difficulty: str = "medium",
    language: str = "fa"
):
    """
    Generate multiple-choice questions from an educational document
    stored in ChromaDB, in Persian or English.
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
            "متن قابل استفاده‌ای برای تولید سؤال یافت نشد."
        )

    # Limit input size
    document_text = document_text[:50000]

    difficulty_map = {
        "easy": (
            "Easy, based on directly stated concepts"
            if language == "en"
            else "آسان و مبتنی بر مفاهیم مستقیم متن"
        ),
        "medium": (
            "Medium, conceptual"
            if language == "en"
            else "متوسط و مفهومی"
        ),
        "hard": (
            "Hard, requiring careful analysis of the content"
            if language == "en"
            else "سخت و نیازمند تحلیل دقیق مطالب متن"
        )
    }

    difficulty_description = difficulty_map.get(
        difficulty,
        difficulty_map["medium"]
    )

    prompt = f"""
You are an expert educational assessment designer.

Your task is to generate exactly {question_count} multiple-choice
questions from the provided educational document.

Difficulty level:
{difficulty_description}

IMPORTANT RULES:
- Use only information explicitly available in the source text.
- Each question must be clear, accurate, and educational.
- Each question must have exactly four options.
- Label the options A, B, C, and D.
- Only one option must be correct.
- Incorrect options must be plausible and relevant.
- Avoid repeating questions.
- Set the correct answer using the "correct_answer" field.
- Write a short explanation for each correct answer.
- Write all questions, options, and explanations in {language_name}.
- The output language must be {language_name}, regardless of the
  source document language.
- Do not add any information outside the source text.
- If the text is insufficient for the requested number of questions,
  generate only valid questions that can be extracted.
- Keep the JSON keys exactly as shown below.
- Do not translate or modify the JSON keys.

The output must be only a valid JSON object.

Required structure:

{{
    "questions": [
        {{
            "question": "Question text",
            "options": {{
                "A": "Option one",
                "B": "Option two",
                "C": "Option three",
                "D": "Option four"
            }},
            "correct_answer": "B",
            "explanation": "Explanation of the correct answer"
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
                    "You are an expert educational question generator. "
                    "Remain faithful to the source text, follow the "
                    f"requested output language ({language_name}), "
                    "and return valid JSON only."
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

    questions = parsed_result.get("questions", [])

    # Validate questions
    valid_questions = []

    for question in questions:

        if not isinstance(question, dict):
            continue

        options = question.get("options", {})

        if not isinstance(options, dict):
            continue

        if (
            question.get("question")
            and len(options) == 4
            and all(key in options for key in ["A", "B", "C", "D"])
            and question.get("correct_answer") in ["A", "B", "C", "D"]
            and question.get("correct_answer") in options
            and question.get("explanation")
        ):
            valid_questions.append(question)

    if not valid_questions:
        raise ValueError(
            "هیچ سؤال چهارگزینه‌ای معتبر تولید نشد."
        )

    return {
        "document_id": document_id,
        "chunk_count": len(chunks),
        "requested_question_count": question_count,
        "generated_question_count": len(valid_questions),
        "difficulty": difficulty,
        "language": language,
        "questions": valid_questions
    }
