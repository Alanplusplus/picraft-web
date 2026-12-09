import type { Metadata } from "next";
import Link from "@/components/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { homePath, localizePath, msg, type Locale } from "@/lib/i18n";
import { getLocalizedGuides, getLocalizedScene } from "@/lib/localized";
import { guidePath, isGuideIndexable } from "@/lib/guides";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTr } from "@/lib/tm";
import { CATEGORIES } from "@/lib/site";

const TITLE = msg("Size Guides: Dimensions, Bleed and File Specs for Every Design");
const DESCRIPTION = msg(
  "Exact sizes and file requirements for YouTube thumbnails, business cards, invitations, book covers, stickers, product photos and more, with sources.",
);

export function sizesIndexMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({ absoluteTitle: tr(TITLE), description: tr(DESCRIPTION), path: "/sizes", locale });
}

function crumbs(locale: Locale) {
  const tr = getTr(locale);
  return [
    { name: tr("Home"), path: homePath(locale) },
    { name: tr("Size guides"), path: localizePath("/sizes", locale) },
  ];
}

export function SizesIndexView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const guides = getLocalizedGuides("size", locale).filter(isGuideIndexable);
  const pageCrumbs = crumbs(locale);
  const sizesPath = localizePath("/sizes", locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(pageCrumbs),
          collectionLd({
            name: tr("PiCraft size guides"),
            description: tr(DESCRIPTION),
            path: sizesPath,
            items: guides.map((guide) => ({ name: guide.h1, path: guidePath(guide) })),
          }),
        ]}
      />
      <Breadcrumb crumbs={pageCrumbs} locale={locale} />
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{tr("Size guides for every design")}</h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-700">
        {tr("Dimensions, file formats and rules for one kind of file per guide, with a link to the official source where there is one. New to print terms? Read")}{" "}
        <Link href="/blog/what-is-bleed-in-printing" className="font-medium text-brand-700 underline underline-offset-2">
          {tr("what bleed is")}
        </Link>
        . {tr("Already have a file? Test it with the")}{" "}
        <Link href="/tools/image-size-checker" className="font-medium text-brand-700 underline underline-offset-2">
          {tr("image size checker")}
        </Link>
        .
      </p>

      <div className="mt-12 space-y-12">
        {CATEGORIES.map((category) => {
          const inCategory = guides.filter((guide) => getLocalizedScene(guide.scene, locale)?.category === category.id);
          if (inCategory.length === 0) return null;
          return (
            <section key={category.id}>
              <h2 className="text-xl font-bold text-ink-950">{tr(category.name)}</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {inCategory.map((guide) => (
                  <GuideCard key={guide.slug} guide={guide} showSummary />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}