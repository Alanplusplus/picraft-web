import type { MetadataRoute } from "next";

import hub from "@/data/hubs/ai-photoshoot.json";
import { getCategoryPage } from "@/lib/categories";
import { cdn } from "@/lib/cdn";
import { getGuides, guideImages, guidePath, isGuideIndexable } from "@/lib/guides";
import { LOCALES, DEFAULT_LOCALE, localizePath } from "@/lib/i18n";
import { hreflangFor, isPageIndexable } from "@/lib/localized";
import { getContent, getExamples, getScenes, isIndexable } from "@/lib/scenes";
import { absoluteUrl, CATEGORIES, categoryPath, LEGAL_UPDATED_ISO } from "@/lib/site";
import { getStylePages, isStyleIndexable, styleExamples, stylePath } from "@/lib/styles";
import { getTools, isToolIndexable, toolPath } from "@/lib/tools";

type Entry = MetadataRoute.Sitemap[number];

const newest = (dates: (string | undefined)[]) => dates.filter((date) => date !== undefined).sort().at(-1);

/**
 * Every page that is indexable in English is also listed in each other language it is indexable in (all pages are mirrored;
 * a page whose words are not all translated yet is left out), and each version lists its `hreflang` alternates.
 */
function withTranslations(entries: Entry[]): Entry[] {
  const out: Entry[] = [];
  for (const entry of entries) {
    const path = new URL(entry.url).pathname;
    const languages = hreflangFor(path);
    const alternates = languages
      ? { alternates: { languages: Object.fromEntries(Object.entries(languages).map(([language, page]) => [language, absoluteUrl(page)])) } }
      : {};
    out.push({ ...entry, ...alternates });
    for (const locale of LOCALES) {
      if (locale === DEFAULT_LOCALE || !isPageIndexable(path, locale)) continue;
      out.push({ ...entry, url: absoluteUrl(localizePath(path, locale)), ...alternates });
    }
  }
  return out;
}

/**
 * `lastModified` is only set where the site knows a real date: the "Last updated" date of a maker's
 * guide, a guide's own update date, or the date of the legal text. Search engines ignore lastmod
 * values that are always "now". Pages that are held back from the index (noindex) are left out.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const scenes = getScenes().filter(isIndexable);
  const sizeGuides = getGuides("size").filter(isGuideIndexable);
  const posts = getGuides("blog").filter(isGuideIndexable);
  const stylePages = getStylePages().filter(({ file, style }) => isStyleIndexable(file, style));
  const tools = getTools().filter(isToolIndexable);

  const latestScene = newest(scenes.map((scene) => getContent(scene.slug)?.updated));
  const latestGuide = newest([...sizeGuides, ...posts].map((guide) => guide.updated));
  const latest = newest([latestScene, latestGuide]);

  // The pictures are served from the image CDN (static.picraft.ai), so the image entries carry those addresses.
  const exampleImages = (slug: string) => getExamples(slug).map((example) => cdn(example.url));

  const entries: Entry[] = [
    { url: absoluteUrl("/"), lastModified: latest, changeFrequency: "weekly", priority: 1 },
    { url: absoluteUrl("/create"), lastModified: latestScene, changeFrequency: "weekly", priority: 0.8 },
    ...CATEGORIES.map((category) => ({
      url: absoluteUrl(categoryPath(category.id)),
      lastModified: getCategoryPage(category.id).updated,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...scenes.map((scene) => ({
      url: absoluteUrl(`/create/${scene.slug}`),
      lastModified: getContent(scene.slug)?.updated,
      changeFrequency: "weekly" as const,
      priority: 0.9,
      images: exampleImages(scene.slug),
    })),
    ...stylePages.map(({ file, style }) => ({
      url: absoluteUrl(stylePath(file.scene, style)),
      lastModified: file.updated,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      images: styleExamples(file.scene, style).map((example) => cdn(example.url)),
    })),
    { url: absoluteUrl("/ai-photoshoot"), lastModified: hub.updated, changeFrequency: "weekly", priority: 0.8 },
    {
      url: absoluteUrl("/gallery"),
      lastModified: latestScene,
      changeFrequency: "weekly",
      priority: 0.6,
      images: scenes.flatMap((scene) => exampleImages(scene.slug).slice(0, 10)),
    },
    { url: absoluteUrl("/sizes"), lastModified: latestGuide, changeFrequency: "weekly", priority: 0.7 },
    ...sizeGuides.map((guide) => ({
      url: absoluteUrl(guidePath(guide)),
      lastModified: guide.updated,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: absoluteUrl("/blog"), lastModified: newest(posts.map((post) => post.updated)), changeFrequency: "weekly", priority: 0.6 },
    ...posts.map((post) => ({
      url: absoluteUrl(guidePath(post)),
      lastModified: post.updated,
      changeFrequency: "monthly" as const,
      priority: 0.6,
      images: guideImages(post).map((image) => cdn(image.src)),
    })),
    { url: absoluteUrl("/tools"), lastModified: newest(tools.map((tool) => tool.updated)), changeFrequency: "monthly", priority: 0.6 },
    ...tools.map((tool) => ({
      url: absoluteUrl(toolPath(tool)),
      lastModified: tool.updated,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    { url: absoluteUrl("/pricing"), changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl("/about"), changeFrequency: "yearly", priority: 0.4 },
    { url: absoluteUrl("/press"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/contact"), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl("/privacy"), lastModified: LEGAL_UPDATED_ISO, changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/terms"), lastModified: LEGAL_UPDATED_ISO, changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/aup"), lastModified: LEGAL_UPDATED_ISO, changeFrequency: "yearly", priority: 0.2 },
    { url: absoluteUrl("/report"), changeFrequency: "yearly", priority: 0.2 },
  ];

  return withTranslations(entries);
}
