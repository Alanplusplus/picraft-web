import type { Metadata } from "next";

import { SizeGuideView, sizeGuideMetadata, sizeGuideStaticParams } from "@/components/views/size-guide";

export const dynamicParams = false;

export function generateStaticParams() {
  return sizeGuideStaticParams();
}

export async function generateMetadata({ params }: PageProps<"/sizes/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return sizeGuideMetadata("en", slug);
}

export default async function SizeGuidePage({ params }: PageProps<"/sizes/[slug]">) {
  const { slug } = await params;
  return <SizeGuideView locale="en" slug={slug} />;
}