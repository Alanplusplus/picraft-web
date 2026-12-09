import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReportView, reportMetadata } from "@/components/views/report";
import { DEFAULT_LOCALE, isLocale, LOCALES } from "@/lib/i18n";
import { cleanTaskId } from "@/lib/report";

/** The report page reads `?task=` on every request, so it cannot sit in the prebuilt catch-all route next to it. */
export function generateStaticParams() {
  return LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/report">): Promise<Metadata> {
  const { locale } = await params;
  return isLocale(locale) ? reportMetadata(locale) : {};
}

export default async function TranslatedReportPage({ params, searchParams }: PageProps<"/[locale]/report">) {
  const { locale } = await params;
  if (!isLocale(locale) || locale === DEFAULT_LOCALE) notFound();
  const raw = (await searchParams).task;
  return <ReportView locale={locale} taskId={cleanTaskId(Array.isArray(raw) ? raw[0] : raw)} />;
}
