import { useWindowDimensions } from "react-native";

// Larger text would leave room for hardly more than one column.
export const MAX_FONT_SCALE = 1.6;

/** The grid grows with the system's text size. */
export function useGridScale(): number {
  return Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
}
