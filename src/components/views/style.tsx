import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { StylePageView } from "@/components/style-page-view";
import type { Locale } from "@/lib/i18n";
import { getLocalizedScene, getLocalizedStyleFile } from "@/lib/localized";
import { pageMetadata } from "@/lib/seo";
import { getStyle, stylePath } from "@/lib/styles";

/** The page of one look of a maker, `/create/<maker>/<look>`, in a language. `styleSlug` is the English slug. */
function find(locale: Locale, sceneSlug: string, styleSlug: string) {
  const english = getStyle(sceneSlug, styleSlug);
  const scene = getLocalizedScene(sceneSlug, locale);
  const file = getLocalizedStyleFile(sceneSlug, locale);
  const style = file?.styles.find((entry) => entry.value === english?.style.value);
  return english && scene && file && style ? { english: english.style, scene, file, style } : undefined;
}

export function styleMetadata(locale: Locale, sceneSlug: string, styleSlug: string): Metadata {
  const found = find(locale, sceneSlug, styleSlug);
  if (!found) return {};
  return pageMetadata({
    absoluteTitle: found.style.seo.title,
    description: found.style.seo.description,
    path: stylePath(sceneSlug, found.english),
    locale,
    // The segment has its own `opengraph-image` file: the card shows this look's best example.
    ownShareImage: true,
  });
}

export function StyleView({ locale, scene, style }: { locale: Locale; scene: string; style: string }) {
  const found = find(locale, scene, style);
  if (!found) notFound();
  return <StylePageView scene={found.scene} file={found.file} style={found.style} locale={locale} />;
}
