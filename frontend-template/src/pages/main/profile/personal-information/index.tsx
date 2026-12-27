"use client";

import { Card } from "@/components/ui/card";
import { UserCircleIcon } from "@/icons";
import { useAuth } from "@/contexts";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import InfoField from "./info-field";

interface PersonalInformationSectionProps {
  className?: string;
}

export default function PersonalInformationSection({
  className,
}: PersonalInformationSectionProps) {
  const t = useTranslations("profile");
  const { user } = useAuth();

  if (!user) {
    return (
      <Card className={cn("p-6", className)}>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t("profileUnavailable")}
        </p>
      </Card>
    );
  }

  const firstName = user.first_name || "";
  const lastName = user.last_name || "";

  const fullName =
    [firstName, lastName].filter(Boolean).join(" ") ||
    user.username ||
    user.email;

  const roleLabel =
    user.role === "admin" ? t("roleAdmin") : t("roleUser");

  return (
    <Card
      className={cn(
        "relative overflow-hidden border border-gray-200 p-5 sm:p-6 lg:p-7 dark:border-gray-700",
        className,
      )}
    >
      <h2 className="text-base font-semibold text-gray-800 sm:text-lg dark:text-white/90">
        {t("personalInformation")}
      </h2>

      <div className="mt-4 flex items-center gap-3">
        <UserCircleIcon className="size-12 shrink-0 text-gray-400 dark:text-gray-500" />

        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="truncate text-base font-semibold text-gray-800 sm:text-lg dark:text-white/90">
            {fullName}
          </h3>

          <span className="text-xs text-gray-500 sm:text-sm dark:text-gray-400">
            {roleLabel}
          </span>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="flex flex-col gap-6">
          <InfoField
            label={t("firstName")}
            value={firstName || "—"}
          />

          <InfoField
            label={t("email")}
            value={user.email}
          />
        </div>

        <div className="flex flex-col gap-6">
          <InfoField
            label={t("lastName")}
            value={lastName || "—"}
          />

          <InfoField
            label={t("username")}
            value={user.username}
          />
        </div>
      </div>
    </Card>
  );
}
