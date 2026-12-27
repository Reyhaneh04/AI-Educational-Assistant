
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { PageMeta } from "@/components/shared/page-meta";
import { useLocale, useTranslations } from "@/i18n";
import PersonalInformationSection from "./personal-information";

export default function ProfilePage() {
  const t = useTranslations("profile");
  const locale = useLocale();
  const direction = locale === "fa" ? "rtl" : "ltr";

  return (
    <div dir={direction}>
      <PageMeta
        title={t("pageTitle")}
        description={t("pageDescription")}
      />

      <PageBreadcrumb pageTitle={t("pageTitle")} />

      <div className="rounded-2xl border border-gray-200 bg-white p-5 lg:p-6 dark:border-gray-800 dark:bg-white/3">
        <h3 className="mb-5 text-lg font-semibold text-gray-800 lg:mb-7 dark:text-white/90">
          {t("pageTitle")}
        </h3>

        <div className="space-y-6">
          <PersonalInformationSection />
        </div>
      </div>
    </div>
  );
}
