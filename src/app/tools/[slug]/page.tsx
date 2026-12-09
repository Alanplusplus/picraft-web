import type { Metadata } from "next";

import { ToolView, toolMetadata } from "@/components/views/tool";
import { validateInternalLinks } from "@/lib/links";
import { getToolPages, logToolIndexability } from "@/lib/tools";

export const dynamicParams = false;

/** The tools that take a picture, on our servers or in the browser. The image size checker has a page of its own. */
export function generateStaticParams() {
  logToolIndexability();
  return getToolPages().map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: PageProps<"/tools/[slug]">): Promise<Metadata> {
  return toolMetadata("en", (await params).slug);
}

export default async function ToolPage({ params }: PageProps<"/tools/[slug]">) {
  validateInternalLinks();
  const { slug } = await params;
  return <ToolView locale="en" slug={slug} />;
}