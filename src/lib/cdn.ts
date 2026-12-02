/**
 * Image CDN mapping for the example pictures.
 *
 * Data files and pages keep writing the logical path of an example, `/examples/<file>.webp`; whatever renders or lists
 * one maps it with cdn():
 *   /examples/photo-trend-maker_snow_globe_0_1792077818845.webp
 *     -> https://static.picraft.ai/picraft/examples/photo-trend-maker_snow_globe_0_1792077818845.webp
 *
 * The files live in the OSS bucket under `<OSS_PREFIX>/examples/` (public, no signature) and are put there by
 * `backend/scripts/upload_examples.py`; `web/public/examples/` is only the local staging folder. The object path equals
 * the logical path, so there is no mapping table.
 *
 * Pages draw them with components/site-image (the browser asks the CDN directly, not Vercel's /_next/image). The
 * sitemap, structured data and the share-image renderers use the plain address without resize parameters.
 *
 * NEXT_PUBLIC_IMAGE_CDN_BASE changes the host and prefix (default https://static.picraft.ai/picraft). It is read by
 * next.config.ts too, so it must be set in the build environment.
 *
 * Used on the server and in the browser: keep it free of imports.
 */

const DEFAULT_CDN_BASE = "https://static.picraft.ai/picraft";

function resolveBase(): URL {
  const configured = process.env.NEXT_PUBLIC_IMAGE_CDN_BASE?.trim();
  try {
    return new URL(configured || DEFAULT_CDN_BASE);
  } catch {
    // A mistyped variable falls back to the default instead of breaking every page that imports this file.
    return new URL(DEFAULT_CDN_BASE);
  }
}

const BASE_URL = resolveBase();

/** Origin and path prefix of the public part of the bucket, without a trailing slash. */
export const IMAGE_CDN_BASE: string = `${BASE_URL.origin}${BASE_URL.pathname}`.replace(/\/+$/, "");
export const IMAGE_CDN_HOST: string = BASE_URL.hostname;
export const IMAGE_CDN_PATH_PREFIX: string = `${BASE_URL.pathname.replace(/\/+$/, "")}/`;

/**
 * Logical folders that live on the CDN. Only these are public: the rest of the bucket (uploads, generated files)
 * is served with a signature on the same host and must never be rewritten or resized.
 */
const CDN_FOLDERS = ["/examples/"];

/** Where the public example pictures start, for the redirect and the image host pattern in next.config.ts. */
export const EXAMPLES_CDN_BASE = `${IMAGE_CDN_BASE}/examples`;

/** Whether this is the absolute address of a picture in the public example folder. */
export function isCdnImage(src: string): boolean {
  return CDN_FOLDERS.some((folder) => src.startsWith(`${IMAGE_CDN_BASE}${folder}`));
}

/**
 * Formats the OSS image service (x-oss-process) can resize. Everything on the CDN today is webp; an svg or a gif is
 * not resized (OSS does not scale svg and a gif would lose its animation), so it is requested as it is.
 */
const OSS_RESIZABLE = /\.(webp|jpe?g|png)$/i;

export function isOssResizable(src: string): boolean {
  return OSS_RESIZABLE.test(src.split("?")[0] ?? "");
}

/**
 * Adds the OSS resize-by-width parameter: https://…/a.webp -> https://…/a.webp?x-oss-process=image/resize,w_640
 * It only shrinks (a source narrower than the target comes back at its own size), keeps the shape and the format, and
 * every width is its own cached object on the CDN.
 */
export function ossResize(src: string, width: number): string {
  const w = Math.max(1, Math.round(width));
  return `${src}${src.includes("?") ? "&" : "?"}x-oss-process=image/resize,w_${w}`;
}

/** `/examples/x.webp` -> its CDN address. Anything else (an address already, a path that stays on the site) is returned as it is. */
export function cdn(src: string): string {
  if (!CDN_FOLDERS.some((folder) => src.startsWith(folder))) return src;
  return `${IMAGE_CDN_BASE}${src}`;
}
