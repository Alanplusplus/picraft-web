import { type Tr, fill } from "./i18n";
import { createCanvas, fitWithinLimits } from "./image-edit";
import { MAX_UPLOAD_BYTES } from "./image-file";

/**
 * Reading the files the converter takes (JPG, PNG, WebP, AVIF, GIF, BMP and SVG) into a canvas. The browser does the
 * decoding, so what it can open is what the tool can open: AVIF needs a recent browser, and an SVG is drawn at the width
 * the visitor asks for. Nothing is uploaded. Every failure throws a message fit to show.
 */

const BITMAP_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif", "image/bmp"];
const BITMAP_EXTENSIONS = /\.(jpe?g|png|webp|avif|gif|bmp)$/i;
const SVG_EXTENSION = /\.svg$/i;

/** The most pixels an SVG may be drawn at on one side: the same limit as every other picture the tools hold. */
export const SVG_MAX_SIDE = 4096;
/** What an SVG is drawn at when it says no size of its own, and the smallest it is drawn at when it does. */
export const SVG_DEFAULT_SIDE = 1024;

const identity: Tr = (text, vars) => fill(text, vars);

export function isSvg(file: Pick<File, "name" | "type">): boolean {
  return file.type === "image/svg+xml" || SVG_EXTENSION.test(file.name);
}

/** What the file chooser is told to offer, by what the page converts from. */
export function acceptFor(from: string | undefined): string {
  switch (from) {
    case "webp":
      return "image/webp,.webp";
    case "png":
      return "image/png,.png";
    case "jpg":
      return "image/jpeg,.jpg,.jpeg";
    case "avif":
      return "image/avif,.avif";
    case "svg":
      return "image/svg+xml,.svg";
    default:
      return "image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,image/svg+xml,.jpg,.jpeg,.png,.webp,.avif,.gif,.bmp,.svg";
  }
}

function checkFile(file: File, tr: Tr) {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error(tr("Images must be 12 MB or smaller."));
  const known = BITMAP_TYPES.includes(file.type) || BITMAP_EXTENSIONS.test(file.name) || isSvg(file);
  if (!known) throw new Error(tr("This file type isn't supported. Choose a JPG, PNG, WebP, AVIF, GIF, BMP or SVG image."));
}

function readFailed(file: File, tr: Tr): Error {
  return new Error(
    file.type === "image/avif" || /\.avif$/i.test(file.name)
      ? tr("Your browser can't open AVIF files. Try a recent version of Chrome, Edge, Firefox or Safari.")
      : tr("This image could not be read."),
  );
}

/** The size an SVG file asks for: its width and height, or the shape of its viewBox. Undefined when it says neither. */
function svgSize(root: Element): { width: number; height: number } | undefined {
  const number = (value: string | null) => (value && !value.trim().endsWith("%") ? parseFloat(value) : NaN);
  const width = number(root.getAttribute("width"));
  const height = number(root.getAttribute("height"));
  if (width > 0 && height > 0) return { width, height };
  const box = (root.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  if (box.length === 4 && box[2] > 0 && box[3] > 0) {
    const shape = box[2] / box[3];
    if (width > 0) return { width, height: width / shape };
    if (height > 0) return { width: height * shape, height };
    return { width: box[2], height: box[3] };
  }
  return undefined;
}

async function svgImage(file: File, tr: Tr): Promise<{ image: HTMLImageElement; width: number; height: number; revoke: () => void }> {
  const text = await file.text();
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) {
    throw new Error(tr("This SVG could not be read. Check that the file is a valid SVG."));
  }
  const size = svgSize(root) ?? { width: SVG_DEFAULT_SIDE, height: SVG_DEFAULT_SIDE };
  // A file with only a viewBox has no size of its own; saying one makes every browser draw it the same way.
  root.setAttribute("width", String(size.width));
  root.setAttribute("height", String(size.height));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(tr("This SVG could not be read. Check that the file is a valid SVG.")));
      image.src = url;
    });
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
  return { image, width: size.width, height: size.height, revoke: () => URL.revokeObjectURL(url) };
}

/** The size an SVG is drawn at when the visitor has not chosen one: its own, and at least 1024 px wide so it stays sharp. */
export function defaultSvgWidth(width: number, height: number): number {
  const wide = Math.max(width, SVG_DEFAULT_SIDE * Math.min(1, width / height));
  return Math.min(Math.round(wide), SVG_MAX_SIDE);
}

/** An SVG drawn on a canvas `width` pixels wide, in proportion, on a see-through background. */
export async function renderSvg(file: File, width: number, tr: Tr = identity): Promise<HTMLCanvasElement> {
  const { image, width: w, height: h, revoke } = await svgImage(file, tr);
  try {
    const fitted = fitWithinLimits(width, Math.max(1, Math.round((width * h) / w)));
    const canvas = createCanvas(fitted.width, fitted.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(tr("Your browser couldn't process this image."));
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    revoke();
  }
}

/** The natural size of an SVG file, in pixels. */
export async function svgNaturalSize(file: File, tr: Tr = identity): Promise<{ width: number; height: number }> {
  const { width, height, revoke } = await svgImage(file, tr);
  revoke();
  return { width, height };
}

/** Any file the converter takes, as a canvas: turned upright, shrunk to the limits when it is larger, an SVG drawn sharp. */
export async function canvasFromAnyFile(file: File, tr: Tr = identity): Promise<HTMLCanvasElement> {
  checkFile(file, tr);
  if (isSvg(file)) {
    const { width, height } = await svgNaturalSize(file, tr);
    return renderSvg(file, defaultSvgWidth(width, height), tr);
  }
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw readFailed(file, tr);
  }
  const size = fitWithinLimits(bitmap.width, bitmap.height);
  const canvas = createCanvas(size.width, size.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error(tr("Your browser couldn't process this image."));
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}
