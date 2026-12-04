"use client";

import { useEffect, useState } from "react";

import type { ClientSample } from "@/lib/types";

import { CompareSlider } from "./compare-slider";
import { SiteImage } from "./site-image";

/**
 * The result area of a maker before anything of the visitor's own has been made: finished examples to tap, then the
 * example they chose. Nothing here is generated and nothing costs credits; the form fills itself with what made the
 * picture (see scene-generator.tsx), so the visitor sees what the maker gives before typing or uploading a thing.
 */

/** The size the example picture is shown at, shared so the copy fetched while it "runs" is the one that is displayed. */
const RESULT_SIZES = "(min-width: 640px) 460px, 100vw";

/** The widest a picture may be so that it is no taller than half the screen, and never taller than 460 px. */
function frameWidth(ratio: number) {
  return `min(100%, calc(min(50vh, 460px) * ${ratio}))`;
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
}

/** Tiles to tap. On a phone they sit in one row that can be swiped; wider, they form a grid. */
export function SampleStrip({
  samples,
  downloads,
  onPlay,
}: {
  samples: ClientSample[];
  downloads: string[];
  onPlay: (sample: ClientSample) => void;
}) {
  const first = samples[0].result;
  const ratio = first.width / first.height;
  // Wide pictures (cards, thumbnails, banners) need bigger tiles than portraits and squares to stay readable.
  const shape =
    ratio >= 2.5
      ? { tile: "w-[85%]", grid: "sm:grid-cols-2" }
      : ratio > 1.15
        ? { tile: "w-[72%]", grid: "sm:grid-cols-2" }
        : { tile: "w-[42%]", grid: "sm:grid-cols-3" };

  return (
    <div className="panel p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink-950">Try a free example</h2>
        <p className="text-xs text-ink-500">No upload, no credits</p>
      </div>
      <ul
        className={`-mx-4 mt-3 flex snap-x snap-mandatory scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:snap-none sm:overflow-visible sm:px-0 sm:pb-0 ${shape.grid}`}
      >
        {samples.map((sample, index) => (
          <li key={sample.id} className={`${shape.tile} shrink-0 snap-start sm:w-auto`}>
            <button
              type="button"
              onClick={() => onPlay(sample)}
              aria-label={`Try the free example: ${sample.label}`}
              className="group block w-full text-left"
            >
              <span
                className="relative block overflow-hidden rounded-xl border border-ink-200 bg-ink-100 transition group-hover:border-ink-400"
                style={{ aspectRatio: `${first.width} / ${first.height}` }}
              >
                <SiteImage
                  src={sample.result.url}
                  alt={sample.result.alt}
                  fill
                  sizes="(min-width: 1024px) 230px, (min-width: 640px) 30vw, 45vw"
                  // The first tiles are the first thing on the screen; the rest wait until they are scrolled near.
                  loading={index < 3 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : undefined}
                  className="object-cover transition duration-200 group-hover:scale-[1.03]"
                />
                <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 pl-0.5 text-brand-700 shadow-md ring-1 ring-ink-200 transition group-hover:bg-brand-600 group-hover:text-white">
                  <PlayIcon />
                </span>
              </span>
              <span className="mt-1.5 block truncate text-xs font-medium text-ink-800 group-hover:text-brand-700">
                {sample.label}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {downloads.length > 0 && (
        <p className="mt-3 hidden text-xs leading-relaxed text-ink-500 lg:block">
          You&apos;ll download: {downloads.join(" · ")}
        </p>
      )}
    </div>
  );
}

/** The short pause while an example "is made": long enough to read as a run, short enough to stay an example. */
export function SampleWorking({ sample, ms }: { sample: ClientSample; ms: number }) {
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
          <p className="text-base font-semibold text-ink-900">Making the example…</p>
        </div>
      </div>
      <div className="mx-auto mt-4 max-w-md">
        <div className="h-1.5 overflow-hidden rounded-full bg-ink-100" role="progressbar" aria-label="Making the example">
          <div
            className="h-full rounded-full bg-brand-600 transition-[width] ease-out"
            style={{ width: started ? "96%" : "4%", transitionDuration: `${ms}ms` }}
          />
        </div>
        <p className="mt-2 text-center text-xs text-ink-500">Free example, no credits used</p>
      </div>
    </div>
  );
}

/** The example: the picture (with the original photo to compare, for a photo maker) and the way to make one's own. */
export function SampleResult({
  sample,
  onMakeOwn,
  onAnother,
}: {
  sample: ClientSample;
  onMakeOwn: () => void;
  onAnother: () => void;
}) {
  const { result, photo } = sample;
  const ratio = result.width / result.height;

  return (
    <div className="panel p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">Example</span>
        <span className="text-xs text-ink-500">No credits used</span>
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
          />
        ) : (
          <div className="relative w-full" style={{ aspectRatio: `${result.width} / ${result.height}` }}>
            <SiteImage src={result.url} alt={result.alt} fill sizes={RESULT_SIZES} className="object-cover" />
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={onMakeOwn} className="btn-primary flex-1">
          {photo ? "Use my own photo" : "Make my own"}
        </button>
        <button type="button" onClick={onAnother} className="btn-secondary">
          Try another
        </button>
      </div>
    </div>
  );
}
