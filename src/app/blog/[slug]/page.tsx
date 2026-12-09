import type { Metadata } from "next";

import { BlogPostView, blogPostMetadata } from "@/components/views/blog-post";
import { getGuides, logGuideIndexability } from "@/lib/guides";

export const dynamicParams = false;

export function generateStaticParams() {
  logGuideIndexability("blog");
  return getGuides("blog").map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  return blogPostMetadata("en", (await params).slug);
}

export default async function BlogPostPage({ params }: PageProps<"/blog/[slug]">) {
  return <BlogPostView locale="en" slug={(await params).slug} />;
}
