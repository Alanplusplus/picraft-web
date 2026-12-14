import type { CombineLayout } from "./combine";
import type { PieceShape } from "./splitter";
import type { ClientPack, ClientPlan } from "./pricing";

export type FieldType = "text" | "textarea" | "select" | "image";

export interface SceneOption {
  value: string;
  label: string;
}

export interface SceneField {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  maxLength?: number;
  maxLines?: number;
  rows?: number;
  placeholder?: string;
  help?: string;
  default?: string;
  options?: SceneOption[];
  /** A text field that also has a picker next to it: "color" adds a color swatch (components/color-input.tsx). */
  picker?: "color";
}

export interface OutputSummary {
  id: string;
  label: string;
  when?: Record<string, string | string[]>;
}

/**
 * A finished example a visitor can play back for free: the settings that made the picture and the picture itself.
 * Nothing is generated and no credits are used; the form is filled with `values` and the picture is shown.
 */
export interface ClientSample {
  id: string;
  /** A few words for the tile: the name of the look, or the main text of the design. */
  label: string;
  /** What goes into the form, by field key. */
  values: Record<string, string>;
  result: { url: string; alt: string; width: number; height: number };
  /** The photo the result was made from, for makers and tools that start from one. */
  photo?: { url: string; alt: string };
  /** The result has see-through parts (a cut-out), so it is shown on a checkerboard. */
  transparent?: boolean;
}

/** The subset of a scene that is safe and useful to ship to the browser. */
export interface ClientScene {
  slug: string;
  name: string;
  /** One sentence about what the maker does; it is part of the description of a pin saved from a result. */
  summary: string;
  cost: number;
  fields: SceneField[];
  outputs: OutputSummary[];
}

/** A customer's subscription, as far as the site shows it. `period_end` is a Unix time. */
export interface AccountSubscription {
  plan: string;
  status: "active" | "canceling" | "past_due";
  period_end: number | null;
}

/**
 * The daily allowance of the tools that cost no credits (remove the background, enhance), counted over a rolling
 * 24 hours. `buyer` is true once the account has bought a credit pack or a subscription, which gives the larger number.
 */
export interface ToolQuota {
  limit: number;
  used: number;
  remaining: number;
  buyer: boolean;
}

export interface Account {
  user_id: string;
  /** Everything that can be spent: the credits that never expire plus the subscription's. */
  credits: number;
  /** How many of `credits` come from a subscription and expire at `sub_expires_at` (a Unix time). */
  sub_credits: number;
  sub_expires_at: number | null;
  subscription: AccountSubscription | null;
  /** Missing when the server is older than this field. */
  tools?: ToolQuota;
}

export interface TaskFile {
  id: string;
  label: string;
  url: string;
  format: "jpg" | "png" | "webp" | "gif" | "pdf";
  width: number;
  height: number;
  bytes: number;
}

/** The words the summarizer made of a picture (backend/app/services/edits.py TextResult). */
export interface TaskText {
  /** How the summary is written: a few sentences, one sentence and a list of key points, or a few paragraphs. */
  style: "short" | "points" | "detailed";
  /** The language of the text in the picture as a code such as "en"; empty when the model did not say. */
  language: string;
  summary: string;
  /** The key points, for the style "points" only. */
  points: string[];
  /** The text of the picture as it is written, one line to a paragraph, list item or table row. */
  text: string;
}

export interface TaskView {
  task_id: string;
  scene: string;
  status: "processing" | "done" | "failed";
  preview_url: string | null;
  /** A small picture for lists such as My files. Missing on tasks from an older server. */
  thumb_url?: string | null;
  files: TaskFile[];
  /**
   * True while the files carry the picraft.ai watermark, which is the case for a maker's design made by an account that
   * has not paid. The clean files replace them as soon as the account has bought credits or a plan. Missing on tasks from
   * an older server and on the results of the cut out and enhance tools.
   */
  watermarked?: boolean;
  /** The fixes the page may offer on this finished design (see lib/edits.ts): empty when the maker has none or they are off. */
  fixes?: string[];
  /** Set when this design was made by a fix of another one: which kind. */
  fix?: string | null;
  /** What a picture reader made (the summarizer, see lib/edits.ts): words instead of files. Null for every other task. */
  text?: TaskText | null;
  error: string | null;
  /** Why a failed task failed, in a word: blocked, busy, timeout, bad_image, no_image, render, failed, ... */
  error_code?: string | null;
  created_at: number;
}

export interface Envelope<T> {
  code: number;
  message: string;
  data: T | null;
}

/** What /api/checkout says about buying: whether it is on, the packs and the subscription plans, and whether email restore works. */
export interface ClientPackCatalog {
  enabled: boolean;
  packs: ClientPack[];
  plans: ClientPlan[];
  canRestore: boolean;
}

export interface ConfirmResult {
  status: "granted" | "settled" | "none" | "error" | "disabled";
}

/** Examples of the free tools that work on the visitor's device, from a tool's data file (see lib/tools.ts). */
export interface CombineSample {
  id: string;
  label: string;
  layout: CombineLayout;
  /** Files `public/tool-samples/combine-<file>.webp` (and a small `-s` copy for the tile). */
  images: { file: string; alt: string }[];
}

/** An example of the image splitter: a picture and the cuts it is made for. */
export interface SplitSample {
  id: string;
  label: string;
  /** File `public/tool-samples/split-<file>.webp`, on the site's own address because the splitter draws it on a canvas. */
  file: string;
  /** The small picture on the tile: a logical `/examples/…` path on the image CDN (it is only shown, never read). */
  thumb: string;
  alt: string;
  columns: number;
  rows: number;
  shape: PieceShape;
}

/**
 * An example of the text reader: a picture and what the live tool made of it, kept as it came out (the summary, the key
 * points and the text are the tool's own English output and stay as they are on every language's page).
 */
export interface ReadingSample {
  id: string;
  /** A few words on the tile: what kind of picture it is. */
  label: string;
  /** The picture, and a small copy for the tile: logical `/examples/…` paths on the image CDN (they are only shown). */
  picture: string;
  thumb: string;
  alt: string;
  width: number;
  height: number;
  /** What the example was made with. */
  style: TaskText["style"];
  /** The language the summary was asked to be in, when it is not the picture's (a code such as "en"). */
  summaryLanguage?: string;
  /** What the tool made of it. */
  result: Pick<TaskText, "language" | "summary" | "points" | "text">;
}

/**
 * An example of an in-browser tool that takes one picture (crop, resize, flip, convert, colors, effects). It is a small
 * file in `public/tool-samples/` on the site's own address, because the tool draws it on a canvas.
 */
export interface FileSample {
  id: string;
  /** A few words on the tile: what kind of picture it is, or what the example shows. */
  label: string;
  /** The file name inside `public/tool-samples/`, with its extension. */
  file: string;
  alt: string;
  width: number;
  height: number;
  /** What the example sets up in the tool, by the tool's own option names (for instance `{ "size": 12 }` for pixelate). */
  options?: Record<string, string | number>;
}

export interface CheckerSample {
  id: string;
  /** What the example shows, in a few words: a fit, or what is wrong. */
  label: string;
  /** The preset chosen in the checker. */
  preset: string;
  /** A file in `public/tool-samples/`, with exactly the pixels the verdict is meant to be about. */
  file: string;
  alt: string;
  width: number;
  height: number;
}
