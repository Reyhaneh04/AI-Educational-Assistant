import { useEffect, useMemo, useState } from "react";

import { ComponentCard } from "@/components/shared/component-card";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { useLocale, useTranslations } from "@/i18n";
import { FilePdfIcon, SearchIcon, TrashBinIcon } from "@/icons";
import {
  deleteDocument,
  getProcessedDocuments,
  type EducationalDocument,
} from "@/lib/api";

export default function EducationalDocumentsPage() {
  const t = useTranslations("documents");
  const locale = useLocale();
  const direction = locale === "fa" ? "rtl" : "ltr";

  const [documents, setDocuments] = useState<EducationalDocument[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingDocumentId, setDeletingDocumentId] = useState<string | null>(
    null,
  );
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadDocuments() {
      try {
        setIsLoading(true);
        setError("");

        const result = await getProcessedDocuments();

        if (isMounted) {
          setDocuments(result);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err instanceof Error
              ? err.message
              : t("loadError"),
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadDocuments();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredDocuments = useMemo(
    () =>
      documents.filter((document) =>
        document.filename.toLowerCase().includes(search.toLowerCase()),
      ),
    [documents, search],
  );

  async function handleDelete(document: EducationalDocument) {
    if (deletingDocumentId !== null) {
      return;
    }

    const confirmed = window.confirm(
      `${t("deleteConfirm")}\n\n${document.filename}`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingDocumentId(document.document_id);
    setError("");
    setNotice("");

    try {
      const result = await deleteDocument(document.document_id);

      if (!result.success) {
        throw new Error(t("deleteRejected"));
      }

      // The API queues physical cleanup in the background worker.
      // Remove it from the ready-documents list after the request is accepted.
      setDocuments((current) =>
        current.filter(
          (item) => item.document_id !== document.document_id,
        ),
      );

      setNotice(
        result.deletion_status === "completed"
          ? t("deleteCompleted")
          : t("deleteQueued"),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("deleteError"),
      );
    } finally {
      setDeletingDocumentId(null);
    }
  }

  return (
    <>
      <PageMeta
        title={t("pageTitle")}
        description={t("pageDescription")}
      />

      <div dir={direction} className="space-y-6">
        <PageBreadcrumb pageTitle={t("pageTitle")} />

        {/* Summary */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-indigo-700/70 bg-white p-5 dark:border-indigo-800 dark:bg-gray-900">
            <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-300">
              {t("totalDocuments")}
            </p>
            <p className="mt-2 text-2xl font-semibold text-indigo-600 dark:text-indigo-400">
              {documents.length}
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-700/70 bg-white p-5 dark:border-indigo-800 dark:bg-gray-900">
            <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-300">
              {t("totalChunks")}
            </p>
            <p className="mt-2 text-2xl font-semibold text-indigo-600 dark:text-indigo-400">
              {documents.reduce(
                (total, document) => total + document.chunk_count,
                0,
              )}
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-700/70 bg-white p-5 dark:border-indigo-800 dark:bg-gray-900">
            <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-300">
              {t("totalPages")}
            </p>
            <p className="mt-2 text-2xl font-semibold text-indigo-600 dark:text-indigo-400">
              {documents.reduce(
                (total, document) => total + document.page_count,
                0,
              )}
            </p>
          </div>
        </div>

        <ComponentCard
          title={t("listTitle")}
          description={t("listDescription")}
          borderClassName="!border-indigo-700/80 dark:!border-indigo-800"
          className="!border-indigo-100 dark:!border-indigo-950"
        >
          {/* Search */}
          <div className="mb-5">
            <div className="relative">
              <SearchIcon className="absolute start-3 top-1/2 size-5 -translate-y-1/2 text-indigo-500 dark:text-indigo-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("searchPlaceholder")}
                className="w-full rounded-lg border border-indigo-700/70 bg-white py-2.5 ps-10 pe-3 text-sm outline-none transition-colors focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 dark:border-indigo-800 dark:bg-gray-900 dark:text-white"
              />
            </div>
          </div>

          {/* Success notice */}
          {notice && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700 dark:border-green-900 dark:bg-green-950/30 dark:text-green-400"
            >
              {notice}
            </div>
          )}

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400"
            >
              {error}
            </div>
          )}

          {/* Loading */}
          {isLoading && (
            <div className="py-10 text-center text-sm text-indigo-600 dark:text-indigo-400">
              {t("loading")}
            </div>
          )}

          {/* Empty */}
          {!isLoading && !error && filteredDocuments.length === 0 && (
            <div className="rounded-xl border border-dashed border-indigo-700/70 px-6 py-12 text-center dark:border-indigo-800">
              <FilePdfIcon className="mx-auto size-10 text-indigo-500 dark:text-indigo-400" />
              <p className="mt-3 font-semibold text-indigo-900 dark:text-indigo-300">
                {t("noDocuments")}
              </p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {t("uploadPdfHint")}
              </p>
            </div>
          )}

          {/* Documents Table */}
          {!isLoading && !error && filteredDocuments.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-indigo-700/70 dark:border-indigo-800">
              <table className="w-full min-w-[620px] text-start text-sm">
                <thead>
                  <tr className="border-b border-indigo-700/70 bg-indigo-50/50 text-indigo-900 dark:border-indigo-800 dark:bg-indigo-950/30 dark:text-indigo-300">
                    <th className="px-3 py-3 font-semibold">
                      {t("file")}
                    </th>
                    <th className="px-3 py-3 font-semibold">
                      {t("pages")}
                    </th>
                    <th className="px-3 py-3 font-semibold">
                      {t("chunks")}
                    </th>
                    <th className="px-3 py-3 text-center font-semibold">
                      {t("columns.actions")}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredDocuments.map((document) => {
                    const isDeleting =
                      deletingDocumentId === document.document_id;

                    return (
                      <tr
                        key={document.document_id}
                        className="border-b border-indigo-100 last:border-0 dark:border-indigo-950"
                      >
                        <td className="px-3 py-4">
                          <div className="flex items-center gap-3">
                            <FilePdfIcon className="size-8 shrink-0 text-red-500" />
                            <span className="break-all font-semibold text-indigo-900 dark:text-indigo-300">
                              {document.filename}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-4 text-gray-600 dark:text-gray-400">
                          {document.page_count}
                        </td>

                        <td className="px-3 py-4 text-gray-600 dark:text-gray-400">
                          {document.chunk_count}
                        </td>

                        <td className="px-3 py-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleDelete(document)}
                            disabled={deletingDocumentId !== null}
                            aria-label={`${t("delete")} ${document.filename}`}
                            title={t("delete")}
                            className="inline-flex items-center justify-center rounded-lg border border-red-200 p-2 text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
                          >
                            {isDeleting ? (
                              <span className="size-5 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
                            ) : (
                              <TrashBinIcon className="size-5" />
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </ComponentCard>
      </div>
    </>
  );
}
