import { stripInline } from "./inline";
import { absoluteUrl, SITE_NAME } from "./site";

type JsonObject = Record<string, unknown>;

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbLd(crumbs: Crumb[]): JsonObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export function faqLd(items: { q: string; a: string }[]): JsonObject {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: stripInline(item.a) },
    })),
  };
}

export function articleLd(article: {
  headline: string;
  description: string;
  path: string;
  published: string;
  updated: string;
  /** One address or several (the main picture first). A path on the site or a full https address, such as a CDN picture. */
  image?: string | string[];
}): JsonObject {
  const images = [article.image ?? []].flat().map((src) => (/^https?:\/\//.test(src) ? src : absoluteUrl(src)));
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.headline,
    description: article.description,
    mainEntityOfPage: absoluteUrl(article.path),
    datePublished: article.published,
    dateModified: article.updated,
    image: images.length > 0 ? images : undefined,
    author: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: absoluteUrl("/images/logo-128.png") },
    },
  };
}

/** A free tool on a page of its own (in the browser, or on our servers with a daily limit). It deliberately has no `offers`, ratings or reviews: there is nothing to report there. */
export function webApplicationLd(tool: { name: string; description: string; path: string; published?: string; updated?: string }): JsonObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.name,
    description: tool.description,
    url: absoluteUrl(tool.path),
    applicationCategory: "DesignApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    ...(tool.published ? { datePublished: tool.published } : {}),
    ...(tool.updated ? { dateModified: tool.updated } : {}),
    publisher: { "@type": "Organization", name: SITE_NAME, url: absoluteUrl("/") },
  };
}

export function collectionLd(page: {
  name: string;
  description: string;
  path: string;
  items: { name: string; path: string }[];
}): JsonObject {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: page.name,
    description: page.description,
    url: absoluteUrl(page.path),
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: absoluteUrl("/") },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: page.items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: absoluteUrl(item.path),
      })),
    },
  };
}
