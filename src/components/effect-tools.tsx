"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import { encodeAs, saveBlob } from "@/lib/browser-picture";
import type { BrowserConfig } from "@/lib/browser-tools";
import {
  type PaletteColor,
  type Rgb,
  palette,
  pixelAt,
  readableCopy,
  rgbToCss,
  rgbToHex,
  rgbToHslCss,
  textOn,
} from "@/lib/colors";
import { COLOR_LEVELS, LOOKS, applyLook, colorCount, lookById, pixelate } from "@/lib/filters";
import { msg } from "@/lib/i18n";
import { type ExportFormat, shrink } from "@/lib/image-edit";
import type { FileSample } from "@/lib/types";

import { PictureShell, type ShellApi, outputName } from "./picture-shell";
import { CanvasPreview, Choice, ExportPanel, Slider, startFormat } from "./tool-parts";

/**
 * The tools that read or restyle the pixels of one picture: the color picker, pixelate, and the look filters (black and
 * white, sepia, faded film). Each is the middle of a PictureShell; the work is done on a canvas on the visitor's device.
 */

function Layout({ preview, controls }: { preview: ReactNode; controls: ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <div className="min-w-0">{preview}</div>
      <div className="min-w-0 space-y-5">{controls}</div>
    </div>
  );
}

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

// ---- Color picker ----

const MAX_PICKS = 12;

interface Pick {
  id: number;
  color: Rgb;
  /** Where on the picture, as a share of its width and height. */
  fx: number;
  fy: number;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** One color with its three spellings; tapping a spelling copies it. */
function ColorCard({
  color,
  onCopy,
  copied,
  onRemove,
}: {
  color: Rgb;
  onCopy: (text: string) => void;
  copied: string | null;
  onRemove?: () => void;
}) {
  const tr = useTr();
  const values = [rgbToHex(color), rgbToCss(color), rgbToHslCss(color)];
  return (
    <div className="flex gap-3">
      <span
        aria-hidden
        className="h-[4.5rem] w-14 shrink-0 rounded-lg border border-ink-200"
        style={{ backgroundColor: rgbToHex(color) }}
      />
      <ul className="min-w-0 flex-1 space-y-1">
        {values.map((value) => (
          <li key={value}>
            <button
              type="button"
              onClick={() => onCopy(value)}
              title={tr("Copy")}
              className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-0.5 text-left font-mono text-sm text-ink-950 transition hover:bg-ink-100"
            >
              <span className="truncate">{value}</span>
              <span className="shrink-0 font-sans text-xs text-ink-500">{copied === value ? tr("Copied") : tr("Copy")}</span>
            </button>
          </li>
        ))}
      </ul>
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={tr("Remove this color")} className="self-start rounded-md px-1.5 text-lg leading-none text-ink-500 hover:text-ink-950">
          ×
        </button>
      )}
    </div>
  );
}

const PALETTE_SIZES = [4, 6, 8, 10];

export function ColorsTool({ slug, api }: { slug: string; api: ShellApi }) {
  const tr = useTr();
  const picture = api.pictures[0];
  const readable = useMemo(() => readableCopy(picture.canvas), [picture.canvas]);
  const [count, setCount] = useState(6);
  const colors = useMemo<PaletteColor[]>(() => palette(readable, count), [readable, count]);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [live, setLive] = useState<{ color: Rgb; fx: number; fy: number } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const nextId = useRef(1);
  const pressed = useRef(false);

  const latest = picks[picks.length - 1];
  const shown = live?.color ?? latest?.color ?? null;

  function read(event: ReactPointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const fx = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
    const fy = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
    const color = pixelAt(readable, Math.min(readable.width - 1, fx * readable.width), Math.min(readable.height - 1, fy * readable.height));
    return color ? { color, fx, fy } : null;
  }

  function onDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pressed.current = true;
    setLive(read(event));
  }

  function onMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" && !pressed.current) return;
    setLive(read(event));
  }

  function onUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pressed.current) return;
    pressed.current = false;
    const spot = read(event);
    setLive(null);
    if (!spot) return;
    const id = nextId.current++;
    setPicks((list) => [...list, { id, ...spot }].slice(-MAX_PICKS));
  }

  async function copy(text: string, op: string) {
    const ok = await copyText(text);
    setCopyFailed(!ok);
    if (!ok) return;
    setCopied(text);
    trackEvent("tool_success", { tool: slug, op });
    window.setTimeout(() => setCopied((current) => (current === text ? null : current)), 1600);
  }

  const paletteText = colors.map((color) => rgbToHex(color)).join(", ");

  return (
    <Layout
      preview={
        <>
          <CanvasPreview canvas={picture.canvas} label={tr("The picture. Click or tap it to pick a color.")}>
            <div
              className="absolute inset-0 cursor-crosshair touch-none"
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={() => {
                pressed.current = false;
                setLive(null);
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse" && !pressed.current) setLive(null);
              }}
            >
              {picks.map((pick, index) => (
                <span
                  key={pick.id}
                  aria-hidden
                  className="pointer-events-none absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold leading-none shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)]"
                  style={{ left: `${pick.fx * 100}%`, top: `${pick.fy * 100}%`, backgroundColor: rgbToHex(pick.color), color: textOn(pick.color) }}
                >
                  {index + 1}
                </span>
              ))}
              {live && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)]"
                  style={{ left: `${live.fx * 100}%`, top: `${live.fy * 100}%`, backgroundColor: rgbToHex(live.color) }}
                />
              )}
            </div>
          </CanvasPreview>
          <p className="mt-3 text-center text-sm text-ink-700">{tr("Click or tap the picture to pick a color. Pick as many as you like.")}</p>
        </>
      }
      controls={
        <>
          <div aria-live="polite">
            <p className="text-sm font-semibold text-ink-950">{live ? tr("Under your pointer") : tr("Picked color")}</p>
            <div className="mt-2">
              {shown ? (
                <ColorCard color={shown} copied={copied} onCopy={(text) => void copy(text, "copy")} />
              ) : (
                <p className="rounded-lg border border-dashed border-ink-300 p-3 text-sm text-ink-500">{tr("Nothing picked yet. Click the picture.")}</p>
              )}
            </div>
            {copyFailed && <p className="mt-2 text-xs text-red-700">{tr("Your browser blocked copying. Select the text and copy it yourself.")}</p>}
          </div>

          {picks.length > 0 && (
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-ink-950">{tr("Colors you picked")}</p>
                <button type="button" onClick={() => setPicks([])} className="text-xs font-medium text-ink-600 underline hover:text-ink-950">
                  {tr("Clear")}
                </button>
              </div>
              <ul className="mt-2 flex flex-wrap gap-2">
                {picks.map((pick, index) => (
                  <li key={pick.id}>
                    <button
                      type="button"
                      onClick={() => void copy(rgbToHex(pick.color), "copy")}
                      title={rgbToHex(pick.color)}
                      aria-label={tr("{number}: {hex}, copy it", { number: index + 1, hex: rgbToHex(pick.color) })}
                      className="flex h-10 min-w-10 items-center justify-center rounded-lg border border-ink-200 px-1.5 font-mono text-[11px] font-semibold"
                      style={{ backgroundColor: rgbToHex(pick.color), color: textOn(pick.color) }}
                    >
                      {index + 1}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => void copy(picks.map((pick) => rgbToHex(pick.color)).join(", "), "copy_picks")}
                className="btn-secondary mt-3 w-full !py-2"
              >
                {copied === picks.map((pick) => rgbToHex(pick.color)).join(", ") ? tr("Copied") : tr("Copy the picked colors")}
              </button>
            </div>
          )}

          <div>
            <Choice
              label={tr("Colors of the picture")}
              options={PALETTE_SIZES.map((value) => ({ value, label: String(value) }))}
              value={count}
              onChange={setCount}
            />
            {colors.length === 0 ? (
              <p className="mt-3 text-sm text-ink-500">{tr("This picture is see-through everywhere, so it has no colors to list.")}</p>
            ) : (
              <>
                <div className="mt-3 flex h-12 overflow-hidden rounded-lg border border-ink-200">
                  {colors.map((color) => (
                    <button
                      key={rgbToHex(color)}
                      type="button"
                      onClick={() => void copy(rgbToHex(color), "copy_palette")}
                      title={rgbToHex(color)}
                      aria-label={tr("{hex}, copy it", { hex: rgbToHex(color) })}
                      className="h-full min-w-0 transition hover:opacity-90"
                      style={{ backgroundColor: rgbToHex(color), flexGrow: Math.max(color.share, 0.08) }}
                    />
                  ))}
                </div>
                <ul className="mt-3 space-y-1">
                  {colors.map((color) => (
                    <li key={rgbToHex(color)}>
                      <button
                        type="button"
                        onClick={() => void copy(rgbToHex(color), "copy_palette")}
                        className="flex w-full items-center gap-3 rounded-md px-1.5 py-1 text-left transition hover:bg-ink-100"
                      >
                        <span aria-hidden className="h-5 w-5 shrink-0 rounded border border-ink-200" style={{ backgroundColor: rgbToHex(color) }} />
                        <span className="font-mono text-sm text-ink-950">{rgbToHex(color)}</span>
                        <span className="ml-auto text-xs tabular-nums text-ink-500">
                          {copied === rgbToHex(color) ? tr("Copied") : `${Math.max(1, Math.round(color.share * 100))}%`}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => void copy(paletteText, "copy_palette")} className="btn-secondary mt-3 w-full !py-2">
                  {copied === paletteText ? tr("Copied") : tr("Copy the palette")}
                </button>
              </>
            )}
          </div>
        </>
      }
    />
  );
}

// ---- Pixelate ----

export function PixelateTool({ slug, api }: { slug: string; api: ShellApi }) {
  const tr = useTr();
  const picture = api.pictures[0];
  const startBlocks = typeof api.initial?.blocks === "number" ? api.initial.blocks : 40;
  const [blocks, setBlocks] = useState(Math.min(200, Math.max(8, startBlocks)));
  const [levels, setLevels] = useState<number>(typeof api.initial?.levels === "number" ? api.initial.levels : 0);
  const [small, setSmall] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [quality, setQuality] = useState(92);
  const { saving, note, save } = useSaver(slug, api);

  const source = useMemo(() => shrink(picture.canvas, 900), [picture.canvas]);
  const preview = useMemo(() => pixelate(source, blocks, levels), [source, blocks, levels]);

  const longer = Math.max(picture.canvas.width, picture.canvas.height);
  const across = Math.max(2, Math.min(blocks, longer));
  const grid = {
    w: Math.max(1, Math.round((picture.canvas.width * across) / longer)),
    h: Math.max(1, Math.round((picture.canvas.height * across) / longer)),
  };

  return (
    <Layout
      preview={
        <>
          <CanvasPreview canvas={preview} label={tr("The pixelated picture")} />
          <p className="mt-3 text-center text-sm text-ink-700">{tr("{width} × {height} blocks", { width: grid.w, height: grid.h })}</p>
        </>
      }
      controls={
        <>
          <Slider label={tr("Blocks across the longer side")} value={blocks} min={8} max={200} onChange={setBlocks} />
          <p className="-mt-3 text-xs text-ink-500">{tr("Fewer blocks make bigger, blockier pixels.")}</p>
          <Choice
            label={tr("Colors")}
            options={[...COLOR_LEVELS].map((value) => ({
              value,
              label: value === 0 ? tr("All colors") : tr("{count} colors", { count: colorCount(value) }),
            }))}
            value={levels}
            onChange={setLevels}
          />
          <Choice
            label={tr("Save as")}
            options={[
              { value: "full", label: tr("Full size") },
              { value: "small", label: tr("One pixel per block") },
            ]}
            value={small ? "small" : "full"}
            onChange={(value) => setSmall(value === "small")}
          />
          <ExportPanel
            format={format}
            onFormat={setFormat}
            quality={quality}
            onQuality={setQuality}
            saving={saving}
            note={note}
            onSave={() => void save(pixelate(picture.canvas, blocks, levels, small), format, quality, (extension) => outputName(picture, "pixelated", extension), "pixelate")}
          />
        </>
      }
    />
  );
}

// ---- Looks: black and white, sepia, faded film ----

const LOOK_LABELS: Record<string, string> = {
  classic: msg("Black and white"),
  contrast: msg("High contrast"),
  soft: msg("Soft gray"),
  noir: msg("Film noir"),
  sepia: msg("Sepia"),
  faded: msg("Faded film"),
  warm: msg("Warm 70s"),
  oldphoto: msg("Old photo"),
};

const BLACK_AND_WHITE = ["classic", "contrast", "soft", "noir"];

export function FilterTool({ slug, api, config }: { slug: string; api: ShellApi; config?: BrowserConfig }) {
  const tr = useTr();
  const picture = api.pictures[0];
  const ids = useMemo(() => {
    const looks = config?.looks;
    const wanted = Array.isArray(looks) ? looks : BLACK_AND_WHITE;
    const known = wanted.filter((id) => lookById(id));
    return known.length > 0 ? known : BLACK_AND_WHITE;
  }, [config]);
  const [lookId, setLookId] = useState(typeof api.initial?.look === "string" && ids.includes(api.initial.look) ? api.initial.look : ids[0]);
  const preset = lookById(lookId) ?? LOOKS[0];
  const [intensity, setIntensity] = useState(100);
  const [grain, setGrain] = useState(preset.grain);
  const [vignette, setVignette] = useState(preset.vignette);
  const [original, setOriginal] = useState(false);
  const [format, setFormat] = useState<ExportFormat>(startFormat(picture.type));
  const [quality, setQuality] = useState(92);
  const { saving, note, save } = useSaver(slug, api);

  const source = useMemo(() => shrink(picture.canvas, 900), [picture.canvas]);
  const preview = useMemo(
    () => applyLook(source, preset.look, { intensity, grain, vignette }),
    [source, preset, intensity, grain, vignette],
  );

  function pick(id: string) {
    const next = lookById(id);
    if (!next) return;
    setLookId(id);
    setGrain(next.grain);
    setVignette(next.vignette);
    setIntensity(100);
  }

  return (
    <Layout
      preview={
        <>
          <CanvasPreview canvas={original ? source : preview} label={original ? tr("The original picture") : tr("The picture with the look applied")} />
          <label className="mt-3 flex items-center justify-center gap-2 text-sm text-ink-800">
            <input type="checkbox" checked={original} onChange={(event) => setOriginal(event.target.checked)} className="h-4 w-4 accent-brand-600" />
            {tr("Show the original")}
          </label>
        </>
      }
      controls={
        <>
          <Choice
            label={tr("Look")}
            options={ids.map((id) => ({ value: id, label: tr(LOOK_LABELS[id] ?? id) }))}
            value={lookId}
            onChange={pick}
          />
          <Slider label={tr("Strength")} value={intensity} min={0} max={100} onChange={setIntensity} suffix="%" />
          <Slider label={tr("Grain")} value={grain} min={0} max={100} onChange={setGrain} />
          <Slider label={tr("Dark edges")} value={vignette} min={0} max={100} onChange={setVignette} />
          <ExportPanel
            format={format}
            onFormat={setFormat}
            quality={quality}
            onQuality={setQuality}
            saving={saving}
            note={note}
            onSave={() =>
              void save(
                applyLook(picture.canvas, preset.look, { intensity, grain, vignette }),
                format,
                quality,
                (extension) => outputName(picture, lookId === "classic" ? "black-and-white" : lookId, extension),
                "filter",
              )
            }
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
  config?: BrowserConfig;
}

export function ColorsEngine({ slug, prompt, samples }: EngineProps) {
  return (
    <PictureShell slug={slug} prompt={prompt} samples={samples}>
      {(api) => <ColorsTool slug={slug} api={api} />}
    </PictureShell>
  );
}

export function PixelateEngine({ slug, prompt, samples }: EngineProps) {
  return (
    <PictureShell slug={slug} prompt={prompt} samples={samples}>
      {(api) => <PixelateTool slug={slug} api={api} />}
    </PictureShell>
  );
}

export function FilterEngine({ slug, prompt, samples, config }: EngineProps) {
  return (
    <PictureShell slug={slug} prompt={prompt} samples={samples}>
      {(api) => <FilterTool slug={slug} api={api} config={config} />}
    </PictureShell>
  );
}
