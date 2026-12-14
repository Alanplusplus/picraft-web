import type { Metadata } from "next";
import Link from "@/components/link";

import { Breadcrumb } from "@/components/breadcrumb";
import { JsonLd } from "@/components/json-ld";
import { SceneCard } from "@/components/scene-card";
import { homePath, localizePath, msg, type Locale } from "@/lib/i18n";
import { getLocalizedScene, getLocalizedScenes, scenePath } from "@/lib/localized";
import { isIndexable } from "@/lib/scenes";
import { breadcrumbLd, collectionLd } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getTr } from "@/lib/tm";
import { CATEGORIES, categoryPath } from "@/lib/site";

const TITLE = msg("All PiCraft AI Image Tools – Photos, Invitations & More");
const DESCRIPTION = msg(
  "All PiCraft AI image tools: photo trends, product photos, invitations, menus, thumbnails, book covers and stickers.",
);

export function createMetadata(locale: Locale): Metadata {
  const tr = getTr(locale);
  return pageMetadata({ absoluteTitle: tr(TITLE), description: tr(DESCRIPTION), path: "/create", locale });
}

function crumbs(locale: Locale) {
  const tr = getTr(locale);
  return [
    { name: tr("Home"), path: homePath(locale) },
    { name: tr("All makers"), path: localizePath("/create", locale) },
  ];
}

const GUIDE = [
  { need: msg("Restyle a photo of yourself or a pet"), slug: "photo-trend-maker", name: msg("Photo Trend Maker") },
  { need: msg("Try a new haircut or hair color"), slug: "hairstyle-try-on-maker", name: msg("Hairstyle Try-On Maker") },
  { need: msg("Turn a photo into a drawing"), slug: "photo-to-sketch-maker", name: msg("Photo to Sketch Maker") },
  { need: msg("Turn your goals into a vision board"), slug: "vision-board-maker", name: msg("Vision Board Maker") },
  { need: msg("Turn a sketch into a realistic photo"), slug: "sketch-to-photo-maker", name: msg("Sketch to Photo Maker") },
  { need: msg("Change the color of clothes, walls, a car or eyes"), slug: "change-color-in-image", name: msg("Change Color in Image") },
  { need: msg("Change the words in a picture"), slug: "edit-text-in-image", name: msg("Edit Text in Image") },
  { need: msg("Translate a menu, sign or label in a picture"), slug: "translate-text-in-image", name: msg("Translate Text in Image") },
  { need: msg("Remove text, a caption or a date stamp"), slug: "remove-text-from-image", name: msg("Remove Text from Image") },
  { need: msg("Sell a product online"), slug: "amazon-product-photo", name: msg("Amazon Product Photo Maker") },
  { need: msg("List a property"), slug: "real-estate-listing-photo", name: msg("Real Estate Listing Photo Editor") },
  { need: msg("Invite people to a wedding"), slug: "wedding-invitation-maker", name: msg("Wedding Invitation Maker") },
  { need: msg("Invite people to a party"), slug: "birthday-invitation-maker", name: msg("Birthday Invitation Maker") },
  { need: msg("Promote an event"), slug: "event-flyer-maker", name: msg("Event Flyer Maker") },
  { need: msg("Make a movie, concert or travel poster"), slug: "ai-poster-maker", name: msg("AI Poster Maker") },
  { need: msg("Print a menu"), slug: "restaurant-menu-maker", name: msg("Restaurant Menu Maker") },
  { need: msg("Hand out contact details"), slug: "business-card-maker", name: msg("Business Card Maker") },
  { need: msg("Upload a video thumbnail"), slug: "youtube-thumbnail-maker", name: msg("YouTube Thumbnail Maker") },
  { need: msg("Update a LinkedIn profile"), slug: "linkedin-banner-maker", name: msg("LinkedIn Banner Maker") },
  { need: msg("Publish a book"), slug: "book-cover-maker", name: msg("Book Cover Maker") },
  { need: msg("Make stickers"), slug: "sticker-maker", name: msg("Sticker Maker") },
];

function scenesInCategory(categoryId: (typeof CATEGORIES)[number]["id"], locale: Locale) {
  return getLocalizedScenes(locale).filter((scene) => scene.category === categoryId);
}

export function CreateView({ locale }: { locale: Locale }) {
  const tr = getTr(locale);
  const makers = getLocalizedScenes(locale).filter(isIndexable);
  const pageCrumbs = crumbs(locale);
  const createPath = localizePath("/create", locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
      <JsonLd
        data={[
          breadcrumbLd(pageCrumbs),
          collectionLd({
            name: tr("PiCraft makers"),
            description: tr(DESCRIPTION),
            path: createPath,
            items: makers.map((scene) => ({ name: scene.name, path: scenePath(scene.slug, locale) })),
          }),
        ]}
      />
      <Breadcrumb crumbs={pageCrumbs} locale={locale} />
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink-950 sm:text-4xl">{tr("What do you need to make?")}</h1>
      <p className="mt-3 max-w-3xl text-ink-700">
        {tr("Pick the job you have, and the maker gives you files at the size and format you need, with no prompt to write.")}
      </p>

      <nav aria-label={tr("Categories")} className="mt-6 flex flex-wrap gap-2">
        {CATEGORIES.map((category) => (
          <a
            key={category.id}
            href={`#${category.id}`}
            className="rounded-full border border-ink-300 px-4 py-1.5 text-sm font-medium text-ink-800 hover:border-ink-500"
          >
            {tr(category.name)}
          </a>
        ))}
      </nav>

      <div className="mt-12 space-y-14">
        {CATEGORIES.map((category) => (
          <section key={category.id} id={category.id} className="scroll-mt-20">
            <h2 className="text-xl font-bold text-ink-950">
              <Link href={categoryPath(category.id)} className="hover:text-brand-700">
                {tr(category.name)}
              </Link>
            </h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {scenesInCategory(category.id, locale).map((scene) => (
                <SceneCard key={scene.slug} scene={scene} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-16 max-w-3xl">
        <h2 className="text-xl font-bold text-ink-950">{tr("Not sure where to start?")}</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
          {GUIDE.map((item) => {
            const scene = getLocalizedScene(item.slug, locale);
            const makerName = scene?.name ?? tr(item.name);
            return (
              <li key={item.slug} className="text-ink-700">
                {tr(item.need)}:{" "}
                <Link href={`/create/${item.slug}`} className="font-medium text-brand-700 hover:underline">
                  {makerName}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}