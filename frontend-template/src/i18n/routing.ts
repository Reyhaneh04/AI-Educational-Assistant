export const routing = {
  locales: ["fa", "en"] as const,
  defaultLocale: "fa",
} as const;

export type Locale = (typeof routing.locales)[number];

export const isLocale = (value: unknown): value is Locale =>
  typeof value === "string" &&
  routing.locales.includes(value as Locale);

const RTL_LOCALES: readonly Locale[] = ["fa"];

export const isRtl = (locale: Locale): boolean =>
  RTL_LOCALES.includes(locale);
