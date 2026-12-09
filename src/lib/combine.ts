"use client";

import { fill, type Tr } from "./i18n";
import { createCanvas, MAX_PIXELS, MAX_SIDE } from "./image-edit";

/**
 * Combine pictures into one, on a canvas in the browser. Side by side and stacked scale every picture to the same
 * height or width (the smallest one, so nothing is enlarged); a grid gives every picture a cell as big as the smallest
 * picture and either crops it to fill the cell or fits it inside.
 */

export type CombineLayout = "row" | "column" | "grid";
export type CombineFit = "fill" | "fit";

export interface CombineOptions {
  layout: CombineLayout;
  /** The space between pictures, in percent of the picture size (0 to 20). */
  gap: number;
  /** "transparent", or a CSS color such as "#ffffff". */
  background: string;
  /** Grid only: how a picture sits in its cell. */
  fit: CombineFit;
  /** Grid only: 0 picks the number of columns for you. */
  columns: number;
}

export const DEFAULT_COMBINE: CombineOptions = { layout: "row", gap: 2, background: "#ffffff", fit: "fill", columns: 0 };

export const MAX_COMBINE_PICTURES = 9;

interface Placement {
  image: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The part of the picture to draw; the whole picture unless a grid cell crops it. */
  crop?: { x: number; y: number; w: number; h: number };
}

/** How many columns a grid of `count` pictures uses when the visitor leaves it on automatic. */
export function autoColumns(count: number): number {
  return Math.max(1, Math.ceil(Math.sqrt(count)));
}

function layOut(images: HTMLCanvasElement[], o: CombineOptions): { width: number; height: number; places: Placement[] } {
  const places: Placement[] = [];
  if (o.layout === "row") {
    const height = Math.min(...images.map((image) => image.height));
    const gap = Math.round((height * o.gap) / 100);
    let x = 0;
    for (const image of images) {
      const w = Math.round((image.width * height) / image.height);
      places.push({ image, x, y: 0, w, h: height });
      x += w + gap;
    }
    return { width: x - gap, height, places };
  }
  if (o.layout === "column") {
    const width = Math.min(...images.map((image) => image.width));
    const gap = Math.round((width * o.gap) / 100);
    let y = 0;
    for (const image of images) {
      const h = Math.round((image.height * width) / image.width);
      places.push({ image, x: 0, y, w: width, h });
      y += h + gap;
    }
    return { width, height: y - gap, places };
  }

  const cols = Math.min(images.length, o.columns > 0 ? o.columns : autoColumns(images.length));
  const rows = Math.ceil(images.length / cols);
  const cellW = Math.min(...images.map((image) => image.width));
  const cellH = Math.min(...images.map((image) => image.height));
  const gap = Math.round((Math.min(cellW, cellH) * o.gap) / 100);
  images.forEach((image, index) => {
    const row = Math.floor(index / cols);
    const col = index % cols;
    // A last row with fewer pictures is centered.
    const inRow = row === rows - 1 ? images.length - row * cols : cols;
    const shift = ((cols - inRow) * (cellW + gap)) / 2;
    const x = Math.round(shift + col * (cellW + gap));
    const y = row * (cellH + gap);
    if (o.fit === "fill") {
      const scale = Math.max(cellW / image.width, cellH / image.height);
      const cw = cellW / scale;
      const ch = cellH / scale;
      places.push({ image, x, y, w: cellW, h: cellH, crop: { x: (image.width - cw) / 2, y: (image.height - ch) / 2, w: cw, h: ch } });
    } else {
      const scale = Math.min(cellW / image.width, cellH / image.height);
      const w = Math.round(image.width * scale);
      const h = Math.round(image.height * scale);
      places.push({ image, x: x + Math.round((cellW - w) / 2), y: y + Math.round((cellH - h) / 2), w, h });
    }
  });
  return { width: cols * cellW + (cols - 1) * gap, height: rows * cellH + (rows - 1) * gap, places };
}

/**
 * The pictures as one canvas. The result is shrunk to `maxSide` on its longer side (and to the working pixel limit) when
 * it would be larger, so a preview can be small and the download full size.
 */
export function renderCombine(
  images: HTMLCanvasElement[],
  options: CombineOptions,
  maxSide = MAX_SIDE,
  tr: Tr = (text, vars) => fill(text, vars),
): HTMLCanvasElement {
  if (images.length === 0) throw new Error(tr("Add at least one picture."));
  const { width, height, places } = layOut(images, options);
  const scale = Math.min(1, maxSide / Math.max(width, height), Math.sqrt(MAX_PIXELS / (width * height)));
  const out = createCanvas(width * scale, height * scale);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error(tr("Your browser couldn't process these pictures."));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (options.background !== "transparent") {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  const sx = out.width / width;
  const sy = out.height / height;
  for (const place of places) {
    const crop = place.crop ?? { x: 0, y: 0, w: place.image.width, h: place.image.height };
    ctx.drawImage(place.image, crop.x, crop.y, crop.w, crop.h, place.x * sx, place.y * sy, place.w * sx, place.h * sy);
  }
  return out;
}
