"use client";

import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useTranslations } from "@/i18n";
import type { PersonalDetailsFieldsProps } from "./types";

export default function PersonalDetailsFields({
  register,
  errors,
}: PersonalDetailsFieldsProps) {
  const t = useTranslations("profile");

  return (
    <div className="space-y-4">
      <h3 className="text-base font-medium text-gray-800 dark:text-white/90">
        {t("personalInformation")}
      </h3>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field data-invalid={Boolean(errors.firstName)}>
          <FieldLabel className="mb-1.5 block">
            {t("firstName")} <span className="text-red-500">*</span>
          </FieldLabel>

          <Input
            {...register("firstName")}
            type="text"
            placeholder={t("firstNamePlaceholder")}
            aria-invalid={errors.firstName ? "true" : undefined}
          />

          <FieldError errors={[errors.firstName]} />
        </Field>

        <Field data-invalid={Boolean(errors.lastName)}>
          <FieldLabel className="mb-1.5 block">
            {t("lastName")} <span className="text-red-500">*</span>
          </FieldLabel>

          <Input
            {...register("lastName")}
            type="text"
            placeholder={t("lastNamePlaceholder")}
            aria-invalid={errors.lastName ? "true" : undefined}
          />

          <FieldError errors={[errors.lastName]} />
        </Field>
      </div>

      <Field data-invalid={Boolean(errors.email)}>
        <FieldLabel className="mb-1.5 block">
          {t("email")} <span className="text-red-500">*</span>
        </FieldLabel>

        <Input
          {...register("email")}
          type="email"
          placeholder={t("emailPlaceholder")}
          aria-invalid={errors.email ? "true" : undefined}
        />

        <FieldError errors={[errors.email]} />
      </Field>

      <Field data-invalid={Boolean(errors.bio)}>
        <FieldLabel className="mb-1.5 block">
          {t("bio")}
        </FieldLabel>

        <Textarea
          {...register("bio")}
          rows={3}
          placeholder={t("bioPlaceholder")}
          aria-invalid={errors.bio ? "true" : undefined}
        />

        <FieldError errors={[errors.bio]} />
      </Field>
    </div>
  );
}