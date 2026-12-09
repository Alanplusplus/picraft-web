"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";

import { localizePath } from "@/lib/i18n";

import { useLocale } from "./locale-provider";

/**
 * `next/link` that stays in the language of the page: an internal link written as `/pricing` goes to `/es/pricing` on a
 * Spanish page. Use it instead of `next/link` everywhere, so no link sends a visitor back to English. Links to files, the API,
 * feeds, other sites and anchors are left alone.
 */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const locale = useLocale();
  return <NextLink href={typeof href === "string" ? localizePath(href, locale) : href} {...props} />;
}
