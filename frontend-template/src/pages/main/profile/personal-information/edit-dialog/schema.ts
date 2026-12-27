import { z } from "zod";

export function createPersonalInfoSchema(t: (key: string) => string) {
  return z.object({
    firstName: z.string().trim().min(1, t("validation.firstNameRequired")),
    lastName: z.string().trim().min(1, t("validation.lastNameRequired")),
    email: z
      .string()
      .trim()
      .min(1, t("validation.emailRequired"))
      .email(t("validation.emailInvalid")),
    bio: z.string(),
    avatarUrl: z.string(),
  });
}

export type PersonalInfoFormData = z.infer<
  ReturnType<typeof createPersonalInfoSchema>
>;