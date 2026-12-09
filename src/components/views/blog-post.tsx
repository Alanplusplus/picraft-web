import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GuideArticle } from "@/components/guide-article";
import { JsonLd } from "@/components/json-ld";
import { cdn } from "@/lib/cdn";
import { guideImages, guidePath } from "@/lib/guides";
import { homePath, localizePath, makeT, type Locale } from "@/lib/i18n";
import { getLocalizedGuide } from "@/lib/localized";
import { articleLd, breadcrumbLd, faqLd, type Crumb } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTr } from "@/lib/tm";

/** A blog post, `/blog/<slug>`, in a language. */
export function blogPostMetadata(locale: Locale, slug: string): Metadata {
  const guide = getLocalizedGuide("blog", slug, locale);
  if (!guide) return {};
  return pageMetadata({
    absoluteTitle: guide.title,
    description: guide.description,
    path: `/blog/${slug}`,
    locale,
    feed: "/blog/feed.xml",
  });
}

export function BlogPostView({ locale, slug }: { locale: Locale; slug: string }) {
  const guide = getLocalizedGuide("blog", slug, locale);
  if (!guide) notFound();

  const tr = getTr(locale);
  const crumbs: Crumb[] = [
    { name: makeT(locale)("page.home"), path: homePath(locale) },
    { name: tr("Blog"), path: localizePath("/blog", locale) },
    { name: guide.h1, path: guidePath(guide) },
  ];

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          articleLd({
            headline: guide.h1,
            description: guide.description,
            path: guidePath(guide),
            published: guide.published,
            updated: guide.updated,
            // The post's own pictures first (they are on the CDN), the maker's cover when it has none.
            image: guideImages(guide).length > 0
              ? guideImages(guide).slice(0, 6).map((image) => cdn(image.src))
              : `/images/scenes/${guide.scene}.webp`,
          }),
          ...(guide.faq && guide.faq.length > 0 ? [faqLd(guide.faq)] : []),
        ]}
      />
      <GuideArticle guide={guide} crumbs={crumbs} />
    </>
  );
}
