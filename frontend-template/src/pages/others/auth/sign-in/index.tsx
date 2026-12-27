import { Link } from "react-router";
import { ChevronLeftIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import AuthDivider from "../divider";
import SignInFormFields from "./form";
import SignInHeader from "./header";
import { SocialButtons } from "./social-button";

export default function SignIn() {
  const t = useTranslations("auth");

  return (
    <div className={cn("flex w-full flex-1 flex-col lg:w-1/2")}>
      <div className="mx-auto mb-5 w-full max-w-md sm:pt-10">
        <Link
          to="/"
          className="inline-flex items-center text-sm text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
        >
          <ChevronLeftIcon className="rtl:rotate-180" />
          {t("signIn.backToDashboard")}
        </Link>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <div>
          <SignInHeader
            title={t("signIn.title")}
            description={t("signIn.description")}
          />

          <div>
            <SocialButtons />
            <AuthDivider label={t("divider")} />
            <SignInFormFields />

            <div className="mt-5">
              <p className="text-center text-sm font-normal text-gray-700 sm:text-start dark:text-gray-400">
                {t("signIn.noAccount")}{" "}
                <Link
                  to="/signup"
                  className="text-brand-500 hover:text-brand-600 dark:text-brand-400"
                >
                  {t("signIn.signUpLink")}
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
