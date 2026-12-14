import "server-only";

import { getExamples, type Example, type Scene } from "./scenes";
import type { ClientSample, SceneField } from "./types";

/**
 * Free examples for the maker pages. A visitor taps a finished example and the form fills itself with what made it,
 * so the result of the maker is on the screen before anything is typed or uploaded. No picture is generated and no
 * credits are used: the examples are the ones already shown on the page, with the settings that made them.
 *
 * An example is playable when its data file gives `sample` (the field values) or when it is a photo example with a
 * `style`, in which case the look and the shape of the picture are enough.
 */
export const MAX_SAMPLES = 6;

/** The field that names the look of a design, in the order makers use them. */
const LOOK_KEYS = ["style", "theme", "genre", "visual", "hairstyle", "edit", "shot", "language", "where", "scope", "drawing", "target"];

export function lookField(scene: Scene): SceneField | undefined {
  for (const key of LOOK_KEYS) {
    const field = scene.fields.find((entry) => entry.key === key && entry.type === "select");
    if (field) return field;
  }
  return undefined;
}

function ratioOf(value: string): number | null {
  const match = /^(\d+)x(\d+)$/.exec(value);
  return match ? Number(match[1]) / Number(match[2]) : null;
}

/** What the picture itself tells: its look, and the size option that has the same shape. */
function derivedValues(scene: Scene, example: Example): Record<string, string> {
  const values: Record<string, string> = {};
  const style = scene.fields.find((field) => field.key === "style" && field.type === "select");
  if (example.style && style?.options?.some((option) => option.value === example.style)) values.style = example.style;

  const format = scene.fields.find((field) => field.key === "format" && field.type === "select");
  if (format?.options) {
    const shape = example.width / example.height;
    const closest = format.options
      .map((option) => ({ value: option.value, ratio: ratioOf(option.value) }))
      .filter((option): option is { value: string; ratio: number } => option.ratio !== null)
      .sort((a, b) => Math.abs(a.ratio - shape) - Math.abs(b.ratio - shape))[0];
    if (closest && Math.abs(closest.ratio - shape) / closest.ratio < 0.04) values.format = closest.value;
  }
  return values;
}

/** The values of an example, kept to fields and options the form really has. Null when the example cannot be played. */
function sampleValues(scene: Scene, example: Example): Record<string, string> | null {
  if (!example.sample && !(example.before && example.style)) return null;
  const raw = { ...derivedValues(scene, example), ...example.sample };
  const values: Record<string, string> = {};
  for (const field of scene.fields) {
    const value = raw[field.key];
    if (typeof value !== "string" || field.type === "image") continue;
    if (field.type === "select") {
      if (field.options?.some((option) => option.value === value)) values[field.key] = value;
    } else if (value) {
      values[field.key] = field.maxLength ? value.slice(0, field.maxLength) : value;
    }
  }
  // Something the form needs and the example does not give: the form would open half empty, so it is not offered.
  const complete = scene.fields.every((field) => !field.required || field.type === "image" || field.type === "select" || values[field.key]);
  if (!complete) return null;
  // A maker that starts from a photo needs the photo the picture was made from.
  if (scene.fields.some((field) => field.type === "image" && field.required) && !example.before) return null;
  return values;
}

function labelOf(scene: Scene, values: Record<string, string>): string {
  const look = lookField(scene);
  const named = look?.options?.find((option) => option.value === values[look.key])?.label;
  if (named) return named;
  const text = scene.fields.find((field) => field.type !== "select" && field.type !== "image" && values[field.key]);
  return text ? values[text.key].split("\n")[0].slice(0, 28) : scene.name;
}

function toSample(scene: Scene, example: Example, values: Record<string, string>): ClientSample {
  return {
    id: example.url,
    label: labelOf(scene, values),
    values,
    result: { url: example.url, alt: example.alt, width: example.width, height: example.height },
    photo: example.before ? { url: example.before, alt: example.beforeAlt ?? "Original photo before editing" } : undefined,
  };
}

/**
 * The examples to offer on a maker page, at most MAX_SAMPLES. The ones the data file marks with `sample` come first, and
 * the strip shows as many different looks as it can before it repeats one. On a look's own page (`only`) it is that
 * look's examples.
 */
export function getSamples(scene: Scene, only?: { field: string; value: string }, examples: Example[] = getExamples(scene.slug)): ClientSample[] {
  const playable = examples.flatMap((example) => {
    const values = sampleValues(scene, example);
    return values ? [{ example, values }] : [];
  });
  playable.sort((a, b) => Number(Boolean(b.example.sample)) - Number(Boolean(a.example.sample)));

  const pool = only ? playable.filter((item) => item.values[only.field] === only.value) : playable;
  const chosen: typeof pool = [];
  const seen = new Set<string>();
  const look = lookField(scene);
  for (const item of pool) {
    const key = look ? item.values[look.key] : undefined;
    if (key === undefined || seen.has(key)) continue;
    seen.add(key);
    chosen.push(item);
  }
  for (const item of pool) if (!chosen.includes(item)) chosen.push(item);
  return chosen.slice(0, MAX_SAMPLES).map((item) => toSample(scene, item.example, item.values));
}
