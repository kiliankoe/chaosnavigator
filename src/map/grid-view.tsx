import { StyleSheet, Text, View } from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useMapColors } from "./colors";
import { GRID_BAR } from "./layout";
import type { Bounds, Grid, Strip } from "./map";

/** Names that would get closer together are left out. */
const MIN_DISTANCE = 30;

type LinesProps = {
  grid: Grid;
  bounds: Bounds;
  /** Of the content the lines are drawn in. */
  pointsPerMeter: number;
  scale: SharedValue<number>;
};

/** Goes into the content of the scroll view, so that it moves with the map. */
export function GridLines({ grid, bounds, pointsPerMeter, scale }: LinesProps) {
  const backgroundColor = useMapColors().gridLine;
  // Keeps the lines at their width while the content around them zooms.
  const columnStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 / scale.get() }],
  }));
  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: 1 / scale.get() }],
  }));
  const width = (bounds.right - bounds.left) * pointsPerMeter;
  const height = (bounds.top - bounds.bottom) * pointsPerMeter;

  // The lines go on where the map ends, and the screen may not.
  return (
    <>
      {linesOf(grid.columns).map((x) => (
        <Animated.View
          key={`x${x}`}
          pointerEvents="none"
          style={[
            styles.line,
            {
              left: (x - bounds.left) * pointsPerMeter,
              top: -height,
              width: 1,
              height: 3 * height,
              backgroundColor,
            },
            columnStyle,
          ]}
        />
      ))}
      {linesOf(grid.rows).map((y) => (
        <Animated.View
          key={`y${y}`}
          pointerEvents="none"
          style={[
            styles.line,
            {
              top: (bounds.top - y) * pointsPerMeter,
              left: -width,
              height: 1,
              width: 3 * width,
              backgroundColor,
            },
            rowStyle,
          ]}
        />
      ))}
    </>
  );
}

const linesOf = (strips: Strip[]) => [
  ...strips.slice(0, 1).map(({ from }) => from),
  ...strips.map(({ to }) => to),
];

type NamesProps = LinesProps & {
  scrollX: SharedValue<number>;
  scrollY: SharedValue<number>;
};

/** Stays at the edges of the screen, above the map. */
export function GridNames({
  grid,
  bounds,
  pointsPerMeter,
  scale,
  scrollX,
  scrollY,
}: NamesProps) {
  // Moves all names at once, since most scrolling does not zoom.
  const columnStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -scrollX.get() }],
  }));
  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -scrollY.get() }],
  }));

  return (
    <>
      <View pointerEvents="none" style={[styles.bar, styles.columns]}>
        <Animated.View style={[styles.names, { left: -GRID_BAR }, columnStyle]}>
          {grid.columns.map(({ from, to, name }, index) => (
            <Name
              key={name}
              name={name}
              index={index}
              axis="x"
              center={((from + to) / 2 - bounds.left) * pointsPerMeter}
              length={(to - from) * pointsPerMeter}
              scale={scale}
            />
          ))}
        </Animated.View>
      </View>
      <View pointerEvents="none" style={[styles.bar, styles.rows]}>
        <Animated.View style={[styles.names, { top: -GRID_BAR }, rowStyle]}>
          {grid.rows.map(({ from, to, name }, index) => (
            <Name
              key={name}
              name={name}
              index={index}
              axis="y"
              center={(bounds.top - (from + to) / 2) * pointsPerMeter}
              length={(to - from) * pointsPerMeter}
              scale={scale}
            />
          ))}
        </Animated.View>
      </View>
    </>
  );
}

type NameProps = {
  name: string;
  index: number;
  axis: "x" | "y";
  center: number;
  length: number;
  scale: SharedValue<number>;
};

function Name({ name, index, axis, center, length, scale }: NameProps) {
  const color = useMapColors().gridName;
  const style = useAnimatedStyle(() => {
    const position = center * scale.get() - GRID_BAR / 2;
    const every = Math.ceil(MIN_DISTANCE / (length * scale.get()));
    return {
      opacity: index % every === 0 ? 1 : 0,
      transform:
        axis === "x" ? [{ translateX: position }] : [{ translateY: position }],
    };
  });
  return (
    <Animated.View style={[styles.name, style]}>
      <Text allowFontScaling={false} style={[styles.text, { color }]}>
        {name}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { position: "absolute" },
  // Both bars leave out the corner where they meet.
  bar: { position: "absolute", overflow: "hidden" },
  columns: { left: GRID_BAR, right: 0, top: 0, height: GRID_BAR },
  rows: { top: GRID_BAR, bottom: 0, left: 0, width: GRID_BAR },
  names: { position: "absolute", left: 0, top: 0 },
  name: {
    position: "absolute",
    left: 0,
    top: 0,
    width: GRID_BAR,
    height: GRID_BAR,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontSize: 14, fontWeight: "700" },
});
