import type { Metadata } from "next";
import Link from "@/components/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { JsonLd } from "@/components/json-ld";
import { SiteImage } from "@/components/site-image";
import { homePath, localizePath, msg, type Locale } from "@/lib/i18n";
import { getLocalizedExamples, getLocalizedScenes, getLocalizedStyleFile, localizedStylePath, scenePath } from "@/lib/localized";
import { isIndexable, type Example } from "@/lib/scenes";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTr } from "@/lib/tm";
import { CATEGORIES } from "@/lib/site";
import { getStyleFile, isStyleIndexable, styleLabel } from "@/lib/styles";

const TITLE = msg("Design Gallery – Invitations, Thumbnails, Stickers & More Made with PiCraft");
const DESCRIPTION = msg(
  "Browse real designs made with PiCraft: wedding and birthday invitations, menus, flyers, YouTube thumbnails, book covers, stickers, t-shirt graphics and product photos.",
);

export function galleryMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({ absoluteTitle: tr(TITLE), description: tr(DESCRIPTION), path: "/gallery", locale });
}

function crumbs(locale: Locale) {
  const tr = getTr(locale);
  return [
    { name: tr("Home"), path: homePath(locale) },
    { name: tr("Gallery"), path: localizePath("/gallery", locale) },
  ];
}

const MAX_PER_MAKER = 10;

/** One example per style when the maker has styles, so the gallery shows variety instead of near-duplicates. */
function pickExamples(examples: Example[]): Example[] {
  const seen = new Set<string>();
  const picked: Example[] = [];
  for (const example of examples) {
    if (example.style) {
      if (seen.has(example.style)) continue;
      seen.add(example.style);
    }
    picked.push(example);
    if (picked.length === MAX_PER_MAKER) break;
  }
  return picked;
}

export function GalleryView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const scenes = getLocalizedScenes(locale).filter(isIndexable);
  const ordered = CATEGORIES.flatMap((category) => scenes.filter((scene) => scene.category === category.id));
  const pageCrumbs = crumbs(locale);
  const galleryPath = localizePath("/gallery", locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(pageCrumbs),
          collectionLd({
            name: tr("PiCraft design gallery"),
            description: tr(DESCRIPTION),
            path: galleryPath,
            items: ordered.map((scene) => ({ name: scene.name, path: scenePath(scene.slug, locale) })),
          }),
        ]}
      />
      <Breadcrumb crumbs={pageCrumbs} locale={locale} />
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{tr("Design gallery")}</h1>
      <div className="mt-4 max-w-3xl space-y-3 text-base leading-relaxed text-ink-700">
        <p>
          {tr(
            "Real designs made with PiCraft makers, each from a short form. Names, venues and brands are made up, and the people and pets in the photo trend examples are AI-generated. Proofread your own text before you print or publish.",
          )}
        </p>
      </div>

      <div className="mt-12 space-y-16">
        {ordered.map((scene) => {
          const examples = getLocalizedExamples(scene.slug, locale);
          const picked = pickExamples(examples);
          if (picked.length === 0) return null;
          const landscape = picked.every((example) => example.width > example.height);
          const styleFile = getLocalizedStyleFile(scene.slug, locale);
          const englishStyleFile = getStyleFile(scene.slug);

          return (
            <section key={scene.slug} aria-labelledby={`g-${scene.slug}`}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 id={`g-${scene.slug}`} className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
                    {scene.name}
                  </h2>
                </div>
                <Link href={`/create/${scene.slug}`} className="text-sm font-medium text-brand-700 hover:underline">
                  {tr("Open the {name} →", { name: scene.name })}
                </Link>
              </div>

              <ul
                className={`mt-6 grid gap-4 ${
                  landscape ? "sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
                }`}
              >
                {picked.map((example) => {
                  const style = styleFile?.styles.find((entry) => entry.value === example.style);
                  const englishStyle = englishStyleFile?.styles.find((entry) => entry.value === example.style);
                  const label = style && styleFile ? styleLabel(scene, styleFile, style) : undefined;
                  const linkable = style && englishStyleFile && englishStyle && isStyleIndexable(englishStyleFile, englishStyle);
                  return (
                    <li key={example.url}>
                      <figure>
                        <SiteImage
                          src={example.url}
                          alt={example.alt}
                          width={example.width}
                          height={example.height}
                          sizes={landscape ? "(min-width: 1024px) 33vw, 50vw" : "(min-width: 1024px) 20vw, 33vw"}
                          className="w-full rounded-xl border border-ink-200"
                        />
                        {label && (
                          <figcaption className="mt-2 text-sm text-ink-700">
                            {linkable && style ? (
                              <Link href={localizedStylePath(scene.slug, style, locale)} className="font-medium text-brand-700 hover:underline">
                                {label}
                              </Link>
                            ) : (
                              label
                            )}
                          </figcaption>
                        )}
                      </figure>
                    </li>
                  );
                })}
              </ul>
              {examples.length > picked.length && (
                <p className="mt-4 text-sm text-ink-500">
                  {tr("{n} more on the", { n: examples.length - picked.length })}{" "}
                  <Link href={`/create/${scene.slug}`} className="font-medium text-brand-700 hover:underline">
                    {tr("{name} page", { name: scene.name })}
                  </Link>
                  .
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}