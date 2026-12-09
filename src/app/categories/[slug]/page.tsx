import type { Metadata } from "next";

import { CategoryView, categoryMetadata, categoryStaticParams } from "@/components/views/category";

export const dynamicParams = false;

export function generateStaticParams() {
  return categoryStaticParams();
}

export async function generateMetadata({ params }: PageProps<"/categories/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return categoryMetadata("en", slug);
}

export default async function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  const { slug } = await params;
  return <CategoryView locale="en" slug={slug} />;
}