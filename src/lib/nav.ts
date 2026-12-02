import "server-only";

import { getScenesByCategory } from "./scenes";
import { CATEGORIES, categoryPath } from "./site";

/** A category of makers in the header's Makers menu: the category page, and the makers under it. */
export interface MakerMenuGroup {
  id: string;
  name: string;
  href: string;
  makers: { name: string; href: string }[];
}

/**
 * What the header's Makers menu lists. It is built from the same data as the footer, so a new maker (or a new kind of
 * tool added later as a maker) shows up in the menu without touching the header; a category with no maker is left out.
 */
export function getMakerMenu(): MakerMenuGroup[] {
  return CATEGORIES.map((category) => ({
    id: category.id,
    name: category.name,
    href: categoryPath(category.id),
    makers: getScenesByCategory(category.id).map((scene) => ({ name: scene.name, href: `/create/${scene.slug}` })),
  })).filter((group) => group.makers.length > 0);
}
