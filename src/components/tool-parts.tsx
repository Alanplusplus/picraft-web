"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

import { useTr } from "@/components/locale-provider";
import { msg } from "@/lib/i18n";
import { type ExportFormat, shrink } from "@/lib/image-edit";
import { inspectPicture } from "@/lib/image-file";

/** Small pieces the in-browser tools share: a number field, a row of choices, a button that reads a picture's size. */

const CHIP = "rounded-lg border px-3 py-1.5 text-sm font-medium transition";
const CHIP_ON = "border-ink-950 bg-ink-950 text-white";
const CHIP_OFF = "border-ink-300 bg-white text-ink-900 hover:border-ink-500";

/** A text box for a number. It takes what is typed as it is; the tool reads it with `parseNumber`. */
export function NumberField({
  label,
  value,
  onChange,
  onBlur,
  suffix,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  suffix?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-semibold text-ink-950">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          className={`field tabular-nums ${suffix ? "pr-12" : ""}`}
        />
        {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-ink-500">{suffix}</span>}
      </div>
    </div>
  );
}

/** One choice out of a few, as buttons. */
export function Choice<T extends string | number>({
  label,
  options,
  value,
  onChange,
  hideLabel = false,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  hideLabel?: boolean;
}) {
  return (
    <div>
      <p className={hideLabel ? "sr-only" : "text-sm font-semibold text-ink-950"}>{label}</p>
      <div role="radiogroup" aria-label={label} className={`${hideLabel ? "" : "mt-2 "}flex flex-wrap gap-2`}>
        {options.map((option) => (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={`${CHIP} ${value === option.value ? CHIP_ON : CHIP_OFF}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Buttons that fill the form in one tap. They are not a choice: none of them stays selected. */
export function Presets({
  label,
  items,
  onPick,
}: {
  label: string;
  items: { id: string; label: string }[];
  onPick: (id: string) => void;
}) {
  return (
    <div>
      <p className="text-sm font-semibold text-ink-950">{label}</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" onClick={() => onPick(item.id)} className={`${CHIP} ${CHIP_OFF}`}>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

const FROM_PICTURE = msg("Use a picture's size");
const NOT_UPLOADED = msg("The picture is only measured on your device.");

/** Reads the size of a picture the visitor chooses, without sending it anywhere, and hands it back in pixels. */
export function PictureSizeButton({
  onSize,
  onError,
}: {
  onSize: (size: { width: number; height: number; name: string }) => void;
  onError: () => void;
}) {
  const tr = useTr();
  const id = useId();
  return (
    <div>
      <label
        htmlFor={id}
        className="btn-secondary cursor-pointer !px-4 !py-2 focus-within:ring-2 focus-within:ring-ink-900"
      >
        {tr(FROM_PICTURE)}
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          try {
            const size = await inspectPicture(file);
            onSize({ ...size, name: file.name });
          } catch {
            onError();
          }
        }}
      />
      <p className="mt-1.5 text-xs text-ink-500">{tr(NOT_UPLOADED)}</p>
    </div>
  );
}

/** A labelled value in a results list. */
export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-ink-100 py-2.5 last:border-b-0">
      <dt className="text-sm text-ink-500">{label}</dt>
      <dd className="text-right text-base font-semibold tabular-nums text-ink-950">{children}</dd>
    </div>
  );
}

/** A slider with its name and value above it. */
export function Slider({
  label,
  value,
  min,
  max,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  suffix?: string;
}) {
  return (
    <label className="block">
      <span className="flex justify-between text-sm font-semibold text-ink-950">
        {label}
        <span className="font-normal tabular-nums text-ink-500">
          {value}
          {suffix}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1.5 w-full accent-brand-600"
      />
    </label>
  );
}

/** A picture drawn on a canvas at a size that fits the screen, on a checkerboard so that see-through parts show. */
export function CanvasPreview({
  canvas,
  label,
  maxSide = 900,
  boxRef,
  children,
}: {
  canvas: HTMLCanvasElement;
  label: string;
  maxSide?: number;
  /** The box that wraps the picture exactly, for a tool that draws handles over it. */
  boxRef?: RefObject<HTMLDivElement | null>;
  children?: ReactNode;
}) {
  const view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = view.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;
    const shown = shrink(canvas, maxSide);
    element.width = shown.width;
    element.height = shown.height;
    ctx.clearRect(0, 0, element.width, element.height);
    ctx.drawImage(shown, 0, 0);
  }, [canvas, maxSide]);
  return (
    <div className="flex min-h-[16rem] items-center justify-center rounded-xl bg-ink-100 p-3">
      <div ref={boxRef} className="relative inline-block select-none leading-[0]">
        <canvas
          ref={view}
          role="img"
          aria-label={label}
          className="checkerboard block h-auto max-h-[46vh] w-auto max-w-full lg:max-h-[58vh]"
        />
        {children}
      </div>
    </div>
  );
}

const FORMAT_LABELS: Record<ExportFormat, string> = { png: "PNG", jpg: "JPG", webp: "WebP" };
const QUALITY = msg("Quality");
const DOWNLOAD = msg("Download");
const JPG_WHITE = msg("JPG has no transparency: see-through areas turn white.");

/** The choice of file format and quality, and the download button, shared by the tools that save one picture. */
export function ExportPanel({
  formats = ["png", "jpg", "webp"],
  format,
  onFormat,
  quality,
  onQuality,
  onSave,
  saving,
  label,
  note,
  hideFormat = false,
}: {
  formats?: ExportFormat[];
  format: ExportFormat;
  onFormat: (format: ExportFormat) => void;
  /** 50 to 100. */
  quality: number;
  onQuality: (quality: number) => void;
  onSave: () => void;
  saving: boolean;
  label?: string;
  note?: string | null;
  /** For a tool whose page already says which format it gives. */
  hideFormat?: boolean;
}) {
  const tr = useTr();
  return (
    <div className="space-y-4">
      {!hideFormat && (
        <Choice
          label={tr("File format")}
          options={formats.map((item) => ({ value: item, label: FORMAT_LABELS[item] }))}
          value={format}
          onChange={onFormat}
        />
      )}
      {format !== "png" && <Slider label={tr(QUALITY)} value={quality} min={50} max={100} onChange={onQuality} suffix="%" />}
      {format === "jpg" && <p className="text-xs text-ink-500">{tr(JPG_WHITE)}</p>}
      {note && <p className="rounded-lg border border-ink-200 bg-ink-50 p-3 text-xs text-ink-700">{note}</p>}
      <button type="button" disabled={saving} onClick={onSave} className="btn-primary w-full">
        {saving ? tr("Preparing…") : (label ?? tr(DOWNLOAD))}
      </button>
    </div>
  );
}

/** The format a saved copy starts as: PNG stays PNG, so nothing see-through is lost, and everything else becomes JPG. */
export function startFormat(type?: string): ExportFormat {
  return type === "image/png" ? "png" : "jpg";
}
