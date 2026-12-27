import json
import re
import csv
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(r"C:\MINE\پروژه دانشگاه\AI-Educational-Assistant")

INPUT_PATH = ROOT / "evaluation_reports" / "day76_answer_quality_report.json"
OUTPUT_JSON = ROOT / "evaluation_reports" / "day76_v2_diagnostic_report.json"
OUTPUT_CSV = ROOT / "evaluation_reports" / "day76_v2_diagnostic_report.csv"

def normalize_text(text):
    if not text:
        return ""

    text = str(text).lower()
    text = text.replace("ي", "ی").replace("ك", "ک")
    text = text.replace("‌", " ")
    text = re.sub(r"\*\*", "", text)
    text = re.sub(r"[^\w\s]", " ", text, flags=re.UNICODE)
    text = re.sub(r"\s+", " ", text).strip()

    return text

def tokenize(text):
    normalized = normalize_text(text)
    return normalized.split() if normalized else []

def recall(reference_tokens, generated_tokens):
    if not reference_tokens:
        return None

    generated_set = set(generated_tokens)
    matched = sum(1 for token in reference_tokens if token in generated_set)

    return round((matched / len(reference_tokens)) * 100, 2)

def precision(reference_tokens, generated_tokens):
    if not generated_tokens:
        return None

    reference_set = set(reference_tokens)
    matched = sum(1 for token in generated_tokens if token in reference_set)

    return round((matched / len(generated_tokens)) * 100, 2)

def f1_score(p, r):
    if p is None or r is None or (p + r) == 0:
        return 0.0

    return round((2 * p * r) / (p + r), 2)

def detect_abstention(answer):
    text = normalize_text(answer)

    english_patterns = [
        "not enough information",
        "not provided in the document",
        "not mentioned in the document",
        "the document does not mention",
        "cannot be determined from the document",
        "insufficient information",
        "not available in the source"
    ]

    persian_patterns = [
        "اطلاعات کافی وجود ندارد",
        "در سند ذکر نشده",
        "در متن ذکر نشده",
        "در سند موجود نیست",
        "در متن موجود نیست",
        "قابل تعیین نیست",
        "نمی توان پاسخ داد",
        "نمی‌توان پاسخ داد",
        "سند توضیح نمی دهد",
        "سند توضیح نمی‌دهد"
    ]

    for phrase in english_patterns + persian_patterns:
        if normalize_text(phrase) in text:
            return True

    return False

def analyze_result(item):
    question_id = item.get("id", "UNKNOWN")
    language = item.get("language", "unknown")

    reference = item.get("reference_answer", "")
    generated = item.get("generated_answer", "")
    context = item.get("context", "")

    ref_tokens = tokenize(reference)
    gen_tokens = tokenize(generated)
    context_tokens = tokenize(context)

    abstention = detect_abstention(generated)

    reference_coverage = recall(ref_tokens, gen_tokens)
    answer_precision = precision(ref_tokens, gen_tokens)
    answer_f1 = f1_score(answer_precision, reference_coverage)

    # Faithfulness lexical approximation is only calculated
    # for English answers against English retrieval context.
    if language == "en":
        faithfulness = recall(gen_tokens, context_tokens)
        faithfulness_status = "lexical_approximation"
    else:
        faithfulness = None
        faithfulness_status = "not_scored_language_mismatch"

    if abstention:
        diagnostic_status = "abstention"
    elif reference_coverage is None:
        diagnostic_status = "reference_unavailable"
    elif reference_coverage >= 80:
        diagnostic_status = "high_lexical_coverage"
    elif reference_coverage >= 50:
        diagnostic_status = "partial_lexical_coverage"
    else:
        diagnostic_status = "low_lexical_coverage"

    return {
        "id": question_id,
        "language": language,
        "category": item.get("category", ""),
        "question": item.get("question", ""),
        "abstention_detected": abstention,
        "reference_coverage": reference_coverage,
        "answer_precision": answer_precision,
        "answer_f1": answer_f1,
        "faithfulness_lexical": faithfulness,
        "faithfulness_status": faithfulness_status,
        "diagnostic_status": diagnostic_status,
        "http_status": item.get("http_status"),
        "error": item.get("error")
    }

def average(values):
    valid = [v for v in values if isinstance(v, (int, float))]
    if not valid:
        return None
    return round(sum(valid) / len(valid), 2)

def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Input report not found: {INPUT_PATH}")

    with INPUT_PATH.open("r", encoding="utf-8") as f:
        original = json.load(f)

    original_results = original.get("results", [])

    analyzed = [analyze_result(item) for item in original_results]

    language_summary = {}

    languages = sorted(set(item["language"] for item in analyzed))

    for language in languages:
        subset = [item for item in analyzed if item["language"] == language]

        language_summary[language] = {
            "count": len(subset),
            "abstention_count": sum(
                1 for item in subset if item["abstention_detected"]
            ),
            "average_reference_coverage": average(
                [item["reference_coverage"] for item in subset]
            ),
            "average_answer_f1": average(
                [item["answer_f1"] for item in subset]
            ),
            "average_faithfulness_lexical": average(
                [item["faithfulness_lexical"] for item in subset]
            )
        }

    report = {
        "report_name": "DAY 76 - MULTILINGUAL DIAGNOSTIC EVALUATION V2",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "dataset_name": original.get("dataset_name"),
        "dataset_version": original.get("dataset_version"),
        "document_id": original.get("document_id"),
        "evaluation_method": {
            "reference_coverage": "Lexical token recall between reference and generated answer",
            "answer_precision": "Lexical token precision between reference and generated answer",
            "answer_f1": "Harmonic mean of lexical precision and recall",
            "faithfulness": "English-only lexical overlap approximation against retrieved context",
            "abstention": "Rule-based detection of explicit information-not-available statements",
            "limitation": (
                "This is a diagnostic lexical evaluation, not a semantic judge. "
                "Persian faithfulness is not scored because the retrieved context "
                "may be English. Abstention detection is rule-based."
            )
        },
        "summary": {
            "total_questions": len(analyzed),
            "abstention_count": sum(
                1 for item in analyzed if item["abstention_detected"]
            ),
            "overall": {
                "average_reference_coverage": average(
                    [item["reference_coverage"] for item in analyzed]
                ),
                "average_answer_f1": average(
                    [item["answer_f1"] for item in analyzed]
                ),
                "average_english_faithfulness_lexical": average(
                    [item["faithfulness_lexical"] for item in analyzed]
                )
            },
            "by_language": language_summary,
            "diagnostic_status_counts": {
                status: sum(
                    1 for item in analyzed
                    if item["diagnostic_status"] == status
                )
                for status in sorted(set(
                    item["diagnostic_status"] for item in analyzed
                ))
            }
        },
        "results": analyzed
    }

    OUTPUT_JSON.parent.mkdir(parents=True, exist_ok=True)

    with OUTPUT_JSON.open("w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    csv_fields = [
        "id",
        "language",
        "category",
        "abstention_detected",
        "reference_coverage",
        "answer_precision",
        "answer_f1",
        "faithfulness_lexical",
        "faithfulness_status",
        "diagnostic_status",
        "http_status",
        "error"
    ]

    with OUTPUT_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=csv_fields)
        writer.writeheader()

        for item in analyzed:
            writer.writerow({
                field: item.get(field)
                for field in csv_fields
            })

    print("=" * 68)
    print("DAY 76 - MULTILINGUAL EVALUATION V2")
    print("=" * 68)

    print(f"Total questions: {len(analyzed)}")
    print(f"Abstentions detected: {report['summary']['abstention_count']}")

    print("\nOVERALL METRICS")
    print("-" * 68)

    for metric, value in report["summary"]["overall"].items():
        print(f"{metric:42}: {value}")

    print("\nBY LANGUAGE")
    print("-" * 68)

    for language, metrics in language_summary.items():
        print(f"\nLanguage: {language}")
        for metric, value in metrics.items():
            print(f"  {metric:38}: {value}")

    print("\nDIAGNOSTIC STATUS COUNTS")
    print("-" * 68)

    for status, count in report["summary"]["diagnostic_status_counts"].items():
        print(f"{status:38}: {count}")

    print("\nOUTPUT FILES")
    print("-" * 68)
    print(f"JSON: {OUTPUT_JSON}")
    print(f"CSV : {OUTPUT_CSV}")

    print("\nDAY 76 V2 DIAGNOSTIC EVALUATION COMPLETED")
    print("=" * 68)

if __name__ == "__main__":
    main()
