# DAY 75 - FINAL RETRIEVAL BENCHMARK ANALYSIS

## AI Educational Assistant - RAG Capstone

**Report Date:** 2026-12-14 17:46:22

---

## 1. Evaluation Overview

- Dataset: `evaluation_datasets\day75_reference_dataset.json`
- Retrieval method: Dense + BM25 + Reciprocal Rank Fusion
- Evaluation method: Page-based relevance
- Top K: 10
- Total questions: 12
- Languages: Persian (FA) and English (EN)

---

## 2. Overall Performance

| Metric | Result |
|---|---:|
| Recall@5 | 83.33% |
| Recall@10 | 83.33% |
| MRR | 0.7500 |
| Successful Retrievals | 10 |
| Misses | 2 |

---

## 3. Language-Based Evaluation

| Language | Questions | Recall@5 | Recall@10 | MRR | Success | Misses |
|---|---:|---:|---:|---:|---:|---:|
| English | 6 | 100.00% | 100.00% | 0.8333 | 6 | 0 |
| Persian | 6 | 66.67% | 66.67% | 0.6667 | 4 | 2 |

---

## 4. Failed Retrieval Questions

| Question ID | Language | Category | Gold Pages |
|---|---|---|---|
| D75-FA-004 | Persian | wisdom | 2 |
| D75-FA-006 | Persian | corruption | 2 |

### Missed Question Details

#### D75-FA-004 (Persian)

- Category: `wisdom`
- Gold pages: [2]
- First relevant rank: None
- Retrieved pages: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
- Reciprocal Rank: 0.0

#### D75-FA-006 (Persian)

- Category: `corruption`
- Gold pages: [2]
- First relevant rank: None
- Retrieved pages: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
- Reciprocal Rank: 0.0

---

## 5. Analysis

- Overall Recall@5 and Recall@10 are both 83.33%.
- Overall MRR is 0.7500, indicating the average reciprocal rank of the first relevant retrieved result.
- English Recall@5 is 100.00%.
- Persian Recall@5 is 66.67%.
- The initial benchmark indicates a difference in retrieval performance between English and Persian questions.
- Two Persian questions were not matched to their reference pages within the retrieved Top 10 results.
- The evaluation is page-based and uses the reference pages in the dataset as ground truth. It does not directly measure answer correctness.

---

## 6. Limitations

- The dataset contains 12 questions.
- Only one reference document was evaluated.
- Page-based relevance does not fully represent semantic relevance.
- The benchmark is an initial evaluation and should be expanded.

---

## 7. Conclusion

The initial Day 75 retrieval benchmark completed successfully with zero execution errors. The hybrid Dense + BM25 + Reciprocal Rank Fusion retrieval pipeline achieved an overall Recall@5 of 83.33%, Recall@10 of 83.33%, and MRR of 0.7500. English retrieval achieved 100.00% Recall@5, while Persian retrieval achieved 66.67% Recall@5. The two missed Persian queries should be investigated in a later retrieval optimization stage. The current configuration is preserved.

## 8. Day 75 Status

- Dataset creation: COMPLETED
- Dataset validation: COMPLETED
- Initial retrieval benchmark: COMPLETED
- Final analysis report: COMPLETED

**DAY 75: COMPLETED**
