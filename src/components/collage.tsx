import type { CombineSample } from "@/lib/types";

/**
 * What an example's tile shows: its pictures put together the way the layout does, as a small collage. `decorative`
 * leaves the pictures without a description, for a card whose text already says what it is.
 */
export function Collage({ sample, decorative = false }: { sample: CombineSample; decorative?: boolean }) {
  const shape = sample.layout === "grid" ? "grid-cols-2 grid-rows-2" : sample.layout === "column" ? "grid-cols-1 grid-rows-2" : "grid-cols-2 grid-rows-1";
  return (
    <span className={`absolute inset-0 grid gap-0.5 bg-white ${shape}`}>
      {sample.images.map((image) => (
        <span key={image.file} className="relative block overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/tool-samples/combine-${image.file}-s.webp`}
            alt={decorative ? "" : image.alt}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition duration-200 group-hover:scale-[1.03]"
          />
        </span>
      ))}
    </span>
  );
}
