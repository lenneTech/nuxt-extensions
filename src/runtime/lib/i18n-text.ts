/**
 * Text from the i18n files of this module, else the German one: a project without `@nuxtjs/i18n` is a
 * German one, or sets its texts in `app.config.ts`.
 */
export function ltI18nText(nuxtApp: unknown, key: string, germanFallback: string): string {
  const i18n = (nuxtApp as { $i18n?: { t?: (key: string) => string } }).$i18n;
  return i18n?.t ? i18n.t(key) : germanFallback;
}
