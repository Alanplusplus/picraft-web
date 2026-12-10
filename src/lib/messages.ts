/**
 * Every fixed piece of interface text, in every language: buttons, labels, headings, notices. The English file (`messages/en.ts`)
 * is the source of truth and holds the keys; every other language has its own file typed as `Record<MessageKey, string>`, so a text
 * added in English fails the type check until each language has it. `{name}` is replaced by a value passed to `t(key, { name })`.
 *
 * Text that belongs to one page (maker names, form labels, FAQ, guides) is not here: it lives in
 * `src/data/i18n/<locale>/`, next to the English files it translates.
 */
import type { Locale } from "./i18n";
import { DE } from "./messages/de";
import { EN, type MessageKey } from "./messages/en";
import { ES } from "./messages/es";
import { FR } from "./messages/fr";
import { JA } from "./messages/ja";

export type { MessageKey };

export const MESSAGES: Record<Locale, Record<MessageKey, string>> = { en: EN, es: ES, de: DE, fr: FR, ja: JA };
