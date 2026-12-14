"use client";

import { fill, type Tr } from "./i18n";
import { createCanvas } from "./image-edit";

/**
 * Cut a picture into equal pieces, on a canvas in the visitor's browser: a grid for an Instagram profile, the slides of a
 * panorama carousel, a puzzle. Nothing is uploaded. The pieces are cut from the picture at its own size, so nothing is
 * resampled; they are the same size as each other, and when the picture does not divide evenly the few pixels left over
 * are trimmed equally from the edges.
 */

/** The shape of a piece: as the picture divides, or a fixed width over height. */
export type PieceShape = "free" | "1:1" | "4:5" | "3:4";
/** When pieces have a fixed shape: cut away what does not fit, or fit the whole picture in and add a background. */
export type PieceFit = "crop" | "inside";
/** What the number of a piece (and so its file name) counts: reading order, or the order to post them on Instagram. */
export type Numbering = "reading" | "posting";

export interface SplitOptions {
  columns: number;
  rows: number;
  shape: PieceShape;
  fit: PieceFit;
  /** Behind a picture that is fitted inside the pieces: a CSS color such as "#ffffff". */
  background: string;
}

export const MAX_GRID = 10;
/** The smallest side a piece may have; below it the picture is too small for the grid. */
export const MIN_PIECE_SIDE = 8;

export const DEFAULT_SPLIT: SplitOptions = { columns: 3, rows: 3, shape: "free", fit: "crop", background: "#ffffff" };

const RATIOS: Record<Exclude<PieceShape, "free">, number> = { "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4 };

/** Where the pieces are cut. Positions are in picture pixels; with a fit inside they may reach past the picture. */
export interface SplitPlan {
  columns: number;
  rows: number;
  /** The top left corner of the grid. */
  x: number;
  y: number;
  pieceW: number;
  pieceH: number;
}

function clampGrid(value: number): number {
  return Math.min(MAX_GRID, Math.max(1, Math.round(value) || 1));
}

export function planSplit(width: number, height: number, options: SplitOptions): SplitPlan {
  const columns = clampGrid(options.columns);
  const rows = clampGrid(options.rows);
  let area = { x: 0, y: 0, w: width, h: height };
  if (options.shape !== "free") {
    // The width over the height of the whole grid when every piece has the chosen shape.
    const target = (columns * RATIOS[options.shape]) / rows;
    const wider = width / height > target;
    if (options.fit === "crop") {
      area = wider
        ? { x: (width - height * target) / 2, y: 0, w: height * target, h: height }
        : { x: 0, y: (height - width / target) / 2, w: width, h: width / target };
    } else {
      area = wider
        ? { x: 0, y: (height - width / target) / 2, w: width, h: width / target }
        : { x: (width - height * target) / 2, y: 0, w: height * target, h: height };
    }
  }
  const pieceW = Math.max(1, Math.floor(area.w / columns));
  const pieceH = Math.max(1, options.shape === "free" ? Math.floor(area.h / rows) : Math.floor(pieceW / RATIOS[options.shape]));
  return {
    columns,
    rows,
    x: Math.round(area.x + (area.w - pieceW * columns) / 2),
    y: Math.round(area.y + (area.h - pieceH * rows) / 2),
    pieceW,
    pieceH,
  };
}

/** Why the grid cannot be cut from this picture, or null. */
export function splitIssue(plan: SplitPlan, tr: Tr = (text, vars) => fill(text, vars)): string | null {
  if (plan.pieceW < MIN_PIECE_SIDE || plan.pieceH < MIN_PIECE_SIDE) {
    return tr("The picture is too small to cut into that many pieces.");
  }
  return null;
}

export function pieceCount(plan: SplitPlan): number {
  return plan.columns * plan.rows;
}

/** The number a piece carries in the preview and in its file name. */
export function pieceNumber(index: number, total: number, numbering: Numbering): number {
  return numbering === "posting" ? total - index : index + 1;
}

/** `holiday` -> `holiday-07.png`; the number has two digits, or three for a grid of 100. */
export function pieceFileName(base: string, number: number, total: number, extension: string): string {
  return `${base}-${String(number).padStart(Math.max(2, String(total).length), "0")}.${extension}`;
}

function paintsBackground(options: SplitOptions): boolean {
  return options.shape !== "free" && options.fit === "inside";
}

/** Draws one piece into `ctx` at `scale` times its size, starting at the top left corner. */
export function paintPiece(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  plan: SplitPlan,
  options: SplitOptions,
  index: number,
  scale = 1,
): void {
  const column = index % plan.columns;
  const row = Math.floor(index / plan.columns);
  const left = plan.x + column * plan.pieceW;
  const top = plan.y + row * plan.pieceH;
  if (paintsBackground(options)) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, plan.pieceW * scale, plan.pieceH * scale);
  }
  // The part of this piece that the picture covers.
  const sx = Math.max(0, left);
  const sy = Math.max(0, top);
  const ex = Math.min(source.width, left + plan.pieceW);
  const ey = Math.min(source.height, top + plan.pieceH);
  if (ex > sx && ey > sy) {
    ctx.drawImage(source, sx, sy, ex - sx, ey - sy, (sx - left) * scale, (sy - top) * scale, (ex - sx) * scale, (ey - sy) * scale);
  }
}

/** One piece as a canvas of its own size. */
export function renderPiece(
  source: HTMLCanvasElement,
  plan: SplitPlan,
  options: SplitOptions,
  index: number,
  tr: Tr = (text, vars) => fill(text, vars),
): HTMLCanvasElement {
  const out = createCanvas(plan.pieceW, plan.pieceH);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error(tr("Your browser couldn't process this image."));
  paintPiece(ctx, source, plan, options, index);
  return out;
}

/**
 * The picture with the cuts drawn on it, no larger than `maxSide`. Each piece carries the number from `numbers` while
 * the pieces are big enough to hold one.
 */
export function renderSplitPreview(
  source: HTMLCanvasElement,
  plan: SplitPlan,
  options: SplitOptions,
  maxSide: number,
  numbers: number[],
  tr: Tr = (text, vars) => fill(text, vars),
): HTMLCanvasElement {
  const gridW = plan.pieceW * plan.columns;
  const gridH = plan.pieceH * plan.rows;
  const scale = Math.min(1, maxSide / Math.max(gridW, gridH));
  const out = createCanvas(gridW * scale, gridH * scale);
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error(tr("Your browser couldn't process this image."));
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (paintsBackground(options)) {
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.drawImage(source, -plan.x * scale, -plan.y * scale, source.width * scale, source.height * scale);

  const cellW = out.width / plan.columns;
  const cellH = out.height / plan.rows;
  const line = Math.max(2, Math.round(out.width / 360));
  const cuts = (width: number) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let c = 1; c < plan.columns; c++) {
      ctx.moveTo(Math.round(c * cellW), 0);
      ctx.lineTo(Math.round(c * cellW), out.height);
    }
    for (let r = 1; r < plan.rows; r++) {
      ctx.moveTo(0, Math.round(r * cellH));
      ctx.lineTo(out.width, Math.round(r * cellH));
    }
    ctx.stroke();
  };
  ctx.lineCap = "butt";
  ctx.strokeStyle = "rgba(0, 0, 0, 0.45)";
  cuts(line + 2);
  ctx.strokeStyle = "#ffffff";
  cuts(line);

  const radius = Math.min(22, Math.max(10, Math.min(cellW, cellH) * 0.12));
  if (Math.min(cellW, cellH) >= radius * 3) {
    ctx.font = `700 ${Math.round(radius * 1.15)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    numbers.forEach((number, index) => {
      const x = (index % plan.columns) * cellW + radius + 6;
      const y = Math.floor(index / plan.columns) * cellH + radius + 6;
      ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(number), x, y + 0.5);
    });
  }
  return out;
}
