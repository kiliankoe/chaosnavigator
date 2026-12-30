export const HOUR_MS = 3_600_000;

// Fits three lines of title and the speakers into a 40 minute talk.
const HOUR_HEIGHT = 120;

/** The height of a duration in the grid. */
export function pointsFor(duration: number, scale: number): number {
  return (duration / HOUR_MS) * HOUR_HEIGHT * scale;
}
