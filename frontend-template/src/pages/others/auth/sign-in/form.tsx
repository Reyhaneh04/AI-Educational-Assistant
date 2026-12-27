import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { useTranslations } from "@/i18n";
import { useAuth } from "@/contexts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Controller, useForm } from "react-hook-form";
import { createSignInSchema, type SignInFormData } from "./schema";

export default function SignInFormFields() {
  const t = useTranslations("auth");
  const navigate = useNavigate();
  const { signIn } = useAuth();

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const schema = useMemo(
    () =>
      createSignInSchema({
        emailRequired: t("validation.emailRequired"),
        emailInvalid: t("validation.emailInvalid"),
        passwordRequired: t("validation.passwordRequired"),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      password: "",
      keepLoggedIn: false,
    },
    mode: "onTouched",
  });

  const handleFormSubmit = async (data: SignInFormData) => {
    setSubmitError(null);

    try {
      const user = await signIn({
        email: data.email.trim(),
        password: data.password,
      });

      navigate(user.role === "admin" ? "/admin" : "/", {
        replace: true,
      });
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Login failed. Please check your credentials and try again.",
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit(handleFormSubmit)}
      className="space-y-5"
      noValidate
    >
      <Field data-invalid={Boolean(errors.email)}>
        <FieldLabel className="mb-1.5 block">
          {t("signIn.email")} <span className="text-red-500">*</span>
        </FieldLabel>

        <Input
          {...register("email")}
          type="email"
          placeholder={t("signIn.emailPlaceholder")}
          aria-invalid={errors.email ? "true" : undefined}
        />

        <FieldError errors={[errors.email]} />
      </Field>

      <Field data-invalid={Boolean(errors.password)}>
        <FieldLabel className="mb-1.5 block">
          {t("signIn.password")} <span className="text-red-500">*</span>
        </FieldLabel>

        <InputGroup>
          <InputGroupInput
            {...register("password")}
            type={showPassword ? "text" : "password"}
            placeholder={t("signIn.passwordPlaceholder")}
            aria-invalid={errors.password ? "true" : undefined}
          />

          <InputGroupAddon align="inline-end">
            <InputGroupButton
              size="icon-xs"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword
                  ? t("passwordVisibility.hide")
                  : t("passwordVisibility.show")
              }
              className="text-gray-500 dark:text-gray-400"
            >
              {showPassword ? (
                <EyeIcon className="text-current" />
              ) : (
                <EyeCloseIcon className="text-current" />
              )}
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>

        <FieldError errors={[errors.password]} />
      </Field>

      <div className="flex items-center justify-between">
        <Field orientation="horizontal" className="w-auto items-center gap-3">
          <Controller
            control={control}
            name="keepLoggedIn"
            render={({ field }) => (
              <Checkbox
                id="keep-logged-in"
                checked={field.value}
                onCheckedChange={(checked) =>
                  field.onChange(Boolean(checked))
                }
              />
            )}
          />

          <FieldLabel
            htmlFor="keep-logged-in"
            className="text-theme-sm block cursor-pointer font-normal text-gray-700 dark:text-gray-400"
          >
            {t("signIn.keepLoggedIn")}
          </FieldLabel>
        </Field>
      </div>

      {submitError && (
        <p
          role="alert"
          className="text-sm text-red-600 dark:text-red-400"
        >
          {submitError}
        </p>
      )}

      <div>
        <Button
          className="w-full"
          size="lg"
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? t("signIn.submitting") : t("signIn.submit")}
        </Button>
      </div>
    </form>
  );
}