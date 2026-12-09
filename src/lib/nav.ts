import "server-only";

import { LOCALES, type Locale } from "./i18n";
import { getLocalizedScenes } from "./localized";
import { CATEGORIES, categoryPath } from "./site";
import { getTr } from "./tm";

/** A category of makers in the header's Makers menu: the category page, and the makers under it. */
export interface MakerMenuGroup {
  id: string;
  name: string;
  /** English address; the header's links add the prefix of the language. */
  href: string;
  makers: { name: string; href: string }[];
}

/**
 * What the header's Makers menu lists, in every language. It is built from the same data as the footer, so a new maker (or a
 * new kind of tool added later as a maker) shows up in the menu without touching the header; a category with no maker is left out.
 */
export function getMakerMenus(): Record<Locale, MakerMenuGroup[]> {
  const menus = {} as Record<Locale, MakerMenuGroup[]>;
  for (const locale of LOCALES) {
    const tr = getTr(locale);
    const scenes = getLocalizedScenes(locale);
    menus[locale] = CATEGORIES.map((category) => ({
      id: category.id,
      name: tr(category.name),
      href: categoryPath(category.id),
      makers: scenes.filter((scene) => scene.category === category.id).map((scene) => ({ name: scene.name, href: `/create/${scene.slug}` })),
    })).filter((group) => group.makers.length > 0);
  }
  return menus;
}
