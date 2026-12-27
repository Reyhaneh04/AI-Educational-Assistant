import { useEffect, useState } from "react";
import { PageMeta } from "@/components/shared/page-meta";
import { useLocale, useTranslations } from "@/i18n";
import {
  getAdminStats,
  getAdminUsers,
  type AdminStatsResponse,
  type AdminUser,
} from "@/lib/api";

const PAGE_SIZE = 10;

export default function AdminPage() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const isFa = locale === "fa";

  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  const formatNumber = (value: number) =>
    new Intl.NumberFormat(isFa ? "fa-IR" : "en-US").format(value ?? 0);

  const formatDate = (value: string) => {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleDateString(isFa ? "fa-IR" : "en-US");
  };

  useEffect(() => {
    let active = true;

    async function loadAdminData() {
      setLoading(true);
      setError("");

      try {
        const [statsResponse, usersResponse] = await Promise.all([
          getAdminStats(),
          getAdminUsers((page - 1) * PAGE_SIZE, PAGE_SIZE),
        ]);

        if (!active) return;

        setStats(statsResponse);
        setUsers(usersResponse.users ?? []);
        setTotalUsers(usersResponse.total ?? 0);
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : t("loadError"),
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadAdminData();

    return () => {
      active = false;
    };
  }, [page, retry]);

  const cards = [
    {
      key: "users",
      value: stats?.users.total ?? 0,
      style: "border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30",
    },
    {
      key: "documents",
      value: stats?.documents.total ?? 0,
      style: "border-violet-200 bg-violet-50 dark:border-violet-900 dark:bg-violet-950/30",
    },
    {
      key: "conversations",
      value: stats?.conversations.total ?? 0,
      style: "border-cyan-200 bg-cyan-50 dark:border-cyan-900 dark:bg-cyan-950/30",
    },
    {
      key: "messages",
      value: stats?.messages.total ?? 0,
      style: "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30",
    },
  ];

  const totalPages = Math.max(1, Math.ceil(totalUsers / PAGE_SIZE));

  return (
    <>
      <PageMeta
        title={t("title")}
        description={t("subtitle")}
      />

      <div className="space-y-6" dir={isFa ? "rtl" : "ltr"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-white">
              {t("title")}
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {t("subtitle")}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
          >
            {loading ? t("loading") : t("refresh")}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setRetry((value) => value + 1)}
              className="font-semibold underline"
            >
              {t("retry")}
            </button>
          </div>
        )}

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => (
            <div
              key={card.key}
              className={`rounded-2xl border p-5 ${card.style}`}
            >
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {t(`stats.${card.key}`)}
              </p>
              <p className="mt-3 text-3xl font-bold text-gray-900 dark:text-white">
                {loading ? "…" : formatNumber(card.value)}
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h2 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white">
            {t("documents.title")}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                key: "uploaded",
                value: stats?.documents.uploaded ?? 0,
                style: "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300",
              },
              {
                key: "processing",
                value: stats?.documents.processing ?? 0,
                style: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
              },
              {
                key: "processed",
                value: stats?.documents.processed ?? 0,
                style: "bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-300",
              },
            ].map((item) => (
              <div key={item.key} className={`rounded-xl p-4 ${item.style}`}>
                <p className="text-sm">{t(`documents.${item.key}`)}</p>
                <p className="mt-2 text-2xl font-bold">
                  {loading ? "…" : formatNumber(item.value)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-5 dark:border-gray-800">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-white">
              {t("users.title")}
            </h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {t("users.total")}: {formatNumber(totalUsers)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-sm">
              <thead className="bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                <tr>
                  <th className="px-5 py-4 text-start font-medium">
                    {t("users.username")}
                  </th>
                  <th className="px-5 py-4 text-start font-medium">
                    {t("users.email")}
                  </th>
                  <th className="px-5 py-4 text-start font-medium">
                    {t("users.role")}
                  </th>
                  <th className="px-5 py-4 text-start font-medium">
                    {t("users.createdAt")}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-gray-500">
                      {t("loading")}
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-gray-500">
                      {t("users.empty")}
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user.user_id}>
                      <td className="px-5 py-4 font-medium text-gray-800 dark:text-gray-200">
                        {user.first_name || user.last_name
                          ? `${user.first_name ?? ""} ${user.last_name ?? ""}`.trim()
                          : user.username}
                      </td>
                      <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                        {user.email}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                            user.role === "admin"
                              ? "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
                              : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                          }`}
                        >
                          {t(`users.roles.${user.role}`)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-gray-600 dark:text-gray-300">
                        {formatDate(user.created_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 p-4 dark:border-gray-800">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {t("users.page")} {formatNumber(page)} / {formatNumber(totalPages)}
            </span>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm disabled:opacity-40 dark:border-gray-700"
              >
                {t("users.previous")}
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm disabled:opacity-40 dark:border-gray-700"
              >
                {t("users.next")}
              </button>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
