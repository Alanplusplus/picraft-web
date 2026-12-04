import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumb } from "@/components/breadcrumb";
import { BrowserTool } from "@/components/browser-tool";
import { FaqList } from "@/components/faq-list";
import { JsonLd } from "@/components/json-ld";
import { PictureTool } from "@/components/picture-tool";
import { RichText } from "@/components/rich-text";
import { SceneCard } from "@/components/scene-card";
import { sectionId } from "@/lib/guides";
import { validateInternalLinks } from "@/lib/links";
import { getScene } from "@/lib/scenes";
import { breadcrumbLd, faqLd, webApplicationLd, type Crumb } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/site";
import { getToolPage, getToolPages, isToolIndexable, logToolIndexability, pictureClientSamples, toolPath } from "@/lib/tools";

const H2 = "text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl";

export const dynamicParams = false;

/** The tools that take a picture, on our servers or in the browser. The image size checker has a page of its own. */
export function generateStaticParams() {
  logToolIndexability();
  return getToolPages().map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tools/[slug]">): Promise<Metadata> {
  const tool = getToolPage((await params).slug);
  if (!tool) return {};
  return pageMetadata({
    absoluteTitle: tool.title,
    description: tool.description,
    path: toolPath(tool),
    noindex: !isToolIndexable(tool),
  });
}

export default async function ToolPage({ params }: PageProps<"/tools/[slug]">) {
  const tool = getToolPage((await params).slug);
  if (!tool) notFound();
  validateInternalLinks();

  const path = toolPath(tool);
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Free tools", path: "/tools" },
    { name: tool.h1, path },
  ];
  const featured = tool.featuredMakers.map((slug) => getScene(slug)).filter((scene) => scene !== undefined);
  const related = tool.related.flatMap((slug) => {
    const other = getToolPage(slug);
    return other && isToolIndexable(other) ? [other] : [];
  });

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          webApplicationLd({ name: `PiCraft ${tool.h1}`, description: tool.description, path, published: tool.published, updated: tool.updated }),
          faqLd(tool.faq),
        ]}
      />
      <article className="mx-auto max-w-5xl px-4 pt-8 sm:px-6">
        <Breadcrumb crumbs={crumbs} />

        {/* One short line, then the tool with its examples; the longer explanation follows below it. */}
        <header className="mt-5 max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-700">Free tool</p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{tool.h1}</h1>
          <p className="mt-2 text-base leading-relaxed text-ink-700">
            <RichText text={tool.summary} />
          </p>
        </header>

        {tool.kind === "picture" ? (
          <PictureTool slug={tool.slug} ops={tool.ops} prompt={tool.prompt} samples={pictureClientSamples(tool)} />
        ) : (
          <BrowserTool slug={tool.slug} engine={tool.engine} prompt={tool.prompt} samples={tool.samples} />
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
            <h2 className={H2}>Frequently asked questions</h2>
            <FaqList items={tool.faq} />
          </section>
        </div>

        {related.length > 0 && (
          <section className="mt-16">
            <h2 className={H2}>More free tools</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {related.map((other) => (
                <Link key={other.slug} href={toolPath(other)} className="group card-link flex h-full flex-col p-5">
                  <span className="w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">Free tool</span>
                  <h3 className="mt-3 font-semibold text-ink-950 group-hover:text-brand-700">{other.h1}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-500">{other.description}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {featured.length > 0 && (
          <section className="mt-16">
            <h2 className={H2}>Start from a finished design</h2>
            <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink-700">
              These PiCraft makers create the picture for you, and every result can be cut out, enlarged or enhanced with the
              same tools.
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
            ← All free tools
          </Link>
          <span>
            Updated <time dateTime={tool.updated}>{formatDate(tool.updated)}</time>
          </span>
        </p>
      </article>
    </>
  );
}
