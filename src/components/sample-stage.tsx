"use client";

import { useEffect, useState, type ReactNode } from "react";

import type { ClientSample } from "@/lib/types";

import { CompareSlider } from "./compare-slider";
import { useT } from "./locale-provider";
import { SiteImage } from "./site-image";

/**
 * The result area of a maker or a free tool before anything of the visitor's own has been made: finished examples to
 * tap, then the example they chose. Nothing here is generated and nothing is used up; the form fills itself with what
 * made the picture (see scene-generator.tsx), so the visitor sees what it gives before typing or uploading a thing.
 */

/** The size the example picture is shown at, shared so the copy fetched while it "runs" is the one that is displayed. */
const RESULT_SIZES = "(min-width: 640px) 460px, 100vw";

/** The widest a picture may be so that it is no taller than half the screen, and never taller than 460 px. */
function frameWidth(ratio: number) {
  return `min(100%, calc(min(50vh, 460px) * ${ratio}))`;
}

function SparkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="shrink-0">
      <path d="M12 2.5c.5 4.6 2.6 7.4 7.5 9.5-4.9 2.1-7 4.9-7.5 9.5-.5-4.6-2.6-7.4-7.5-9.5 4.9-2.1 7-4.9 7.5-9.5Z" />
    </svg>
  );
}

/**
 * What a tile shows. A maker's tile is the finished picture. A tool's tile is the picture cut down the middle, the
 * original on the left and the result on the right, since what the tool does is the difference between the two.
 */
function TileImage({
  sample,
  split,
  loading,
  fetchPriority,
}: {
  sample: ClientSample;
  split: boolean;
  loading: "eager" | "lazy";
  fetchPriority?: "high";
}) {
  const sizes = "(min-width: 1024px) 230px, (min-width: 640px) 30vw, 45vw";
  const after = (
    <SiteImage
      src={sample.result.url}
      alt={split ? "" : sample.result.alt}
      fill
      sizes={sizes}
      loading={loading}
      fetchPriority={fetchPriority}
      className="object-cover transition duration-200 group-hover:scale-[1.03]"
    />
  );
  if (!split || !sample.photo) return after;
  return (
    <>
      {after}
      <span className="absolute inset-0" style={{ clipPath: "inset(0 50% 0 0)" }}>
        <SiteImage
          src={sample.photo.url}
          alt={sample.photo.alt}
          fill
          sizes={sizes}
          loading={loading}
          className="object-cover transition duration-200 group-hover:scale-[1.03]"
        />
      </span>
      <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_4px_rgba(0,0,0,0.4)]" aria-hidden />
    </>
  );
}

/** One tile of the row of examples: what is drawn in its frame, and the few words under it. */
export interface StripTile {
  id: string;
  label: string;
  /** Fills the frame, which is `relative` and clips what overflows. */
  content: ReactNode;
  /** Extra classes for the frame, such as a checkerboard behind a see-through picture. */
  frame?: string;
}

/**
 * Tiles to tap. On a phone they sit in one row that can be swiped, with two and a half in view so that the next one is
 * seen to be there; wider, they form a grid. `ratio` is the width over the height of every frame.
 */
export function TileStrip({
  tiles,
  ratio,
  onPick,
  downloads = [],
  note,
  bare = false,
  cols,
}: {
  tiles: StripTile[];
  ratio: number;
  onPick: (id: string) => void;
  downloads?: string[];
  /** What the example costs, said in a few words at the top right. */
  note?: string;
  /** Without a panel around it, for a place that already is one. */
  bare?: boolean;
  /** How many tiles to a row on a wide screen, when the picture's shape alone should not decide. */
  cols?: 2 | 3;
}) {
  const t = useT();
  // Only a very wide picture (a banner) would be too small to read at two and a half to a row, so it gets bigger tiles.
  const shape =
    ratio >= 2.5
      ? { tile: "w-[85%]", grid: "sm:grid-cols-2" }
      : { tile: "w-[calc((100%-8px)/2.5)]", grid: ratio > 1.15 ? "sm:grid-cols-2" : "sm:grid-cols-3" };

  const grid = cols ? (cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2") : shape.grid;

  return (
    <div className={bare ? "min-w-0" : "panel min-w-0 p-4 sm:p-5"}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink-950">{t("sample.title")}</h2>
        <p className="text-right text-xs text-ink-500">{note ?? t("sample.noUpload")}</p>
      </div>
      <ul
        className={`-mx-4 mt-3 flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:snap-none sm:overflow-visible sm:px-0 sm:pb-0 ${grid}`}
      >
        {tiles.map((tile) => (
          <li key={tile.id} className={`${shape.tile} shrink-0 snap-start sm:w-auto`}>
            <button
              type="button"
              onClick={() => onPick(tile.id)}
              aria-label={t("sample.tryAria", { label: tile.label })}
              className="group block w-full text-left"
            >
              <span
                className={`relative block overflow-hidden rounded-xl border border-ink-200 transition group-hover:border-brand-500 ${tile.frame ?? "bg-ink-100"}`}
                style={{ aspectRatio: String(ratio) }}
              >
                {tile.content}
              </span>
              <span className="mt-1.5 flex items-center gap-1 text-xs font-medium text-ink-800 group-hover:text-brand-700">
                <span className="text-brand-600">
                  <SparkIcon />
                </span>
                <span className="truncate">{tile.label}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {downloads.length > 0 && (
        <p className="mt-3 hidden text-xs leading-relaxed text-ink-500 lg:block">
          {t("gen.downloads", { list: downloads.join(" · ") })}
        </p>
      )}
    </div>
  );
}

/** The tiles of a maker or a picture tool: each is a finished example (for a tool, cut down the middle: original | result). */
export function SampleStrip({
  samples,
  downloads,
  onPlay,
  split = false,
  note,
}: {
  samples: ClientSample[];
  downloads?: string[];
  onPlay: (sample: ClientSample) => void;
  /** Show each tile as original | result (for tools), instead of the finished picture alone. */
  split?: boolean;
  note?: string;
}) {
  const first = samples[0].result;
  return (
    <TileStrip
      ratio={first.width / first.height}
      downloads={downloads}
      note={note}
      onPick={(id) => {
        const sample = samples.find((item) => item.id === id);
        if (sample) onPlay(sample);
      }}
      tiles={samples.map((sample, index) => ({
        id: sample.id,
        label: sample.label,
        frame: sample.transparent ? "checkerboard" : "bg-ink-100",
        content: (
          <TileImage
            sample={sample}
            split={split}
            // The first tiles are the first thing on the screen; the rest wait until they are scrolled near.
            loading={index < 3 ? "eager" : "lazy"}
            fetchPriority={index === 0 ? "high" : undefined}
          />
        ),
      }))}
    />
  );
}

/** The short pause while an example "is made": long enough to read as a run, short enough to stay an example. */
export function SampleWorking({
  sample,
  ms,
  note,
}: {
  sample: ClientSample;
  ms: number;
  note?: string;
}) {
  const t = useT();
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setStarted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const ratio = sample.result.width / sample.result.height;

  return (
    <div className="panel p-4 sm:p-5" aria-live="polite">
      <div
        className="relative mx-auto overflow-hidden rounded-xl bg-ink-100"
        style={{ aspectRatio: `${sample.result.width} / ${sample.result.height}`, maxWidth: frameWidth(ratio) }}
      >
        {sample.photo && (
          <SiteImage
            src={sample.photo.url}
            alt=""
            fill
            sizes={RESULT_SIZES}
            className="scale-110 object-cover opacity-40 blur-md"
          />
        )}
        {/* The picture is fetched while the example "runs", so it is already there when the result opens. */}
        <SiteImage
          src={sample.result.url}
          alt=""
          fill
          sizes={RESULT_SIZES}
          loading="eager"
          className="object-cover opacity-0"
          aria-hidden
        />
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/10 via-white/60 to-white/10" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
          <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-brand-200 border-t-brand-600" />
          <p className="text-base font-semibold text-ink-900">{t("sample.making")}</p>
        </div>
      </div>
      <div className="mx-auto mt-4 max-w-md">
        <div className="h-1.5 overflow-hidden rounded-full bg-ink-100" role="progressbar" aria-label={t("sample.makingAria")}>
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] ease-out"
            style={{ width: started ? "96%" : "4%", transitionDuration: `${ms}ms` }}
          />
        </div>
        <p className="mt-2 text-center text-xs text-ink-500">{note ?? t("sample.workingNote")}</p>
      </div>
    </div>
  );
}

/** The example: the picture (with the original photo to compare, for a photo maker) and the way to make one's own. */
export function SampleResult({
  sample,
  onMakeOwn,
  onAnother,
  note,
  own,
}: {
  sample: ClientSample;
  onMakeOwn: () => void;
  onAnother: () => void;
  note?: string;
  /** The label of the main button. */
  own?: string;
}) {
  const t = useT();
  const { result, photo } = sample;
  const ratio = result.width / result.height;

  return (
    <div className="panel p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">{t("sample.badge")}</span>
        <span className="text-xs text-ink-500">{note ?? t("sample.noCredits")}</span>
      </div>
      <div
        className="mx-auto overflow-hidden rounded-xl border border-ink-200 bg-ink-100"
        style={{ maxWidth: frameWidth(ratio) }}
      >
        {photo ? (
          <CompareSlider
            before={photo.url}
            beforeAlt={photo.alt}
            after={result.url}
            afterAlt={result.alt}
            width={result.width}
            height={result.height}
            sizes={RESULT_SIZES}
            checker={sample.transparent}
          />
        ) : (
          <div className="relative w-full" style={{ aspectRatio: `${result.width} / ${result.height}` }}>
            <SiteImage src={result.url} alt={result.alt} fill sizes={RESULT_SIZES} className="object-cover" />
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={onMakeOwn} className="btn-primary flex-1">
          {own ?? (photo ? t("sample.ownPhoto") : t("sample.makeOwn"))}
        </button>
        <button type="button" onClick={onAnother} className="btn-secondary">
          {t("sample.another")}
        </button>
      </div>
    </div>
  );
}
