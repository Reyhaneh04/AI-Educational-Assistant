import { useEffect, useState } from "react";
import { Link } from "react-router";
import { PageMeta } from "@/components/shared/page-meta";
import { useLocale, useTranslations } from "@/i18n";
import {
  getDashboardStats,
  getProcessedDocuments,
  getUploadedDocuments,
} from "@/lib/api";

interface UploadedDocument {
  filename: string;
  size_bytes: number;
}

interface ProcessedDocument {
  document_id: string;
  filename: string;
  chunk_count: number;
  page_count: number;
}

interface RecentDocument {
  id: string;
  name: string;
  size: string;
  statusLabel: string;
  statusStyle: string;
  pageCount?: number;
  chunkCount?: number;
}

export default function EcommercePage() {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const isFa = locale === "fa";
  const direction = isFa ? "rtl" : "ltr";
  const formatNumber = (value: number): string => {
  return new Intl.NumberFormat(isFa ? "fa-IR" : "en-US").format(value);
};

  const [uploadedDocuments, setUploadedDocuments] = useState<UploadedDocument[]>([]);
  const [processedDocuments, setProcessedDocuments] = useState<ProcessedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [questionCount, setQuestionCount] = useState<number | null>(null);
  const [questionsLoading, setQuestionsLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      setLoading(true);
      setApiError("");

      try {
        const [uploadedData, processedResponse] = await Promise.all([
          getUploadedDocuments(),
          getProcessedDocuments(),
        ]);

        if (isMounted) {
          setUploadedDocuments(uploadedData.documents ?? []);
          setProcessedDocuments(processedResponse ?? []);
        }
      } catch (error) {
        if (isMounted) {
          setApiError(
            error instanceof Error
              ? error.message
              : isFa
                ? "ارتباط با سرور برقرار نشد."
                : "Could not connect to the server.",
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadDashboardData();

    // Load the signed-in user's question count independently.
    // A failure here must not block document statistics.
    getDashboardStats()
      .then((stats) => {
        if (isMounted) {
          setQuestionCount(
            typeof stats.questions === "number" ? stats.questions : null,
          );
        }
      })
      .catch(() => {
        if (isMounted) {
          setQuestionCount(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setQuestionsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isFa]);

  const formatFileSize = (bytes: number): string => {
    if (!bytes || bytes <= 0) return "0 KB";

    const units = ["Bytes", "KB", "MB", "GB"];
    const index = Math.min(
      Math.floor(Math.log(bytes) / Math.log(1024)),
      units.length - 1,
    );

    const size = bytes / Math.pow(1024, index);

    return `${size.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
  };

  const metrics = [
    {
      title: t("metrics.documents"),
      value: loading ? "…" : formatNumber(uploadedDocuments.length),
      description: t("metrics.documentsDescription"),
      icon: "📚",
      style:
        "border-blue-200 bg-gradient-to-br from-blue-50 to-sky-100 dark:border-blue-900 dark:from-blue-950/50 dark:to-sky-950/30",
      iconStyle: "bg-blue-100 dark:bg-blue-900/60",
    },
    {
      title: t("metrics.questions"),
      value: questionsLoading
        ? "…"
        : questionCount === null
          ? "—"
          : formatNumber(questionCount),
      description: t("metrics.questionsDescription"),
      icon: "💬",
      style:
        "border-violet-200 bg-gradient-to-br from-violet-50 to-purple-100 dark:border-violet-900 dark:from-violet-950/50 dark:to-purple-950/30",
      iconStyle: "bg-violet-100 dark:bg-violet-900/60",
    },
    {
      title: t("metrics.tools"),
      value: t("metrics.toolsCount"),
      description: t("metrics.toolsDescription"),
      icon: "🎓",
      style:
        "border-amber-200 bg-gradient-to-br from-amber-50 to-yellow-100 dark:border-amber-900 dark:from-amber-950/50 dark:to-yellow-950/30",
      iconStyle: "bg-amber-100 dark:bg-amber-900/60",
    },
    {
      title: t("metrics.readyDocuments"),
      value: loading ? "…" : formatNumber(processedDocuments.length),
      description: t("metrics.readyDocumentsDescription"),
      icon: "📄",
      style:
        "border-emerald-200 bg-gradient-to-br from-emerald-50 to-green-100 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-green-100/30",
      iconStyle: "bg-emerald-100 dark:bg-emerald-900/60",
    },
  ];

  const quickActions = [
    {
      title: t("quickActions.upload"),
      description: t("quickActions.uploadDescription"),
      icon: "📤",
      href: "/upload",
      style:
        "border-blue-200 bg-white hover:bg-blue-50 dark:border-blue-900 dark:bg-gray-900 dark:hover:bg-blue-950/30",
      iconStyle: "bg-blue-100 dark:bg-blue-900/60",
      accent: "text-blue-600 dark:text-blue-400",
    },
    {
      title: t("quickActions.chat"),
      description: t("quickActions.chatDescription"),
      icon: "💬",
      href: "/chat",
      style:
        "border-violet-200 bg-white hover:bg-violet-50 dark:border-violet-900 dark:bg-gray-900 dark:hover:bg-violet-950/30",
      iconStyle: "bg-violet-100 dark:bg-violet-900/60",
      accent: "text-violet-600 dark:text-violet-400",
    },
  ];

  const recentDocuments: RecentDocument[] = uploadedDocuments
    .map((uploaded) => {
      const processed = processedDocuments.find(
        (document) =>
          document.filename.toLowerCase() === uploaded.filename.toLowerCase(),
      );

      return {
        id: processed?.document_id ?? uploaded.filename,
        name: uploaded.filename,
        size: formatFileSize(uploaded.size_bytes),
        statusLabel: processed
          ? isFa
            ? "آماده"
            : "Ready"
          : isFa
            ? "آپلودشده"
            : "Uploaded",
        statusStyle: processed
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
          : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
        pageCount: processed?.page_count,
        chunkCount: processed?.chunk_count,
      };
    })
    .slice(0, 5);

  return (
    <>
      <PageMeta title={t("title")} description={t("description")} />

      <div className="space-y-6" dir={direction}>
        {/* Welcome Section */}
        <div className="relative overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-100 via-indigo-50 to-blue-100 p-6 shadow-sm dark:border-violet-900 dark:from-violet-950/60 dark:via-indigo-950/40 dark:to-blue-950/60">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-violet-300/30 blur-2xl dark:bg-violet-500/10" />
          <div className="pointer-events-none absolute -bottom-12 left-1/3 h-32 w-32 rounded-full bg-blue-300/30 blur-2xl dark:bg-blue-500/10" />

          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white/70 px-3 py-1 text-xs font-medium text-violet-700 dark:border-violet-800 dark:bg-violet-950/50 dark:text-violet-300">
              ✨ AI Educational Assistant
            </div>

            <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
              {t("welcomeTitle")}
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-7 text-gray-600 dark:text-gray-300">
              {t("welcomeDescription")}
            </p>
          </div>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <div
              key={metric.title}
              className={
                "rounded-2xl border p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md " +
                metric.style
              }
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
                  {metric.title}
                </span>

                <div
                  className={
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl " +
                    metric.iconStyle
                  }
                >
                  {metric.icon}
                </div>
              </div>

              <h2 className="mt-5 text-3xl font-bold text-gray-800 dark:text-white">
                {metric.value}
              </h2>

              <p className="mt-2 text-xs leading-6 text-gray-500 dark:text-gray-400">
                {metric.description}
              </p>
            </div>
          ))}
        </div>

        {/* Quick Actions */}
        <div>
          <div className="mb-4 flex items-center gap-3">
            <div className="h-7 w-1 rounded-full bg-gradient-to-b from-violet-500 to-blue-500" />

            <h2 className="text-lg font-bold text-indigo-900 dark:text-violet-300">
              {t("quickActions.title")}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {quickActions.map((action) => (
              <Link
                key={action.title}
                to={action.href}
                className={
                  "group rounded-2xl border p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md " +
                  action.style
                }
              >
                <div
                  className={
                    "mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-3xl transition-transform duration-200 group-hover:scale-110 " +
                    action.iconStyle
                  }
                >
                  {action.icon}
                </div>

                <h3 className={"font-bold transition-colors " + action.accent}>
                  {action.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
                  {action.description}
                </p>

                <div className={"mt-4 text-xs font-semibold " + action.accent}>
                  {isFa ? "شروع کنید ←" : "Get started →"}
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Educational Tools */}
        <section id="educational-tools">
          <div className="mb-4 flex items-center gap-3">
            <div className="h-7 w-1 rounded-full bg-gradient-to-b from-amber-500 to-orange-500" />

            <div>
              <h2 className="text-lg font-bold text-indigo-900 dark:text-violet-300">
                {isFa ? "ابزارهای هوشمند آموزشی" : "Smart Educational Tools"}
              </h2>

              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {isFa
                  ? "با کمک هوش مصنوعی، یادگیری و مرور مطالب را آسان‌تر کن."
                  : "Use AI to make learning and reviewing easier."}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              {
                id: "summarizer",
                title: "خلاصه‌ساز متن",
                englishTitle: "Text Summarizer",
                description: "تبدیل مطالب طولانی به خلاصه‌ای کاربردی و قابل‌فهم.",
                englishDescription:
                  "Turn lengthy educational content into useful summaries.",
                icon: "📝",
                style:
                  "border-blue-200 bg-blue-50/70 dark:border-blue-900 dark:bg-blue-950/30",
                iconStyle:
                  "bg-blue-100 text-blue-600 dark:bg-blue-900/60 dark:text-blue-400",
              },
              {
                id: "key-points",
                title: "استخراج نکات کلیدی",
                englishTitle: "Key Points",
                description: "استخراج مهم‌ترین مفاهیم برای مرور سریع.",
                englishDescription:
                  "Extract important concepts for quick review.",
                icon: "💡",
                style:
                  "border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30",
                iconStyle:
                  "bg-amber-100 text-amber-600 dark:bg-amber-900/60 dark:text-amber-400",
              },
              {
                id: "mcq",
                title: "آزمون چهارگزینه‌ای",
                englishTitle: "Multiple Choice Quiz",
                description: "ساخت آزمون از محتوای اسناد آموزشی.",
                englishDescription:
                  "Generate multiple-choice quizzes from documents.",
                icon: "🎯",
                style:
                  "border-violet-200 bg-violet-50/70 dark:border-violet-900 dark:bg-violet-950/30",
                iconStyle:
                  "bg-violet-100 text-violet-600 dark:bg-violet-900/60 dark:text-violet-400",
              },
              {
                id: "essay",
                title: "سؤالات تشریحی",
                englishTitle: "Essay Questions",
                description: "تولید سؤالات تشریحی برای تمرین و آمادگی امتحان.",
                englishDescription:
                  "Generate essay questions for practice and exams.",
                icon: "📚",
                style:
                  "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30",
                iconStyle:
                  "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-400",
              },
              {
                id: "flashcards",
                title: "فلش‌کارت آموزشی",
                englishTitle: "Educational Flashcards",
                description: "تبدیل مفاهیم مهم به کارت‌های پرسش و پاسخ.",
                englishDescription:
                  "Convert important concepts into question-answer cards.",
                icon: "🗂️",
                style:
                  "border-pink-200 bg-pink-50/70 dark:border-pink-900 dark:bg-pink-950/30",
                iconStyle:
                  "bg-pink-100 text-pink-600 dark:bg-pink-900/60 dark:text-pink-400",
              },
            ].map((tool) => (
              <Link
                key={tool.id}
                to="/tools"
                className={`group rounded-2xl border p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${tool.style}`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ${tool.iconStyle}`}
                  >
                    {tool.icon}
                  </div>

                  <span className="rounded-full border border-gray-200 bg-white/70 px-2.5 py-1 text-xs text-gray-500 dark:border-gray-800 dark:bg-gray-900/70 dark:text-gray-400">
                    {isFa ? "ابزار هوشمند" : "AI Tool"}
                  </span>
                </div>

                <h3 className="mt-5 font-bold text-gray-800 transition-colors group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                  {isFa ? tool.title : tool.englishTitle}
                </h3>

                <p className="mt-2 text-sm leading-7 text-gray-600 dark:text-gray-400">
                  {isFa ? tool.description : tool.englishDescription}
                </p>

                <div className="mt-4 border-t border-gray-200/70 pt-4 text-xs font-semibold text-indigo-600 dark:border-gray-800 dark:text-indigo-400">
                  {isFa ? "شروع استفاده ←" : "Get Started →"}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Documents */}
        <div className="overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-white to-indigo-50/70 p-6 shadow-sm transition-colors duration-200 hover:border-indigo-300 dark:border-indigo-900 dark:from-gray-900 dark:to-indigo-950/30 dark:hover:border-indigo-700">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-xl dark:bg-indigo-900/60">
                📂
              </div>

              <h2 className="text-lg font-bold text-indigo-900 dark:text-violet-300">
                {t("recentDocuments.title")}
              </h2>
            </div>

            <Link
              to="/documents"
              className="rounded-lg bg-indigo-100 px-3 py-2 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-200 dark:bg-indigo-900/50 dark:text-indigo-300 dark:hover:bg-indigo-900"
            >
              {t("recentDocuments.viewAll")}
            </Link>
          </div>

          {apiError && (
            <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">
              ⚠️ {apiError}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center rounded-xl border border-indigo-100 bg-white/80 py-10 text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900/70 dark:text-gray-400">
              {isFa ? "در حال دریافت اسناد..." : "Loading documents..."}
            </div>
          ) : recentDocuments.length > 0 ? (
            <div className="space-y-3">
              {recentDocuments.map((document) => (
                <div
                  key={document.id}
                  className="flex flex-col gap-4 rounded-xl border border-indigo-100 bg-white/80 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-gray-800 dark:bg-gray-900/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-xl dark:bg-red-900/20">
                      📄
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-gray-800 dark:text-white">
                        {document.name}
                      </h3>

                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {document.size}
                        {document.pageCount !== undefined &&
                          ` • ${document.pageCount} ${
                            isFa ? "صفحه" : "pages"
                          }`}
                        {document.chunkCount !== undefined &&
                          ` • ${document.chunkCount} ${
                            isFa ? "بخش" : "chunks"
                          }`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-medium ${document.statusStyle}`}
                    >
                      {document.statusLabel}
                    </span>

                    <Link
                      to="/documents"
                      className="text-sm font-semibold text-indigo-600 dark:text-indigo-400"
                    >
                      {t("recentDocuments.viewAll")}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-indigo-200 bg-white/60 py-10 text-center dark:border-indigo-900 dark:bg-indigo-950/20">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-100 to-violet-100 text-4xl dark:from-indigo-900/60 dark:to-violet-900/60">
                📂
              </div>

              <h3 className="mt-4 font-semibold text-gray-800 dark:text-white">
                {t("recentDocuments.emptyTitle")}
              </h3>

              <p className="mt-2 max-w-md text-sm leading-6 text-gray-500 dark:text-gray-400">
                {t("recentDocuments.emptyDescription")}
              </p>

              <Link
                to="/upload"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-500/20"
              >
                📤 {t("recentDocuments.uploadFirst")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
