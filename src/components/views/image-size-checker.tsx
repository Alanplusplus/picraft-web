import type { Metadata } from "next";
import Link from "@/components/link";
import { notFound } from "next/navigation";

import { Breadcrumb } from "@/components/breadcrumb";
import { FaqList } from "@/components/faq-list";
import { ImageSizeChecker } from "@/components/image-size-checker";
import { JsonLd } from "@/components/json-ld";
import { RichText } from "@/components/rich-text";
import { SceneCard } from "@/components/scene-card";
import { sectionId } from "@/lib/guides";
import { localizePath, type Locale } from "@/lib/i18n";
import { getLocalizedGuide, getLocalizedScene, getLocalizedTool } from "@/lib/localized";
import { breadcrumbLd, faqLd, webApplicationLd, type Crumb } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/site";
import { presetRules, presetTargetLabel } from "@/lib/size-presets";
import { toolPath } from "@/lib/tools";
import { getTr } from "@/lib/tm";

const SLUG = "image-size-checker";
const H2 = "text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl";

function checkerSources(tool: NonNullable<ReturnType<typeof getLocalizedTool>> & { kind: "checker" }, locale: Locale) {
  const seen = new Set<string>();
  const groups: { guideSlug: string; guideTitle: string; sources: { label: string; url: string }[] }[] = [];
  for (const preset of tool.presets) {
    if (seen.has(preset.guide)) continue;
    seen.add(preset.guide);
    const guide = getLocalizedGuide("size", preset.guide, locale);
    if (guide?.sources?.length) groups.push({ guideSlug: guide.slug, guideTitle: guide.h1, sources: guide.sources });
  }
  return groups;
}

export function imageSizeCheckerMetadata(locale: Locale): Metadata {
  const tool = getLocalizedTool(SLUG, locale);
  if (!tool || tool.kind !== "checker") return {};
  return pageMetadata({
    absoluteTitle: tool.title,
    description: tool.description,
    path: toolPath(tool),
    locale,
  });
}

export function ImageSizeCheckerView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const tool = getLocalizedTool(SLUG, locale);
  if (!tool || tool.kind !== "checker") notFound();

  const path = toolPath(tool);
  const crumbs: Crumb[] = [
    { name: tr("Home"), path: localizePath("/", locale) },
    { name: tr("Free tools"), path: localizePath("/tools", locale) },
    { name: tool.h1, path: localizePath(path, locale) },
  ];

  const guideNames: Record<string, string> = {};
  const makerNames: Record<string, string> = {};
  for (const preset of tool.presets) {
    const guide = getLocalizedGuide("size", preset.guide, locale);
    if (guide) guideNames[preset.guide] = tr("Read the {title}", { title: guide.h1 });
    const maker = getLocalizedScene(preset.maker, locale);
    if (maker) makerNames[preset.maker] = tr("Make it with the {name}", { name: maker.name });
  }
  const featured = tool.featuredMakers.map((slug) => getLocalizedScene(slug, locale)).filter((scene) => scene !== undefined);
  const sources = checkerSources(tool, locale);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          webApplicationLd({
            name: `PiCraft ${tool.h1}`,
            description: tool.description,
            path: localizePath(path, locale),
            published: tool.published,
            updated: tool.updated,
          }),
          faqLd(tool.faq),
        ]}
      />
      <article className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
        <Breadcrumb crumbs={crumbs} locale={locale} />

        <header className="mt-5 max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">{tr("Free tool")}</p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{tool.h1}</h1>
          <p className="mt-2 text-base leading-relaxed text-ink-700">
            <RichText text={tool.summary} />
          </p>
        </header>

        <ImageSizeChecker presets={tool.presets} guideNames={guideNames} makerNames={makerNames} samples={tool.samples} />

        <div className="mx-auto mt-12 max-w-3xl">
          <nav aria-label={tr("On this page")} className="rounded-2xl border border-ink-200 p-5">
            <p className="text-sm font-semibold text-ink-950">{tr("On this page")}</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-700">
              {tool.sections.map((section) => (
                <li key={section.heading}>
                  <a href={`#${sectionId(section.heading)}`} className="hover:text-brand-700 hover:underline">
                    {section.heading}
                  </a>
                </li>
              ))}
              <li>
                <a href="#presets" className="hover:text-brand-700 hover:underline">
                  {tr("Presets and rules")}
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-brand-700 hover:underline">
                  {tr("Frequently asked questions")}
                </a>
              </li>
            </ol>
          </nav>

          {tool.sections.map((section) => (
            <section key={section.heading} id={sectionId(section.heading)} className="mt-12 scroll-mt-20">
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

          <section id="presets" className="mt-12 scroll-mt-20">
            <h2 className={H2}>{tr("Presets and rules")}</h2>
            <p className="mt-4 text-base leading-relaxed text-ink-700">
              {tr("Each row links to the size guide that explains the numbers and cites the official page.")}
            </p>
            <div className="mt-4 overflow-x-auto rounded-xl border border-ink-200">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-ink-50 text-ink-700">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tr("Preset")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tr("Target")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tr("Other rules")}
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {tr("Guide")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {tool.presets.map((preset) => (
                    <tr key={preset.id} className="align-top">
                      <td className="px-4 py-3 font-medium text-ink-900">{preset.label}</td>
                      <td className="px-4 py-3 text-ink-700">{presetTargetLabel(preset, tr)}</td>
                      <td className="px-4 py-3 text-ink-700">{presetRules(preset, tr).join(" · ") || tr("None")}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/sizes/${preset.guide}`}
                          className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                        >
                          {getLocalizedGuide("size", preset.guide, locale)?.h1 ?? preset.guide}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="faq" className="mt-12 scroll-mt-20">
            <h2 className={H2}>{tr("Frequently asked questions")}</h2>
            <FaqList items={tool.faq} />
          </section>

          {sources.length > 0 && (
            <section className="mt-12">
              <h2 className={H2}>{tr("Sources")}</h2>
              <p className="mt-3 text-sm leading-relaxed text-ink-700">
                {tr(
                  "The numbers come from the official pages cited in the size guides. Platforms change their requirements, so check the official page before you submit a file.",
                )}
              </p>
              <div className="mt-4 space-y-4 text-sm">
                {sources.map((group) => (
                  <div key={group.guideSlug}>
                    <p className="font-semibold text-ink-900">
                      <Link href={`/sizes/${group.guideSlug}`} className="hover:text-brand-700 hover:underline">
                        {group.guideTitle}
                      </Link>
                    </p>
                    <ul className="mt-1 space-y-1">
                      {group.sources.map((source) => (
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
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {featured.length > 0 && (
          <section className="mt-16">
            <h2 className={H2}>{tr("Make a file at the right size")}</h2>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-700">
              {tr("These PiCraft makers export files at the sizes above, so a design starts at the right pixels.")}
            </p>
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