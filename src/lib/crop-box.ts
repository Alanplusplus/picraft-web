import type { Rect } from "./image-edit";

/**
 * The geometry of a crop box dragged on a picture. Everything is in fractions (0 to 1) of the picture, so the box keeps
 * its place when the picture is shown at another size.
 */

export type Corner = "nw" | "ne" | "sw" | "se";

/** The smallest the box may get, as a fraction of the picture. */
export const MIN_CROP = 0.05;

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function moveRect(start: Rect, dx: number, dy: number): Rect {
  return {
    ...start,
    x: clamp(start.x + dx, 0, 1 - start.w),
    y: clamp(start.y + dy, 0, 1 - start.h),
  };
}

/** Drags one corner of the crop box; the opposite corner stays where it is. `ratio` is width over height in pixels. */
export function resizeRect(start: Rect, corner: Corner, dx: number, dy: number, ratio: number | null, width: number, height: number): Rect {
  const east = corner === "ne" || corner === "se";
  const south = corner === "sw" || corner === "se";
  const ax = east ? start.x : start.x + start.w;
  const ay = south ? start.y : start.y + start.h;
  const cx = clamp((east ? start.x + start.w : start.x) + dx, 0, 1);
  const cy = clamp((south ? start.y + start.h : start.y) + dy, 0, 1);

  // The corner cannot be dragged past the opposite one.
  let w = Math.max(MIN_CROP, east ? cx - ax : ax - cx);
  let h = Math.max(MIN_CROP, south ? cy - ay : ay - cy);
  const roomW = east ? 1 - ax : ax;
  const roomH = south ? 1 - ay : ay;
  if (ratio) {
    // Width and height are tied together: follow the width, then pull both in until they fit.
    w = Math.min(w, roomW, (roomH * ratio * height) / width);
    h = (w * width) / (ratio * height);
  } else {
    w = Math.min(w, roomW);
    h = Math.min(h, roomH);
  }
  return { x: east ? ax : ax - w, y: south ? ay : ay - h, w, h };
}
