import type { CropSelection } from "./crop-utils";

export type PixelBounds = { left: number; top: number; right: number; bottom: number };
export type PageDetection = {
  bounds: PixelBounds | null;
  sampleWidth: number;
  sampleHeight: number;
  pageWidth: number;
  pageHeight: number;
};

export function parsePageRange(input: string, pageCount: number): { pages: number[]; error: string | null } {
  if (!Number.isInteger(pageCount) || pageCount < 1) return { pages: [], error: "Open a PDF first." };
  if (!input.trim()) return { pages: [], error: "Enter pages such as 2-100 or 1,3-5." };
  const pages = new Set<number>();
  for (const token of input.split(",")) {
    const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(token);
    if (!match) return { pages: [], error: "Use page numbers and ranges, such as 2-100 or 1,3-5." };
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || end > pageCount) {
      return { pages: [], error: `Choose pages from 1 to ${pageCount}, with each range in ascending order.` };
    }
    for (let page = start; page <= end; page++) pages.add(page);
  }
  return { pages: [...pages].sort((a, b) => a - b), error: null };
}

export function detectPixelBounds(data: Uint8ClampedArray, width: number, height: number): PixelBounds | null {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || data.length !== width * height * 4) {
    throw new Error("Invalid page image for margin detection.");
  }
  let left = width, top = height, right = -1, bottom = -1;
  // Keep faint marks conservatively. Near-white pixels are treated as margin.
  const whiteThreshold = 250;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const alpha = data[offset + 3] / 255;
      if (alpha === 0) continue;
      const red = 255 - (255 - data[offset]) * alpha;
      const green = 255 - (255 - data[offset + 1]) * alpha;
      const blue = 255 - (255 - data[offset + 2]) * alpha;
      if (red >= whiteThreshold && green >= whiteThreshold && blue >= whiteThreshold) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return right < left ? null : { left, top, right: right + 1, bottom: bottom + 1 };
}

export function paddedSelection(detection: PageDetection, paddingPoints: number): CropSelection | null {
  const { bounds, sampleWidth, sampleHeight, pageWidth, pageHeight } = detection;
  if (!Number.isFinite(paddingPoints) || paddingPoints < 0 || paddingPoints > 72 || ![sampleWidth, sampleHeight, pageWidth, pageHeight].every(value => Number.isFinite(value) && value > 0)) {
    throw new Error("Choose padding between 0 and 72 pt.");
  }
  if (!bounds) return null;
  // One additional sample pixel protects antialiased edges; user padding is in physical PDF points.
  let left = Math.max(0, (bounds.left - 1) / sampleWidth - paddingPoints / pageWidth);
  let top = Math.max(0, (bounds.top - 1) / sampleHeight - paddingPoints / pageHeight);
  let right = Math.min(1, (bounds.right + 1) / sampleWidth + paddingPoints / pageWidth);
  let bottom = Math.min(1, (bounds.bottom + 1) / sampleHeight + paddingPoints / pageHeight);
  if (right - left < .01) {
    left = Math.max(0, Math.min(.99, (left + right) / 2 - .005)); right = left + .01;
  }
  if (bottom - top < .01) {
    top = Math.max(0, Math.min(.99, (top + bottom) / 2 - .005)); bottom = top + .01;
  }
  if (left < .000001 && top < .000001 && right > .999999 && bottom > .999999) return null;
  const width = Math.min(100, Math.max(1, (right - left) * 100));
  const height = Math.min(100, Math.max(1, (bottom - top) * 100));
  return { x: Math.min(left * 100, 100 - width), y: Math.min(top * 100, 100 - height), width, height };
}
