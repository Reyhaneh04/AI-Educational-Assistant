import { PageMeta } from "@/components/shared/page-meta";
import { useTranslations } from "@/i18n";
import SignUp from "./index";

export default function SignUpPage() {
  const t = useTranslations("auth");

  return (
    <>
      <PageMeta
        title={t("metadata.signUpTitle")}
        description={t("metadata.signUpDescription")}
      />
      <SignUp />
    </>
  );
}
