import { PageMeta } from "@/components/shared/page-meta";
import { useTranslations } from "@/i18n";
import SignIn from "./index";

export default function SignInPage() {
  const t = useTranslations("auth");

  return (
    <>
      <PageMeta
        title={t("metadata.signInTitle")}
        description={t("metadata.signInDescription")}
      />
      <SignIn />
    </>
  );
}
