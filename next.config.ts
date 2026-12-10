import type { NextConfig } from "next";

import { EXAMPLES_CDN_BASE, IMAGE_CDN_HOST, IMAGE_CDN_PATH_PREFIX } from "./src/lib/cdn";

const assetHost = process.env.NEXT_PUBLIC_ASSET_HOST ?? "assets.picraft.ai";
const isProduction = process.env.NODE_ENV === "production";

/** Applied to every response. A CSP is not set here because analytics and error-monitoring scripts must be allowed first. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // No includeSubDomains or preload: other subdomains (assets, mail) may not serve HTTPS yet.
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    // Fewer width steps than the defaults: the pictures are at most about 1100 px wide (1670 for the widest banners), and on
    // the image CDN every step is its own cached object (components/site-image turns a step into an OSS resize parameter).
    deviceSizes: [640, 828, 1080, 1200, 1600],
    remotePatterns: [
      { protocol: "https", hostname: assetHost },
      // Fallback only: example pictures are drawn by components/site-image, straight from the CDN. If a page uses plain
      // next/image on one, it still shows (through /_next/image). Only the public example folder is allowed: the rest of
      // the bucket, on the same host, holds visitors' files behind signatures.
      { protocol: "https", hostname: IMAGE_CDN_HOST, pathname: `${IMAGE_CDN_PATH_PREFIX}examples/**` },
    ],
  },
  async redirects() {
    return [
      // The example pictures moved to the image CDN (lib/cdn.ts). Addresses already published (Google Images, Pinterest, the
      // old image sitemap, other sites) go to the same file there; this answer comes from Vercel's edge, no function runs.
      { source: "/examples/:path*", destination: `${EXAMPLES_CDN_BASE}/:path*`, permanent: true },
      // The free-form generators (text to image, image to image) were removed on 2026-12-01: PiCraft sells makers for
      // jobs with a spec. Their old addresses, and everything under them, go to the makers' page.
      { source: "/text-to-image/:path*", destination: "/create", permanent: true },
      { source: "/image-to-image/:path*", destination: "/create", permanent: true },
      { source: "/create/text-to-image", destination: "/create", permanent: true },
      { source: "/create/image-to-image", destination: "/create", permanent: true },
      { source: "/categories/ai-image-generator", destination: "/create", permanent: true },
      // The T-shirt maker, the image upscaler tool and the two T-shirt guides were removed on 2026-12-10 (the 2× / 4× AI
      // enlarging and the 4500×5400 px print file needed too much memory on the server). The pages, and everything under them
      // (styles, share images), go to the closest list: the makers, the free tools, the size guides, the blog. The translated
      // pages are covered too.
      ...["", "/es", "/de", "/fr", "/ja"].flatMap((prefix) => [
        { source: `${prefix}/create/t-shirt-design-maker/:path*`, destination: `${prefix}/create`, permanent: true },
        { source: `${prefix}/tools/image-upscaler/:path*`, destination: `${prefix}/tools`, permanent: true },
        { source: `${prefix}/sizes/t-shirt-design-size/:path*`, destination: `${prefix}/sizes`, permanent: true },
        { source: `${prefix}/blog/t-shirt-design-file-requirements/:path*`, destination: `${prefix}/blog`, permanent: true },
      ]),
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Generated API responses are per visitor and must never be stored by a shared cache.
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "no-store" }] },
      // The translated pages say their language in the header too: the root <html> tag stays "en" because the layout is shared.
      ...["es", "de", "fr", "ja"].flatMap((code) => [
        { source: `/${code}/:path*`, headers: [{ key: "Content-Language", value: code }] },
        { source: `/${code}`, headers: [{ key: "Content-Language", value: code }] },
      ]),
      // Logos and maker covers keep their file names, so they get a shorter cache with background refresh.
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
