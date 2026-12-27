import { z } from "zod";

export function createSignUpSchema(messages: {
  firstNameRequired: string;
  lastNameRequired: string;
  emailRequired: string;
  emailInvalid: string;
  passwordMin: string;
  confirmPasswordRequired: string;
  passwordsMismatch: string;
  termsRequired: string;
}) {
  return z
    .object({
      fname: z.string().trim().min(1, messages.firstNameRequired),
      lname: z.string().trim().min(1, messages.lastNameRequired),
      email: z
        .string()
        .trim()
        .min(1, messages.emailRequired)
        .email(messages.emailInvalid),
      password: z.string().min(8, messages.passwordMin),
      confirmPassword: z.string().min(1, messages.confirmPasswordRequired),
      terms: z.boolean().refine((val) => val === true, {
        message: messages.termsRequired,
      }),
    })
    .refine((data) => data.password === data.confirmPassword, {
      message: messages.passwordsMismatch,
      path: ["confirmPassword"],
    });
}

export type SignUpFormData = z.infer<ReturnType<typeof createSignUpSchema>>;
