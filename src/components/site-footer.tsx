import Image from "next/image";
import Link from "@/components/link";

import { makeT, type Locale, type MessageKey } from "@/lib/i18n";
import { getLocalizedScenes } from "@/lib/localized";
import { CATEGORIES, categoryPath, COPYRIGHT_YEAR, SITE_NAME, SOCIAL_PROFILES } from "@/lib/site";
import { getTr } from "@/lib/tm";

import { LanguageLinks } from "./language-link";

/** The links of the Resources column. */
const RESOURCES: { href: string; label: MessageKey }[] = [
  { href: "/sizes", label: "nav.sizes" },
  { href: "/ai-photoshoot", label: "footer.photoshoot" },
  { href: "/tools", label: "nav.freeTools" },
  { href: "/tools/remove-background", label: "footer.removeBg" },
  { href: "/tools/photo-enhancer", label: "footer.enhancer" },
  { href: "/tools/combine-images", label: "footer.combine" },
  { href: "/tools/image-splitter", label: "footer.splitter" },
  { href: "/tools/summarize-text-from-image", label: "footer.summarizer" },
  { href: "/tools/image-size-checker", label: "footer.sizeChecker" },
  { href: "/blog", label: "nav.blog" },
  { href: "/gallery", label: "footer.gallery" },
  { href: "/create", label: "nav.allMakers" },
];

/** The company links at the bottom. The legal pages are in English only; their labels say so in another language. */
const COMPANY: { href: string; label: MessageKey }[] = [
  { href: "/pricing", label: "nav.pricing" },
  { href: "/about", label: "footer.about" },
  { href: "/press", label: "footer.press" },
  { href: "/contact", label: "footer.contact" },
  { href: "/privacy", label: "footer.privacy" },
  { href: "/terms", label: "footer.terms" },
  { href: "/aup", label: "footer.aup" },
  { href: "/report", label: "footer.report" },
];

function ExternalIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="shrink-0 opacity-70"
    >
      <path d="M4.5 2.5h5v5M9.5 2.5 3 9" />
    </svg>
  );
}

const COLUMN_LINK = "text-sm text-ink-500 transition hover:text-brand-700";

/** The footer in one language. */
export function SiteFooter({ locale }: { locale: Locale }) {
  const t = makeT(locale);
  const tr = getTr(locale);
  const english = locale === "en";
  const scenes = getLocalizedScenes(locale);

  return (
    <footer className="mt-24 border-t border-ink-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 md:grid-cols-3 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-1.5">
            <Image src="/images/logo-64.png" alt="" width={24} height={24} className="h-6 w-6" />
            <Image src="/images/wordmark.png" alt={SITE_NAME} width={100} height={22} className="h-[18px] w-auto" />
          </div>
          <p className="mt-3 text-sm text-ink-500">{t("footer.tagline")}</p>
          {SOCIAL_PROFILES.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label={t("footer.social")}>
              {SOCIAL_PROFILES.map((profile) => (
                <li key={profile.name}>
                  <a
                    href={profile.url}
                    target="_blank"
                    rel="me noopener"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-ink-300 bg-white px-3 py-1.5 text-sm font-medium text-ink-800 shadow-sm transition hover:border-brand-500 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {profile.name}
                    <ExternalIcon />
                    <span className="sr-only">{t("footer.newTab")}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <nav aria-label="Language" className="mt-4 text-sm">
            <LanguageLinks className="font-medium text-ink-700 transition hover:text-brand-700" />
          </nav>
        </div>
        {CATEGORIES.map((category) => (
          <div key={category.id}>
            <p className="text-sm font-semibold text-ink-900">
              <Link href={categoryPath(category.id)} className="hover:text-brand-700">
                {tr(category.name)}
              </Link>
            </p>
            <ul className="mt-3 space-y-2">
              {scenes
                .filter((scene) => scene.category === category.id)
                .map((scene) => (
                  <li key={scene.slug}>
                    <Link href={`/create/${scene.slug}`} className={COLUMN_LINK}>
                      {scene.name}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        ))}
        <div>
          <p className="text-sm font-semibold text-ink-900">{t("footer.resources")}</p>
          <ul className="mt-3 space-y-2">
            {RESOURCES.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={COLUMN_LINK}>
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-200 bg-ink-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-500 sm:px-6">
          <p>© {COPYRIGHT_YEAR} {SITE_NAME}</p>
          <nav aria-label={t("footer.company")} className="flex flex-wrap gap-5">
            {COMPANY.map((item) => (
              <Link key={item.href} href={item.href} className="transition hover:text-brand-700">
                {t(item.label)}
              </Link>
            ))}
          </nav>
        </div>
      </div>
      {!english && <p className="border-t border-ink-100 bg-ink-50 px-4 pb-6 text-center text-xs text-ink-500">{t("footer.enNote")}</p>}
    </footer>
  );
}
