import Link from "@/components/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { CompareSlider } from "@/components/compare-slider";
import { FaqList } from "@/components/faq-list";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { MakerLayout } from "@/components/maker-layout";
import { RichText } from "@/components/rich-text";
import { SceneCard } from "@/components/scene-card";
import { SceneGenerator } from "@/components/scene-generator";
import { SceneGuide, SceneOverview } from "@/components/scene-sections";
import { SiteImage } from "@/components/site-image";
import { homePath, localizePath, makeT, type Locale } from "@/lib/i18n";
import {
  getLocalizedContent,
  getLocalizedExamples,
  getLocalizedGuidesForScene,
  getLocalizedScene,
  getLocalizedStyleFile,
  getLocalizedStyleLinks,
  isLocalizedStyleIndexable,
  localizedStyleExamples,
  localizedStylePath,
  scenePath,
} from "@/lib/localized";
import { getSamples } from "@/lib/samples";
import { toClientScene, type Scene } from "@/lib/scenes";
import { faqLd } from "@/lib/schema";
import { absoluteUrl, CATEGORIES, categoryPath, formatDate, SITE_NAME } from "@/lib/site";
import { styleLabel } from "@/lib/styles";
import { getTr } from "@/lib/tm";

/** A maker with more showcase pictures than this shows them as a gallery instead of a slider each. */
const GALLERY_FROM = 6;

/**
 * The page of a maker, in English (`/create/<maker>`) or in another language (`/es/<maker>`). `scene` is the maker
 * with its words in that language (see lib/localized.ts); the form, the prices and the example pictures are the same.
 */
export function ScenePageView({ scene, locale }: { scene: Scene; locale: Locale }) {
  const t = makeT(locale);
  const tr = getTr(locale);
  const english = locale === "en";
  const examples = getLocalizedExamples(scene.slug, locale);
  // Wide examples (cards, banners, thumbnails) need bigger tiles to stay readable.
  const landscape = examples.length > 0 && examples.every((e) => e.width > e.height);
  const content = getLocalizedContent(scene.slug, locale);
  const related = scene.related.map((slug) => getLocalizedScene(slug, locale)).filter((s) => s !== undefined);
  const path = scenePath(scene.slug, locale);
  const url = absoluteUrl(path);
  const styleFile = getLocalizedStyleFile(scene.slug, locale);
  const styleEntries = styleFile?.styles.filter((entry) => isLocalizedStyleIndexable(scene, styleFile, entry, locale)) ?? [];
  const guides = getLocalizedGuidesForScene(scene.slug, locale);
  const category = CATEGORIES.find((entry) => entry.id === scene.category);
  const crumbs = [
    { name: t("page.home"), path: homePath(locale) },
    { name: t("nav.allMakers"), path: localizePath("/create", locale) },
    { name: scene.name, path },
  ];
  // Photo makers show a before / after slider. When the maker has styles, one example per style is enough here;
  // the other examples of a style are on its own page.
  const showcase = examples.some((example) => example.before)
    ? examples.filter((example, index) => !example.style || examples.findIndex((other) => other.style === example.style) === index)
    : [];
  const showcasePortrait = showcase.length > 0 && showcase.every((example) => example.height > example.width);
  // With this many looks a slider on each one makes the grid restless, so only the first stays a slider.
  const gallery = showcase.length > GALLERY_FROM;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((crumb, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: absoluteUrl(crumb.path),
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: tr("{name} by {site}", { name: scene.name, site: SITE_NAME }),
      url,
      description: scene.seo.description,
      applicationCategory: "DesignApplication",
      operatingSystem: "Web",
      ...(english ? {} : { inLanguage: locale }),
    },
    faqLd(scene.faq),
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6 sm:pt-8">
        <Breadcrumb crumbs={crumbs} locale={locale} />

        <MakerLayout
          badges={
            <>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">{scene.badge}</span>
              {category && (
                <span className="hidden text-sm text-ink-500 sm:inline">
                  {t("page.partOf")}{" "}
                  <Link href={categoryPath(category.id)} className="font-medium text-brand-700 hover:underline">
                    {tr(category.name)}
                  </Link>
                </span>
              )}
            </>
          }
          title={scene.seo.h1}
          summary={scene.summary}
          form={
            <SceneGenerator
              scene={toClientScene(scene)}
              styleLinks={getLocalizedStyleLinks(scene, locale)}
              samples={getSamples(scene, undefined, examples)}
              pagePath={path}
            />
          }
          steps={scene.steps}
          locale={locale}
        />

        {examples.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{t("page.madeWith", { name: scene.name })}</h2>
            {showcase.length > 0 ? (
              <>
                <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-700">
                  {gallery ? t("page.compareMany") : t("page.compareOne")}
                </p>
                {/* Many looks: a masonry of small tiles, so pictures of any shape sit at their own ratio. */}
                <ul
                  className={
                    gallery
                      ? "mt-6 columns-2 gap-3 sm:columns-3 md:columns-4 lg:columns-5"
                      : `mt-6 grid gap-4 ${showcasePortrait ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3"}`
                  }
                >
                  {showcase.map((example, index) => {
                    const entry = styleFile?.styles.find((item) => item.value === example.style);
                    const label = entry && styleFile ? styleLabel(scene, styleFile, entry) : undefined;
                    const href =
                      entry && styleFile && isLocalizedStyleIndexable(scene, styleFile, entry, locale)
                        ? localizedStylePath(scene.slug, entry, locale)
                        : "#create";
                    const beforeSrc = example.before ?? example.url;
                    const beforeAlt = example.beforeAlt ?? t("page.beforeAlt");
                    const caption = gallery ? (
                      <>
                        <span className="text-[13px] font-semibold leading-snug text-ink-950 group-hover:text-brand-700">
                          {label ?? t("page.tryOwn")}
                        </span>
                        <span aria-hidden="true" className="shrink-0 text-sm font-semibold text-brand-700">
                          →
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-sm font-semibold leading-snug text-ink-950 group-hover:text-brand-700">
                          {label ?? t("page.tryOwn")}
                        </span>
                        <span className="shrink-0 rounded-lg bg-brand-700 px-2.5 py-1 text-xs font-medium text-white group-hover:bg-brand-800">
                          {label ? t("page.try") : t("page.start")} →
                        </span>
                      </>
                    );
                    const captionClass = gallery
                      ? "group flex flex-1 items-center justify-between gap-2 border-t border-ink-200 px-2.5 py-2 hover:bg-brand-50"
                      : "group flex flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t border-ink-200 px-3 py-2.5 hover:bg-brand-50";
                    const tileClass = gallery ? "mb-3 break-inside-avoid overflow-hidden rounded-xl border border-ink-200 bg-white" : "overflow-hidden rounded-xl border border-ink-200 bg-white";

                    // Many looks side by side: a slider on every one is noise. All but the first are plain pictures that link
                    // to their look page, with the original photo as a small inset in the corner.
                    if (gallery && index > 0) {
                      return (
                        <li key={example.url} className={tileClass}>
                          <Link href={href} className="group flex h-full flex-col">
                            <div className="relative w-full overflow-hidden bg-ink-100" style={{ aspectRatio: `${example.width} / ${example.height}` }}>
                              <SiteImage
                                src={example.url}
                                alt={example.alt}
                                fill
                                sizes="(min-width: 1024px) 20vw, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
                                className="object-cover"
                              />
                              <span
                                className="absolute bottom-1.5 left-1.5 block w-[30%] overflow-hidden rounded-md border-2 border-white bg-ink-100 shadow-md"
                                style={{ aspectRatio: `${example.width} / ${example.height}` }}
                              >
                                <SiteImage src={beforeSrc} alt={beforeAlt} fill sizes="10vw" className="object-cover" />
                              </span>
                            </div>
                            <span className={captionClass}>{caption}</span>
                          </Link>
                        </li>
                      );
                    }
                    return (
                      <li key={example.url} className={`flex flex-col ${tileClass}`}>
                        <CompareSlider
                          before={beforeSrc}
                          beforeAlt={beforeAlt}
                          after={example.url}
                          afterAlt={example.alt}
                          width={example.width}
                          height={example.height}
                          sizes={
                            gallery
                              ? "(min-width: 1024px) 20vw, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
                              : showcasePortrait
                                ? "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                                : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                          }
                        />
                        <Link href={href} className={captionClass}>
                          {caption}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <div className={`mt-6 gap-4 ${landscape ? "columns-1 sm:columns-2 lg:columns-3" : "columns-2 sm:columns-3 lg:columns-4"}`}>
                {examples.map((example) => (
                  <SiteImage
                    key={example.url}
                    src={example.url}
                    alt={example.alt}
                    width={example.width}
                    height={example.height}
                    sizes={landscape ? "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" : "(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"}
                    className="mb-4 w-full rounded-xl border border-ink-200"
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {content && <SceneOverview name={scene.name} content={content} locale={locale} />}

        <section className="mt-16">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{scene.specs.heading}</h2>
          <div className="mt-6 overflow-x-auto rounded-xl border border-ink-200">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-ink-50 text-ink-700">
                <tr>
                  {scene.specs.columns.map((column) => (
                    <th key={column} className="px-4 py-3 font-semibold">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {scene.specs.rows.map((row) => (
                  <tr key={row.join("|")}>
                    {row.map((cell, index) => (
                      <td key={index} className={`px-4 py-3 ${index === 0 ? "font-medium text-ink-900" : "text-ink-700"}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {scene.specs.notes && (
            <ul className="mt-4 space-y-2 text-sm text-ink-500">
              {scene.specs.notes.map((note) => (
                <li key={note}>
                  <RichText text={note} />
                </li>
              ))}
            </ul>
          )}
        </section>

        {content && <SceneGuide name={scene.name} content={content} locale={locale} />}

        <section className="mt-16 max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{t("page.faq")}</h2>
          <FaqList items={scene.faq} />
        </section>

        {styleFile && styleEntries.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{styleFile.collection}</h2>
            {gallery ? (
              // The gallery above already shows every look as a picture, so here they are plain tags.
              <ul className="mt-6 flex flex-wrap gap-2">
                {styleEntries.map((entry) => (
                  <li key={entry.slug}>
                    <Link
                      href={localizedStylePath(scene.slug, entry, locale)}
                      className="inline-block rounded-full border border-ink-200 bg-white px-3.5 py-1.5 text-sm font-medium text-ink-900 shadow-sm transition hover:-translate-y-px hover:border-brand-500 hover:text-brand-700"
                    >
                      {styleLabel(scene, styleFile, entry)}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {styleEntries.map((entry) => {
                  const cover = localizedStyleExamples(scene.slug, entry, locale)[0];
                  return (
                    <li key={entry.slug}>
                      <Link href={localizedStylePath(scene.slug, entry, locale)} className="group block">
                        {cover && (
                          <SiteImage
                            src={cover.url}
                            alt={cover.alt}
                            width={cover.width}
                            height={cover.height}
                            sizes="(min-width: 1024px) 20vw, 50vw"
                            className="w-full rounded-xl border border-ink-200 transition group-hover:border-ink-400"
                          />
                        )}
                        <p className="mt-2 text-sm font-medium text-ink-900 group-hover:text-brand-700">
                          {styleLabel(scene, styleFile, entry)}
                        </p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {guides.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{t("page.guidesFor", { name: scene.name })}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {guides.slice(0, 3).map((guide) => (
                <GuideCard key={`${guide.kind}-${guide.slug}`} guide={guide} />
              ))}
            </div>
          </section>
        )}

        {content && (
          <p className="mt-10 text-sm text-ink-500">
            {t("page.updated")} <time dateTime={content.updated}>{formatDate(content.updated, locale)}</time>
          </p>
        )}

        {related.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">{t("page.moreMakers")}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {related.map((item) => (
                <SceneCard key={item.slug} scene={item} href={scenePath(item.slug, locale)} />
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
