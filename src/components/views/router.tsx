import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AboutView, aboutMetadata } from "@/components/views/about";
import { AiPhotoshootView, aiPhotoshootMetadata } from "@/components/views/ai-photoshoot";
import { BlogIndexView, blogIndexMetadata } from "@/components/views/blog-index";
import { BlogPostView, blogPostMetadata } from "@/components/views/blog-post";
import { CategoryView, categoryMetadata } from "@/components/views/category";
import { ContactView, contactMetadata } from "@/components/views/contact";
import { CreateView, createMetadata } from "@/components/views/create";
import { GalleryView, galleryMetadata } from "@/components/views/gallery";
import { HistoryView, historyMetadata } from "@/components/views/history";
import { HomeView, homeMetadata } from "@/components/views/home";
import { ImageSizeCheckerView, imageSizeCheckerMetadata } from "@/components/views/image-size-checker";
import { LegalView, legalMetadata, type LegalPage } from "@/components/views/legal";
import { PressView, pressMetadata } from "@/components/views/press";
import { PricingView, pricingMetadata } from "@/components/views/pricing";
import { SceneView, sceneMetadata } from "@/components/views/scene";
import { SizeGuideView, sizeGuideMetadata } from "@/components/views/size-guide";
import { SizesIndexView, sizesIndexMetadata } from "@/components/views/sizes-index";
import { StyleView, styleMetadata } from "@/components/views/style";
import { ToolView, toolMetadata } from "@/components/views/tool";
import { ToolsIndexView, toolsIndexMetadata } from "@/components/views/tools-index";
import { getGuide, getGuides } from "@/lib/guides";
import { localizePath, type Locale } from "@/lib/i18n";
import { getScene, getScenes } from "@/lib/scenes";
import { CATEGORIES } from "@/lib/site";
import { getStyle, getStylePages } from "@/lib/styles";
import { getToolPage, getToolPages } from "@/lib/tools";

/**
 * The pages of every language but English. They are the English pages: one route under `app/[locale]` serves them all, and this
 * file maps an English address to the view and the metadata of the page, in the language asked for. The English routes
 * (`app/create/[scene]/page.tsx`, ...) call the same views with `"en"`.
 */
export interface ResolvedPage {
  metadata: () => Metadata | Promise<Metadata>;
  render: () => ReactNode | Promise<ReactNode>;
}

const LEGAL: LegalPage[] = ["privacy", "terms", "aup"];

/** The page at an English address (`/create/book-cover-maker`), in a language; undefined when there is no such page. */
export function resolvePage(englishPath: string, locale: Locale): ResolvedPage | undefined {
  const [first, second, third, ...rest] = englishPath.split("/").filter(Boolean);
  if (rest.length > 0) return undefined;

  if (!first) return { metadata: () => homeMetadata(locale), render: () => <HomeView locale={locale} /> };

  const simple: Record<string, ResolvedPage> = {
    gallery: { metadata: () => galleryMetadata(locale), render: () => <GalleryView locale={locale} /> },
    pricing: { metadata: () => pricingMetadata(locale), render: () => <PricingView locale={locale} /> },
    about: { metadata: () => aboutMetadata(locale), render: () => <AboutView locale={locale} /> },
    press: { metadata: () => pressMetadata(locale), render: () => <PressView locale={locale} /> },
    contact: { metadata: () => contactMetadata(locale), render: () => <ContactView locale={locale} /> },
    history: { metadata: () => historyMetadata(locale), render: () => <HistoryView locale={locale} /> },
    "ai-photoshoot": { metadata: () => aiPhotoshootMetadata(locale), render: () => <AiPhotoshootView locale={locale} /> },
  };

  switch (first) {
    case "create":
      if (!second) return { metadata: () => createMetadata(locale), render: () => <CreateView locale={locale} /> };
      if (!getScene(second)) return undefined;
      if (!third) return { metadata: () => sceneMetadata(locale, second), render: () => <SceneView locale={locale} slug={second} /> };
      if (!getStyle(second, third)) return undefined;
      return { metadata: () => styleMetadata(locale, second, third), render: () => <StyleView locale={locale} scene={second} style={third} /> };
    case "blog":
      if (third) return undefined;
      if (!second) return { metadata: () => blogIndexMetadata(locale), render: () => <BlogIndexView locale={locale} /> };
      if (!getGuide("blog", second)) return undefined;
      return { metadata: () => blogPostMetadata(locale, second), render: () => <BlogPostView locale={locale} slug={second} /> };
    case "sizes":
      if (third) return undefined;
      if (!second) return { metadata: () => sizesIndexMetadata(locale), render: () => <SizesIndexView locale={locale} /> };
      if (!getGuide("size", second)) return undefined;
      return { metadata: () => sizeGuideMetadata(locale, second), render: () => <SizeGuideView locale={locale} slug={second} /> };
    case "tools":
      if (third) return undefined;
      if (!second) return { metadata: () => toolsIndexMetadata(locale), render: () => <ToolsIndexView locale={locale} /> };
      if (second === "image-size-checker") {
        return { metadata: () => imageSizeCheckerMetadata(locale), render: () => <ImageSizeCheckerView locale={locale} /> };
      }
      if (!getToolPage(second)) return undefined;
      return { metadata: () => toolMetadata(locale, second), render: () => <ToolView locale={locale} slug={second} /> };
    case "categories":
      if (!second || third || !CATEGORIES.some((category) => category.slug === second)) return undefined;
      return { metadata: () => categoryMetadata(locale, second), render: () => <CategoryView locale={locale} slug={second} /> };
    default:
      break;
  }
  if (third) return undefined;
  if (LEGAL.includes(first as LegalPage) && !second) {
    const page = first as LegalPage;
    return { metadata: () => legalMetadata(locale, page), render: () => <LegalView locale={locale} page={page} /> };
  }
  return second ? undefined : simple[first];
}

/** Every English address that has a translated twin: all pages of the site except the ones built per request (`/report`). */
export function listPagePaths(): string[] {
  return [
    "/",
    "/create",
    ...getScenes().map((scene) => `/create/${scene.slug}`),
    ...getStylePages().map(({ file, style }) => `/create/${file.scene}/${style.slug}`),
    "/gallery",
    "/ai-photoshoot",
    ...CATEGORIES.map((category) => `/categories/${category.slug}`),
    "/blog",
    ...getGuides("blog").map((guide) => `/blog/${guide.slug}`),
    "/sizes",
    ...getGuides("size").map((guide) => `/sizes/${guide.slug}`),
    "/tools",
    "/tools/image-size-checker",
    ...getToolPages().map((tool) => `/tools/${tool.slug}`),
    "/pricing",
    "/about",
    "/press",
    "/contact",
    "/history",
    ...LEGAL.map((page) => `/${page}`),
  ];
}

/** The `path` params of the translated route for a language: the address in that language, without its prefix. */
export function listLocalizedParams(locale: Locale): { locale: Locale; path: string[] }[] {
  const prefix = localizePath("/", locale);
  return listPagePaths().map((englishPath) => ({
    locale,
    path: localizePath(englishPath, locale).slice(prefix.length).split("/").filter(Boolean),
  }));
}
