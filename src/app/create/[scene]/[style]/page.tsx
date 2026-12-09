import type { Metadata } from "next";

import { StyleView, styleMetadata } from "@/components/views/style";
import { getStylePages, logStyleIndexability } from "@/lib/styles";

export const dynamicParams = false;

export function generateStaticParams() {
  logStyleIndexability();
  return getStylePages().map(({ file, style }) => ({ scene: file.scene, style: style.slug }));
}

export async function generateMetadata({ params }: PageProps<"/create/[scene]/[style]">): Promise<Metadata> {
  const { scene, style } = await params;
  return styleMetadata("en", scene, style);
}

export default async function StylePage({ params }: PageProps<"/create/[scene]/[style]">) {
  const { scene, style } = await params;
  return <StyleView locale="en" scene={scene} style={style} />;
}
