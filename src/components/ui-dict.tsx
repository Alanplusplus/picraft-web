"use client";

import type { ReactNode } from "react";

import de from "@/data/i18n/de/tm/ui.json";
import es from "@/data/i18n/es/tm/ui.json";
import fr from "@/data/i18n/fr/tm/ui.json";
import ja from "@/data/i18n/ja/tm/ui.json";
import type { Locale } from "@/lib/i18n";

import { DictProvider } from "./locale-provider";

/**
 * The interface texts of each translated language, handed to the client components of its pages (`useTr`). It is imported only
 * by the layout of the translated pages, so the English pages never load these files. A new language adds its file here.
 */
const DICTIONARIES: Partial<Record<Locale, Record<string, string>>> = { es, de, fr, ja };

export function UiDictProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <DictProvider dict={DICTIONARIES[locale] ?? {}}>{children}</DictProvider>;
}
