import { requireOptionalNativeModule } from "expo";
import { useTheme } from "expo-router";

/** Builds without the module in `modules/dark-tiles` only have a light map. */
export const HAS_DARK_TILES = requireOptionalNativeModule("DarkTiles") !== null;

// The light colors are those of c3nav's website.
const LIGHT = {
  isDark: false,
  ground: "#dcdcdc",
  label: "#525862",
  labelBackground: "rgba(255, 255, 255, 0.6)",
  gridLine: "rgba(0, 0, 0, 0.2)",
  gridName: "rgba(0, 0, 0, 0.6)",
  route: "#007aff",
  /** For the parts on other levels. */
  faintRoute: "#a9c8ea",
};

const DARK: typeof LIGHT = {
  isDark: true,
  // What the module turns the light ground into.
  ground: "#131416",
  label: "#d5d8de",
  labelBackground: "rgba(40, 40, 43, 0.6)",
  gridLine: "rgba(255, 255, 255, 0.15)",
  gridName: "rgba(255, 255, 255, 0.6)",
  route: "#0a84ff",
  faintRoute: "#2b4a6d",
};

export function useMapColors() {
  const { dark } = useTheme();
  return dark && HAS_DARK_TILES ? DARK : LIGHT;
}
