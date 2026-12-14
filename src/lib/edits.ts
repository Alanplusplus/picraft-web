import { makeT, msg, type Translate } from "./i18n";
import type { TaskFile, TaskView } from "./types";

/**
 * The edits of a finished design that run on the server (backend/app/services/edits.py). They cost no credits: each
 * one uses one of the account's daily allowance (see TOOL_ALLOWANCE in pricing.ts). The edits that need no server (crop,
 * rotate, resize, adjust, convert) run in the browser and are free without a limit, see lib/image-edit.ts.
 *
 * Enlarging (2× and 4×, by AI super-resolution) was removed on 2026-12-10 because it needed too much memory on the server.
 * Tasks of the scene "upscale" that were made before that are still in the My files lists; see isEditTask and versionLabel.
 *
 * "summarize" is the odd one out: it reads the text of an uploaded picture and gives words, not a file (TaskView.text). It
 * is only offered by its own tool page (components/summarize-tool.tsx), never on a design.
 */
export type EditOp = "enhance" | "cutout" | "summarize";

/** The edits that work on a finished design and make a picture (the buttons under a design). */
export type DesignEditOp = Exclude<EditOp, "summarize">;

export interface EditInfo {
  op: EditOp;
  /** On the button. */
  label: string;
  /** In the progress line. */
  doing: string;
  /** What it does, for the button's tooltip. */
  hint: string;
}

export const EDITS: Record<EditOp, EditInfo> = {
  enhance: {
    op: "enhance",
    label: msg("Enhance"),
    doing: msg("Enhancing"),
    hint: msg("Sharpens a soft picture and cleans noise and compression damage. Same size."),
  },
  cutout: {
    op: "cutout",
    label: msg("Remove background"),
    doing: msg("Removing the background"),
    hint: msg("A transparent PNG of the subject."),
  },
  summarize: {
    op: "summarize",
    label: msg("Summarize"),
    doing: msg("Reading the text"),
    hint: msg("Reads the text in the picture and writes a summary of it."),
  },
};

/**
 * The fixes of a finished design (backend/app/services/fixes.py): the AI draws the design again with one change. Unlike
 * the edits above a fix is a generation of its own: it costs a credit (FIX_COST), a failed one is given back, and the new
 * design carries the watermark until the account has paid, like any other design. Which makers offer fixes is up to the
 * server: `TaskView.fixes` lists the kinds for a design.
 */
export type FixKind = "text" | "translate" | "recolor" | "remove";

export const FIX_COST = 1;

/** Kept in step with TEXT_MAX and TARGET_MAX in backend/app/services/fixes.py. */
export const FIX_TEXT_MAX = 120;
export const FIX_TARGET_MAX = 40;

/** Languages of Latin script, the ones that were tried; kept in step with LANGUAGES in backend/app/services/fixes.py. */
export const FIX_LANGUAGES: { value: string; label: string }[] = [
  { value: "es", label: msg("Spanish") },
  { value: "fr", label: msg("French") },
  { value: "de", label: msg("German") },
  { value: "pt", label: msg("Portuguese") },
  { value: "it", label: msg("Italian") },
];

export interface FixInfo {
  kind: FixKind;
  /** On the button. */
  label: string;
  /** In the progress line. */
  doing: string;
  /** What the version is called in the row of versions. */
  version: string;
  /** What it does, for the button's tooltip. */
  hint: string;
}

export const FIXES: Record<FixKind, FixInfo> = {
  text: {
    kind: "text",
    label: msg("Change a text"),
    doing: msg("Changing the text"),
    version: msg("Text changed"),
    hint: msg("Say what it says now and what it should say instead. Everything else stays."),
  },
  translate: {
    kind: "translate",
    label: msg("Translate"),
    doing: msg("Translating the design"),
    version: msg("Translated"),
    hint: msg("Writes all the text of the design in another language, in the same style."),
  },
  recolor: {
    kind: "recolor",
    label: msg("Change a color"),
    doing: msg("Changing the color"),
    version: msg("Recolored"),
    hint: msg("Pick a color for one part of the design."),
  },
  remove: {
    kind: "remove",
    label: msg("Remove something"),
    doing: msg("Removing it"),
    version: msg("Removed something"),
    hint: msg("Takes one thing out of the design and fills the space."),
  },
};

const FIX_KINDS = Object.keys(FIXES) as FixKind[];

/** The fixes to offer on a design, in the order of FIXES (the server decides which makers have them). */
export function fixKinds(task: Pick<TaskView, "fixes">): FixKind[] {
  const offered = task.fixes ?? [];
  return FIX_KINDS.filter((kind) => offered.includes(kind));
}

/** Kept in step with the limits in backend/app/services/edits.py. */
const MIN_CUTOUT_SIDE = 32;
const MAX_CUTOUT_PIXELS = 40_000_000;
const MIN_ENHANCE_SIDE = 256;
const MAX_ENHANCE_SHORT_SIDE = 2128;
const MAX_ENHANCE_LONG_SIDE = 4046;
const MIN_SUMMARY_SIDE = 48;
const MAX_SUMMARY_RATIO = 40;
const MAX_SUMMARY_PIXELS = 40_000_000;

/** The formats an edit can start from. A PDF is not a picture and an animated GIF cannot be edited as one. */
const EDITABLE_FORMATS = ["png", "jpg", "webp"];

/** The picture an edit works on: the first file that is a still image (never a PDF or a GIF). */
export function primaryImage(task: TaskView): TaskFile | null {
  return task.files.find((file) => EDITABLE_FORMATS.includes(file.format)) ?? null;
}

/** Why an edit cannot be done on this picture, or null when it can. */
export function whyNot(op: EditOp, file: Pick<TaskFile, "width" | "height">, t: Translate = makeT("en")): string | null {
  const short = Math.min(file.width, file.height);
  const long = Math.max(file.width, file.height);
  if (op === "summarize") {
    if (short < MIN_SUMMARY_SIDE) return t("whyNot.summarySmall", { min: MIN_SUMMARY_SIDE });
    if (long > MAX_SUMMARY_RATIO * short) return t("whyNot.summaryNarrow");
    if (file.width * file.height > MAX_SUMMARY_PIXELS) return t("whyNot.summaryLarge", { max: MAX_SUMMARY_PIXELS / 1_000_000 });
    return null;
  }
  if (op === "cutout") {
    if (short < MIN_CUTOUT_SIDE || long > MIN_CUTOUT_SIDE * short) return t("whyNot.cutoutSmall");
    if (file.width * file.height > MAX_CUTOUT_PIXELS) return t("whyNot.cutoutLarge", { max: MAX_CUTOUT_PIXELS / 1_000_000 });
    return null;
  }
  if (short < MIN_ENHANCE_SIDE) return t("whyNot.enhanceSmall", { min: MIN_ENHANCE_SIDE });
  if (short > MAX_ENHANCE_SHORT_SIDE || long > MAX_ENHANCE_LONG_SIDE) {
    return t("whyNot.enhanceLarge", { short: MAX_ENHANCE_SHORT_SIDE, long: MAX_ENHANCE_LONG_SIDE });
  }
  return null;
}

/** The scenes of the tasks that edits make (see SCENES in backend/app/services/edits.py; "upscale" is only in old lists).
 * A "summarize" task is not listed: it has no file and is kept out of My files. */
export function isEditTask(task: Pick<TaskView, "scene">): boolean {
  return task.scene === "cutout" || task.scene === "enhance" || task.scene === "upscale";
}

/**
 * What a version of a design is called in the row of versions: the first one, or the edit that made it. A picture
 * made by a free tool starts the row with an edit, so only a design that was not made by an edit is "First version".
 */
export function versionLabel(task: TaskView, index: number, t: Translate = makeT("en")): string {
  if (index === 0 && !isEditTask(task)) return t("version.first");
  const fix = FIX_KINDS.find((kind) => kind === task.fix);
  if (fix) return t(`fix.${fix}.version`);
  if (task.scene === "cutout") return t("version.cutout");
  if (task.scene === "enhance") return t("version.enhance");
  if (task.scene === "upscale") {
    const factor = task.files[0]?.label.match(/^(\d)×/)?.[1];
    return factor ? t("version.upscaleBy", { factor }) : t("version.upscale");
  }
  return t("version.edited");
}
