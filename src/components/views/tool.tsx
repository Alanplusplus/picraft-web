import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";

import { Breadcrumb } from "@/components/breadcrumb";
import { BrowserTool } from "@/components/browser-tool";
import { FaqList } from "@/components/faq-list";
import { JsonLd } from "@/components/json-ld";
import { PictureTool } from "@/components/picture-tool";
import { RichText } from "@/components/rich-text";
import { SceneCard } from "@/components/scene-card";
import { SummarizeTool } from "@/components/summarize-tool";
import { sectionId } from "@/lib/guides";
import { localizePath, msg, type Locale } from "@/lib/i18n";
import { getLocalizedScene, getLocalizedToolPage, isLocalizedToolIndexable } from "@/lib/localized";
import { breadcrumbLd, faqLd, webApplicationLd, type Crumb } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/site";
import { pictureClientSamples, toolPath } from "@/lib/tools";
import { getTr } from "@/lib/tm";

import { TrackedLink } from "@/components/tracked-link";

const H2 = "text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl";

const FAQ_HEADING = msg("Frequently asked questions");
const MORE_TOOLS = msg("More free tools");
const NEXT_STEP = msg("Next step");
const FEATURED_HEADING = msg("Start from a finished design");
const FEATURED_INTRO = msg(
  "These PiCraft makers create the picture for you, and every result can be cut out or enhanced with the same tools.",
);

export function toolMetadata(locale: Locale, slug: string): Metadata {
  const tool = getLocalizedToolPage(slug, locale);
  if (!tool) return {};
  return pageMetadata({
    absoluteTitle: tool.title,
    description: tool.description,
    path: toolPath(tool),
    locale,
    noindex: !isLocalizedToolIndexable(slug, locale),
  });
}

export function ToolView({ locale, slug }: { locale: Locale; slug: string }) {
  const tool = getLocalizedToolPage(slug, locale);
  if (!tool) notFound();

  const tr = getTr(locale);
  const path = localizePath(toolPath(tool), locale);
  const crumbs: Crumb[] = [
    { name: tr("Home"), path: localizePath("/", locale) },
    { name: tr("Free tools"), path: localizePath("/tools", locale) },
    { name: tool.h1, path },
  ];
  const featured = tool.featuredMakers
    .map((sceneSlug) => getLocalizedScene(sceneSlug, locale))
    .filter((scene) => scene !== undefined);
  const nextMaker = tool.nextStep ? getLocalizedScene(tool.nextStep.maker, locale) : undefined;
  const related = tool.related.flatMap((relatedSlug) => {
    const other = getLocalizedToolPage(relatedSlug, locale);
    return other && isLocalizedToolIndexable(relatedSlug, locale) ? [other] : [];
  });

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          webApplicationLd({
            name: `PiCraft ${tool.h1}`,
            description: tool.description,
            path,
            published: tool.published,
            updated: tool.updated,
          }),
          faqLd(tool.faq),
        ]}
      />
      <article className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
        <Breadcrumb crumbs={crumbs} locale={locale} />

        {/* One short line, then the tool with its examples; the longer explanation follows below it. */}
        <header className="mt-5 max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">{tr("Free tool")}</p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{tool.h1}</h1>
          <p className="mt-2 text-base leading-relaxed text-ink-700">
            <RichText text={tool.summary} />
          </p>
        </header>

        {tool.kind === "picture" ? (
          tool.ops.includes("summarize") ? (
            <SummarizeTool slug={tool.slug} prompt={tool.prompt} samples={tool.readings} />
          ) : (
            <PictureTool slug={tool.slug} ops={tool.ops} prompt={tool.prompt} samples={pictureClientSamples(tool)} />
          )
        ) : (
          <BrowserTool slug={tool.slug} engine={tool.engine} prompt={tool.prompt} config={tool.config} samples={tool.samples} />
        )}

        {nextMaker && tool.nextStep && (
          <aside
            aria-label={tr(NEXT_STEP)}
            className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-ink-200 bg-ink-50 px-5 py-4"
          >
            <p className="min-w-0 max-w-3xl text-sm leading-relaxed text-ink-700">
              <span className="font-semibold text-ink-950">{tr(NEXT_STEP)}</span>
              {": "}
              {tool.nextStep.text}
            </p>
            <TrackedLink
              href={`/create/${nextMaker.slug}`}
              event="cta_click"
              eventParams={{ location: "tool_next_step", target: nextMaker.slug, tool: tool.slug }}
              className="btn-secondary !px-4 !py-2 whitespace-nowrap"
            >
              {nextMaker.name} →
            </TrackedLink>
          </aside>
        )}

        <div className="mx-auto mt-12 max-w-3xl">
          {tool.sections.map((section) => (
            <section key={section.heading} id={sectionId(section.heading)} className="mt-12 scroll-mt-20 first:mt-0">
              <h2 className={H2}>{section.heading}</h2>
              <div className="mt-4 space-y-4 text-base leading-relaxed text-ink-700">
                {section.paragraphs?.map((paragraph) => (
                  <p key={paragraph}>
                    <RichText text={paragraph} />
                  </p>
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
                {section.after?.map((paragraph) => (
                  <p key={paragraph}>
                    <RichText text={paragraph} />
                  </p>
                ))}
              </div>
            </section>
          ))}

          <section id="faq" className="mt-12 scroll-mt-20">
            <h2 className={H2}>{tr(FAQ_HEADING)}</h2>
            <FaqList items={tool.faq} />
          </section>
        </div>

        {related.length > 0 && (
          <section className="mt-16">
            <h2 className={H2}>{tr(MORE_TOOLS)}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {related.map((other) => (
                <Link key={other.slug} href={toolPath(other)} className="group card-link flex h-full flex-col p-5">
                  <span className="w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">{tr("Free tool")}</span>
                  <h3 className="mt-3 font-semibold text-ink-950 group-hover:text-brand-700">{other.h1}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-500">{other.description}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {featured.length > 0 && (
          <section className="mt-16">
            <h2 className={H2}>{tr(FEATURED_HEADING)}</h2>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-700">{tr(FEATURED_INTRO)}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((scene) => (
                <SceneCard key={scene.slug} scene={scene} />
              ))}
            </div>
          </section>
        )}

        <p className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm text-ink-500">
          <Link href="/tools" className="font-medium text-brand-700 hover:underline">
            {tr("← All free tools")}
          </Link>
          <span>
            {tr("Updated")}{" "}
            <time dateTime={tool.updated}>{formatDate(tool.updated, locale)}</time>
          </span>
        </p>
      </article>
    </>
  );
}