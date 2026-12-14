"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import { baseName, canvasFromFile, saveBlob } from "@/lib/browser-picture";
import { msg } from "@/lib/i18n";
import { encode } from "@/lib/image-edit";
import {
  DEFAULT_SPLIT,
  MAX_GRID,
  paintPiece,
  pieceCount,
  pieceFileName,
  pieceNumber,
  planSplit,
  renderPiece,
  renderSplitPreview,
  splitIssue,
  type Numbering,
  type PieceFit,
  type PieceShape,
  type SplitOptions,
  type SplitPlan,
} from "@/lib/splitter";
import type { SplitSample } from "@/lib/types";
import { makeZip, type ZipFile } from "@/lib/zip";

import { PhotoDrop } from "./photo-drop";
import { TileStrip } from "./sample-stage";
import { Select } from "./select";
import { SplitGrid } from "./split-grid";
import { UploadNotice } from "./upload-notice";
import { Workbench } from "./workbench";

const PREVIEW_SIDE = 1000;

/** Layouts worth one tap: carousel slides, a puzzle, and the grids of an Instagram profile. */
const QUICK_LAYOUTS: { columns: number; rows: number }[] = [
  { columns: 2, rows: 1 },
  { columns: 3, rows: 1 },
  { columns: 2, rows: 2 },
  { columns: 3, rows: 2 },
  { columns: 3, rows: 3 },
  { columns: 3, rows: 4 },
  { columns: 4, rows: 4 },
];

const SHAPES: { id: PieceShape; label: string }[] = [
  { id: "free", label: msg("As the picture") },
  { id: "1:1", label: msg("Square 1:1") },
  { id: "4:5", label: msg("Portrait 4:5") },
  { id: "3:4", label: msg("Portrait 3:4") },
];

const FITS: { id: PieceFit; label: string }[] = [
  { id: "crop", label: msg("Crop to fill") },
  { id: "inside", label: msg("Fit inside") },
];

const BACKGROUNDS: { value: string; label: string }[] = [
  { value: "#ffffff", label: msg("White") },
  { value: "#000000", label: msg("Black") },
];

const NUMBERINGS: { id: Numbering; label: string }[] = [
  { id: "reading", label: msg("Left to right, top to bottom") },
  { id: "posting", label: msg("Instagram posting order") },
];

const GRID_SIZES = Array.from({ length: MAX_GRID }, (_, index) => index + 1);
const GRID_OPTIONS = GRID_SIZES.map((n) => ({ value: String(n), label: String(n) }));

interface Picture {
  name: string;
  canvas: HTMLCanvasElement;
  /** One of the example pictures, not the visitor's own. */
  sample?: boolean;
}

type Format = "png" | "jpg";

function chip(on: boolean): string {
  return `rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
    on ? "border-ink-950 bg-ink-950 text-white" : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
  }`;
}

/** A small look at one piece, which downloads it when it is tapped. */
function PieceButton({
  picture,
  plan,
  options,
  index,
  number,
  size,
  busy,
  label,
  onSave,
}: {
  picture: Picture;
  plan: SplitPlan;
  options: SplitOptions;
  index: number;
  number: number;
  size: number;
  busy: boolean;
  label: string;
  onSave: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const scale = Math.min(1, size / Math.max(plan.pieceW, plan.pieceH));
    element.width = Math.max(1, Math.round(plan.pieceW * scale));
    element.height = Math.max(1, Math.round(plan.pieceH * scale));
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, element.width, element.height);
    paintPiece(ctx, picture.canvas, plan, options, index, scale);
  }, [picture, plan, options, index, size]);

  return (
    <li>
      <button
        type="button"
        onClick={onSave}
        disabled={busy}
        aria-label={label}
        className="group relative block overflow-hidden rounded-lg border border-ink-200 bg-white transition hover:border-brand-500 disabled:opacity-60"
      >
        <canvas ref={canvas} aria-hidden className="checkerboard block" style={{ maxWidth: size, maxHeight: size }} />
        <span className="absolute left-1 top-1 rounded-full bg-black/60 px-1.5 text-[11px] font-semibold leading-5 text-white">
          {number}
        </span>
      </button>
    </li>
  );
}

/**
 * Image splitter: one picture cut into equal pieces on a canvas on the visitor's device (lib/splitter.ts), with the
 * pieces saved one by one or together as a ZIP. Nothing is uploaded and nothing is limited.
 */
export function SplitterTool({ slug, prompt, samples = [] }: { slug: string; prompt: string; samples?: SplitSample[] }) {
  const tr = useTr();
  const columnsId = useId();
  const rowsId = useId();
  const numberingId = useId();
  const [picture, setPicture] = useState<Picture | null>(null);
  const [options, setOptions] = useState<SplitOptions>(DEFAULT_SPLIT);
  const [numbering, setNumbering] = useState<Numbering>("reading");
  const [format, setFormat] = useState<Format>("png");
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState<"all" | number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const display = useRef<HTMLCanvasElement>(null);

  const plan = useMemo(
    () => (picture ? planSplit(picture.canvas.width, picture.canvas.height, options) : null),
    [picture, options],
  );
  const issue = plan ? splitIssue(plan, tr) : null;
  const total = plan ? pieceCount(plan) : 0;
  const base = baseName(picture?.name ?? "picture");
  const numberOf = (index: number) => pieceNumber(index, total, numbering);
  const fileOf = (index: number) => pieceFileName(base, numberOf(index), total, format === "jpg" ? "jpg" : "png");

  async function add(files: File[]) {
    const file = files[0];
    if (!file || reading) return;
    setError(null);
    setReading(true);
    try {
      const canvas = await canvasFromFile(file, tr);
      setPicture({ name: file.name, canvas });
      trackEvent("tool_pick", { tool: slug });
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("This image could not be read."));
    } finally {
      setReading(false);
    }
  }

  /** Loads an example (a small file from this site) as if the visitor had chosen it, with the cuts it is made for. */
  async function playExample(sample: SplitSample) {
    if (reading) return;
    setError(null);
    setReading(true);
    trackEvent("example_play", { tool: slug, sample: sample.id });
    try {
      const response = await fetch(`/tool-samples/split-${sample.file}.webp`);
      if (!response.ok) throw new Error(tr("The example could not be loaded. Try again, or add your own pictures."));
      const blob = await response.blob();
      const canvas = await canvasFromFile(new File([blob], `${sample.file}.webp`, { type: "image/webp" }), tr);
      setPicture({ name: `${sample.file}.webp`, canvas, sample: true });
      setOptions({ ...DEFAULT_SPLIT, columns: sample.columns, rows: sample.rows, shape: sample.shape });
      setNumbering("reading");
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("The example could not be loaded."));
    } finally {
      setReading(false);
    }
  }

  useEffect(() => {
    const canvas = display.current;
    if (!canvas || !picture || !plan || issue) return;
    const timer = setTimeout(() => {
      try {
        const numbers = Array.from({ length: pieceCount(plan) }, (_, index) => pieceNumber(index, pieceCount(plan), numbering));
        const shown = renderSplitPreview(picture.canvas, plan, options, PREVIEW_SIDE, numbers, tr);
        canvas.width = shown.width;
        canvas.height = shown.height;
        const ctx = canvas.getContext("2d");
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        ctx?.drawImage(shown, 0, 0);
      } catch (e) {
        setError(e instanceof Error ? e.message : tr("Your browser couldn't process this image."));
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [picture, plan, issue, options, numbering, tr]);

  async function savePiece(index: number) {
    if (!picture || !plan || saving !== null) return;
    setSaving(index);
    setError(null);
    try {
      const blob = await encode(renderPiece(picture.canvas, plan, options, index, tr), format, 0.92, tr);
      saveBlob(blob, fileOf(index));
      trackEvent("tool_success", { tool: slug, op: format, count: 1 });
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Your browser couldn't save this image."));
      trackEvent("tool_fail", { tool: slug, op: format });
    } finally {
      setSaving(null);
    }
  }

  async function saveAll() {
    if (!picture || !plan || total < 2 || saving !== null) return;
    setSaving("all");
    setError(null);
    try {
      const files: ZipFile[] = [];
      for (let index = 0; index < total; index++) {
        const blob = await encode(renderPiece(picture.canvas, plan, options, index, tr), format, 0.92, tr);
        files.push({ name: fileOf(index), data: new Uint8Array(await blob.arrayBuffer()) });
        // Let the page breathe between pieces, so that a long grid does not freeze the button.
        if (index % 4 === 3) await new Promise((resolve) => setTimeout(resolve, 0));
      }
      files.sort((a, b) => a.name.localeCompare(b.name));
      saveBlob(makeZip(files), `${base}-pieces.zip`);
      trackEvent("tool_success", { tool: slug, op: "zip", count: total });
    } catch (e) {
      setError(e instanceof Error ? e.message : tr("Your browser couldn't save this image."));
      trackEvent("tool_fail", { tool: slug, op: "zip" });
    } finally {
      setSaving(null);
    }
  }

  const set = (patch: Partial<SplitOptions>) => setOptions((current) => ({ ...current, ...patch }));

  const drop = (
    <PhotoDrop prompt={prompt} busy={reading} onFiles={(files) => void add(files)} />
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
  if (!picture || !plan) {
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
                content: <SplitGrid sample={sample} />,
              }))}
            />
          }
        />
      </section>
    );
  }

  const tooFew = total < 2;
  const thumb = total > 30 ? 52 : total > 12 ? 72 : 96;

  return (
    <section aria-label={tr("Tool")} className="panel mt-6 p-4 sm:p-6">
      {picture.sample && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">
          <span>
            <span className="font-semibold">{tr("Example loaded.")}</span> {tr("Add your own picture to replace it.")}
          </span>
          <button
            type="button"
            onClick={() => {
              setPicture(null);
              setError(null);
            }}
            className="font-medium underline underline-offset-2 hover:text-brand-900"
          >
            {tr("Start over")}
          </button>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="min-w-0">
          {issue ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {issue}
            </p>
          ) : (
            <div className="checkerboard mx-auto w-fit max-w-full overflow-hidden rounded-xl border border-ink-200">
              <canvas
                ref={display}
                role="img"
                aria-label={tr("The picture cut into pieces")}
                className="block max-h-[32rem] w-auto max-w-full"
              />
            </div>
          )}
          <p className="mt-3 text-center text-sm text-ink-700">
            {tooFew
              ? tr("Choose more than one column or row to split the picture.")
              : tr("{count} pieces, {width} × {height} px each", { count: total, width: plan.pieceW, height: plan.pieceH })}
          </p>

          {!issue && !tooFew && (
            <>
              <ul className="mt-4 flex flex-wrap gap-2" aria-label={tr("The pieces")}>
                {Array.from({ length: total }, (_, index) => (
                  <PieceButton
                    key={index}
                    picture={picture}
                    plan={plan}
                    options={options}
                    index={index}
                    number={numberOf(index)}
                    size={thumb}
                    busy={saving !== null}
                    label={tr("Download piece {n}", { n: numberOf(index) })}
                    onSave={() => void savePiece(index)}
                  />
                ))}
              </ul>
              <p className="mt-2 text-xs text-ink-500">{tr("Click a piece to download only that one.")}</p>
            </>
          )}
        </div>

        <div className="min-w-0 space-y-5">
          <div>
            <p className="text-sm font-semibold text-ink-950">{tr("Quick layouts")}</p>
            <div role="radiogroup" aria-label={tr("Quick layouts")} className="mt-2 flex flex-wrap gap-2">
              {QUICK_LAYOUTS.map((layout) => (
                <button
                  key={`${layout.columns}x${layout.rows}`}
                  type="button"
                  role="radio"
                  aria-checked={plan.columns === layout.columns && plan.rows === layout.rows}
                  onClick={() => set({ columns: layout.columns, rows: layout.rows })}
                  className={`${chip(plan.columns === layout.columns && plan.rows === layout.rows)} !px-3 !py-1.5`}
                >
                  {layout.columns} × {layout.rows}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p id={`${columnsId}-label`} className="mb-2 text-sm font-semibold text-ink-950">
                {tr("Columns")}
              </p>
              <Select
                id={columnsId}
                labelledBy={`${columnsId}-label`}
                value={String(plan.columns)}
                options={GRID_OPTIONS}
                onChange={(value) => set({ columns: Number(value) })}
              />
            </div>
            <div>
              <p id={`${rowsId}-label`} className="mb-2 text-sm font-semibold text-ink-950">
                {tr("Rows")}
              </p>
              <Select
                id={rowsId}
                labelledBy={`${rowsId}-label`}
                value={String(plan.rows)}
                options={GRID_OPTIONS}
                onChange={(value) => set({ rows: Number(value) })}
              />
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold text-ink-950">{tr("Piece shape")}</p>
            <div role="radiogroup" aria-label={tr("Piece shape")} className="mt-2 flex flex-wrap gap-2">
              {SHAPES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={options.shape === item.id}
                  onClick={() => set({ shape: item.id })}
                  className={`${chip(options.shape === item.id)} !px-3 !py-1.5`}
                >
                  {tr(item.label)}
                </button>
              ))}
            </div>
          </div>

          {options.shape !== "free" && (
            <>
              <div>
                <p className="text-sm font-semibold text-ink-950">{tr("Picture fit")}</p>
                <div role="radiogroup" aria-label={tr("How the picture fits the pieces")} className="mt-2 flex flex-wrap gap-2">
                  {FITS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={options.fit === item.id}
                      onClick={() => set({ fit: item.id })}
                      className={`${chip(options.fit === item.id)} !px-3 !py-1.5`}
                    >
                      {tr(item.label)}
                    </button>
                  ))}
                </div>
              </div>
              {options.fit === "inside" && (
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
                        className={`${chip(options.background === item.value)} !px-3 !py-1.5`}
                      >
                        {tr(item.label)}
                      </button>
                    ))}
                    <label
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm font-medium ${
                        BACKGROUNDS.some((item) => item.value === options.background) ? "border-ink-300" : "border-ink-950"
                      }`}
                    >
                      {tr("Color")}
                      <input
                        type="color"
                        value={BACKGROUNDS.some((item) => item.value === options.background) ? "#f3e8d8" : options.background}
                        onChange={(event) => set({ background: event.target.value })}
                        className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                      />
                    </label>
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <p id={`${numberingId}-label`} className="mb-2 text-sm font-semibold text-ink-950">
              {tr("Number the pieces")}
            </p>
            <Select
              id={numberingId}
              labelledBy={`${numberingId}-label`}
              value={numbering}
              options={NUMBERINGS.map((item) => ({ value: item.id, label: tr(item.label) }))}
              onChange={(value) => setNumbering(value as Numbering)}
            />
            <p className="mt-1.5 text-xs leading-snug text-ink-500">
              {numbering === "posting"
                ? tr("Post piece 1 first and the last piece last. Instagram shows the newest post at the top left.")
                : tr("Piece 1 is the top left, and the numbers run along each row.")}
            </p>
          </div>

          <div>
            <p className="text-sm font-semibold text-ink-950">{tr("File format")}</p>
            <div role="radiogroup" aria-label={tr("File format")} className="mt-2 flex gap-2">
              {(["png", "jpg"] as const).map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={format === item}
                  onClick={() => setFormat(item)}
                  className={`${chip(format === item)} !px-3 !py-1.5`}
                >
                  {item.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={tooFew || Boolean(issue) || saving !== null}
              onClick={() => void saveAll()}
              className="btn-primary"
            >
              {saving === "all" ? tr("Preparing…") : tr("Download all (ZIP)")}
            </button>
          </div>
          <div className="max-w-[12rem]">
            <PhotoDrop
              prompt={tr("Choose another picture")}
              hint={tr("or drop it here")}
              compact
              busy={reading}
              onFiles={(files) => void add(files)}
            />
          </div>
        </div>
      </div>

      {footer}
    </section>
  );
}
