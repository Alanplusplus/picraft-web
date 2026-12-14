import { cdn } from "@/lib/cdn";
import type { SplitSample } from "@/lib/types";

/**
 * What an image splitter example's tile shows: its picture with the cuts drawn over it. `decorative` leaves the picture
 * without a description, for a card whose text already says what it is.
 */
export function SplitGrid({ sample, decorative = false }: { sample: SplitSample; decorative?: boolean }) {
  return (
    <span className="absolute inset-0 bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cdn(sample.thumb)}
        alt={decorative ? "" : sample.alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
      />
      <span
        aria-hidden
        className="absolute inset-0 grid"
        style={{ gridTemplateColumns: `repeat(${sample.columns}, 1fr)`, gridTemplateRows: `repeat(${sample.rows}, 1fr)` }}
      >
        {Array.from({ length: sample.columns * sample.rows }, (_, index) => (
          <span key={index} className="border border-white/90 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.25)]" />
        ))}
      </span>
    </span>
  );
}
