"use client";

import { useRef, useState } from "react";

import { Choice, NumberField, PictureSizeButton, Presets, Stat } from "@/components/tool-parts";
import { useLocale, useTr } from "@/components/locale-provider";
import { trackEvent } from "@/lib/analytics";
import { msg } from "@/lib/i18n";
import {
  COMMON_RATIOS,
  KDP_BLEED,
  KDP_CUSTOM_TRIM,
  KDP_PAPER,
  KDP_TRIMS,
  PRINT_PPI,
  PRINT_SIZES,
  UNITS,
  type Unit,
  convert,
  formatLength,
  formatNumber,
  kdpCover,
  megapixels,
  nearestCommonRatio,
  parseNumber,
  ratioLabel,
  simplifyRatio,
  toInches,
} from "@/lib/print-size";

/**
 * The calculators: pixels to inches and back, aspect ratio, and the size of a KDP paperback cover. They are plain
 * arithmetic on the visitor's numbers (lib/print-size.ts); the only thing they read from a file is its size.
 */

const UNIT_NAMES: Record<Unit, string> = {
  px: msg("Pixels"),
  in: msg("Inches"),
  cm: msg("Centimeters"),
  mm: msg("Millimeters"),
};
const UNIT_SHORT: Record<Unit, string> = { px: "px", in: "in", cm: "cm", mm: "mm" };

const WIDTH = msg("Width");
const HEIGHT = msg("Height");
const READ_FAILED = msg("This image could not be read. Please use a JPG, PNG or WebP image.");
const ENTER_NUMBERS = msg("Enter a width and a height above zero.");
const RUNS_HERE = msg("Runs in your browser: nothing is uploaded, and there is no limit and no sign-up.");

function useFirstUse(slug: string) {
  const used = useRef(false);
  return () => {
    if (used.current) return;
    used.current = true;
    trackEvent("tool_pick", { tool: slug });
  };
}

function Footnote() {
  const tr = useTr();
  return <p className="mt-4 text-xs text-ink-500">{tr(RUNS_HERE)}</p>;
}

// ---- Pixels, inches, centimeters, millimeters ----

const PPI_CHOICES = [72, 96, 150, 300, 600];

export function PixelsTool({ slug }: { slug: string }) {
  const tr = useTr();
  const locale = useLocale();
  const touch = useFirstUse(slug);
  const [width, setWidth] = useState("5");
  const [height, setHeight] = useState("7");
  const [unit, setUnit] = useState<Unit>("in");
  const [ppi, setPpi] = useState("300");
  const [note, setNote] = useState<string | null>(null);

  const w = parseNumber(width);
  const h = parseNumber(height);
  const p = parseNumber(ppi);
  const ready = w !== undefined && h !== undefined && p !== undefined;

  const edit = (setter: (value: string) => void) => (value: string) => {
    touch();
    setNote(null);
    setter(value);
  };

  function pickPreset(id: string) {
    const preset = PRINT_SIZES.find((item) => item.id === id);
    if (!preset) return;
    touch();
    setNote(null);
    setUnit(preset.unit);
    setWidth(String(preset.width));
    setHeight(String(preset.height));
  }

  const inches = ready ? { w: toInches(w, unit, p), h: toInches(h, unit, p) } : undefined;
  const pixels = inches && p ? { w: inches.w * p, h: inches.h * p } : undefined;

  return (
    <section aria-label={tr("Tool")} className="panel mt-6 p-4 sm:p-6">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <Choice
            label={tr("Unit")}
            options={UNITS.map((item) => ({ value: item, label: tr(UNIT_NAMES[item]) }))}
            value={unit}
            onChange={(next) => {
              touch();
              if (ready && next !== unit) {
                // Keep the size the same and show it in the new unit.
                const keep = (value: number) => formatLength(convert(value, unit, next, p), next, "en").replace(/,/g, "");
                setWidth(keep(w));
                setHeight(keep(h));
              }
              setUnit(next);
            }}
          />
          <div className="grid grid-cols-2 gap-4">
            <NumberField label={tr(WIDTH)} value={width} onChange={edit(setWidth)} suffix={UNIT_SHORT[unit]} />
            <NumberField label={tr(HEIGHT)} value={height} onChange={edit(setHeight)} suffix={UNIT_SHORT[unit]} />
          </div>
          <div>
            <NumberField label={tr("Pixels per inch (PPI, DPI)")} value={ppi} onChange={edit(setPpi)} suffix="PPI" />
            <div className="mt-2 flex flex-wrap gap-2">
              {PPI_CHOICES.map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => edit(setPpi)(String(value))}
                  className="rounded-lg border border-ink-300 bg-white px-2.5 py-1 text-xs font-medium text-ink-700 transition hover:border-ink-500"
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
          <Presets
            label={tr("Common print sizes")}
            items={PRINT_SIZES.map((item) => ({ id: item.id, label: tr(item.label) }))}
            onPick={pickPreset}
          />
          <PictureSizeButton
            onSize={(size) => {
              touch();
              setUnit("px");
              setWidth(String(size.width));
              setHeight(String(size.height));
              setNote(tr("{name} is {width} × {height} px.", { name: size.name, width: size.width, height: size.height }));
            }}
            onError={() => setNote(tr(READ_FAILED))}
          />
        </div>

        <div aria-live="polite">
          {note && <p className="mb-4 rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm text-ink-700">{note}</p>}
          {inches && pixels ? (
            <>
              <h3 className="text-sm font-semibold text-ink-950">{tr("The same size in every unit")}</h3>
              <dl className="mt-1">
                <Stat label={tr(UNIT_NAMES.px)}>
                  {formatLength(pixels.w, "px", locale)} × {formatLength(pixels.h, "px", locale)} px
                </Stat>
                <Stat label={tr(UNIT_NAMES.in)}>
                  {formatLength(inches.w, "in", locale)} × {formatLength(inches.h, "in", locale)} in
                </Stat>
                <Stat label={tr(UNIT_NAMES.cm)}>
                  {formatLength(convert(inches.w, "in", "cm", 1), "cm", locale)} × {formatLength(convert(inches.h, "in", "cm", 1), "cm", locale)} cm
                </Stat>
                <Stat label={tr(UNIT_NAMES.mm)}>
                  {formatLength(convert(inches.w, "in", "mm", 1), "mm", locale)} × {formatLength(convert(inches.h, "in", "mm", 1), "mm", locale)} mm
                </Stat>
                <Stat label={tr("Megapixels")}>{formatNumber(megapixels(pixels.w, pixels.h), 2, locale)} MP</Stat>
              </dl>
              <h3 className="mt-6 text-sm font-semibold text-ink-950">{tr("Print size at other PPI")}</h3>
              <p className="mt-1 text-xs text-ink-500">{tr("How large these pixels print: fewer pixels per inch makes a larger, softer print.")}</p>
              <dl className="mt-1">
                {PRINT_PPI.map((value) => (
                  <Stat key={value} label={`${value} PPI`}>
                    {formatLength(pixels.w / value, "in", locale)} × {formatLength(pixels.h / value, "in", locale)} in
                    <span className="block text-xs font-normal text-ink-500">
                      {formatLength(convert(pixels.w / value, "in", "cm", 1), "cm", locale)} × {formatLength(convert(pixels.h / value, "in", "cm", 1), "cm", locale)} cm
                    </span>
                  </Stat>
                ))}
              </dl>
            </>
          ) : (
            <p className="rounded-lg border border-ink-200 bg-ink-50 p-4 text-sm text-ink-700">{tr(ENTER_NUMBERS)}</p>
          )}
        </div>
      </div>
      <Footnote />
    </section>
  );
}

// ---- Aspect ratio ----

export function RatioTool({ slug }: { slug: string }) {
  const tr = useTr();
  const locale = useLocale();
  const touch = useFirstUse(slug);
  const [width, setWidth] = useState("1920");
  const [height, setHeight] = useState("1080");
  const [scale, setScale] = useState<{ side: "width" | "height"; value: string }>({ side: "width", value: "1280" });
  const [note, setNote] = useState<string | null>(null);

  const w = parseNumber(width);
  const h = parseNumber(height);
  const ready = w !== undefined && h !== undefined;
  const whole = ready && Number.isInteger(w) && Number.isInteger(h);
  const exact = whole ? simplifyRatio(w, h) : undefined;
  const near = ready ? nearestCommonRatio(w, h) : undefined;
  const target = parseNumber(scale.value);
  const resized =
    ready && target !== undefined
      ? scale.side === "width"
        ? { w: target, h: (target * h) / w }
        : { w: (target * w) / h, h: target }
      : undefined;

  function pickRatio([rw, rh]: [number, number]) {
    touch();
    setNote(null);
    // Keep the width and change the height; with no width yet, start from the height.
    if (w !== undefined) setHeight(String(Math.round((w * rh) / rw)));
    else if (h !== undefined) setWidth(String(Math.round((h * rw) / rh)));
  }

  const edit = (setter: (value: string) => void) => (value: string) => {
    touch();
    setNote(null);
    setter(value);
  };

  return (
    <section aria-label={tr("Tool")} className="panel mt-6 p-4 sm:p-6">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <NumberField label={tr(WIDTH)} value={width} onChange={edit(setWidth)} suffix="px" />
            <NumberField label={tr(HEIGHT)} value={height} onChange={edit(setHeight)} suffix="px" />
          </div>
          <Presets
            label={tr("Set the shape to a common ratio")}
            items={COMMON_RATIOS.map((ratio) => ({ id: ratioLabel(ratio), label: ratioLabel(ratio) }))}
            onPick={(id) => {
              const ratio = COMMON_RATIOS.find((item) => ratioLabel(item) === id);
              if (ratio) pickRatio(ratio);
            }}
          />
          <PictureSizeButton
            onSize={(size) => {
              touch();
              setWidth(String(size.width));
              setHeight(String(size.height));
              setNote(tr("{name} is {width} × {height} px.", { name: size.name, width: size.width, height: size.height }));
            }}
            onError={() => setNote(tr(READ_FAILED))}
          />
        </div>

        <div aria-live="polite">
          {note && <p className="mb-4 rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm text-ink-700">{note}</p>}
          {ready ? (
            <>
              <h3 className="text-sm font-semibold text-ink-950">{tr("Aspect ratio")}</h3>
              <dl className="mt-1">
                <Stat label={tr("Ratio")}>{exact ? `${exact[0]}:${exact[1]}` : "—"}</Stat>
                {near && (!exact || exact[0] !== near[0] || exact[1] !== near[1]) && (
                  <Stat label={tr("Closest common ratio")}>{ratioLabel(near)}</Stat>
                )}
                <Stat label={tr("As a decimal")}>{formatNumber(w / h, 4, locale)}</Stat>
                <Stat label={tr("Shape")}>{w === h ? tr("Square") : w > h ? tr("Landscape") : tr("Portrait")}</Stat>
              </dl>
              <h3 className="mt-6 text-sm font-semibold text-ink-950">{tr("Resize and keep the ratio")}</h3>
              <div className="mt-2">
                <Choice
                  label={tr("I know the new")}
                  hideLabel
                  options={[
                    { value: "width", label: tr("New width") },
                    { value: "height", label: tr("New height") },
                  ]}
                  value={scale.side}
                  onChange={(side) => setScale({ side, value: scale.value })}
                />
              </div>
              <NumberField
                className="mt-3"
                label={scale.side === "width" ? tr("New width") : tr("New height")}
                value={scale.value}
                onChange={(value) => {
                  touch();
                  setScale({ side: scale.side, value });
                }}
                suffix="px"
              />
              {resized && (
                <dl className="mt-2">
                  <Stat label={tr("New size")}>
                    {formatLength(resized.w, "px", locale)} × {formatLength(resized.h, "px", locale)} px
                  </Stat>
                  {(!Number.isInteger(resized.w) || !Number.isInteger(resized.h)) && (
                    <Stat label={tr("Exact")}>
                      {formatNumber(resized.w, 2, locale)} × {formatNumber(resized.h, 2, locale)}
                    </Stat>
                  )}
                </dl>
              )}
            </>
          ) : (
            <p className="rounded-lg border border-ink-200 bg-ink-50 p-4 text-sm text-ink-700">{tr(ENTER_NUMBERS)}</p>
          )}
        </div>
      </div>
      <Footnote />
    </section>
  );
}

// ---- KDP paperback cover ----

const CUSTOM = "custom";
const SPINE_TEXT_PAGES = 80;

function CoverDiagram({ cover, trim }: { cover: ReturnType<typeof kdpCover>; trim: { width: number; height: number } }) {
  const tr = useTr();
  const viewWidth = 480;
  const scale = viewWidth / cover.width;
  const viewHeight = Math.max(120, cover.height * scale);
  const x = (inches: number) => inches * scale;
  const bleed = x(KDP_BLEED);
  return (
    <svg
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      role="img"
      aria-label={tr("The cover file: back cover, spine and front cover, with bleed around the outside")}
      className="mx-auto h-auto w-full max-w-md"
    >
      <rect x={0} y={0} width={viewWidth} height={viewHeight} fill="#ffe6dc" />
      <rect x={bleed} y={bleed} width={viewWidth - bleed * 2} height={viewHeight - bleed * 2} fill="#ffffff" />
      <rect x={x(cover.spineStart)} y={bleed} width={x(cover.spine)} height={viewHeight - bleed * 2} fill="#f2efea" />
      <line x1={x(cover.spineStart)} x2={x(cover.spineStart)} y1={0} y2={viewHeight} stroke="#b82e10" strokeDasharray="4 3" strokeWidth={1} />
      <line x1={x(cover.spineEnd)} x2={x(cover.spineEnd)} y1={0} y2={viewHeight} stroke="#b82e10" strokeDasharray="4 3" strokeWidth={1} />
      <text x={x(KDP_BLEED + trim.width / 2)} y={viewHeight / 2} textAnchor="middle" fontSize={15} fill="#46413c" fontWeight={600}>
        {tr("Back")}
      </text>
      <text x={x(cover.spineEnd + trim.width / 2)} y={viewHeight / 2} textAnchor="middle" fontSize={15} fill="#46413c" fontWeight={600}>
        {tr("Front")}
      </text>
      <rect x={0.5} y={0.5} width={viewWidth - 1} height={viewHeight - 1} fill="none" stroke="#a39d95" />
    </svg>
  );
}

export function KdpTool({ slug }: { slug: string }) {
  const tr = useTr();
  const locale = useLocale();
  const touch = useFirstUse(slug);
  const [trim, setTrim] = useState("6x9");
  const [custom, setCustom] = useState({ width: "6", height: "9" });
  const [paper, setPaper] = useState(KDP_PAPER[0].id);
  const [pages, setPages] = useState("300");
  const [unit, setUnit] = useState<"in" | "mm">("in");

  const preset = KDP_TRIMS.find((item) => item.id === trim);
  const trimWidth = preset ? preset.width : parseNumber(custom.width);
  const trimHeight = preset ? preset.height : parseNumber(custom.height);
  const count = parseNumber(pages);
  const perPage = KDP_PAPER.find((item) => item.id === paper)?.perPage ?? KDP_PAPER[0].perPage;
  const ready = trimWidth !== undefined && trimHeight !== undefined && count !== undefined && Number.isInteger(count);
  const cover = ready ? kdpCover(trimWidth, trimHeight, count, perPage) : undefined;
  const outOfRange =
    !preset &&
    trimWidth !== undefined &&
    trimHeight !== undefined &&
    (trimWidth < KDP_CUSTOM_TRIM.minWidth ||
      trimWidth > KDP_CUSTOM_TRIM.maxWidth ||
      trimHeight < KDP_CUSTOM_TRIM.minHeight ||
      trimHeight > KDP_CUSTOM_TRIM.maxHeight);

  const show = (inches: number, places = 3) =>
    unit === "in" ? `${formatNumber(inches, places, locale)} in` : `${formatNumber(inches * 25.4, 2, locale)} mm`;
  const px = (inches: number) => formatLength(inches * 300, "px", locale);

  return (
    <section aria-label={tr("Tool")} className="panel mt-6 p-4 sm:p-6">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-5">
          <Choice
            label={tr("Trim size (width × height, in inches)")}
            options={[
              ...KDP_TRIMS.map((item) => ({ value: item.id, label: `${item.width}×${item.height}` })),
              { value: CUSTOM, label: tr("Custom") },
            ]}
            value={trim}
            onChange={(next) => {
              touch();
              setTrim(next);
            }}
          />
          {!preset && (
            <div className="grid grid-cols-2 gap-4">
              <NumberField label={tr("Trim width")} value={custom.width} onChange={(width) => setCustom({ ...custom, width })} suffix="in" />
              <NumberField label={tr("Trim height")} value={custom.height} onChange={(height) => setCustom({ ...custom, height })} suffix="in" />
            </div>
          )}
          <Choice
            label={tr("Ink and paper")}
            options={KDP_PAPER.map((item) => ({ value: item.id, label: tr(item.label) }))}
            value={paper}
            onChange={(next) => {
              touch();
              setPaper(next);
            }}
          />
          <NumberField
            label={tr("Page count")}
            value={pages}
            onChange={(value) => {
              touch();
              setPages(value);
            }}
          />
          <Choice
            label={tr("Show sizes in")}
            options={[
              { value: "in", label: tr("Inches") },
              { value: "mm", label: tr("Millimeters") },
            ]}
            value={unit}
            onChange={setUnit}
          />
        </div>

        <div aria-live="polite">
          {cover && trimWidth && trimHeight && count ? (
            <>
              <CoverDiagram cover={cover} trim={{ width: trimWidth, height: trimHeight }} />
              <dl className="mt-4">
                <Stat label={tr("Spine width")}>{show(cover.spine, 4)}</Stat>
                <Stat label={tr("Full cover, width × height")}>
                  {show(cover.width)} × {show(cover.height)}
                </Stat>
                <Stat label={tr("At 300 DPI")}>
                  {px(cover.width)} × {px(cover.height)} px
                </Stat>
                <Stat label={tr("Bleed")}>{show(KDP_BLEED)}</Stat>
                <Stat label={tr("Spine folds at")}>
                  {show(cover.spineStart)} / {show(cover.spineEnd)}
                </Stat>
              </dl>
              <p className="mt-3 rounded-lg border border-ink-200 bg-ink-50 p-3 text-sm text-ink-700">
                {count >= SPINE_TEXT_PAGES
                  ? tr("With {pages} pages the spine can carry text; keep it at least 0.0625 in (1.6 mm) from each fold.", { pages: count })
                  : tr("Under {min} pages, leave the spine blank: KDP rejects covers with spine text on thinner books.", { min: SPINE_TEXT_PAGES })}
              </p>
              {outOfRange && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  {tr("KDP's custom paperback trim sizes run from 4 to 8.5 in wide and from 6 to 11.69 in tall.")}
                </p>
              )}
            </>
          ) : (
            <p className="rounded-lg border border-ink-200 bg-ink-50 p-4 text-sm text-ink-700">
              {tr("Enter a trim size and a whole number of pages above zero.")}
            </p>
          )}
        </div>
      </div>
      <Footnote />
    </section>
  );
}
