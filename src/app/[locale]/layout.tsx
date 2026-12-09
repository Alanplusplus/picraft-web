import { notFound } from "next/navigation";

import { UiDictProvider } from "@/components/ui-dict";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n";

/**
 * The layout of every translated language (`/es/...`). The root layout is shared by all languages; this one adds the
 * interface dictionary of the language, which the English pages never load.
 */
export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale) || locale === DEFAULT_LOCALE) notFound();
  return <UiDictProvider locale={locale}>{children}</UiDictProvider>;
}
