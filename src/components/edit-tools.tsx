"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import { encodeAs, saveBlob } from "@/lib/browser-picture";
import { type Corner, MIN_CROP, clamp, moveRect, resizeRect } from "@/lib/crop-box";
import { msg } from "@/lib/i18n";
import {
  type ExportFormat,
  type Rect,
  MAX_PIXELS,
  MAX_SIDE,
  centeredCrop,
  crop,
  fitWithinLimits,
  flip,
  resize,
  rotate,
} from "@/lib/image-edit";

import { CanvasPreview, Choice, ExportPanel, NumberField, startFormat } from "./tool-parts";
import type { FileSample } from "@/lib/types";

import { PictureShell, type ShellApi, outputName } from "./picture-shell";

/**
 * The tools that change the shape of a picture: crop, resize, rotate and flip. Each is the middle of a PictureShell
 * (components/picture-shell.tsx), which supplies the drop box, the examples and the notices; the pixels are changed with
 * the functions of lib/image-edit.ts, on a canvas on the visitor's device.
 */

const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 };
const FREE = msg("Free");

/** What the controls and the preview sit in: the picture on the left, the controls on the right (below on a phone). */
function Layout({ preview, controls }: { preview: ReactNode; controls: ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <div className="min-w-0">{preview}</div>
      <div className="min-w-0 space-y-5">{controls}</div>
    </div>
  );
}

/** Saves a canvas in the chosen format, and says so when the browser could only make another one. */
function useSaver(slug: string, api: ShellApi) {
  const tr = useTr();
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  async function save(canvas: HTMLCanvasElement, format: ExportFormat, quality: number, name: (extension: string) => string, op: string) {
    if (saving) return;
    setSaving(true);
    setNote(null);
    api.report(null);
    try {
      const out = await encodeAs(canvas, format, quality / 100, tr);
      if (out.format !== format) setNote(tr("Your browser can't save WebP, so a PNG was saved instead."));
      saveBlob(out.blob, name(out.format));
      trackEvent("tool_success", { tool: slug, op, format: out.format });
    } catch (e) {
      api.report(e instanceof Error ? e.message : tr("Your browser couldn't save this image."));
      trackEvent("tool_fail", { tool: slug, op });
    } finally {
      setSaving(false);
    }
  }
  return { saving, note, save };
}

// ---- Crop ----

const RATIOS: { id: string; label: string; ratio: number | null }[] = [
  { id: "free", label: FREE, ratio: null },
  { id: "1:1", label: "1:1", ratio: 1 },
  { id: "4:5", label: "4:5", ratio: 4 / 5 },
  { id: "3:4", label: "3:4", ratio: 3 / 4 },
  { id: "2:3", label: "2:3", ratio: 2 / 3 },
  { id: "3:2", label: "3:2", ratio: 3 / 2 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "16:9", label: "16:9", ratio: 16 / 9 },
  { id: "9:16", label: "9:16", ratio: 9 / 16 },
  { id: "1.91:1", label: "1.91:1", ratio: 1.91 },
];

export function CropTool({ slug, api }: { slug: string; api: ShellApi }) {
  const tr = useTr();
  const picture = api.pictures[0];
  const { canvas } = picture;
  const startRatio = typeof api.initial?.ratio === "string" ? api.initial.ratio : "free";
  const [ratioId, setRatioId] = useState(RATIOS.some((item) => item.id === startRatio) ? startRatio : "free");
  const startValue = RATIOS.find((item) => item.id === ratioId)?.ratio ?? null;
  const [rect, setRect] = useState<Rect>(() => (startValue ? centeredCrop(canvas.width, canvas.height, startValue) : FULL));
  const [format, setFormat] = useState<ExportFormat>(startFormat(picture.type));
  const [quality, setQuality] = useState(92);
  const [draft, setDraft] = useState<{ w?: string; h?: string }>({});
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: "move" | Corner; start: Rect; x: number; y: number; width: number; height: number } | null>(null);
  const { saving, note, save } = useSaver(slug, api);

  const ratio = RATIOS.find((item) => item.id === ratioId)?.ratio ?? null;
  const pixels = { w: Math.max(1, Math.round(rect.w * canvas.width)), h: Math.max(1, Math.round(rect.h * canvas.height)) };
  const cropped = rect.w < 0.999 || rect.h < 0.999;

  function pickRatio(id: string) {
    setRatioId(id);
    setDraft({});
    const wanted = RATIOS.find((item) => item.id === id)?.ratio;
    if (wanted) setRect(centeredCrop(canvas.width, canvas.height, wanted));
  }

  function onDown(event: ReactPointerEvent, kind: "move" | Corner) {
    if (!box.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const bounds = box.current.getBoundingClientRect();
    drag.current = { kind, start: rect, x: event.clientX, y: event.clientY, width: bounds.width, height: bounds.height };
    setDraft({});
  }

  function onMove(event: ReactPointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = (event.clientX - d.x) / d.width;
    const dy = (event.clientY - d.y) / d.height;
    setRect(d.kind === "move" ? moveRect(d.start, dx, dy) : resizeRect(d.start, d.kind, dx, dy, ratio, canvas.width, canvas.height));
  }

  const endDrag = () => {
    drag.current = null;
  };

  /** Types a width or a height in pixels: the box takes that size and keeps its top left corner where it can. */
  function typeSize(side: "w" | "h", text: string) {
    const digits = text.replace(/\D/g, "").slice(0, 5);
    setDraft({ [side]: digits });
    const value = Number(digits);
    if (!value) return;
    let w = side === "w" ? value / canvas.width : rect.w;
    let h = side === "h" ? value / canvas.height : rect.h;
    if (ratio) {
      if (side === "w") h = (w * canvas.width) / (ratio * canvas.height);
      else w = (h * canvas.height * ratio) / canvas.width;
      const fit = Math.min(1, 1 / w, 1 / h);
      w *= fit;
      h *= fit;
    }
    w = clamp(w, MIN_CROP, 1);
    h = clamp(h, MIN_CROP, 1);
    setRect({ x: Math.min(rect.x, 1 - w), y: Math.min(rect.y, 1 - h), w, h });
  }

  const result = useMemo(() => (cropped ? crop(canvas, rect) : canvas), [canvas, rect, cropped]);

  return (
    <Layout
      preview={
        <>
          <CanvasPreview canvas={canvas} label={tr("The picture with the crop box on it")} boxRef={box}>
            {/* What is outside the box is darkened. It is clipped to the picture; the handles below are not. */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div
                className="absolute shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
                style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
              />
            </div>
            <div className="absolute inset-0 touch-none">
              <div
                onPointerDown={(event) => onDown(event, "move")}
                onPointerMove={onMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                className="absolute cursor-move border-2 border-white outline outline-1 outline-black/40"
                style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
              >
                {(["nw", "ne", "sw", "se"] as const).map((corner) => (
                  <span
                    key={corner}
                    role="presentation"
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      onDown(event, corner);
                    }}
                    onPointerMove={onMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    className={`absolute h-7 w-7 ${
                      corner === "nw"
                        ? "-left-3.5 -top-3.5 cursor-nwse-resize"
                        : corner === "ne"
                          ? "-right-3.5 -top-3.5 cursor-nesw-resize"
                          : corner === "sw"
                            ? "-bottom-3.5 -left-3.5 cursor-nesw-resize"
                            : "-bottom-3.5 -right-3.5 cursor-nwse-resize"
                    }`}
                  >
                    <span className="absolute left-1/2 top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-sm border border-ink-400 bg-white" />
                  </span>
                ))}
              </div>
            </div>
          </CanvasPreview>
          <p className="mt-3 text-center text-sm text-ink-700">
            {tr("Crop: {width} × {height} px, from a picture of {fullWidth} × {fullHeight} px", {
              width: pixels.w,
              height: pixels.h,
              fullWidth: canvas.width,
              fullHeight: canvas.height,
            })}
          </p>
          <p className="mt-1 text-center text-xs text-ink-500">{tr("Drag the box or its corners on the picture.")}</p>
        </>
      }
      controls={
        <>
          <div>
            <p className="text-sm font-semibold text-ink-950">{tr("Shape")}</p>
            <div role="radiogroup" aria-label={tr("Shape")} className="mt-2 flex flex-wrap gap-2">
              {RATIOS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={ratioId === item.id}
                  onClick={() => pickRatio(item.id)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                    ratioId === item.id ? "border-ink-950 bg-ink-950 text-white" : "border-ink-300 bg-white text-ink-900 hover:border-ink-500"
                  }`}
                >
                  {item.id === "free" ? tr(item.label) : item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={tr("Width")} value={draft.w ?? String(pixels.w)} onChange={(value) => typeSize("w", value)} onBlur={() => setDraft({})} suffix="px" />
            <NumberField label={tr("Height")} value={draft.h ?? String(pixels.h)} onChange={(value) => typeSize("h", value)} onBlur={() => setDraft({})} suffix="px" />
          </div>
          <button
            type="button"
            disabled={!cropped && ratioId === "free"}
            onClick={() => {
              setRatioId("free");
              setRect(FULL);
              setDraft({});
            }}
            className="btn-secondary w-full !py-2"
          >
            {tr("Reset the box")}
          </button>
          <ExportPanel
            format={format}
            onFormat={setFormat}
            quality={quality}
            onQuality={setQuality}
            saving={saving}
            note={note}
            label={tr("Download the crop")}
            onSave={() => void save(result, format, quality, (extension) => outputName(picture, "cropped", extension), "crop")}
          />
        </>
      }
    />
  );
}

// ---- Resize ----

const LONGEST_SIDES = [640, 1080, 1280, 1600, 1920, 2048];
const PERCENTS = [25, 50, 75, 90];

export function ResizeTool({ slug, api }: { slug: string; api: ShellApi }) {
  const tr = useTr();
  const picture = api.pictures[0];
  const { canvas } = picture;
  const [by, setBy] = useState<"pixels" | "percent">(api.initial?.by === "percent" ? "percent" : "pixels");
  const [width, setWidth] = useState(String(api.initial?.width ?? canvas.width));
  const [height, setHeight] = useState(String(api.initial?.height ?? canvas.height));
  const [percent, setPercent] = useState(String(api.initial?.percent ?? 50));
  const [lock, setLock] = useState(true);
  const [format, setFormat] = useState<ExportFormat>(startFormat(picture.type));
  const [quality, setQuality] = useState(92);
  const { saving, note, save } = useSaver(slug, api);

  const wanted = useMemo(() => {
    if (by === "percent") {
      const p = Number(percent.replace(",", "."));
      if (!Number.isFinite(p) || p <= 0) return null;
      return { w: Math.max(1, Math.round((canvas.width * p) / 100)), h: Math.max(1, Math.round((canvas.height * p) / 100)) };
    }
    const w = Number(width);
    const h = Number(height);
    return w >= 1 && h >= 1 ? { w, h } : null;
  }, [by, percent, width, height, canvas]);
  const size = useMemo(() => (wanted ? fitWithinLimits(wanted.w, wanted.h) : null), [wanted]);
  const limited = Boolean(wanted && size && (size.width !== wanted.w || size.height !== wanted.h));
  const preview = useMemo(() => (size ? resize(canvas, size.width, size.height) : canvas), [canvas, size]);

  function typeSize(side: "w" | "h", text: string) {
    const digits = text.replace(/\D/g, "").slice(0, 5);
    const value = Number(digits);
    if (!lock || !value) {
      if (side === "w") setWidth(digits);
      else setHeight(digits);
      return;
    }
    if (side === "w") {
      setWidth(digits);
      setHeight(String(Math.max(1, Math.round((value * canvas.height) / canvas.width))));
    } else {
      setHeight(digits);
      setWidth(String(Math.max(1, Math.round((value * canvas.width) / canvas.height))));
    }
  }

  function longestSide(side: number) {
    const scale = side / Math.max(canvas.width, canvas.height);
    setBy("pixels");
    setWidth(String(Math.max(1, Math.round(canvas.width * scale))));
    setHeight(String(Math.max(1, Math.round(canvas.height * scale))));
  }

  return (
    <Layout
      preview={
        <>
          <CanvasPreview canvas={preview} label={tr("The resized picture")} />
          <p className="mt-3 text-center text-sm text-ink-700">
            {size
              ? tr("{width} × {height} px, from {fullWidth} × {fullHeight} px", {
                  width: size.width,
                  height: size.height,
                  fullWidth: canvas.width,
                  fullHeight: canvas.height,
                })
              : tr("Enter a width and a height above zero.")}
          </p>
          {limited && (
            <p className="mt-1 text-center text-xs text-ink-500">
              {tr("Pictures are kept within {side} px on the longest side and {pixels} million pixels, which is the most a browser can reliably handle.", {
                side: MAX_SIDE,
                pixels: MAX_PIXELS / 1_000_000,
              })}
            </p>
          )}
        </>
      }
      controls={
        <>
          <Choice
            label={tr("Resize by")}
            options={[
              { value: "pixels", label: tr("Pixels") },
              { value: "percent", label: tr("Percent") },
            ]}
            value={by}
            onChange={setBy}
          />
          {by === "pixels" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <NumberField label={tr("Width")} value={width} onChange={(value) => typeSize("w", value)} suffix="px" />
                <NumberField label={tr("Height")} value={height} onChange={(value) => typeSize("h", value)} suffix="px" />
              </div>
              <label className="flex items-center gap-2 text-sm text-ink-800">
                <input type="checkbox" checked={lock} onChange={(event) => setLock(event.target.checked)} className="h-4 w-4 accent-brand-600" />
                {tr("Keep the aspect ratio")}
              </label>
              <div>
                <p className="text-sm font-semibold text-ink-950">{tr("Longest side")}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {LONGEST_SIDES.map((side) => (
                    <li key={side}>
                      <button
                        type="button"
                        onClick={() => longestSide(side)}
                        className="rounded-lg border border-ink-300 bg-white px-2.5 py-1 text-sm font-medium text-ink-900 transition hover:border-ink-500"
                      >
                        {side} px
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <>
              <NumberField label={tr("Percent of the original size")} value={percent} onChange={setPercent} suffix="%" />
              <ul className="flex flex-wrap gap-2">
                {PERCENTS.map((value) => (
                  <li key={value}>
                    <button
                      type="button"
                      onClick={() => setPercent(String(value))}
                      className="rounded-lg border border-ink-300 bg-white px-2.5 py-1 text-sm font-medium text-ink-900 transition hover:border-ink-500"
                    >
                      {value}%
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {size && (size.width > canvas.width || size.height > canvas.height) && (
            <p className="rounded-lg border border-ink-200 bg-ink-50 p-3 text-xs text-ink-700">
              {tr("Making a picture larger stretches the pixels it has. It does not add detail.")}
            </p>
          )}
          <ExportPanel
            format={format}
            onFormat={setFormat}
            quality={quality}
            onQuality={setQuality}
            saving={saving || !size}
            note={note}
            label={tr("Download the resized picture")}
            onSave={() => size && void save(preview, format, quality, (extension) => outputName(picture, `${size.width}x${size.height}`, extension), "resize")}
          />
        </>
      }
    />
  );
}

// ---- Rotate and flip ----

const TURNS: { id: string; label: string; apply: (canvas: HTMLCanvasElement) => HTMLCanvasElement }[] = [
  { id: "left", label: msg("Rotate left"), apply: (canvas) => rotate(canvas, "left") },
  { id: "right", label: msg("Rotate right"), apply: (canvas) => rotate(canvas, "right") },
  { id: "half", label: msg("Rotate 180°"), apply: (canvas) => rotate(rotate(canvas, "right"), "right") },
  { id: "horizontal", label: msg("Flip horizontally"), apply: (canvas) => flip(canvas, "horizontal") },
  { id: "vertical", label: msg("Flip vertically"), apply: (canvas) => flip(canvas, "vertical") },
];

export function FlipTool({ slug, api }: { slug: string; api: ShellApi }) {
  const tr = useTr();
  const picture = api.pictures[0];
  const [current, setCurrent] = useState(picture.canvas);
  const [changes, setChanges] = useState(0);
  const [format, setFormat] = useState<ExportFormat>(startFormat(picture.type));
  const [quality, setQuality] = useState(92);
  const { saving, note, save } = useSaver(slug, api);

  function apply(id: string) {
    const step = TURNS.find((item) => item.id === id);
    if (!step) return;
    api.report(null);
    try {
      setCurrent((canvas) => step.apply(canvas));
      setChanges((count) => count + 1);
    } catch (e) {
      api.report(e instanceof Error ? e.message : tr("Your browser couldn't process this image."));
    }
  }

  return (
    <Layout
      preview={
        <>
          <CanvasPreview canvas={current} label={tr("The picture after your changes")} />
          <p className="mt-3 text-center text-sm text-ink-700">{tr("{width} × {height} px", { width: current.width, height: current.height })}</p>
        </>
      }
      controls={
        <>
          <div>
            <p className="text-sm font-semibold text-ink-950">{tr("Rotate and flip")}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TURNS.map((item) => (
                <button key={item.id} type="button" onClick={() => apply(item.id)} className="btn-secondary !px-3 !py-2">
                  {tr(item.label)}
                </button>
              ))}
              <button
                type="button"
                disabled={changes === 0}
                onClick={() => {
                  setCurrent(picture.canvas);
                  setChanges(0);
                }}
                className="btn-secondary !px-3 !py-2"
              >
                {tr("Undo all")}
              </button>
            </div>
          </div>
          <ExportPanel
            format={format}
            onFormat={setFormat}
            quality={quality}
            onQuality={setQuality}
            saving={saving}
            note={note}
            onSave={() => void save(current, format, quality, (extension) => outputName(picture, changes > 0 ? "edited" : "", extension), "flip")}
          />
        </>
      }
    />
  );
}

interface EngineProps {
  slug: string;
  prompt: string;
  samples?: FileSample[];
}

export function CropEngine({ slug, prompt, samples }: EngineProps) {
  return (
    <PictureShell slug={slug} prompt={prompt} samples={samples}>
      {(api) => <CropTool slug={slug} api={api} />}
    </PictureShell>
  );
}

export function ResizeEngine({ slug, prompt, samples }: EngineProps) {
  return (
    <PictureShell slug={slug} prompt={prompt} samples={samples}>
      {(api) => <ResizeTool slug={slug} api={api} />}
    </PictureShell>
  );
}

export function FlipEngine({ slug, prompt, samples }: EngineProps) {
  return (
    <PictureShell slug={slug} prompt={prompt} samples={samples}>
      {(api) => <FlipTool slug={slug} api={api} />}
    </PictureShell>
  );
}
