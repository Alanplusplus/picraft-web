import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";

import { Breadcrumb } from "@/components/breadcrumb";
import { FaqList } from "@/components/faq-list";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { RichText } from "@/components/rich-text";
import { SceneCard } from "@/components/scene-card";
import { homePath, localizePath, type Locale } from "@/lib/i18n";
import { getLocalizedCategoryPage, getLocalizedGuidesForScene, getLocalizedScenes, scenePath } from "@/lib/localized";
import { breadcrumbLd, collectionLd, faqLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTr } from "@/lib/tm";
import { CATEGORIES, categoryPath } from "@/lib/site";

export function categoryStaticParams() {
  return CATEGORIES.map((category) => ({ slug: category.slug }));
}

function findCategory(slug: string) {
  return CATEGORIES.find((category) => category.slug === slug);
}

export function categoryMetadata(locale: Locale, slug: string): Metadata {
  const category = findCategory(slug);
  if (!category) return {};
  const page = getLocalizedCategoryPage(category.id, locale);
  return pageMetadata({
    absoluteTitle: page.seo.title,
    description: page.seo.description,
    path: categoryPath(category.id),
    locale,
  });
}

const H2 = "text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl";

export async function CategoryView({ locale, slug }: { locale: Locale; slug: string }) {
  const category = findCategory(slug);
  if (!category) notFound();

  const tr = getTr(locale);
  const page = getLocalizedCategoryPage(category.id, locale);
  const path = localizePath(categoryPath(category.id), locale);
  const scenes = getLocalizedScenes(locale).filter((scene) => scene.category === category.id);
  const guides = scenes
    .flatMap((scene) => getLocalizedGuidesForScene(scene.slug, locale))
    .filter((guide, index, all) => all.findIndex((other) => other.kind === guide.kind && other.slug === guide.slug) === index);
  const pageCrumbs = [
    { name: tr("Home"), path: homePath(locale) },
    { name: tr("All makers"), path: localizePath("/create", locale) },
    { name: tr(category.name), path },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(pageCrumbs),
          collectionLd({
            name: page.seo.h1,
            description: page.seo.description,
            path,
            items: scenes.map((scene) => ({ name: scene.name, path: scenePath(scene.slug, locale) })),
          }),
          faqLd(page.faq),
        ]}
      />
      <Breadcrumb crumbs={pageCrumbs} locale={locale} />

      <h1 className="mt-6 max-w-3xl text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{page.seo.h1}</h1>

      {/* The makers come first, so the first screen is pictures; the text for readers follows. */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {scenes.map((scene) => (
          <SceneCard key={scene.slug} scene={scene} />
        ))}
      </div>

      <div className="mt-10 max-w-3xl space-y-3 text-base leading-relaxed text-ink-700">
        {page.intro.map((paragraph) => (
          <p key={paragraph}>
            <RichText text={paragraph} />
          </p>
        ))}
      </div>

      {page.sections.map((section) => (
        <section key={section.heading} className="mt-16 max-w-3xl">
          <h2 className={H2}>{section.heading}</h2>
          <div className="mt-4 space-y-4 text-base leading-relaxed text-ink-700">
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph}>
                <RichText text={paragraph} />
              </p>
            ))}
            {section.items && (
              <ul className="list-disc space-y-2 pl-5">
                {section.items.map((item) => (
                  <li key={item}>
                    <RichText text={item} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ))}

      {guides.length > 0 && (
        <section className="mt-16">
          <h2 className={H2}>{tr("Guides for these makers")}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guides.slice(0, 6).map((guide) => (
              <GuideCard key={`${guide.kind}-${guide.slug}`} guide={guide} />
            ))}
          </div>
        </section>
      )}

      <section className="mt-16 max-w-3xl">
        <h2 className={H2}>{tr("Questions")}</h2>
        <FaqList items={page.faq} />
      </section>

      <nav aria-label={tr("Other categories")} className="mt-16">
        <h2 className="text-lg font-semibold text-ink-950">{tr("More categories")}</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {CATEGORIES.filter((other) => other.id !== category.id).map((other) => (
            <Link
              key={other.id}
              href={categoryPath(other.id)}
              className="rounded-full border border-ink-300 px-4 py-1.5 text-sm font-medium text-ink-800 hover:border-ink-500"
            >
              {tr(other.name)}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}