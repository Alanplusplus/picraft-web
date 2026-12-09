"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import type { Tr } from "@/lib/i18n";
import {
  MAX_TEMPLATE_PIXELS,
  buildTemplateSvg,
  formatBytes,
  presetRules,
  presetTarget,
  presetTargetLabel,
  ratioLabel,
  runChecks,
  type Check,
  type CheckStatus,
  type ImageFormat,
  type ImageInfo,
  type SizePreset,
} from "@/lib/size-presets";

import type { CheckerSample } from "@/lib/types";

import { TileStrip } from "./sample-stage";
import { Select } from "./select";
import { TrackedLink } from "./tracked-link";

/** Longest side of the reduced copy used to look at the pixels. */
const SAMPLE_SIDE = 400;
const TOOL_ID = "image_size_checker";

interface Loaded {
  url: string;
  name: string;
  info: ImageInfo;
  /** One of the example pictures, not the visitor's own. */
  example?: boolean;
}

function detectFormat(file: File): ImageFormat {
  const type = file.type.toLowerCase();
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  if (type === "image/jpeg" || (!type && (extension === "jpg" || extension === "jpeg"))) return "jpg";
  if (type === "image/png" || (!type && extension === "png")) return "png";
  if (type === "image/webp" || (!type && extension === "webp")) return "webp";
  if (type === "image/gif" || (!type && extension === "gif")) return "gif";
  if (type === "image/tiff" || (!type && (extension === "tif" || extension === "tiff"))) return "tiff";
  return "other";
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The browser could not open this file."));
    image.src = url;
  });
}

/**
 * Looks at a reduced copy of the image: how much of it is transparent, how much of the border is pure
 * white (transparent pixels count as white, as they would on a white page), and how far the non-white
 * content spreads across the frame.
 */
function samplePixels(image: HTMLImageElement, width: number, height: number) {
  const scale = Math.min(1, SAMPLE_SIDE / Math.max(width, height));
  const sw = Math.max(1, Math.round(width * scale));
  const sh = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return { transparentShare: 0, whiteBorderShare: 0, fill: 0 };
  context.drawImage(image, 0, 0, sw, sh);
  const data = context.getImageData(0, 0, sw, sh).data;

  const ring = Math.max(1, Math.round(Math.min(sw, sh) * 0.01));
  let transparent = 0;
  let border = 0;
  let whiteBorder = 0;
  let minX = sw;
  let maxX = -1;
  let minY = sh;
  let maxY = -1;

  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4;
      const alpha = data[i + 3];
      if (alpha < 250) transparent++;
      const mix = (channel: number) => (channel * alpha + 255 * (255 - alpha)) / 255;
      const lowest = Math.min(mix(data[i]), mix(data[i + 1]), mix(data[i + 2]));
      if (lowest < 245) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      if (x < ring || y < ring || x >= sw - ring || y >= sh - ring) {
        border++;
        if (lowest >= 250) whiteBorder++;
      }
    }
  }

  const fill = maxX < 0 ? 0 : Math.max((maxX - minX + 1) / sw, (maxY - minY + 1) / sh);
  return { transparentShare: transparent / (sw * sh), whiteBorderShare: border === 0 ? 0 : whiteBorder / border, fill };
}

async function readImage(file: File): Promise<Loaded> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) throw new Error("This file has no pixel size, so it cannot be checked.");
    return {
      url,
      name: file.name,
      info: { width, height, bytes: file.size, format: detectFormat(file), ...samplePixels(image, width, height) },
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function overall(checks: Check[]): CheckStatus {
  if (checks.some((check) => check.status === "fail")) return "fail";
  if (checks.some((check) => check.status === "warn")) return "warn";
  return "pass";
}

const STATUS_STYLE: Record<CheckStatus, { box: string; badge: string; symbol: string }> = {
  pass: { box: "border-emerald-200 bg-emerald-50", badge: "bg-emerald-600 text-white", symbol: "✓" },
  warn: { box: "border-amber-200 bg-amber-50", badge: "bg-amber-500 text-white", symbol: "!" },
  fail: { box: "border-red-200 bg-red-50", badge: "bg-red-600 text-white", symbol: "✕" },
};

function statusWord(tr: Tr, status: CheckStatus) {
  if (status === "pass") return tr("Pass");
  if (status === "warn") return tr("Check");
  return tr("Fix");
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function downloadTemplate(preset: SizePreset, kind: "png" | "svg", tr: Tr) {
  const svg = buildTemplateSvg(preset, tr);
  const target = presetTarget(preset);
  if (!svg || !target) return;
  const base = `picraft-${preset.id}-${target.width}x${target.height}-guide`;
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  if (kind === "svg") {
    saveBlob(svgBlob, `${base}.svg`);
    return;
  }
  const url = URL.createObjectURL(svgBlob);
  try {
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    canvas.getContext("2d")?.drawImage(image, 0, 0, target.width, target.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) saveBlob(blob, `${base}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Guide lines drawn over the preview. Print presets assume the image is the whole file, bleed included. */
function Overlay({ preset }: { preset: SizePreset }) {
  if (preset.print) {
    const { trimWidth, trimHeight, bleed, safe = 0 } = preset.print;
    const totalW = trimWidth + 2 * bleed;
    const totalH = trimHeight + 2 * bleed;
    const bx = (bleed / totalW) * 100;
    const by = (bleed / totalH) * 100;
    const sx = ((bleed + safe) / totalW) * 100;
    const sy = ((bleed + safe) / totalH) * 100;
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        <div
          className="absolute border-2 border-black/80"
          style={{ left: `${bx}%`, right: `${bx}%`, top: `${by}%`, bottom: `${by}%`, boxShadow: "0 0 0 9999px rgba(244, 63, 94, 0.22)" }}
        />
        {safe > 0 && (
          <div
            className="absolute border-2 border-dashed border-blue-600"
            style={{ left: `${sx}%`, right: `${sx}%`, top: `${sy}%`, bottom: `${sy}%` }}
          />
        )}
      </div>
    );
  }
  if (!preset.zones?.length) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {preset.zones.map((zone) => {
        const avoid = zone.kind === "avoid";
        return (
          <div
            key={zone.label}
            className={`absolute flex items-center justify-center border-2 border-dashed text-[10px] font-semibold leading-tight sm:text-xs ${
              avoid ? "border-red-600 bg-red-500/20 text-red-800" : "border-emerald-600 bg-emerald-500/15 text-emerald-800"
            }`}
            style={{ left: `${zone.x * 100}%`, top: `${zone.y * 100}%`, width: `${zone.width * 100}%`, height: `${zone.height * 100}%` }}
          >
            <span className="rounded bg-white/80 px-1">{zone.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function Legend({ preset }: { preset: SizePreset }) {
  const tr = useTr();
  const item = "inline-flex items-center gap-1.5";
  if (preset.print) {
    return (
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
        <span className={item}>
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-300" /> {tr("Bleed")}
        </span>
        <span className={item}>
          <span className="h-2.5 w-2.5 rounded-sm border-2 border-black/80" /> {tr("Trim (final cut)")}
        </span>
        {(preset.print.safe ?? 0) > 0 && (
          <span className={item}>
            <span className="h-2.5 w-2.5 rounded-sm border-2 border-dashed border-blue-600" /> {tr("Safe area")}
          </span>
        )}
      </p>
    );
  }
  if (!preset.zones?.length) return null;
  return (
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
      {preset.zones.map((zone) => (
        <span key={zone.label} className={item}>
          <span
            className={`h-2.5 w-2.5 rounded-sm border-2 border-dashed ${zone.kind === "avoid" ? "border-red-600" : "border-emerald-600"}`}
          />
          {zone.label}
        </span>
      ))}
    </p>
  );
}

const BUTTON =
  "rounded-lg border border-ink-300 bg-white px-3 py-1.5 text-sm font-medium text-ink-900 transition hover:border-ink-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:opacity-50";

export function ImageSizeChecker({
  presets,
  guideNames,
  makerNames,
  samples = [],
}: {
  presets: SizePreset[];
  /** Pictures to try without choosing a file: each is checked against its own preset. */
  samples?: CheckerSample[];
  /** Slug to title, for the link to the size guide of the chosen preset. */
  guideNames: Record<string, string>;
  /** Slug to name, for the link to the maker that exports the chosen file. */
  makerNames: Record<string, string>;
}) {
  const tr = useTr();
  const labelId = useId();
  const selectId = useId();
  const [presetId, setPresetId] = useState(presets[0].id);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [downloading, setDownloading] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const exampleShown = loaded?.example === true;

  const preset = presets.find((item) => item.id === presetId) ?? presets[0];
  const checks = useMemo(() => (loaded ? runChecks(preset, loaded.info, tr) : []), [preset, loaded, tr]);
  const verdict = overall(checks);
  const target = presetTarget(preset);
  const rules = presetRules(preset, tr);
  const template = target ? buildTemplateSvg(preset, tr) !== null : false;
  const pngAllowed = target ? target.width * target.height <= MAX_TEMPLATE_PIXELS : false;

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const options = useMemo(() => presets.map((item) => ({ value: item.id, label: item.label })), [presets]);

  // The result sits below the drop box; after an example is tapped, bring it into view.
  useEffect(() => {
    if (exampleShown) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [exampleShown, loaded?.url]);

  /** Reads a file and shows what the checks say about it for `using`. */
  async function show(file: File, using: SizePreset, example = false) {
    setBusy(true);
    try {
      const next = { ...(await readImage(file)), example };
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = next.url;
      setLoaded(next);
      trackEvent("tool_check", { tool: TOOL_ID, preset: using.id, result: overall(runChecks(using, next.info, tr)) });
    } catch {
      setError(
        tr(
          "This browser could not open that file. JPG, PNG, WebP and GIF files work everywhere; TIFF and HEIC files often do not, so convert them first.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.type && !file.type.startsWith("image/")) {
      setError(tr("That file is not an image. Choose a JPG, PNG, WebP or GIF file."));
      return;
    }
    await show(file, preset);
  }

  /** An example: its preset is chosen and its picture (a small file from this site) is checked as if it had been dropped. */
  async function playExample(sample: CheckerSample) {
    const using = presets.find((item) => item.id === sample.preset);
    if (!using || busy) return;
    setError(null);
    setPresetId(using.id);
    trackEvent("example_play", { tool: TOOL_ID, sample: sample.id });
    try {
      const response = await fetch(`/tool-samples/${sample.file}`);
      if (!response.ok) throw new Error("The example could not be loaded.");
      const blob = await response.blob();
      await show(new File([blob], sample.file.replace(/^checker-/, ""), { type: blob.type || "image/jpeg" }), using, true);
    } catch {
      setError(tr("The example could not be loaded. Try again, or drop your own image."));
    }
  }

  function changePreset(id: string) {
    setPresetId(id);
    const next = presets.find((item) => item.id === id);
    if (next && loaded) {
      trackEvent("tool_check", { tool: TOOL_ID, preset: next.id, result: overall(runChecks(next, loaded.info, tr)) });
    }
  }

  function clearImage() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setLoaded(null);
    setError(null);
  }

  async function handleTemplate(kind: "png" | "svg") {
    setDownloading(kind);
    try {
      await downloadTemplate(preset, kind, tr);
      trackEvent("tool_template_download", { tool: TOOL_ID, preset: preset.id, format: kind });
    } catch {
      setError(tr("The template could not be created in this browser. Try the SVG file instead."));
    } finally {
      setDownloading(null);
    }
  }

  const hasOverlay = Boolean(preset.print || preset.zones?.length);

  return (
    <div className="mt-6 rounded-2xl border border-ink-200 bg-white p-4 shadow-sm sm:p-6">
      {!loaded && samples.length > 0 && (
        <div className="mb-6 border-b border-ink-100 pb-6">
          <TileStrip
            bare
            ratio={4 / 3}
            cols={3}
            note={tr("No upload needed")}
            onPick={(id) => {
              const sample = samples.find((item) => item.id === id);
              if (sample) void playExample(sample);
            }}
            tiles={samples.map((sample) => ({
              id: sample.id,
              label: sample.label,
              content: (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/tool-samples/${sample.file}`}
                  alt={sample.alt}
                  width={sample.width}
                  height={sample.height}
                  loading="eager"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-contain p-1 transition duration-200 group-hover:scale-[1.03]"
                />
              ),
            }))}
          />
        </div>
      )}

      <p id={labelId} className="text-sm font-semibold text-ink-950">
        {tr("1. Where is the image going?")}
      </p>
      <div className="mt-2 max-w-md">
        <Select id={selectId} labelledBy={labelId} value={preset.id} options={options} onChange={changePreset} />
      </div>

      <div className="mt-3 rounded-xl bg-ink-50 p-3 text-sm text-ink-700 sm:p-4">
        <p>
          <span className="font-semibold text-ink-950">{presetTargetLabel(preset, tr)}</span>
          {rules.length > 0 && <span>{` · ${rules.join(" · ")}`}</span>}
        </p>
        {preset.notes && preset.notes.length > 0 && (
          <details className="mt-2">
            <summary className="cursor-pointer font-medium text-ink-900">{tr("More about this size")}</summary>
            {preset.notes.map((note) => (
              <p key={note} className="mt-2">
                {note}
              </p>
            ))}
          </details>
        )}
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <TrackedLink
            href={`/sizes/${preset.guide}`}
            event="tool_link_click"
            eventParams={{ tool: TOOL_ID, target: "guide", preset: preset.id }}
            className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
          >
            {guideNames[preset.guide] ?? tr("Size guide")}
          </TrackedLink>
          <TrackedLink
            href={`/create/${preset.maker}`}
            event="tool_link_click"
            eventParams={{ tool: TOOL_ID, target: "maker", preset: preset.id }}
            className="font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
          >
            {makerNames[preset.maker] ?? tr("Make it with PiCraft")}
          </TrackedLink>
        </p>
      </div>

      <p className="mt-5 text-sm font-semibold text-ink-950">{tr("2. Drop your image")}</p>
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleFile(event.dataTransfer.files[0]);
        }}
        className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition focus-within:ring-2 focus-within:ring-ink-900 ${
          dragging ? "border-brand-500 bg-brand-50" : "border-ink-300 bg-white hover:border-ink-500"
        }`}
      >
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <span className="text-base font-medium text-ink-900">
          {busy ? tr("Reading the image…") : tr("Drop an image here or click to choose one")}
        </span>
        <span className="mt-1 text-sm text-ink-500">{tr("The file stays on your device. Nothing is uploaded.")}</span>
      </label>

      <div aria-live="polite">
        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}

        {loaded && (
          <div ref={resultRef} className="mt-6 grid scroll-mt-20 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink-950" title={loaded.name}>
                    {loaded.example && (
                      <span className="mr-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">{tr("Example")}</span>
                    )}
                    {loaded.name}
                  </p>
                  <p className="text-sm text-ink-500">
                    {loaded.info.width}×{loaded.info.height} px · {ratioLabel(loaded.info.width, loaded.info.height)} ·{" "}
                    {formatBytes(loaded.info.bytes, tr)} ·{" "}
                    {loaded.info.format === "other" ? tr("other type") : loaded.info.format.toUpperCase()}
                  </p>
                </div>
                <button type="button" onClick={clearImage} className={BUTTON}>
                  {tr("Remove")}
                </button>
              </div>

              <div className="mt-3 flex justify-center rounded-xl bg-[repeating-conic-gradient(#f3f4f6_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] p-3">
                <div className="relative inline-block max-w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={loaded.url}
                    alt={tr("Preview of the image you chose")}
                    className="block h-auto max-h-[420px] w-auto max-w-full"
                  />
                  {showGuides && <Overlay preset={preset} />}
                </div>
              </div>

              {hasOverlay && (
                <>
                  <label className="mt-3 flex items-center gap-2 text-sm text-ink-700">
                    <input type="checkbox" checked={showGuides} onChange={(event) => setShowGuides(event.target.checked)} />
                    {tr("Show guides on the preview")}
                  </label>
                  {showGuides && <Legend preset={preset} />}
                  {preset.print && (
                    <p className="mt-2 text-xs text-ink-500">
                      {tr("The guides assume your image is the whole print file, bleed included.")}
                    </p>
                  )}
                </>
              )}
            </div>

            <div>
              <div className={`rounded-xl border p-4 ${STATUS_STYLE[verdict].box}`}>
                <p className="font-semibold text-ink-950">
                  {verdict === "pass" && tr("Looks right for {label}", { label: preset.label })}
                  {verdict === "warn" && tr("Passes, with something to check")}
                  {verdict === "fail" && tr("Needs a fix before you use it")}
                </p>
                <p className="mt-1 text-sm text-ink-700">
                  {tr("{pass} of {total} checks pass.", {
                    pass: checks.filter((check) => check.status === "pass").length,
                    total: checks.length,
                  })}
                </p>
              </div>
              <ul className="mt-3 space-y-2">
                {checks.map((check) => {
                  const style = STATUS_STYLE[check.status];
                  return (
                    <li key={check.id} className="flex gap-3 rounded-xl border border-ink-200 p-3">
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${style.badge}`}
                        aria-hidden
                      >
                        {style.symbol}
                      </span>
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold text-ink-950">
                          {check.title} <span className="sr-only">: {statusWord(tr, check.status)}</span>
                        </p>
                        <p className="mt-0.5 leading-relaxed text-ink-700">{check.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </div>

      {template && target && (
        <div className="mt-8 border-t border-ink-200 pt-6">
          <p className="text-sm font-semibold text-ink-950">{tr("Need a blank guide at this size?")}</p>
          <p className="mt-1 text-sm text-ink-700">
            {tr("A {w}×{h} px layer with the lines drawn on it. Put it under your artwork and hide it before you export.", {
              w: target.width,
              h: target.height,
            })}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {pngAllowed && (
              <button type="button" onClick={() => void handleTemplate("png")} disabled={downloading !== null} className={BUTTON}>
                {downloading === "png" ? tr("Preparing…") : tr("Download PNG")}
              </button>
            )}
            <button type="button" onClick={() => void handleTemplate("svg")} disabled={downloading !== null} className={BUTTON}>
              {tr("Download SVG")}
            </button>
            {!pngAllowed && (
              <span className="text-xs text-ink-500">
                {tr("This size is too large for a PNG in a browser, so it comes as SVG only.")}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
