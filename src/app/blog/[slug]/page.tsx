import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GuideArticle } from "@/components/guide-article";
import { JsonLd } from "@/components/json-ld";
import { cdn } from "@/lib/cdn";
import { getGuide, getGuides, guideImages, guidePath, isGuideIndexable, logGuideIndexability } from "@/lib/guides";
import { articleLd, breadcrumbLd, faqLd, type Crumb } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  logGuideIndexability("blog");
  return getGuides("blog").map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const guide = getGuide("blog", (await params).slug);
  if (!guide) return {};
  return pageMetadata({
    absoluteTitle: guide.title,
    description: guide.description,
    path: guidePath(guide),
    noindex: !isGuideIndexable(guide),
    feed: "/blog/feed.xml",
  });
}

export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  const guide = getGuide("blog", (await params).slug);
  if (!guide) notFound();

  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Blog", path: "/blog" },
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
