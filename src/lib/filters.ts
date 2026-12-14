import { createCanvas } from "./image-edit";

/**
 * The look filters (black and white, sepia, faded film) and the pixelate effect, done pixel by pixel on a canvas on the
 * visitor's device. A look is a handful of numbers; the sliders on the page blend it with the original and add grain and
 * a darker edge.
 */

export interface Look {
  /** 0 to 1: how much the color is taken out; 1 is black and white. */
  gray: number;
  /** 0 to 1: how much of the brown sepia tone is mixed in. */
  sepia: number;
  /** -1 to 1. */
  contrast: number;
  /** -1 to 1. */
  brightness: number;
  /** 0 to 0.3: how far the blacks are lifted, as old prints are. */
  fade: number;
  /** -1 to 1: the push toward orange (positive) or blue (negative). */
  warm: number;
}

export interface LookSettings {
  /** 0 to 100: the blend of the look with the original. */
  intensity: number;
  /** 0 to 100. */
  grain: number;
  /** 0 to 100: how much darker the corners are than the middle. */
  vignette: number;
}

export interface LookPreset {
  id: string;
  look: Look;
  grain: number;
  vignette: number;
}

const NEUTRAL: Look = { gray: 0, sepia: 0, contrast: 0, brightness: 0, fade: 0, warm: 0 };

/** Every look the filter pages offer; a page lists the ids it shows (config.looks in its data file). */
export const LOOKS: LookPreset[] = [
  { id: "classic", look: { ...NEUTRAL, gray: 1 }, grain: 0, vignette: 0 },
  { id: "contrast", look: { ...NEUTRAL, gray: 1, contrast: 0.35 }, grain: 0, vignette: 0 },
  { id: "soft", look: { ...NEUTRAL, gray: 1, contrast: -0.15, fade: 0.08 }, grain: 0, vignette: 0 },
  { id: "noir", look: { ...NEUTRAL, gray: 1, contrast: 0.45, brightness: -0.05 }, grain: 25, vignette: 55 },
  { id: "sepia", look: { ...NEUTRAL, sepia: 1 }, grain: 0, vignette: 0 },
  { id: "faded", look: { ...NEUTRAL, gray: 0.3, fade: 0.12, warm: 0.25, contrast: -0.05 }, grain: 15, vignette: 0 },
  { id: "warm", look: { ...NEUTRAL, warm: 0.7, contrast: -0.05, fade: 0.05, gray: 0.1 }, grain: 10, vignette: 20 },
  { id: "oldphoto", look: { ...NEUTRAL, sepia: 0.75, fade: 0.1, contrast: -0.05 }, grain: 35, vignette: 45 },
];

export function lookById(id: string): LookPreset | undefined {
  return LOOKS.find((item) => item.id === id);
}

/** A small deterministic random number generator, so that the grain does not flicker while a slider moves. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp255 = (value: number) => (value < 0 ? 0 : value > 255 ? 255 : value);

/** The picture with the look applied. The source is not changed. */
export function applyLook(source: HTMLCanvasElement, look: Look, settings: LookSettings): HTMLCanvasElement {
  const out = createCanvas(source.width, source.height);
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, out.width, out.height);
  const data = image.data;
  const w = out.width;
  const h = out.height;

  const mix = settings.intensity / 100;
  const grain = (settings.grain / 100) * 60;
  const vignette = settings.vignette / 100;
  const random = seeded(20261214);
  const cx = w / 2;
  const cy = h / 2;
  const maxDistance = Math.sqrt(cx * cx + cy * cy);
  const factor = (259 * (look.contrast * 255 + 255)) / (255 * (259 - look.contrast * 255));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r0 = data[i];
      const g0 = data[i + 1];
      const b0 = data[i + 2];
      let r = r0;
      let g = g0;
      let b = b0;

      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (look.gray > 0) {
        r += (lum - r) * look.gray;
        g += (lum - g) * look.gray;
        b += (lum - b) * look.gray;
      }
      if (look.sepia > 0) {
        const sr = 0.393 * r + 0.769 * g + 0.189 * b;
        const sg = 0.349 * r + 0.686 * g + 0.168 * b;
        const sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r += (sr - r) * look.sepia;
        g += (sg - g) * look.sepia;
        b += (sb - b) * look.sepia;
      }
      if (look.warm !== 0) {
        r += look.warm * 22;
        g += look.warm * 6;
        b -= look.warm * 24;
      }
      if (look.brightness !== 0) {
        const shift = look.brightness * 255;
        r += shift;
        g += shift;
        b += shift;
      }
      if (look.contrast !== 0) {
        r = factor * (r - 128) + 128;
        g = factor * (g - 128) + 128;
        b = factor * (b - 128) + 128;
      }
      if (look.fade > 0) {
        const lift = 255 * look.fade * 0.85;
        r = r * (1 - look.fade) + lift;
        g = g * (1 - look.fade) + lift;
        b = b * (1 - look.fade) + lift;
      }
      if (grain > 0) {
        const noise = (random() - 0.5) * grain;
        r += noise;
        g += noise;
        b += noise;
      }
      if (vignette > 0) {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy) / maxDistance;
        const t = Math.min(1, Math.max(0, (d - 0.35) / 0.65));
        const shade = 1 - vignette * t * t * (3 - 2 * t) * 0.8;
        r *= shade;
        g *= shade;
        b *= shade;
      }

      data[i] = clamp255(r0 + (r - r0) * mix);
      data[i + 1] = clamp255(g0 + (g - g0) * mix);
      data[i + 2] = clamp255(b0 + (b - b0) * mix);
    }
  }
  ctx.putImageData(image, 0, 0);
  return out;
}

/** How many colors a pixelated picture may use: levels per color channel, so 4 levels is 64 colors. */
export const COLOR_LEVELS = [0, 8, 4, 2] as const;

export function colorCount(levels: number): number {
  return levels === 0 ? 0 : levels ** 3;
}

/**
 * The picture as large square blocks: it is reduced to `blocks` pixels along its longer side, then drawn back up
 * without smoothing. `levels` limits the colors for a retro look (0 keeps them all). `scale` of 1 gives the picture's
 * own size; `small` gives one pixel per block.
 */
export function pixelate(source: HTMLCanvasElement, blocks: number, levels: number, small = false): HTMLCanvasElement {
  const longer = Math.max(source.width, source.height);
  const across = Math.max(2, Math.min(blocks, longer));
  const scale = across / longer;
  const sw = Math.max(1, Math.round(source.width * scale));
  const sh = Math.max(1, Math.round(source.height * scale));
  const reduced = createCanvas(sw, sh);
  const rctx = reduced.getContext("2d", { willReadFrequently: true });
  if (!rctx) throw new Error("no canvas");
  rctx.imageSmoothingEnabled = true;
  rctx.imageSmoothingQuality = "high";
  rctx.drawImage(source, 0, 0, sw, sh);
  if (levels >= 2) {
    const image = rctx.getImageData(0, 0, sw, sh);
    const step = 255 / (levels - 1);
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i] = Math.round(Math.round(image.data[i] / step) * step);
      image.data[i + 1] = Math.round(Math.round(image.data[i + 1] / step) * step);
      image.data[i + 2] = Math.round(Math.round(image.data[i + 2] / step) * step);
    }
    rctx.putImageData(image, 0, 0);
  }
  if (small) return reduced;
  const out = createCanvas(source.width, source.height);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(reduced, 0, 0, out.width, out.height);
  return out;
}
