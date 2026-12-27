
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";

import { useTranslations, useLocale } from "@/i18n/hooks";

import { ComponentCard } from "@/components/shared/component-card";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { FilePdfIcon, UploadIcon } from "@/icons";
import { processDocument } from "@/lib/api";

const MAX_FILE_SIZE = 20 * 1024 * 1024;

function formatFileSize(size: number, isEnglish: boolean): string {
  if (size < 1024) {
    return isEnglish ? `${size} bytes` : `${size} بایت`;
  }

  if (size < 1024 * 1024) {
    const value = (size / 1024).toFixed(1);
    return isEnglish ? `${value} KB` : `${value} کیلوبایت`;
  }

  const value = (size / (1024 * 1024)).toFixed(2);
  return isEnglish ? `${value} MB` : `${value} مگابایت`;
}

export default function UploadDocument() {
  const t = useTranslations("upload");
  const locale = useLocale();

  const isEnglish = locale === "en";
  const direction = isEnglish ? "ltr" : "rtl";

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingResult, setProcessingResult] = useState<Awaited<ReturnType<typeof processDocument>> | null>(null);

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      setErrorMessage(null);

      if (acceptedFiles.length === 0) {
        return;
      }

      const file = acceptedFiles[0];

      if (file.type !== "application/pdf") {
        setErrorMessage(t("errors.pdfOnly"));
        setSelectedFile(null);
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        setErrorMessage(t("errors.maxSize"));
        setSelectedFile(null);
        return;
      }

      setSelectedFile(file);
    },
    [t],
  );

  const onDropRejected = useCallback(() => {
    setSelectedFile(null);
    setErrorMessage(t("errors.invalidFile"));
  }, [t]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    onDropRejected,
    accept: {
      "application/pdf": [".pdf"],
    },
    maxSize: MAX_FILE_SIZE,
    maxFiles: 1,
    multiple: false,
    noClick: true,
    disabled: isProcessing,
  });

  const handleUpload = async () => {
    if (!selectedFile || isProcessing) {
      return;
    }

    setErrorMessage(null);
    setProcessingResult(null);
    setIsProcessing(true);

    try {
      const result = await processDocument(selectedFile);
      setProcessingResult(result);
    } catch (error) {
      const details =
        error instanceof Error ? error.message : t("errors.invalidFile");

      setErrorMessage(`${t("processingError")}: ${details}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemoveFile = () => {
    if (isProcessing) {
      return;
    }

    setSelectedFile(null);
    setErrorMessage(null);
    setProcessingResult(null);
  };

  return (
    <>
      <PageMeta
        title={t("pageTitle")}
        description={t("pageDescription")}
      />

      <div dir={direction} className="space-y-6">
        <PageBreadcrumb pageTitle={t("breadcrumb")} />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          {/* Main upload section */}
          <div className="xl:col-span-2">
            <ComponentCard
              title={t("mainTitle")}
              description={t("mainDescription")}
              borderClassName="border-2 border-brand-500"
            >
              <div className="space-y-6">
                {/* File selection area */}
                <div
                  {...getRootProps()}
                  className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-200 sm:p-12 ${
                    isDragActive
                      ? "border-brand-500 bg-brand-50 dark:bg-brand-500/10"
                      : "border-gray-300 bg-gray-50 hover:border-brand-400 hover:bg-gray-100 dark:border-gray-700 dark:bg-gray-800/40 dark:hover:bg-gray-800"
                  }`}
                >
                  <input {...getInputProps()} />

                  <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10">
                    <UploadIcon />
                  </div>

                  {isDragActive ? (
                    <h3 className="mb-2 text-lg font-semibold text-brand-500 dark:text-brand-400">
                      {t("dropHere")}
                    </h3>
                  ) : (
                    <h3 className="mb-2 text-lg font-semibold text-brand-500 dark:text-brand-400">
                      {t("uploadHeading")}
                    </h3>
                  )}

                  <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
                    {t("dropDescription")}
                  </p>

                  <button
                    type="button"
                    onClick={open}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-6 py-3 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
                  >
                    <UploadIcon />
                    {t("selectFile")}
                  </button>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                    <span className="rounded-full bg-white px-3 py-1.5 dark:bg-gray-900">
                      {t("allowedFormat")}
                    </span>

                    <span className="rounded-full bg-white px-3 py-1.5 dark:bg-gray-900">
                      {t("maxSize")}
                    </span>

                    <span className="rounded-full bg-white px-3 py-1.5 dark:bg-gray-900">
                      {t("maxFiles")}
                    </span>
                  </div>
                </div>

                {/* Error message */}
                {errorMessage && (
                  <div className="flex items-start gap-3 rounded-xl border border-error-200 bg-error-50 p-4 dark:border-error-500/30 dark:bg-error-500/10">
                    <div className="text-sm text-error-600 dark:text-error-400">
                      {errorMessage}
                    </div>
                  </div>
                )}

                {/* Selected file */}
                {selectedFile && (
                  <div className="rounded-xl border-2 border-brand-500 bg-brand-50/50 p-4 dark:border-brand-500 dark:bg-brand-500/5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-brand-500 bg-white text-brand-500 shadow-theme-xs dark:bg-gray-800 dark:text-brand-400">
                          <FilePdfIcon />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-brand-500 dark:text-brand-400">
                            {selectedFile.name}
                          </p>

                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            {formatFileSize(selectedFile.size, isEnglish)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleRemoveFile}
                        className="shrink-0 rounded-lg border-2 border-brand-500 bg-white px-4 py-2 text-sm font-medium text-brand-500 transition hover:bg-brand-50 dark:border-brand-400 dark:bg-gray-800 dark:text-brand-400 dark:hover:bg-brand-500/10"
                      >
                        {t("removeFile")}
                      </button>
                    </div>


                  </div>
                )}

                {/* Upload and process document */}
                {selectedFile && (
                  <button
                    type="button"
                    onClick={handleUpload}
                    disabled={isProcessing || !!processingResult}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-6 py-3 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <UploadIcon />
                    {isProcessing ? t("processing") : t("uploadButton")}
                  </button>
                )}

                {/* Processing result */}
                {processingResult && (
                  <div className="space-y-3 rounded-xl border-2 border-brand-500 bg-brand-50/50 p-4 dark:border-brand-500 dark:bg-brand-500/5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-brand-500 dark:text-brand-400">
                      <span className="h-2 w-2 rounded-full bg-brand-500 dark:bg-brand-400" />
                      {processingResult.is_duplicate
                        ? (isEnglish
                            ? "This PDF has already been processed."
                            : "این فایل قبلاً پردازش شده است.")
                        : t("success")}
                    </div>

                    <p className="break-all text-sm text-gray-600 dark:text-gray-300">
                      {processingResult.filename}
                    </p>

                    <div className="text-sm text-gray-600 dark:text-gray-300">
                      <p>
                        {isEnglish ? "Total chunks: " : "تعداد کل چانک‌ها: "}
                        {processingResult.chunk_count}
                      </p>

                      {!processingResult.is_duplicate && (
                        <p className="mt-1">
                          {t("resultStored")} {processingResult.stored_count}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Processing description */}
                <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-800/50">
                  <p className="text-sm leading-7 text-gray-500 dark:text-gray-400">
                    {t("processingDescription")}
                  </p>
                </div>
              </div>
            </ComponentCard>
          </div>

          {/* Upload guide */}
          <div className="space-y-6">
            <ComponentCard
              title={t("guideTitle")}
              description={t("guideDescription")}
              borderClassName="border-2 border-brand-500"
            >
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/10">
                    <FilePdfIcon />
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-brand-500 dark:text-brand-400">
                      {t("formatTitle")}
                    </h4>

                    <p className="mt-1 text-xs leading-6 text-gray-500 dark:text-gray-400">
                      {t("formatDescription")}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/10">
                    <UploadIcon />
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-brand-500 dark:text-brand-400">
                      {t("sizeTitle")}
                    </h4>

                    <p className="mt-1 text-xs leading-6 text-gray-500 dark:text-gray-400">
                      {t("sizeDescription")}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/10">
                    <FilePdfIcon />
                  </div>

                  <div>
                    <h4 className="text-sm font-semibold text-brand-500 dark:text-brand-400">
                      {t("qualityTitle")}
                    </h4>

                    <p className="mt-1 text-xs leading-6 text-gray-500 dark:text-gray-400">
                      {t("qualityDescription")}
                    </p>
                  </div>
                </div>
              </div>
            </ComponentCard>

            {/* Important note */}
            <div className="rounded-2xl border-2 border-brand-500 bg-brand-50 p-5 dark:border-brand-500 dark:bg-brand-500/10">
              <h4 className="mb-2 text-sm font-semibold text-brand-500 dark:text-brand-400">
                {t("importantTitle")}
              </h4>

              <p className="text-xs leading-7 text-gray-600 dark:text-gray-300">
                {t("importantDescription")}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
