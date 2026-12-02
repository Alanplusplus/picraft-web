"use client";

import Image, { type ImageLoaderProps, type ImageProps } from "next/image";

import { cdn, isCdnImage, isOssResizable, ossResize } from "@/lib/cdn";

/**
 * The `<Image>` every page uses for the example pictures. On top of `next/image` it does one thing: a picture that
 * lives on the CDN (`/examples/…`, see lib/cdn.ts) is requested by the browser straight from the CDN, never through
 * Vercel's /_next/image, so it costs no image transformation, function call or Vercel bandwidth.
 *
 * The width steps still come from next/image (`sizes` and `images.deviceSizes` in next.config.ts); each step is turned
 * into an OSS resize parameter instead of an optimizer URL, so a phone gets a small copy of the original webp.
 *
 * It is a client component because the loader is a function, which a server component cannot hand to `next/image`;
 * the pages still render the complete `<img srcset>` on the server.
 *
 * Anything else (a signed result link, a local logo) passes through unchanged, and a `loader` or `unoptimized` set by
 * the caller always wins.
 */
const ossLoader = ({ src, width }: ImageLoaderProps) => ossResize(src, width);

export function SiteImage(props: ImageProps) {
  const { src: given, alt, loader, unoptimized, ...rest } = props;
  const src = typeof given === "string" ? cdn(given) : given;

  if (typeof src === "string" && !loader && unoptimized === undefined && isCdnImage(src)) {
    return isOssResizable(src) ? (
      <Image src={src} alt={alt} loader={ossLoader} {...rest} />
    ) : (
      <Image src={src} alt={alt} unoptimized {...rest} />
    );
  }
  return <Image src={src} alt={alt} loader={loader} unoptimized={unoptimized} {...rest} />;
}
