import Link from "next/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { GuideCard } from "@/components/guide-card";
import { JsonLd } from "@/components/json-ld";
import { getGuide, isGuideIndexable } from "@/lib/guides";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTools, isToolIndexable, toolPath, type ToolFile } from "@/lib/tools";

const TITLE = "Free Image Tools: Remove Background, Upscale, Check Size";
const DESCRIPTION =
  "Free PiCraft tools: remove a background, enlarge or enhance a photo, combine images, check sizes. No sign-up.";

const CRUMBS = [
  { name: "Home", path: "/" },
  { name: "Free tools", path: "/tools" },
];

export function generateMetadata() {
  const indexable = getTools().some(isToolIndexable);
  return pageMetadata({ absoluteTitle: TITLE, description: DESCRIPTION, path: "/tools", noindex: !indexable });
}

function ToolCard({ tool, label }: { tool: ToolFile; label: string }) {
  return (
    <Link href={toolPath(tool)} className="group card-link flex h-full flex-col p-5">
      <span className="w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand-700">{label}</span>
      <h3 className="mt-3 font-semibold text-ink-950 group-hover:text-brand-700">{tool.h1}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-500">{tool.description}</p>
    </Link>
  );
}

export default function ToolsPage() {
  const tools = getTools().filter(isToolIndexable);
  const pictureTools = tools.filter((tool) => tool.kind === "picture");
  const browserTools = tools.filter((tool) => tool.kind === "browser");
  const checkers = tools.filter((tool) => tool.kind === "checker");
  const guideSlugs = [
    ...new Set(tools.flatMap((tool) => (tool.kind === "checker" ? tool.presets.map((preset) => preset.guide) : []))),
  ];
  const guides = guideSlugs
    .flatMap((slug) => {
      const guide = getGuide("size", slug);
      return guide && isGuideIndexable(guide) ? [guide] : [];
    })
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(CRUMBS),
          collectionLd({
            name: "PiCraft free tools",
            description: DESCRIPTION,
            path: "/tools",
            items: tools.map((tool) => ({ name: tool.h1, path: toolPath(tool) })),
          }),
        ]}
      />
      <Breadcrumb crumbs={CRUMBS} />
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">Free tools for images and design files</h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-ink-700">
        Cut the background out of a photo, make a small picture bigger, clean up a soft one, combine pictures into one,
        or check that a file meets the size a platform asks for. No
        sign-up and no credits are needed. The tools that edit with AI run on our servers: you upload one picture, we
        delete it as soon as it is processed, and each visitor gets a few uses a day (more with credits or a plan, see{" "}
        <Link href="/pricing" className="font-medium text-brand-700 underline underline-offset-2">
          pricing
        </Link>
        ). The combine and size tools run in your browser: your files are never uploaded and there is
        no limit.
      </p>

      {pictureTools.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold text-ink-950">Edit a picture</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pictureTools.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} label="Free tool · uploads one picture" />
            ))}
          </div>
        </section>
      )}

      {browserTools.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-ink-950">Free in your browser, with no limit</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-500">
            These do their work on your own device, so nothing is uploaded and there is no daily limit.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {browserTools.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} label="Free tool · runs in your browser" />
            ))}
          </div>
        </section>
      )}

      {checkers.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-ink-950">Check a file</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-500">
            Every figure comes from the{" "}
            <Link href="/sizes" className="font-medium text-brand-700 underline underline-offset-2">
              PiCraft size guides
            </Link>
            , which link the official page it was checked against.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {checkers.map((tool) => (
              <ToolCard key={tool.slug} tool={tool} label="Free tool · runs in your browser" />
            ))}
          </div>
        </section>
      )}

      {guides.length > 0 && (
        <section className="mt-16">
          <h2 className="text-xl font-bold text-ink-950">Size guides behind the checker</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guides.map((guide) => (
              <GuideCard key={guide.slug} guide={guide} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
