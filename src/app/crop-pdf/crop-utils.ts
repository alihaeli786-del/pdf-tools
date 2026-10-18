export type CropSelection = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

type Point = { x: number; y: number };

type PdfViewport = {
  width: number;
  height: number;
  convertToPdfPoint(x: number, y: number): number[];
};

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export function validSelection(selection: CropSelection | null | undefined): selection is CropSelection {
  return !!selection &&
    Object.values(selection).every(Number.isFinite) &&
    selection.x >= 0 && selection.y >= 0 &&
    selection.width >= 1 && selection.height >= 1 &&
    selection.x + selection.width <= 100.000001 &&
    selection.y + selection.height <= 100.000001;
}

export function moveSelection(original: CropSelection, start: Point, point: Point): CropSelection {
  return {
    ...original,
    x: clamp(original.x + point.x - start.x, 0, 100 - original.width),
    y: clamp(original.y + point.y - start.y, 0, 100 - original.height),
  };
}

export function resizeSelection(original: CropSelection, handle: ResizeHandle, point: Point): CropSelection {
  let left = original.x;
  let top = original.y;
  let right = original.x + original.width;
  let bottom = original.y + original.height;
  const minSize = 1;
  if (handle.includes("w")) left = clamp(point.x, 0, right - minSize);
  if (handle.includes("e")) right = clamp(point.x, left + minSize, 100);
  if (handle.includes("n")) top = clamp(point.y, 0, bottom - minSize);
  if (handle.includes("s")) bottom = clamp(point.y, top + minSize, 100);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function selectionToCropBox(viewport: PdfViewport, selection: CropSelection) {
  if (!validSelection(selection) || !(viewport.width > 0) || !(viewport.height > 0)) {
    throw new Error("Invalid crop selection or page dimensions.");
  }
  const left = viewport.width * selection.x / 100;
  const top = viewport.height * selection.y / 100;
  const right = viewport.width * (selection.x + selection.width) / 100;
  const bottom = viewport.height * (selection.y + selection.height) / 100;
  // Inverse viewport coordinates account for page rotation, offsets and existing crop boxes.
  const points = [
    viewport.convertToPdfPoint(left, top),
    viewport.convertToPdfPoint(right, top),
    viewport.convertToPdfPoint(right, bottom),
    viewport.convertToPdfPoint(left, bottom),
  ];
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  const width = Math.max(...xs) - x;
  const height = Math.max(...ys) - y;
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error("Unable to calculate a valid PDF crop box.");
  }
  return { x, y, width, height };
}
