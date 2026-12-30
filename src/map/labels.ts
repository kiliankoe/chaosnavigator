import type { Label } from "./map";

/** Relative to the font size. */
export const LINE_HEIGHT = 1.2;

const LINE_LENGTH = 12;

/** Breaks a label like c3nav's website, which prefers narrow ones. */
export function linesOf(text: string): string[] {
  const parts = text
    .split(/\s+/)
    .flatMap(
      (word) =>
        `${word} `.match(
          word.length > LINE_LENGTH
            ? /[^.,\-:;!?/&]*[.,\-:;!?/&\s]\s?/g
            : /.+/g,
        ) ?? [],
    );
  const lines: string[] = [];
  for (const part of parts) {
    const line = lines.at(-1);
    if (line !== undefined && line.length + part.length < LINE_LENGTH) {
      lines[lines.length - 1] = line + part;
    } else {
      lines.push(part);
    }
  }
  return lines.map((line) => line.trim()).filter(Boolean);
}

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
  const lines = linesOf(text);
  const size = fontSize * fontScale;
  return {
    width: Math.max(0, ...lines.map(widthOf)) * size,
    height: lines.length * LINE_HEIGHT * size,
  };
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
        a.minZoom - b.minZoom ||
        b.fontSize - a.fontSize,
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
