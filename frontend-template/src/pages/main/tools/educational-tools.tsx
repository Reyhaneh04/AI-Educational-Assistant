import { useEffect, useState } from "react";

import { ComponentCard } from "@/components/shared/component-card";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { useLocale } from "@/i18n";
import {
  getProcessedDocuments,
  summarizeDocument,
  extractKeyPoints,
  generateMCQ,
  generateEssayQuestions,
  generateFlashcards,
} from "@/lib/api";
import type {
  EducationalDocument,
  SummaryResponse,
  KeyPointsResponse,
  MCQResponse,
  EssayResponse,
  FlashcardsResponse,
} from "@/lib/api";

type ToolType =
  | "summary"
  | "key-points"
  | "mcq"
  | "essay"
  | "flashcards";

type ToolResult =
  | SummaryResponse
  | KeyPointsResponse
  | MCQResponse
  | EssayResponse
  | FlashcardsResponse;

const toolOptions: {
  id: ToolType;
  titleFa: string;
  titleEn: string;
  descriptionFa: string;
  descriptionEn: string;
}[] = [
  {
    id: "summary",
    titleFa: "خلاصه‌سازی سند",
    titleEn: "Document Summary",
    descriptionFa: "تولید خلاصه‌ای از محتوای سند آموزشی",
    descriptionEn: "Generate a summary of the document",
  },
  {
    id: "key-points",
    titleFa: "استخراج نکات کلیدی",
    titleEn: "Key Points",
    descriptionFa: "استخراج مهم‌ترین نکات و مفاهیم",
    descriptionEn: "Extract the most important concepts",
  },
  {
    id: "mcq",
    titleFa: "سؤالات چهارگزینه‌ای",
    titleEn: "Multiple Choice Questions",
    descriptionFa: "ساخت آزمون چهارگزینه‌ای",
    descriptionEn: "Generate multiple choice questions",
  },
  {
    id: "essay",
    titleFa: "سؤالات تشریحی",
    titleEn: "Essay Questions",
    descriptionFa: "تولید سؤال تشریحی همراه پاسخ پیشنهادی",
    descriptionEn: "Generate essay questions with suggested answers",
  },
  {
    id: "flashcards",
    titleFa: "فلش‌کارت آموزشی",
    titleEn: "Flashcards",
    descriptionFa: "ساخت کارت‌های پرسش و پاسخ برای یادگیری",
    descriptionEn: "Create question and answer flashcards",
  },
];

export default function EducationalToolsPage() {
  const locale = useLocale();
  const aiLanguage: "fa" | "en" = locale === "en" ? "en" : "fa";
  const isEnglish = locale === "en";
  const direction = locale === "fa" ? "rtl" : "ltr";

  const [documents, setDocuments] = useState<EducationalDocument[]>([]);
  const [documentId, setDocumentId] = useState("");
  const [tool, setTool] = useState<ToolType>("summary");
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    "medium",
  );
  const [summaryLength, setSummaryLength] = useState<"short" | "medium" | "long">(
    "medium",
  );

  const [result, setResult] = useState<ToolResult | null>(null);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDocuments() {
      try {
        setError("");
        const data = await getProcessedDocuments();
        setDocuments(data);

        if (data.length > 0) {
          setDocumentId(data[0].document_id);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : isEnglish
              ? "Could not load documents."
              : "بارگذاری اسناد ناموفق بود.",
        );
      } finally {
        setIsLoadingDocuments(false);
      }
    }

    loadDocuments();
  }, [isEnglish]);

  function changeTool(nextTool: ToolType) {
    setTool(nextTool);
    setResult(null);
    setError("");
  }

  async function handleGenerate() {
    if (!documentId) {
      setError(
        isEnglish
          ? "Please select a processed document."
          : "لطفاً یک سند پردازش‌شده انتخاب کنید.",
      );
      return;
    }

    try {
      setIsGenerating(true);
      setError("");
      setResult(null);

      let response: ToolResult;

      switch (tool) {
        case "summary":
          response = await summarizeDocument({
            document_id: documentId,
            summary_length: summaryLength,
            language: aiLanguage,
          });
          break;

        case "key-points":
          response = await extractKeyPoints({
            document_id: documentId,
            points_count: count,
            language: aiLanguage,
          });
          break;

        case "mcq":
          response = await generateMCQ({
            document_id: documentId,
            question_count: count,
            difficulty,
            language: aiLanguage,
          });
          break;

        case "essay":
          response = await generateEssayQuestions({
            document_id: documentId,
            question_count: count,
            difficulty,
            language: aiLanguage,
          });
          break;

        case "flashcards":
          response = await generateFlashcards({
            document_id: documentId,
            card_count: count,
            difficulty,
            language: aiLanguage,
          });
          break;
      }

      setResult(response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEnglish
            ? "Generation failed."
            : "تولید محتوا ناموفق بود.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  const themes: Record<ToolType, {
    activeTool: string;
    hoverTool: string;
    focus: string;
    button: string;
    buttonHover: string;
    resultBorder: string;
    resultBackground: string;
    resultHeader: string;
    resultLabel: string;
    card: string;
    header: string;
    title: string;
    separator: string;
    sectionLabel: string;
  }> = {
    summary: {
      activeTool: "border-rose-600 bg-rose-50 ring-1 ring-rose-600 dark:border-rose-400 dark:bg-rose-950/40",
      hoverTool: "hover:border-rose-300",
      focus: "focus:border-rose-500 focus:ring-1 focus:ring-rose-200",
      button: "bg-rose-600",
      buttonHover: "hover:bg-rose-700",
      resultBorder: "border-rose-200 dark:border-rose-900",
      resultBackground: "bg-rose-50 dark:bg-rose-950/30",
      resultHeader: "bg-rose-100 dark:bg-rose-950/40",
      resultLabel: "text-rose-700 dark:text-rose-300",
      card: "border-rose-200 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/10",
      header: "bg-rose-50/70 dark:bg-rose-950/20",
      title: "text-rose-700 dark:text-rose-300",
      separator: "border-rose-100 dark:border-rose-900",
      sectionLabel: "text-rose-700 dark:text-rose-300",
    },
    "key-points": {
      activeTool: "border-orange-600 bg-orange-50 ring-1 ring-orange-600 dark:border-orange-400 dark:bg-orange-950/40",
      hoverTool: "hover:border-orange-300",
      focus: "focus:border-orange-500 focus:ring-1 focus:ring-orange-200",
      button: "bg-orange-600",
      buttonHover: "hover:bg-orange-700",
      resultBorder: "border-orange-200 dark:border-orange-900",
      resultBackground: "bg-orange-50 dark:bg-orange-950/30",
      resultHeader: "bg-orange-100 dark:bg-orange-950/40",
      resultLabel: "text-orange-700 dark:text-orange-300",
      card: "border-orange-200 bg-orange-50/40 dark:border-orange-900 dark:bg-orange-950/10",
      header: "bg-orange-50/70 dark:bg-orange-950/20",
      title: "text-orange-700 dark:text-orange-300",
      separator: "border-orange-100 dark:border-orange-900",
      sectionLabel: "text-orange-700 dark:text-orange-300",
    },
    mcq: {
      activeTool: "border-teal-700 bg-teal-50 ring-1 ring-teal-700 dark:border-teal-400 dark:bg-teal-950/40",
      hoverTool: "hover:border-teal-300",
      focus: "focus:border-teal-600 focus:ring-1 focus:ring-teal-200",
      button: "bg-teal-700",
      buttonHover: "hover:bg-teal-800",
      resultBorder: "border-teal-200 dark:border-teal-900",
      resultBackground: "bg-teal-50 dark:bg-teal-950/30",
      resultHeader: "bg-teal-100 dark:bg-teal-950/40",
      resultLabel: "text-teal-700 dark:text-teal-300",
      card: "border-teal-200 bg-teal-50/40 dark:border-teal-900 dark:bg-teal-950/10",
      header: "bg-teal-50/70 dark:bg-teal-950/20",
      title: "text-teal-700 dark:text-teal-300",
      separator: "border-teal-100 dark:border-teal-900",
      sectionLabel: "text-teal-700 dark:text-teal-300",
    },
    essay: {
      activeTool: "border-cyan-600 bg-cyan-50 ring-1 ring-cyan-600 dark:border-cyan-400 dark:bg-cyan-950/40",
      hoverTool: "hover:border-cyan-300",
      focus: "focus:border-cyan-500 focus:ring-1 focus:ring-cyan-200",
      button: "bg-cyan-600",
      buttonHover: "hover:bg-cyan-700",
      resultBorder: "border-cyan-200 dark:border-cyan-900",
      resultBackground: "bg-cyan-50 dark:bg-cyan-950/30",
      resultHeader: "bg-cyan-100 dark:bg-cyan-950/40",
      resultLabel: "text-cyan-700 dark:text-cyan-300",
      card: "border-cyan-200 bg-cyan-50/40 dark:border-cyan-900 dark:bg-cyan-950/10",
      header: "bg-cyan-50/70 dark:bg-cyan-950/20",
      title: "text-cyan-700 dark:text-cyan-300",
      separator: "border-cyan-100 dark:border-cyan-900",
      sectionLabel: "text-cyan-700 dark:text-cyan-300",
    },
    flashcards: {
      activeTool: "border-violet-400 bg-violet-50 ring-1 ring-violet-400 dark:border-violet-300 dark:bg-violet-950/40",
      hoverTool: "hover:border-violet-300",
      focus: "focus:border-violet-400 focus:ring-1 focus:ring-violet-200",
      button: "bg-violet-500",
      buttonHover: "hover:bg-violet-600",
      resultBorder: "border-violet-200 dark:border-violet-900",
      resultBackground: "bg-violet-50 dark:bg-violet-950/30",
      resultHeader: "bg-violet-100 dark:bg-violet-950/40",
      resultLabel: "text-violet-600 dark:text-violet-300",
      card: "border-violet-200 bg-violet-50/40 dark:border-violet-900 dark:bg-violet-950/10",
      header: "bg-violet-50/70 dark:bg-violet-950/20",
      title: "text-violet-700 dark:text-violet-300",
      separator: "border-violet-100 dark:border-violet-900",
      sectionLabel: "text-violet-700 dark:text-violet-300",
    },
  };

  const theme = themes[tool];
  const selectedTool = toolOptions.find((item) => item.id === tool);

  return (
    <>
      <PageMeta
        title={isEnglish ? "Educational Tools" : "ابزارهای آموزشی"}
        description={
          isEnglish
            ? "Generate educational content from processed documents."
            : "تولید محتوای آموزشی از اسناد پردازش‌شده"
        }
      />

      <div dir={direction} className="space-y-6">
        <PageBreadcrumb
          pageTitle={isEnglish ? "Educational Tools" : "ابزارهای آموزشی"}
        />

        <ComponentCard
          title={isEnglish ? "AI Educational Tools" : "ابزارهای هوشمند آموزشی"}
          description={
            isEnglish
              ? "Select a document and an educational tool."
              : "یک سند انتخاب کن و ابزار آموزشی موردنظر را اجرا کن."
          }
          cardClassName={theme.card}
          headerClassName={theme.header}
          titleClassName={theme.title}
          bodyBorderClassName={theme.separator}
        >
          <div className="space-y-6">
            {/* Tool selection */}
            <div>
              <label className="mb-2 block text-sm font-semibold ${theme.sectionLabel}">
                {isEnglish ? "Choose a tool" : "انتخاب ابزار"}
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {toolOptions.map((item) => {
                  const active = tool === item.id;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => changeTool(item.id)}
                      className={`rounded-xl border p-4 text-start transition ${
                        active
                          ? theme.activeTool
                          : `border-gray-200 bg-white ${theme.hoverTool} dark:border-gray-800 dark:bg-gray-900`
                      }`}
                    >
                      <div className="font-semibold text-gray-900 dark:text-white">
                        {isEnglish ? item.titleEn : item.titleFa}
                      </div>

                      <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                        {isEnglish
                          ? item.descriptionEn
                          : item.descriptionFa}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Document selection */}
            <div>
              <label
                htmlFor="educational-document"
                className="mb-2 block text-sm font-semibold ${theme.sectionLabel}"
              >
                {isEnglish ? "Processed document" : "سند پردازش‌شده"}
              </label>

              <select
                id="educational-document"
                value={documentId}
                onChange={(event) => {
                  setDocumentId(event.target.value);
                  setResult(null);
                }}
                disabled={isLoadingDocuments || documents.length === 0}
                className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm text-gray-800 outline-none ${theme.focus} dark:border-gray-700 dark:bg-gray-900 dark:text-white`}
              >
                <option value="">
                  {isLoadingDocuments
                    ? isEnglish
                      ? "Loading documents..."
                      : "در حال بارگذاری اسناد..."
                    : isEnglish
                      ? "Select a document"
                      : "یک سند انتخاب کنید"}
                </option>

                {documents.map((document) => (
                  <option
                    key={document.document_id}
                    value={document.document_id}
                  >
                    {document.filename} ({document.page_count}{" "}
                    {isEnglish ? "pages" : "صفحه"})
                  </option>
                ))}
              </select>

              {!isLoadingDocuments && documents.length === 0 && (
                <p className="mt-2 text-sm text-amber-600">
                  {isEnglish
                    ? "No processed documents found. Upload and process a PDF first."
                    : "سند پردازش‌شده‌ای وجود ندارد. ابتدا یک PDF بارگذاری و پردازش کن."}
                </p>
              )}
            </div>

            {/* Settings */}
            {tool === "summary" ? (
              <div>
                <label className="mb-2 block text-sm font-semibold ${theme.sectionLabel}">
                  {isEnglish ? "Summary length" : "طول خلاصه"}
                </label>

                <select
                  value={summaryLength}
                  onChange={(event) =>
                    setSummaryLength(
                      event.target.value as "short" | "medium" | "long",
                    )
                  }
                  className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm ${theme.focus} dark:border-gray-700 dark:bg-gray-900 dark:text-white`}
                >
                  <option value="short">
                    {isEnglish ? "Short" : "کوتاه"}
                  </option>
                  <option value="medium">
                    {isEnglish ? "Medium" : "متوسط"}
                  </option>
                  <option value="long">
                    {isEnglish ? "Long" : "بلند"}
                  </option>
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold ${theme.sectionLabel}">
                    {tool === "key-points"
                      ? isEnglish
                        ? "Number of key points"
                        : "تعداد نکات کلیدی"
                      : tool === "mcq"
                        ? isEnglish
                          ? "Number of questions"
                          : "تعداد سؤالات"
                        : tool === "essay"
                          ? isEnglish
                            ? "Number of essay questions"
                            : "تعداد سؤالات تشریحی"
                          : isEnglish
                            ? "Number of flashcards"
                            : "تعداد فلش‌کارت"}
                  </label>

                  <input
                    type="number"
                    min={tool === "essay" || tool === "flashcards" ? 1 : 3}
                    max={tool === "key-points" ? 30 : 20}
                    value={count}
                    onChange={(event) =>
                      setCount(
                        Math.max(
                          1,
                          Math.min(30, Number(event.target.value) || 1),
                        ),
                      )
                    }
                    className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm ${theme.focus} dark:border-gray-700 dark:bg-gray-900 dark:text-white`}
                  />
                </div>

                {tool !== "key-points" && (
                  <div>
                    <label className="mb-2 block text-sm font-semibold ${theme.sectionLabel}">
                      {isEnglish ? "Difficulty" : "سطح دشواری"}
                    </label>

                    <select
                      value={difficulty}
                      onChange={(event) =>
                        setDifficulty(
                          event.target.value as "easy" | "medium" | "hard",
                        )
                      }
                      className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm ${theme.focus} dark:border-gray-700 dark:bg-gray-900 dark:text-white`}
                    >
                      <option value="easy">
                        {isEnglish ? "Easy" : "آسان"}
                      </option>
                      <option value="medium">
                        {isEnglish ? "Medium" : "متوسط"}
                      </option>
                      <option value="hard">
                        {isEnglish ? "Hard" : "سخت"}
                      </option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Generate */}
            <button
              type="button"
              onClick={handleGenerate}
              disabled={
                isGenerating ||
                isLoadingDocuments ||
                documents.length === 0 ||
                !documentId
              }
              className={`flex w-full items-center justify-center rounded-xl ${theme.button} px-5 py-3 font-semibold text-white transition ${theme.buttonHover} disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto`}
            >
              {isGenerating
                ? isEnglish
                  ? "Generating..."
                  : "در حال تولید..."
                : isEnglish
                  ? "Generate"
                  : "تولید محتوا"}
            </button>
          </div>
        </ComponentCard>

        {/* Error */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
            {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <ComponentCard
            title={
              isEnglish
                ? `${selectedTool?.titleEn ?? "Result"}`
                : `نتیجه ${selectedTool?.titleFa ?? "ابزار"}`
            }
            description={
              isEnglish
                ? "Generated content based on the selected document."
                : "محتوای تولیدشده بر اساس سند انتخاب‌شده"
            }
            cardClassName={theme.card}
            headerClassName={theme.header}
            titleClassName={theme.title}
            bodyBorderClassName={theme.separator}
          >
            <div className="space-y-4">
              {tool === "summary" && (
                <div className={`whitespace-pre-wrap rounded-xl ${theme.resultBackground} p-4 leading-8 text-gray-800 dark:text-gray-200`}>
                  {(result as SummaryResponse).summary}
                </div>
              )}

              {tool === "key-points" && (
                <div className={`whitespace-pre-wrap rounded-xl ${theme.resultBackground} p-4 leading-8 text-gray-800 dark:text-gray-200`}>
                  {(result as KeyPointsResponse).key_points}
                </div>
              )}

              {tool === "mcq" &&
                (result as MCQResponse).questions.map((question, index) => (
                  <div
                    key={index}
                    className={`rounded-xl border ${theme.resultBorder} p-4`}
                  >
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {index + 1}. {question.question}
                    </p>

                    <div className="mt-3 space-y-2 text-sm text-gray-700 dark:text-gray-300">
                      {Object.entries(question.options).map(([key, value]) => (
                        <p key={key}>
                          <span className="font-semibold">{key}.</span> {value}
                        </p>
                      ))}
                    </div>

                    <div className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950/30 dark:text-green-300">
                      <p className="font-semibold">
                        {isEnglish ? "Correct answer" : "پاسخ صحیح"}:{" "}
                        {question.correct_answer}
                      </p>
                      {question.explanation && (
                        <p className="mt-1">{question.explanation}</p>
                      )}
                    </div>
                  </div>
                ))}

              {tool === "essay" &&
                (result as EssayResponse).questions.map((question, index) => (
                  <div
                    key={index}
                    className={`rounded-xl border ${theme.resultBorder} p-4`}
                  >
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {index + 1}. {question.question}
                    </p>

                    <div className="mt-3 whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm leading-7 text-gray-700 dark:bg-gray-900 dark:text-gray-300">
                      <p className="mb-2 font-semibold">
                        {isEnglish ? "Suggested answer" : "پاسخ پیشنهادی"}
                      </p>
                      {question.suggested_answer}
                    </div>

                    {question.key_points?.length > 0 && (
                      <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-gray-600 dark:text-gray-400">
                        {question.key_points.map((point, pointIndex) => (
                          <li key={pointIndex}>{point}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}

              {tool === "flashcards" && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {(result as FlashcardsResponse).flashcards.map(
                    (card, index) => (
                      <div
                        key={index}
                        className={`overflow-hidden rounded-xl border ${theme.resultBorder}`}
                      >
                        <div className={`${theme.resultHeader} p-4`}>
                          <p className={`text-xs font-semibold ${theme.resultLabel}`}>
                            {isEnglish ? "QUESTION" : "پرسش"} {index + 1}
                          </p>
                          <p className="mt-2 font-semibold text-gray-900 dark:text-white">
                            {card.front}
                          </p>
                        </div>

                        <div className="p-4">
                          <p className="text-xs font-semibold text-green-600 dark:text-green-400">
                            {isEnglish ? "ANSWER" : "پاسخ"}
                          </p>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-gray-700 dark:text-gray-300">
                            {card.back}
                          </p>
                        </div>
                      </div>
                    ),
                  )}
                </div>
              )}
            </div>
          </ComponentCard>
        )}
      </div>
    </>
  );
}
