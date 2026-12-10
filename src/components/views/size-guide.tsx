import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GuideArticle } from "@/components/guide-article";
import { JsonLd } from "@/components/json-ld";
import { homePath, localizePath, type Locale } from "@/lib/i18n";
import { getLocalizedGuide } from "@/lib/localized";
import { getGuides, guidePath, isGuideIndexable, logGuideIndexability } from "@/lib/guides";
import { articleLd, breadcrumbLd, faqLd, type Crumb } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTr } from "@/lib/tm";

export function sizeGuideStaticParams() {
  logGuideIndexability("size");
  return getGuides("size").map((guide) => ({ slug: guide.slug }));
}

export function sizeGuideMetadata(locale: Locale, slug: string): Metadata {
  const guide = getLocalizedGuide("size", slug, locale);
  if (!guide) return {};
  const english = getGuides("size").find((entry) => entry.slug === slug);
  if (!english) return {};
  return pageMetadata({
    absoluteTitle: guide.title,
    description: guide.description,
    path: `/sizes/${english.slug}`,
    locale,
    noindex: !isGuideIndexable(english),
  });
}

export async function SizeGuideView({ locale, slug }: { locale: Locale; slug: string }) {
  const guide = getLocalizedGuide("size", slug, locale);
  if (!guide) notFound();

  const tr = getTr(locale);
  const crumbs: Crumb[] = [
    { name: tr("Home"), path: homePath(locale) },
    { name: tr("Size guides"), path: localizePath("/sizes", locale) },
    { name: guide.h1, path: guidePath(guide) },
  ];
  const articlePath = guidePath(guide);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          articleLd({
            headline: guide.h1,
            description: guide.description,
            path: articlePath,
            published: guide.published,
            updated: guide.updated,
            image: `/images/scenes/${guide.scene}.webp`,
          }),
          ...(guide.faq && guide.faq.length > 0 ? [faqLd(guide.faq)] : []),
        ]}
      />
      <GuideArticle guide={guide} crumbs={crumbs} />
    </>
  );
}