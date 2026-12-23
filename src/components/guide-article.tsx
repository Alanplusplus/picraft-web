import Image from "next/image";
import Link from "@/components/link";
import { Fragment } from "react";

import { GUIDE_BASE, sectionId, type Guide, type GuideImage } from "@/lib/guides";
import { makeT, type Locale } from "@/lib/i18n";
import { getLocalizedRelatedGuides, getLocalizedScene, scenePath } from "@/lib/localized";
import type { Crumb } from "@/lib/schema";
import { formatDate, SITE_NAME } from "@/lib/site";

import { Breadcrumb } from "./breadcrumb";
import { FaqList } from "./faq-list";
import { GuideTools } from "./free-tools";
import { GuideCard } from "./guide-card";
import { LookCards } from "./look-cards";
import { RichText } from "./rich-text";
import { SceneCard } from "./scene-card";
import { SiteImage } from "./site-image";
import { TrackedLink } from "./tracked-link";

const H2 = "text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl";

function Figure({ image, sizes, eager = false }: { image: GuideImage; sizes: string; eager?: boolean }) {
  return (
    <figure>
      <SiteImage
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes={sizes}
        {...(eager ? { loading: "eager" as const, fetchPriority: "high" as const } : {})}
        className="w-full rounded-xl border border-ink-200"
      />
      {image.caption && <figcaption className="mt-2 text-sm leading-snug text-ink-500">{image.caption}</figcaption>}
    </figure>
  );
}

/**
 * The pictures of one section. A single landscape picture runs the full column; a single portrait one stays narrow
 * (a 9:16 picture at full width would be taller than the screen); two or more sit side by side.
 */
function Figures({ images }: { images: GuideImage[] }) {
  if (images.length === 1) {
    const [image] = images;
    return image.width >= image.height ? (
      <Figure image={image} sizes="(min-width: 768px) 768px, 100vw" />
    ) : (
      <div className="max-w-xs">
        <Figure image={image} sizes="(min-width: 640px) 320px, 80vw" />
      </div>
    );
  }
  const columns = images.length === 2 ? "grid-cols-2" : images.length === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-4";
  const sizes =
    images.length === 2
      ? "(min-width: 768px) 372px, 50vw"
      : images.length === 3
        ? "(min-width: 768px) 248px, 50vw"
        : "(min-width: 768px) 186px, 50vw";
  return (
    <div className={`grid items-start gap-3 ${columns}`}>
      {images.map((image) => (
        <Figure key={image.src} image={image} sizes={sizes} />
      ))}
    </div>
  );
}

function MakerCta({
  sceneSlug,
  lead,
  position,
  locale,
}: {
  sceneSlug: string;
  lead: string;
  position: "guide_top" | "guide_bottom";
  locale: Locale;
}) {
  const scene = getLocalizedScene(sceneSlug, locale);
  if (!scene) return null;
  return (
    <TrackedLink
      href={scenePath(scene.slug, locale)}
      event="cta_click"
      eventParams={{ location: position, target: scene.slug }}
      className="group mt-8 flex items-center gap-4 rounded-2xl border border-ink-200 bg-brand-50 p-4 transition hover:border-brand-500 sm:gap-6 sm:p-5"
    >
      <Image
        src={`/images/scenes/${scene.slug}.webp`}
        alt={scene.name}
        width={160}
        height={120}
        className="h-20 w-28 shrink-0 rounded-lg object-cover sm:h-24 sm:w-32"
      />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{lead}</p>
        <p className="mt-1 font-semibold text-ink-950 group-hover:text-brand-700">{scene.name}</p>
      </div>
    </TrackedLink>
  );
}

/** The page body shared by size guides and blog posts. */
export function GuideArticle({ guide, crumbs }: { guide: Guide; crumbs: Crumb[] }) {
  const locale: Locale = guide.locale ?? "en";
  const t = makeT(locale);
  const related = getLocalizedRelatedGuides(guide, locale);
  const sceneSlugs = [guide.scene, ...(guide.relatedScenes ?? [])].filter((slug, i, all) => all.indexOf(slug) === i);
  const scenes = sceneSlugs.map((slug) => getLocalizedScene(slug, locale)).filter((scene) => scene !== undefined);
  const hasToc = guide.sections.length >= 4;

  return (
    <article className="mx-auto max-w-3xl px-4 pt-8 sm:px-6">
      <Breadcrumb crumbs={crumbs} locale={locale} />

      <header className="mt-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">
          {guide.kind === "size" ? t("guide.sizeGuide") : (guide.topic ?? t("guide.guide"))}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{guide.h1}</h1>
        <p className="mt-3 text-sm text-ink-500">
          {guide.kind === "blog" ? t("guide.by", { site: SITE_NAME }) : ""}
          {t("guide.updatedOn")} <time dateTime={guide.updated}>{formatDate(guide.updated, locale)}</time>
        </p>
      </header>

      {guide.looks && guide.looks.length > 0 && (
        <section className="mt-5">
          <p className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-base font-bold text-ink-950">{t("guide.looksTitle")}</span>
            <span className="text-xs text-ink-500">{t("guide.freeNote")}</span>
          </p>
          <LookCards sceneSlug={guide.scene} looks={guide.looks} position="guide_looks_top" locale={locale} />
        </section>
      )}

      {guide.hero && (
        <div className="mt-6">
          <Figure image={guide.hero} sizes="(min-width: 768px) 768px, 100vw" eager />
        </div>
      )}

      <div className="mt-6 rounded-2xl border-l-4 border-brand-500 bg-ink-50 p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
          {guide.kind === "size" ? t("guide.shortAnswer") : t("guide.inShort")}
        </p>
        <p className="mt-2 text-base leading-relaxed text-ink-900">
          <RichText text={guide.summary} />
        </p>
      </div>

      <MakerCta sceneSlug={guide.scene} lead={t("guide.makeIt")} position="guide_top" locale={locale} />

      {hasToc && (
        <nav aria-label={t("guide.toc")} className="mt-10 rounded-2xl border border-ink-200 p-5">
          <p className="text-sm font-semibold text-ink-950">{t("guide.toc")}</p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-700">
            {guide.sections.map((section) => (
              <li key={section.heading}>
                <a href={`#${sectionId(section.heading)}`} className="hover:text-brand-700 hover:underline">
                  {section.heading}
                </a>
              </li>
            ))}
            {guide.faq && guide.faq.length > 0 && (
              <li>
                <a href="#faq" className="hover:text-brand-700 hover:underline">
                  {t("page.faq")}
                </a>
              </li>
            )}
          </ol>
        </nav>
      )}

      {guide.sections.map((section, sectionIndex) => (
        <Fragment key={section.heading}>
          <section id={sectionId(section.heading)} className="mt-12 scroll-mt-20">
            <h2 className={H2}>{section.heading}</h2>
            <div className="mt-4 space-y-4 text-base leading-relaxed text-ink-700">
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph}>
                  <RichText text={paragraph} />
                </p>
              ))}

              {section.images && section.images.length > 0 && <Figures images={section.images} />}

              {section.prompts?.map((prompt) => (
                <pre
                  key={prompt}
                  className="select-all whitespace-pre-wrap rounded-xl border border-ink-200 bg-ink-50 p-4 font-sans text-sm leading-relaxed text-ink-800"
                >
                  {prompt}
                </pre>
              ))}

              {section.items &&
                (section.ordered ? (
                  <ol className="list-decimal space-y-2 pl-5">
                    {section.items.map((item) => (
                      <li key={item}>
                        <RichText text={item} />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <ul className="list-disc space-y-2 pl-5">
                    {section.items.map((item) => (
                      <li key={item}>
                        <RichText text={item} />
                      </li>
                    ))}
                  </ul>
                ))}

              {section.table && (
                <div className="overflow-x-auto rounded-xl border border-ink-200">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    {section.table.caption && (
                      <caption className="border-b border-ink-200 bg-white px-4 py-3 text-left text-sm font-medium text-ink-900">
                        {section.table.caption}
                      </caption>
                    )}
                    <thead className="bg-ink-50 text-ink-700">
                      <tr>
                        {section.table.columns.map((column) => (
                          <th key={column} scope="col" className="px-4 py-3 font-semibold">
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-100">
                      {section.table.rows.map((row) => (
                        <tr key={row.join("|")}>
                          {row.map((cell, index) => (
                            <td key={index} className={`px-4 py-3 ${index === 0 ? "font-medium text-ink-900" : "text-ink-700"}`}>
                              <RichText text={cell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {section.looks && section.looks.length > 0 && (
                <LookCards sceneSlug={guide.scene} looks={section.looks} position="guide_looks_section" locale={locale} />
              )}

              {section.after?.map((paragraph) => (
                <p key={paragraph}>
                  <RichText text={paragraph} />
                </p>
              ))}
            </div>
          </section>
          {sectionIndex === Math.min(1, guide.sections.length - 1) && <GuideTools guide={guide} />}
        </Fragment>
      ))}

      {guide.faq && guide.faq.length > 0 && (
        <section id="faq" className="mt-12 scroll-mt-20">
          <h2 className={H2}>{t("page.faq")}</h2>
          <FaqList items={guide.faq} />
        </section>
      )}

      {guide.sources && guide.sources.length > 0 && (
        <section className="mt-12">
          <h2 className={H2}>{t("guide.sources")}</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-700">
            {t("guide.sourcesNote")}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {guide.sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                >
                  {source.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MakerCta sceneSlug={guide.scene} lead={t("guide.ready")} position="guide_bottom" locale={locale} />

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className={H2}>{t("guide.related")}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {related.map((item) => (
              <GuideCard key={`${item.kind}-${item.slug}`} guide={item} />
            ))}
          </div>
        </section>
      )}

      {scenes.length > 1 && (
        <section className="mt-16">
          <h2 className={H2}>{t("guide.makersThatHelp")}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {scenes.slice(0, 4).map((scene) => (
              <SceneCard key={scene.slug} scene={scene} href={scenePath(scene.slug, locale)} />
            ))}
          </div>
        </section>
      )}

      <p className="mt-12 text-sm text-ink-500">
        <Link href={GUIDE_BASE[guide.kind]} className="font-medium text-brand-700 hover:underline">
          ← {guide.kind === "size" ? t("guide.allSize") : t("guide.allPosts")}
        </Link>
      </p>
    </article>
  );
}
