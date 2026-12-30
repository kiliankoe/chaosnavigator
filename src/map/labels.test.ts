import * as fc from "fast-check";
import { expect, test } from "vitest";
import { chooseLabels, linesOf, sizeOf } from "./labels";
import type { Label } from "./map";

const saal: Label = {
  id: 1,
  level: 2,
  point: { x: 0, y: 0 },
  text: "Saal",
  fontSize: 16,
  minZoom: 0,
  maxZoom: 5,
};

test("breaks a label into the lines of the website", async () => {
  const examples = [
    ["Chaos", "Computer", "Club", "Chemnitz"],
    // With their trailing spaces, these are 11 and 12 characters.
    ["Saal Adams"],
    ["Saal", "Clarke"],
    // Only words of more than 12 characters break within.
    ["Info-Counter"],
  ];
  for (const lines of examples) {
    expect(linesOf(lines.join(" "))).toEqual(lines);
  }
  expect(linesOf("Kaffee/Tee/Bar am Eck")).toEqual([
    "Kaffee/Tee/",
    "Bar am Eck",
  ]);

  await fc.assert(
    fc.property(
      fc.string({
        unit: fc.constantFrom(..."abcdef .,-:;!?/&"),
        maxLength: 60,
      }),
      (text) => {
        const lines = linesOf(text);

        expect(lines.join("").replaceAll(" ", "")).toBe(
          text.replaceAll(" ", ""),
        );
        for (const line of lines) {
          expect(line).toBe(line.trim());
          expect(line).not.toBe("");
          // Only what cannot be broken may be longer.
          if (line.length > 12) expect(line).toMatch(/^[a-f]+[^a-f ]?$/);
        }
      },
    ),
  );
});

test("makes room for longer and larger text", () => {
  const size = sizeOf(saal, 1);
  const enlarged = sizeOf(saal, 2);

  expect(size.height).toBeGreaterThanOrEqual(16);
  expect(enlarged.height).toBeGreaterThanOrEqual(32);
  expect(enlarged.width).toBeGreaterThan(size.width);
  expect(sizeOf({ ...saal, text: "Saal Zuse" }, 1).width).toBeGreaterThan(
    size.width,
  );

  // Two words fit on a line.
  const broken = sizeOf({ ...saal, text: Array(12).fill("Saal").join(" ") }, 1);
  expect(broken.height).toBeGreaterThanOrEqual(6 * 16);
  expect(broken.width).toBe(sizeOf({ ...saal, text: "Saal Saal" }, 1).width);
});

// Whole numbers, so that a zoom often meets a limit exactly.
const limit = fc.integer({ min: -3, max: 6 });
const meters = fc.integer({ min: 0, max: 30 });

const labels = fc
  .array(
    fc.record({
      point: fc.record({ x: meters, y: meters }),
      text: fc.constantFrom("A1", "Saal Zuse", "Chaos Communication Kitchen"),
      fontSize: fc.constantFrom(12, 24),
      minZoom: limit,
      maxZoom: limit,
    }),
    { maxLength: 12 },
  )
  .map((items): Label[] =>
    items.map((item, id) => ({ ...item, id, level: 2 })),
  );

test("hides a label only below its zoom or in favor of one that matters as much", async () => {
  await fc.assert(
    fc.property(
      labels,
      fc.integer({ min: -4, max: 10 }).map((half) => half / 2),
      fc.constantFrom(1, 2),
      (labels, zoom, fontScale) => {
        const shown = chooseLabels(labels, zoom, fontScale);
        const ids = new Set(shown.map(({ id }) => id));

        /** The space between two labels in points, negative if they overlap. */
        const gap = (a: Label, b: Label) => {
          const [sizeA, sizeB] = [sizeOf(a, fontScale), sizeOf(b, fontScale)];
          const scale = 2 ** zoom;
          return Math.max(
            Math.abs(a.point.x - b.point.x) * scale -
              (sizeA.width + sizeB.width) / 2,
            Math.abs(a.point.y - b.point.y) * scale -
              (sizeA.height + sizeB.height) / 2,
          );
        };
        const mattersAsMuch = (a: Label, b: Label) => {
          const [givesWayA, givesWayB] = [a.maxZoom <= zoom, b.maxZoom <= zoom];
          if (givesWayA !== givesWayB) return givesWayB;
          return a.minZoom === b.minZoom
            ? a.fontSize >= b.fontSize
            : a.minZoom < b.minZoom;
        };
        // Labels that merely touch may go either way.
        const rounding = 1e-6;

        for (const [i, label] of shown.entries()) {
          expect(label.minZoom).toBeLessThanOrEqual(zoom);
          for (const other of shown.slice(i + 1)) {
            expect(gap(label, other)).toBeGreaterThan(-rounding);
          }
        }
        for (const label of labels) {
          if (label.minZoom > zoom || ids.has(label.id)) continue;
          expect(
            shown.some(
              (other) =>
                gap(label, other) < rounding && mattersAsMuch(other, label),
            ),
          ).toBe(true);
        }
      },
    ),
    // Few of the arrangements tell the order of the font sizes.
    { numRuns: 500 },
  );
});
