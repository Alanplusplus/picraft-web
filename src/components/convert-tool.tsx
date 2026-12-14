"use client";

import { useEffect, useRef, useState } from "react";

import { useLocale, useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import { encodeAs, saveBlob } from "@/lib/browser-picture";
import type { BrowserConfig } from "@/lib/browser-tools";
import { acceptFor, canvasFromAnyFile, isSvg, renderSvg } from "@/lib/convert";
import { msg } from "@/lib/i18n";
import { type ExportFormat, shrink } from "@/lib/image-edit";
import { formatNumber } from "@/lib/print-size";
import type { FileSample } from "@/lib/types";
import { makeZip, type ZipFile } from "@/lib/zip";

import { PictureShell, type LoadedPicture, type ShellApi, outputName } from "./picture-shell";
import { ExportPanel, NumberField } from "./tool-parts";

/**
 * The image converter: any number of files to PNG, JPG or WebP on the visitor's device. Which format a page gives is in
 * its data (`config.to`: a format, or "choose" for the page that lets the visitor pick), and what it takes decides what
 * the file chooser offers (`config.from`). Nothing is uploaded.
 */

const HINT = msg("Drop them here or click to choose. Up to 20 files, 12 MB each.");
const FORMATS: ExportFormat[] = ["png", "jpg", "webp"];

function isFormat(value: unknown): value is ExportFormat {
  return typeof value === "string" && (FORMATS as string[]).includes(value);
}

function formatBytes(bytes: number, locale: string): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 0, locale)} KB`;
  return `${formatNumber(bytes / (1024 * 1024), 1, locale)} MB`;
}

/** A small look at a picture. */
function Thumb({ canvas }: { canvas: HTMLCanvasElement }) {
  const view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = view.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const shown = shrink(canvas, 112);
    element.width = shown.width;
    element.height = shown.height;
    ctx.clearRect(0, 0, element.width, element.height);
    ctx.drawImage(shown, 0, 0);
  }, [canvas]);
  return <canvas ref={view} aria-hidden className="checkerboard block max-h-14 max-w-14 rounded border border-ink-200" />;
}

interface Converted {
  bytes: number;
  format: ExportFormat;
}

function ConvertBody({ slug, api, config }: { slug: string; api: ShellApi; config?: BrowserConfig }) {
  const tr = useTr();
  const locale = useLocale();
  const fixed = isFormat(config?.to) ? config.to : null;
  const [format, setFormat] = useState<ExportFormat>(fixed ?? (isFormat(api.initial?.to) ? api.initial.to : "png"));
  const target = fixed ?? format;
  const [quality, setQuality] = useState(92);
  const [svgWidth, setSvgWidth] = useState(() => String(api.pictures.find((item) => item.file && isSvg(item.file))?.canvas.width ?? 1024));
  const [busy, setBusy] = useState<number | "all" | null>(null);
  const [done, setDone] = useState<Map<HTMLCanvasElement, Converted>>(() => new Map());
  const [note, setNote] = useState<string | null>(null);
  const anySvg = api.pictures.some((item) => item.file && isSvg(item.file));

  /** The picture as it is converted: an SVG is drawn again at the width asked for, anything else is used as it is. */
  async function source(picture: LoadedPicture): Promise<HTMLCanvasElement> {
    const width = Number(svgWidth);
    if (picture.file && isSvg(picture.file) && width >= 1) return renderSvg(picture.file, width, tr);
    return picture.canvas;
  }

  async function convertOne(picture: LoadedPicture) {
    const { blob, format: actual } = await encodeAs(await source(picture), target, quality / 100, tr);
    if (actual !== target) setNote(tr("Your browser can't save WebP, so a PNG was saved instead."));
    return { blob, actual };
  }

  async function saveOne(index: number) {
    const picture = api.pictures[index];
    if (!picture || busy !== null) return;
    setBusy(index);
    api.report(null);
    setNote(null);
    try {
      const { blob, actual } = await convertOne(picture);
      saveBlob(blob, outputName(picture, "", actual));
      setDone((current) => new Map(current).set(picture.canvas, { bytes: blob.size, format: actual }));
      trackEvent("tool_success", { tool: slug, op: actual, count: 1 });
    } catch (e) {
      api.report(e instanceof Error ? e.message : tr("Your browser couldn't save this image."));
      trackEvent("tool_fail", { tool: slug, op: target });
    } finally {
      setBusy(null);
    }
  }

  async function saveAll() {
    if (busy !== null) return;
    setBusy("all");
    api.report(null);
    setNote(null);
    try {
      const files: ZipFile[] = [];
      const used = new Set<string>();
      const results = new Map<HTMLCanvasElement, Converted>();
      for (const [position, picture] of api.pictures.entries()) {
        const { blob, actual } = await convertOne(picture);
        let name = outputName(picture, "", actual);
        for (let n = 2; used.has(name.toLowerCase()); n++) name = outputName(picture, String(n), actual);
        used.add(name.toLowerCase());
        files.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
        results.set(picture.canvas, { bytes: blob.size, format: actual });
        // Let the page breathe between files, so that a long list does not freeze the button.
        if (position % 3 === 2) await new Promise((resolve) => setTimeout(resolve, 0));
      }
      saveBlob(makeZip(files), `converted-images.zip`);
      setDone(results);
      trackEvent("tool_success", { tool: slug, op: "zip", format: target, count: files.length });
    } catch (e) {
      api.report(e instanceof Error ? e.message : tr("Your browser couldn't save this image."));
      trackEvent("tool_fail", { tool: slug, op: "zip" });
    } finally {
      setBusy(null);
    }
  }

  const many = api.pictures.length > 1;
  const upper = target === "jpg" ? "JPG" : target === "png" ? "PNG" : "WebP";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <ul className="min-w-0 divide-y divide-ink-200 rounded-xl border border-ink-200" aria-label={tr("Your pictures")}>
        {api.pictures.map((picture, index) => {
          const result = done.get(picture.canvas);
          return (
            <li key={`${picture.name}-${index}`} className="flex items-center gap-3 p-3">
              <Thumb canvas={picture.canvas} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink-950">{picture.name}</p>
                <p className="text-xs text-ink-500">
                  {picture.canvas.width} × {picture.canvas.height} px
                  {picture.bytes ? ` · ${formatBytes(picture.bytes, locale)}` : ""}
                  {result ? ` → ${result.format.toUpperCase()} ${formatBytes(result.bytes, locale)}` : ""}
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void saveOne(index)}
                className="btn-secondary !px-3 !py-1.5 whitespace-nowrap"
              >
                {busy === index ? tr("Preparing…") : tr("Download {format}", { format: upper })}
              </button>
              {many && (
                <button
                  type="button"
                  onClick={() => api.remove(index)}
                  aria-label={tr("Remove {name}", { name: picture.name })}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg leading-none text-ink-500 hover:bg-ink-100 hover:text-ink-900"
                >
                  ×
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="min-w-0 space-y-5">
        {anySvg && (
          <div>
            <NumberField label={tr("Width of the image")} value={svgWidth} onChange={(value) => setSvgWidth(value.replace(/\D/g, "").slice(0, 4))} suffix="px" />
            <p className="mt-1.5 text-xs text-ink-500">{tr("An SVG has no pixels of its own, so it is drawn at the width you choose.")}</p>
          </div>
        )}
        <ExportPanel
          hideFormat={Boolean(fixed)}
          format={target}
          onFormat={setFormat}
          quality={quality}
          onQuality={setQuality}
          saving={busy !== null}
          note={note}
          label={many ? tr("Download all (ZIP)") : tr("Download {format}", { format: upper })}
          onSave={() => void (many ? saveAll() : saveOne(0))}
        />
      </div>
    </div>
  );
}

export function ConvertEngine({
  slug,
  prompt,
  samples,
  config,
}: {
  slug: string;
  prompt: string;
  samples?: FileSample[];
  config?: BrowserConfig;
}) {
  const tr = useTr();
  const from = typeof config?.from === "string" ? config.from : undefined;
  return (
    <PictureShell slug={slug} prompt={prompt} samples={samples} multiple accept={acceptFor(from)} hint={tr(HINT)} load={canvasFromAnyFile}>
      {(api) => <ConvertBody slug={slug} api={api} config={config} />}
    </PictureShell>
  );
}
