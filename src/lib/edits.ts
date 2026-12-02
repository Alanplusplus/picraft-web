import type { TaskFile, TaskView } from "./types";

/**
 * The edits of a finished design that run on the server (backend/app/services/edits.py). They cost no credits: each
 * one uses one of the account's daily allowance (see TOOL_ALLOWANCE in pricing.ts). The edits that need no server (crop,
 * rotate, resize, adjust, convert) run in the browser and are free without a limit, see lib/image-edit.ts.
 */
export type EditOp = "enhance" | "upscale2" | "upscale4" | "cutout";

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
    label: "Enhance",
    doing: "Enhancing",
    hint: "Sharpens a soft picture and cleans noise and compression damage. Same size.",
  },
  upscale2: {
    op: "upscale2",
    label: "Enlarge 2×",
    doing: "Enlarging 2×",
    hint: "Twice the width and height. A JPG and a lossless PNG.",
  },
  upscale4: {
    op: "upscale4",
    label: "Enlarge 4×",
    doing: "Enlarging 4×",
    hint: "Four times the width and height. A JPG.",
  },
  cutout: {
    op: "cutout",
    label: "Remove background",
    doing: "Removing the background",
    hint: "A transparent PNG of the subject.",
  },
};

/** Kept in step with the limits in backend/app/services/edits.py. */
const MIN_CUTOUT_SIDE = 32;
const MAX_CUTOUT_PIXELS = 40_000_000;
const MIN_ENLARGE_SIDE = 256;
const MAX_ENLARGED_PIXELS = 36_000_000;
const MIN_ENHANCE_SIDE = 256;
const MAX_ENHANCE_SHORT_SIDE = 2128;
const MAX_ENHANCE_LONG_SIDE = 4046;

/** The formats an edit can start from. A PDF is not a picture and an animated GIF cannot be edited as one. */
const EDITABLE_FORMATS = ["png", "jpg", "webp"];

/** The picture an edit works on: the first file that is a still image (never a PDF or a GIF). */
export function primaryImage(task: TaskView): TaskFile | null {
  return task.files.find((file) => EDITABLE_FORMATS.includes(file.format)) ?? null;
}

/** Why an edit cannot be done on this picture, or null when it can. */
export function whyNot(op: EditOp, file: Pick<TaskFile, "width" | "height">): string | null {
  const short = Math.min(file.width, file.height);
  const long = Math.max(file.width, file.height);
  if (op === "cutout") {
    if (short < MIN_CUTOUT_SIDE || long > MIN_CUTOUT_SIDE * short) return "This image is too small or too narrow to cut a subject out of.";
    if (file.width * file.height > MAX_CUTOUT_PIXELS) {
      return `This image is too large to cut a subject out of (at most ${MAX_CUTOUT_PIXELS / 1_000_000} megapixels).`;
    }
    return null;
  }
  if (op === "enhance") {
    if (short < MIN_ENHANCE_SIDE) {
      return `This image is too small to enhance (at least ${MIN_ENHANCE_SIDE} px on the shorter side).`;
    }
    if (short > MAX_ENHANCE_SHORT_SIDE || long > MAX_ENHANCE_LONG_SIDE) {
      return `This image is too large to enhance (at most ${MAX_ENHANCE_SHORT_SIDE} × ${MAX_ENHANCE_LONG_SIDE} px).`;
    }
    return null;
  }
  if (short < MIN_ENLARGE_SIDE) {
    return `This image is too small to enlarge (at least ${MIN_ENLARGE_SIDE} px on the shorter side).`;
  }
  const scale = op === "upscale4" ? 4 : 2;
  if (file.width * file.height * scale * scale > MAX_ENLARGED_PIXELS) {
    return "This image is already large; the enlarged copy would be too big.";
  }
  return null;
}

/** The scenes of the tasks that edits make (see EDIT_SCENES in backend/app/services/edits.py). */
export function isEditTask(task: Pick<TaskView, "scene">): boolean {
  return task.scene === "cutout" || task.scene === "enhance" || task.scene === "upscale";
}

/**
 * What a version of a design is called in the row of versions: the first one, or the edit that made it. A picture
 * made by a free tool starts the row with an edit, so only a design that was not made by an edit is "First version".
 */
export function versionLabel(task: TaskView, index: number): string {
  if (index === 0 && !isEditTask(task)) return "First version";
  if (task.scene === "cutout") return "No background";
  if (task.scene === "enhance") return "Enhanced";
  if (task.scene === "upscale") {
    const factor = task.files[0]?.label.match(/^(\d)×/)?.[1];
    return factor ? `Enlarged ${factor}×` : "Enlarged";
  }
  return "Edited";
}
