/**
 * Colors read from a picture: the pixel under a finger, and the handful of colors a picture is made of. The palette starts
 * from median cut: the pixels are put in one box, and the box with the widest spread of one color is cut in two at the
 * median until there are as many boxes as colors wanted, each box giving one color, the average of its pixels. Those colors
 * are then tuned in a few rounds of moving each to the average of the pixels nearest to it, which also gives each one's share.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export interface PaletteColor extends Rgb {
  /** The share of the picture's pixels this color stands for, 0 to 1. */
  share: number;
}

const hex2 = (value: number) => Math.round(value).toString(16).padStart(2, "0");

export function rgbToHex({ r, g, b }: Rgb): string {
  return `#${hex2(r)}${hex2(g)}${hex2(b)}`.toUpperCase();
}

export function rgbToCss({ r, g, b }: Rgb): string {
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

/** Hue in degrees, saturation and lightness in percent. */
export function rgbToHsl({ r, g, b }: Rgb): { h: number; s: number; l: number } {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === red) h = ((green - blue) / d) % 6;
    else if (max === green) h = (blue - red) / d + 2;
    else h = (red - green) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function rgbToHslCss(color: Rgb): string {
  const { h, s, l } = rgbToHsl(color);
  return `hsl(${h}, ${s}%, ${l}%)`;
}

/** Black or white, whichever reads better on top of the color. */
export function textOn({ r, g, b }: Rgb): "#15120f" | "#ffffff" {
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#15120f" : "#ffffff";
}

/** A copy of a canvas that is kept in memory the processor reads from, so that reading one pixel after another is quick. */
export function readableCopy(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement("canvas");
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext("2d", { willReadFrequently: true })?.drawImage(source, 0, 0);
  return copy;
}

/** The pixel at (x, y) of a canvas, or undefined when it is see-through or outside the picture. */
export function pixelAt(canvas: HTMLCanvasElement, x: number, y: number): Rgb | undefined {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return undefined;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return undefined;
  const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data;
  return a < 8 ? undefined : { r, g, b };
}

type Pixel = [number, number, number];

function range(pixels: Pixel[], channel: number): number {
  let low = 255;
  let high = 0;
  for (const pixel of pixels) {
    if (pixel[channel] < low) low = pixel[channel];
    if (pixel[channel] > high) high = pixel[channel];
  }
  return high - low;
}

/**
 * Up to `count` colors that stand for the picture, the most common first. Colors nearly the same are one: the palette of a
 * picture of a blue sky is shades of blue, not six copies of the same blue.
 */
export function palette(canvas: HTMLCanvasElement, count = 6): PaletteColor[] {
  const side = 96;
  const scale = Math.min(1, side / Math.max(canvas.width, canvas.height));
  const w = Math.max(1, Math.round(canvas.width * scale));
  const h = Math.max(1, Math.round(canvas.height * scale));
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(canvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const pixels: Pixel[] = [];
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] >= 128) pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (pixels.length === 0) return [];

  const boxes: Pixel[][] = [pixels];
  while (boxes.length < count) {
    // Cut the box that has the most room to be cut: the most pixels times the widest spread of a color.
    let best = -1;
    let bestScore = 0;
    boxes.forEach((box, index) => {
      if (box.length < 2) return;
      const spread = Math.max(range(box, 0), range(box, 1), range(box, 2));
      const score = spread * Math.sqrt(box.length);
      if (spread > 8 && score > bestScore) {
        best = index;
        bestScore = score;
      }
    });
    if (best < 0) break;
    const box = boxes[best];
    const channel = [0, 1, 2].sort((a, b) => range(box, b) - range(box, a))[0];
    box.sort((a, b) => a[channel] - b[channel]);
    const middle = box.length >> 1;
    boxes.splice(best, 1, box.slice(0, middle), box.slice(middle));
  }

  let centers: Pixel[] = boxes.map((box) => {
    const sum = box.reduce((total, pixel) => [total[0] + pixel[0], total[1] + pixel[1], total[2] + pixel[2]], [0, 0, 0]);
    return [sum[0] / box.length, sum[1] / box.length, sum[2] / box.length] as Pixel;
  });

  // A box of median cut holds about as many pixels as the next one, so its size says little about how much of the picture
  // is that color. Every pixel is given to the color nearest to it instead, the colors move to the average of their
  // pixels, and the share is the number of pixels that ended up with each color.
  let counts: number[] = [];
  for (let round = 0; round < 3; round++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const pixel of pixels) {
      let nearest = 0;
      let best = Infinity;
      for (let i = 0; i < centers.length; i++) {
        const dr = pixel[0] - centers[i][0];
        const dg = pixel[1] - centers[i][1];
        const db = pixel[2] - centers[i][2];
        const distance = dr * dr + dg * dg + db * db;
        if (distance < best) {
          best = distance;
          nearest = i;
        }
      }
      const sum = sums[nearest];
      sum[0] += pixel[0];
      sum[1] += pixel[1];
      sum[2] += pixel[2];
      sum[3] += 1;
    }
    counts = sums.map((sum) => sum[3]);
    if (round < 2) centers = centers.map((center, i) => (sums[i][3] > 0 ? [sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] : center));
  }

  return centers
    .map((center, i) => ({ r: Math.round(center[0]), g: Math.round(center[1]), b: Math.round(center[2]), share: counts[i] / pixels.length }))
    .filter((color) => color.share > 0)
    .sort((a, b) => b.share - a.share);
}
