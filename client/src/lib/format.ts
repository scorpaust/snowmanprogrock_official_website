import type { Language } from "./routes";

const locales: Record<Language, string> = { pt: "pt-PT", en: "en-IE", fr: "fr-FR", es: "es-ES", de: "de-DE" };

export const formatEuros = (cents: number, language: Language) =>
  new Intl.NumberFormat(locales[language], { style: "currency", currency: "EUR" }).format(cents / 100);

export const countryName = (code: string, language: Language) =>
  new Intl.DisplayNames([locales[language]], { type: "region" }).of(code) ?? code;
