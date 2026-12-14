"use client";

import { useEffect, useId, useRef, useState } from "react";

import { useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import { msg } from "@/lib/i18n";
import { canvasFromFile, saveBlob } from "@/lib/browser-picture";
import { autoColumns, DEFAULT_COMBINE, MAX_COMBINE_PICTURES, renderCombine, type CombineLayout, type CombineOptions } from "@/lib/combine";
import { encode, MAX_SIDE } from "@/lib/image-edit";
import type { CombineSample } from "@/lib/types";

import { Collage } from "./collage";
import { PhotoDrop } from "./photo-drop";
import { TileStrip } from "./sample-stage";
import { Select } from "./select";
import { UploadNotice } from "./upload-notice";
import { Workbench } from "./workbench";

const PREVIEW_SIDE = 1000;

interface Item {
  id: number;
  name: string;
  canvas: HTMLCanvasElement;
  /** An address of the picture on this device, for its thumbnail. Revoked when the picture is removed. */
  url: string;
  /** One of the example pictures, not the visitor's own: adding their own pictures takes the place of these. */
  sample?: boolean;
}

const LAYOUTS: { id: CombineLayout; label: string }[] = [
  { id: "row", label: msg("Side by side") },
  { id: "column", label: msg("Stacked") },
  { id: "grid", label: msg("Grid") },
];

const BACKGROUNDS: { value: string; label: string }[] = [
  { value: "#ffffff", label: msg("White") },
  { value: "#000000", label: msg("Black") },
  { value: "transparent", label: msg("Transparent") },
];

const FIT_OPTIONS = [
  { id: "fill" as const, label: msg("Crop to fill") },
  { id: "fit" as const, label: msg("Fit inside") },
];

let nextId = 1;

/**
 * Combine images: two to nine pictures side by side, stacked or in a grid, put together on a canvas on the visitor's
 * device (lib/combine.ts). Nothing is uploaded and nothing is limited.
 */
export function CombineTool({ slug, prompt, samples = [] }: { slug: string; prompt: string; samples?: CombineSample[] }) {
  const tr = useTr();
  const columnsId = useId();
  const [items, setItems] = useState<Item[]>([]);
  const [options, setOptions] = useState<CombineOptions>(DEFAULT_COMBINE);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState<"png" | "jpg" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const display = useRef<HTMLCanvasElement>(null);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    const held = urls.current;
    return () => held.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  async function add(files: File[]) {
    if (reading) return;
    // The example pictures make room for the visitor's own.
    const own = items.filter((item) => !item.sample);
    const room = MAX_COMBINE_PICTURES - own.length;
    if (room <= 0) {
      setError(tr("You can combine up to {max} pictures. Remove one to add another.", { max: MAX_COMBINE_PICTURES }));
      return;
    }
    setError(null);
    setReading(true);
    const added: Item[] = [];
    let problem: string | null =
      files.length > room
        ? room === 1
          ? tr("Only the first {room} picture was added: the limit is {max}.", { room, max: MAX_COMBINE_PICTURES })
          : tr("Only the first {room} pictures were added: the limit is {max}.", { room, max: MAX_COMBINE_PICTURES })
        : null;
    for (const file of files.slice(0, room)) {
      try {
        const canvas = await canvasFromFile(file, tr);
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        added.push({ id: nextId++, name: file.name, canvas, url });
      } catch (e) {
        problem = `${file.name}: ${e instanceof Error ? e.message : tr("This image could not be read.")}`;
      }
    }
    if (added.length > 0) dropSamples();
    setItems((current) => [...current.filter((item) => !item.sample), ...added]);
    setError(problem);
    setReading(false);
    if (added.length > 0) trackEvent("tool_pick", { tool: slug, count: added.length });
  }

  /** Lets go of the example pictures' thumbnails. */
  function dropSamples() {
    for (const item of items) {
      if (!item.sample) continue;
      URL.revokeObjectURL(item.url);
      urls.current = urls.current.filter((url) => url !== item.url);
    }
  }

  /** Loads an example's pictures (small files from this site) as if the visitor had chosen them, with its layout. */
  async function playExample(sample: CombineSample) {
    if (reading) return;
    setError(null);
    setReading(true);
    trackEvent("example_play", { tool: slug, sample: sample.id });
    try {
      const loaded = await Promise.all(
        sample.images.map(async (image) => {
          const response = await fetch(`/tool-samples/combine-${image.file}.webp`);
          if (!response.ok) throw new Error(tr("The example could not be loaded. Try again, or add your own pictures."));
          const blob = await response.blob();
          const canvas = await canvasFromFile(new File([blob], `${image.file}.webp`, { type: "image/webp" }), tr);
          const url = URL.createObjectURL(blob);
          urls.current.push(url);
          return { id: nextId++, name: `${image.file}.webp`, canvas, url, sample: true } satisfies Item;
        }),
      );
      setOptions((current) => ({ ...current, layout: sample.layout }));
      setItems(loaded);
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("The example could not be loaded."));
    } finally {
      setReading(false);
    }
  }

  /** Back to the start: the pictures are let go and the examples are offered again. */
  function startOver() {
    items.forEach((item) => URL.revokeObjectURL(item.url));
    urls.current = [];
    setItems([]);
    setError(null);
  }

  function remove(id: number) {
    setItems((current) => {
      const gone = current.find((item) => item.id === id);
      if (gone) {
        URL.revokeObjectURL(gone.url);
        urls.current = urls.current.filter((url) => url !== gone.url);
      }
      return current.filter((item) => item.id !== id);
    });
  }

  function move(id: number, by: -1 | 1) {
    setItems((current) => {
      const from = current.findIndex((item) => item.id === id);
      const to = from + by;
      if (from < 0 || to < 0 || to >= current.length) return current;
      const next = [...current];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }

  useEffect(() => {
    const canvas = display.current;
    if (!canvas || items.length === 0) return;
    const timer = setTimeout(() => {
      try {
        const shown = renderCombine(
          items.map((item) => item.canvas),
          options,
          PREVIEW_SIDE,
          tr,
        );
        canvas.width = shown.width;
        canvas.height = shown.height;
        canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
        canvas.getContext("2d")?.drawImage(shown, 0, 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : tr("Your browser couldn't process these pictures."));
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [items, options, tr]);

  async function download(format: "png" | "jpg") {
    if (items.length < 2 || saving) return;
    setSaving(format);
    setError(null);
    try {
      await new Promise((resolve) => setTimeout(resolve, 30));
      const whole = renderCombine(
        items.map((item) => item.canvas),
        options,
        MAX_SIDE,
        tr,
      );
      const blob = await encode(whole, format, 0.92, tr);
      saveBlob(blob, `combined-images.${format}`);
      trackEvent("tool_success", { tool: slug, op: format, count: items.length });
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Your browser couldn't save this image."));
      trackEvent("tool_fail", { tool: slug, op: format });
    } finally {
      setSaving(null);
    }
  }

  const set = (patch: Partial<CombineOptions>) => setOptions((current) => ({ ...current, ...patch }));
  const customColor = !BACKGROUNDS.some((item) => item.value === options.background);
  const columns = options.columns > 0 ? options.columns : autoColumns(items.length);

  const hasSamples = items.some((item) => item.sample);
  const drop = (
    <PhotoDrop
      prompt={prompt}
      hint={tr("Two or more at once, or one by one. Up to {max}. JPG, PNG or WebP, up to 12 MB each.", { max: MAX_COMBINE_PICTURES })}
      multiple
      busy={reading}
      onFiles={(files) => void add(files)}
    />
  );
  const footer = (
    <>
      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}
      <UploadNotice />
      <p className="mt-3 text-xs text-ink-500">
        {tr("Runs in your browser: nothing is uploaded, and there is no limit and no sign-up.")}
      </p>
    </>
  );

  // Nothing chosen yet: the drop box next to finished examples (above it on a phone), like the makers' pages.
  if (items.length === 0) {
    return (
      <section aria-label={tr("Tool")} className="mt-6">
        <Workbench
          phase="idle"
          run={0}
          showStage={samples.length > 0}
          input={
            <div className="panel p-4 sm:p-5">
              {drop}
              {footer}
            </div>
          }
          output={
            <TileStrip
              ratio={1}
              note={tr("No upload needed")}
              onPick={(id) => {
                const sample = samples.find((item) => item.id === id);
                if (sample) void playExample(sample);
              }}
              tiles={samples.map((sample) => ({
                id: sample.id,
                label: sample.label,
                content: <Collage sample={sample} />,
              }))}
            />
          }
        />
      </section>
    );
  }

  return (
    <section aria-label={tr("Tool")} className="panel mt-6 p-4 sm:p-6">
      {hasSamples && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">
          <span>
            <span className="font-semibold">{tr("Example loaded.")}</span> {tr("Add your own pictures to replace it.")}
          </span>
          <button type="button" onClick={startOver} className="font-medium underline underline-offset-2 hover:text-brand-900">
            {tr("Start over")}
          </button>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="min-w-0">
          <div className="checkerboard mx-auto w-fit max-w-full overflow-hidden rounded-xl border border-ink-200">
            <canvas ref={display} role="img" aria-label={tr("The combined picture")} className="block max-h-[32rem] w-auto max-w-full" />
          </div>
          {items.length < 2 && (
            <p className="mt-2 text-center text-sm text-brand-700">{tr("Add at least one more picture to combine.")}</p>
          )}

          <ul className="mt-4 flex flex-wrap gap-3" aria-label={tr("Your pictures, in order")}>
            {items.map((item, index) => (
              <li key={item.id} className="w-24">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={tr("Picture {n}: {name}", { n: index + 1, name: item.name })}
                  className="h-24 w-24 rounded-lg border border-ink-200 object-cover"
                />
                <div className="mt-1 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => move(item.id, -1)}
                    disabled={index === 0}
                    aria-label={tr("Move picture {n} earlier", { n: index + 1 })}
                    className="rounded px-1.5 py-0.5 font-medium text-ink-700 hover:bg-ink-100 disabled:opacity-30"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    aria-label={tr("Remove picture {n}", { n: index + 1 })}
                    className="rounded px-1.5 py-0.5 font-medium text-brand-700 hover:bg-ink-100"
                  >
                    {tr("Remove")}
                  </button>
                  <button
                    type="button"
                    onClick={() => move(item.id, 1)}
                    disabled={index === items.length - 1}
                    aria-label={tr("Move picture {n} later", { n: index + 1 })}
                    className="rounded px-1.5 py-0.5 font-medium text-ink-700 hover:bg-ink-100 disabled:opacity-30"
                  >
                    →
                  </button>
                </div>
              </li>
            ))}
            {items.length < MAX_COMBINE_PICTURES && (
              <li className="w-40">
                <PhotoDrop
                  prompt={tr("Add pictures")}
                  hint={tr("or drop them here")}
                  multiple
                  compact
                  busy={reading}
                  onFiles={(files) => void add(files)}
                />
              </li>
            )}
          </ul>
        </div>

        <div className="min-w-0 space-y-5">
          <div>
            <p className="text-sm font-semibold text-ink-950">{tr("Layout")}</p>
            <div role="radiogroup" aria-label={tr("Layout")} className="mt-2 flex flex-wrap gap-2">
              {LAYOUTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={options.layout === item.id}
                  onClick={() => set({ layout: item.id })}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                    options.layout === item.id
                      ? "border-ink-950 bg-ink-950 text-white"
                      : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
                  }`}
                >
                  {tr(item.label)}
                </button>
              ))}
            </div>
          </div>

          {options.layout === "grid" && (
            <>
              <div>
                <p id={`${columnsId}-label`} className="mb-2 text-sm font-semibold text-ink-950">
                  {tr("Columns")}
                </p>
                <Select
                  id={columnsId}
                  labelledBy={`${columnsId}-label`}
                  value={String(options.columns)}
                  options={[
                    { value: "0", label: tr("Automatic ({columns})", { columns }) },
                    ...[2, 3, 4].map((n) => ({ value: String(n), label: String(n) })),
                  ]}
                  onChange={(value) => set({ columns: Number(value) })}
                />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink-950">{tr("Each picture")}</p>
                <div role="radiogroup" aria-label={tr("How a picture fills its cell")} className="mt-2 flex flex-wrap gap-2">
                  {FIT_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={options.fit === item.id}
                      onClick={() => set({ fit: item.id })}
                      className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                        options.fit === item.id
                          ? "border-ink-950 bg-ink-950 text-white"
                          : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
                      }`}
                    >
                      {tr(item.label)}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <label className="block">
            <span className="flex justify-between text-sm font-semibold text-ink-950">
              {tr("Gap")} <span className="font-normal text-ink-500">{options.gap}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={20}
              value={options.gap}
              onChange={(event) => set({ gap: Number(event.target.value) })}
              className="mt-2 w-full accent-brand-600"
            />
          </label>

          <div>
            <p className="text-sm font-semibold text-ink-950">{tr("Background")}</p>
            <div role="radiogroup" aria-label={tr("Background")} className="mt-2 flex flex-wrap items-center gap-2">
              {BACKGROUNDS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={options.background === item.value}
                  onClick={() => set({ background: item.value })}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                    options.background === item.value
                      ? "border-ink-950 bg-ink-950 text-white"
                      : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
                  }`}
                >
                  {tr(item.label)}
                </button>
              ))}
              <label className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium ${customColor ? "border-ink-950" : "border-ink-300"}`}>
                {tr("Color")}
                <input
                  type="color"
                  value={customColor ? options.background : "#f3e8d8"}
                  onChange={(event) => set({ background: event.target.value })}
                  className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                />
              </label>
            </div>
            {options.background === "transparent" && (
              <p className="mt-2 text-xs text-ink-500">{tr("Transparent needs PNG; a JPG fills it with white.")}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={items.length < 2 || saving !== null} onClick={() => void download("png")} className="btn-primary">
              {saving === "png" ? tr("Preparing…") : tr("Download PNG")}
            </button>
            <button
              type="button"
              disabled={items.length < 2 || saving !== null}
              onClick={() => void download("jpg")}
              className="btn-secondary !px-4 !py-2"
            >
              {saving === "jpg" ? tr("Preparing…") : tr("Download JPG")}
            </button>
          </div>
        </div>
      </div>

      {footer}
    </section>
  );
}
