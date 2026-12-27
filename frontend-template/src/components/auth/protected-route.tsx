import { Navigate } from "react-router";
import { useAuth } from "@/contexts";
import { useTranslations } from "@/i18n";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export default function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const {
    status,
    isAuthenticated,
    isAdmin,
    refreshUser,
  } = useAuth();

  const t = useTranslations("admin");

  if (status === "checking") {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        role="status"
        aria-live="polite"
      >
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("accessChecking")}
        </p>
      </div>
    );
  }

  if (status === "unauthenticated" || !isAuthenticated) {
    return <Navigate to="/signin" replace />;
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
        <p
          role="alert"
          className="text-center text-sm text-red-600 dark:text-red-400"
        >
          {t("accessError")}
        </p>

        <button
          type="button"
          onClick={() => void refreshUser()}
          className="rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-600"
        >
          {t("accessRetry")}
        </button>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
