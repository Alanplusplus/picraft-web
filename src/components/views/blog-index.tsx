import type { Metadata } from "next";
import Link from "@/components/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { homePath, localizePath, msg, type Locale } from "@/lib/i18n";
import { getLocalizedGuides } from "@/lib/localized";
import { guidePath, isGuideIndexable } from "@/lib/guides";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTr } from "@/lib/tm";

const TITLE = msg("PiCraft Blog: Print, Platform and Design File Guides");
const DESCRIPTION = msg(
  "Practical guides on bleed and print files, YouTube thumbnails, product photos, stickers, t-shirt files and invitations, from the team behind PiCraft.",
);

export function blogIndexMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({
    absoluteTitle: tr(TITLE),
    description: tr(DESCRIPTION),
    path: "/blog",
    locale,
    feed: "/blog/feed.xml",
  });
}

function crumbs(locale: Locale) {
  const tr = getTr(locale);
  return [
    { name: tr("Home"), path: homePath(locale) },
    { name: tr("Blog"), path: localizePath("/blog", locale) },
  ];
}

export function BlogIndexView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const posts = getLocalizedGuides("blog", locale).filter(isGuideIndexable);
  const pageCrumbs = crumbs(locale);
  const blogPath = localizePath("/blog", locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(pageCrumbs),
          collectionLd({
            name: tr("PiCraft blog"),
            description: tr(DESCRIPTION),
            path: blogPath,
            items: posts.map((post) => ({ name: post.h1, path: guidePath(post) })),
          }),
        ]}
      />
      <Breadcrumb crumbs={pageCrumbs} locale={locale} />
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{tr("The PiCraft blog")}</h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-700">
        {tr("Practical guides on print files, platform rules and the checks that save a reprint. For exact dimensions, see the")}{" "}
        <Link href="/sizes" className="font-medium text-brand-700 underline underline-offset-2">
          {tr("size guides")}
        </Link>
        .
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <GuideCard key={post.slug} guide={post} showDate showSummary />
        ))}
      </div>
    </div>
  );
}