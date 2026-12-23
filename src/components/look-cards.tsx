import { makeT, type Locale } from "@/lib/i18n";
import { getLocalizedScene, getLocalizedStyleFile, localizedStylePath } from "@/lib/localized";
import { lookField } from "@/lib/samples";
import { getExamplesForStyle } from "@/lib/scenes";
import { getStyle } from "@/lib/styles";

import { SiteImage } from "./site-image";
import { TrackedLink } from "./tracked-link";

/**
 * The looks a post talks about, each with a finished example and a button to the page where the visitor makes their
 * own. `looks` are the addresses of the look pages of the post's maker (`christmas-card`). A phone shows two and a half
 * cards, so it is clear there are more.
 */
export function LookCards({ sceneSlug, looks, position, locale }: { sceneSlug: string; looks: string[]; position: string; locale: Locale }) {
  const t = makeT(locale);
  const scene = getLocalizedScene(sceneSlug, locale);
  if (!scene) return null;
  const options = lookField(scene)?.options ?? [];
  const cards = looks.flatMap((slug) => {
    const found = getStyle(sceneSlug, slug);
    if (!found) return [];
    const { value } = found.style;
    const image = getExamplesForStyle(sceneSlug, value)[0];
    const label = options.find((option) => option.value === value)?.label;
    const style = getLocalizedStyleFile(sceneSlug, locale)?.styles.find((entry) => entry.value === value);
    return image && label && style ? [{ slug, image, label, href: localizedStylePath(sceneSlug, style, locale) }] : [];
  });
  if (cards.length === 0) return null;

  return (
    <ul className="flex snap-x gap-2 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible sm:pb-0">
      {cards.map((card) => (
        <li key={card.slug} className="w-[calc((100%-16px)/2.5)] shrink-0 snap-start sm:w-auto">
          <TrackedLink
            href={card.href}
            event="cta_click"
            eventParams={{ location: position, target: `${sceneSlug}/${card.slug}` }}
            className="group flex h-full flex-col rounded-xl border border-ink-200 bg-white p-1.5 transition hover:border-brand-500"
          >
            <SiteImage
              src={card.image.url}
              alt={card.image.alt}
              width={card.image.width}
              height={card.image.height}
              sizes="(min-width: 640px) 180px, 40vw"
              className="aspect-[3/4] w-full rounded-lg object-cover"
            />
            <span className="mt-1.5 line-clamp-2 text-xs font-semibold leading-snug text-ink-950">{card.label}</span>
            <span className="mt-auto block pt-1.5">
              <span className="block rounded-lg bg-brand-600 px-1 py-1.5 text-center text-xs font-semibold leading-tight text-white group-hover:bg-brand-700">
                {t("guide.tryPhoto")}
              </span>
            </span>
          </TrackedLink>
        </li>
      ))}
    </ul>
  );
}
