import type { Label } from "./map";

export const MAX_LINES = 2;

const LINE_HEIGHT = 1.25;
const MAX_LINE_WIDTH = 8.5;

/** Relative to the font size. Measuring hundreds of labels would take long. */
function widthOf(text: string): number {
  const capitals = text.match(/\p{Lu}/gu)?.length ?? 0;
  return 0.5 + text.length * 0.6 + capitals * 0.2;
}

/** The largest size a label takes on the screen, in points. */
export function sizeOf(
  { text, fontSize }: Label,
  fontScale: number,
): { width: number; height: number } {
  const width = Math.min(
    widthOf(text),
    Math.max(MAX_LINE_WIDTH, ...text.split(/\s+/).map(widthOf)),
  );
  const lines = Math.min(MAX_LINES, Math.ceil(widthOf(text) / width));
  const size = fontSize * fontScale;
  return { width: width * size, height: lines * LINE_HEIGHT * size };
}

/**
 * The labels to show at a zoom. They are centered on their points and do not
 * overlap, neither at this zoom nor further in. Expects labels of one level.
 */
export function chooseLabels(
  labels: Label[],
  zoom: number,
  fontScale: number,
): Label[] {
  const pointsPerMeter = 2 ** zoom;
  const boxes: { x: number; y: number; width: number; height: number }[] = [];

  return labels
    .filter(({ minZoom }) => minZoom <= zoom)
    .sort(
      (a, b) =>
        Number(a.maxZoom <= zoom) - Number(b.maxZoom <= zoom) ||
        a.minZoom - b.minZoom,
    )
    .filter((label) => {
      const box = {
        x: label.point.x * pointsPerMeter,
        y: label.point.y * pointsPerMeter,
        ...sizeOf(label, fontScale),
      };
      const isFree = boxes.every(
        (other) =>
          Math.abs(box.x - other.x) >= (box.width + other.width) / 2 ||
          Math.abs(box.y - other.y) >= (box.height + other.height) / 2,
      );
      if (isFree) boxes.push(box);
      return isFree;
    });
}
