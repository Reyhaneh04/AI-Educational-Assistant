import { useEffect, useState, type FormEvent } from "react";
import { ComponentCard } from "@/components/shared/component-card";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { useLocale, useTranslations } from "@/i18n";
import { FilePdfIcon, SendIcon, SparkIcon } from "@/icons";
import { askQuestion, getProcessedDocuments, type EducationalDocument } from "@/lib/api";

interface ChatMessage {
  id: number;
  role: "assistant" | "user";
  text: string;
  source?: string;
  page?: number;
  chunk_number?: number;
}

export default function ChatWithDocumentsPage() {
  const t = useTranslations("chat");
  const locale = useLocale();
  const aiLanguage: "fa" | "en" = locale === "en" ? "en" : "fa";
  const direction = locale === "fa" ? "rtl" : "ltr";

  const [documents, setDocuments] = useState<EducationalDocument[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const [isDocumentsLoading, setIsDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState("");

  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: "assistant",
      text: t("welcomeMessage"),
    },
  ]);

  useEffect(() => {
    let isMounted = true;

    async function loadDocuments() {
      try {
        const result = await getProcessedDocuments();

        if (isMounted) {
          setDocuments(result);
        }
      } catch (error) {
        if (isMounted) {
          const errorMessage =
            error instanceof Error ? error.message : t("error");

          setDocumentsError(errorMessage);
        }
      } finally {
        if (isMounted) {
          setIsDocumentsLoading(false);
        }
      }
    }

    loadDocuments();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      text: trimmedQuestion,
    };

    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setIsLoading(true);

    try {
      const response = await askQuestion({
        question: trimmedQuestion,
        top_k: 3,
        document_id: selectedDocumentId || undefined,
        conversation_id: conversationId ?? undefined,
        language: aiLanguage,
      });

      setConversationId(response.conversation_id);

      const sources = response.sources ?? [];

      const assistantMessages: ChatMessage[] =
        sources.length > 0
          ? sources.map((source, index) => ({
              id: Date.now() + index + 1,
              role: "assistant",
              text: index === 0 ? response.answer : "",
              source: source.source || source.filename,
              page: source.page,
              chunk_number: source.chunk_number,
            }))
          : [
              {
                id: Date.now() + 1,
                role: "assistant",
                text: response.answer,
              },
            ];

      setMessages((current) => [...current, ...assistantMessages]);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : t("error");

      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: `${t("error")} ${errorMessage}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <>
      <PageMeta title={t("pageTitle")} description={t("pageDescription")} />

      <div dir={direction} className="space-y-6">
        {/* Page Title */}
        <div className="[&_*]:!text-purple-800 dark:[&_*]:!text-purple-300">
          <PageBreadcrumb pageTitle={t("pageTitle")} />
        </div>

        {/* Chat Card */}
        <div className="[&>div>div:first-child>h3]:!text-purple-800 dark:[&>div>div:first-child>h3]:!text-purple-300">
          <ComponentCard
            title={t("chatTitle")}
            description={t("chatDescription")}
            borderClassName="!border-purple-700/80 dark:!border-purple-800"
            className="!border-purple-100 dark:!border-purple-950"
          >
            {/* Document Selector */}
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label
                htmlFor="chat-document-selector"
                className="text-sm font-semibold text-purple-800 dark:text-purple-300"
              >
                {t("documentLabel")}
              </label>

              <select
                id="chat-document-selector"
                value={selectedDocumentId}
                onChange={(event) => {
                  setSelectedDocumentId(event.target.value);
                  setConversationId(null);
                  setMessages([
                    {
                      id: Date.now(),
                      role: "assistant",
                      text: t("welcomeMessage"),
                    },
                  ]);
                }}
                disabled={isDocumentsLoading}
                className="rounded-lg border border-purple-700/70 bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-purple-600 focus:ring-1 focus:ring-purple-600 disabled:opacity-60 dark:border-purple-800 dark:bg-gray-900 dark:text-white"
              >
                <option value="">
                  {isDocumentsLoading
                    ? t("documentsLoading")
                    : t("allDocuments")}
                </option>

                {documents.map((document) => (
                  <option
                    key={document.document_id}
                    value={document.document_id}
                  >
                    {document.filename} ({document.chunk_count} chunks ·{" "}
                    {document.page_count} pages)
                  </option>
                ))}

                {!isDocumentsLoading && documents.length === 0 && (
                  <option value="" disabled>
                    {t("noDocuments")}
                  </option>
                )}
              </select>
            </div>

            {documentsError && (
              <p className="mb-3 text-sm text-red-500">
                {t("error")} {documentsError}
              </p>
            )}

            {/* Chat Container */}
            <div className="flex min-h-[420px] flex-col rounded-xl border border-purple-700/70 bg-purple-50/40 dark:border-purple-800 dark:bg-purple-950/20">
              {/* Chat Header */}
              <div className="flex items-center gap-2 border-b border-purple-700/50 bg-purple-100/50 px-4 py-3 dark:border-purple-800 dark:bg-purple-950/40">
                <SparkIcon className="size-5 text-purple-700 dark:text-purple-400" />

                <span className="text-sm font-semibold text-purple-900 dark:text-purple-300">
                  {t("assistantName")}
                </span>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      message.role === "user"
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-7 ${
                        message.role === "user"
                          ? "bg-purple-700 text-white shadow-sm dark:bg-purple-600"
                          : "border border-purple-200 bg-white text-gray-700 dark:border-purple-900 dark:bg-gray-900 dark:text-gray-200"
                      }`}
                    >
                      {message.text && (
                        <p className="whitespace-pre-wrap">{message.text}</p>
                      )}

                      {message.source && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-purple-200 pt-2 text-xs text-gray-500 dark:border-purple-900 dark:text-gray-400">
                          <FilePdfIcon className="size-4 text-red-500" />

                          <span>
                            {t("sourceLabel")}: {message.source}
                          </span>

                          {message.page !== undefined && (
                            <>
                              <span>·</span>
                              <span>
                                {t("pageLabel")} {message.page}
                              </span>
                            </>
                          )}

                          {message.chunk_number !== undefined && (
                            <>
                              <span>·</span>
                              <span>
                                {t("chunkLabel")} {message.chunk_number}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Loading Indicator */}
                {isLoading && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl border border-purple-200 bg-white px-4 py-3 text-sm text-purple-700 dark:border-purple-900 dark:bg-gray-900 dark:text-purple-300">
                      <span className="animate-pulse">{t("thinking")}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Message Input */}
              <form
                onSubmit={handleSubmit}
                className="border-t border-purple-700/50 p-3 dark:border-purple-800"
              >
                <div className="flex items-end gap-2">
                  <textarea
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={2}
                    disabled={isLoading}
                    placeholder={t("questionPlaceholder")}
                    className="min-h-[48px] flex-1 resize-y rounded-lg border border-purple-700/70 bg-white px-3 py-2.5 text-sm outline-none transition-colors focus:border-purple-600 focus:ring-1 focus:ring-purple-600 disabled:opacity-60 dark:border-purple-800 dark:bg-gray-900 dark:text-white"
                  />

                  <button
                    type="submit"
                    disabled={!question.trim() || isLoading}
                    className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-purple-700 text-white transition hover:bg-purple-800 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-purple-600 dark:hover:bg-purple-700"
                    aria-label={t("send")}
                    title={t("send")}
                  >
                    <SendIcon className="size-5" />
                  </button>
                </div>

                <p className="mt-2 text-xs text-gray-400">
                  {t("inputHint")}
                </p>
              </form>
            </div>
          </ComponentCard>
        </div>
      </div>
    </>
  );
}
