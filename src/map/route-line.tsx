import { StyleSheet, View } from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useMapColors } from "./colors";
import type { Bounds, Level, Point, Position } from "./map";
import { linesOn } from "./route";

const WIDTH = 6;
const START_SIZE = 16;

type Props = {
  path: Position[];
  level: Level;
  bounds: Bounds;
  /** Of the content the line is drawn in. */
  pointsPerMeter: number;
  scale: SharedValue<number>;
};

/** Goes into the content of the scroll view, so that it moves with the map. */
export function RouteLine({
  path,
  level,
  bounds,
  pointsPerMeter,
  scale,
}: Props) {
  const colors = useMapColors();
  // Keep their width while the content around them zooms.
  const lineStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: 1 / scale.get() }],
  }));
  const dotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 / scale.get() }],
  }));
  const place = ({ x, y }: Point) => ({
    x: (x - bounds.left) * pointsPerMeter,
    y: (bounds.top - y) * pointsPerMeter,
  });
  const lines = linesOn(level, path).sort(
    (a, b) => Number(a.isOnLevel) - Number(b.isOnLevel),
  );
  const start = path[0] && place(path[0].point);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {lines.map(({ from, to, isOnLevel }, index) => {
        const a = place(from);
        const b = place(to);
        const backgroundColor = isOnLevel ? colors.route : colors.faintRoute;
        return (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: The lines of a route never change.
            key={index}
            style={[
              styles.line,
              {
                left: a.x,
                top: a.y - WIDTH / 2,
                width: Math.hypot(b.x - a.x, b.y - a.y),
                transform: [
                  { rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` },
                ],
              },
            ]}
          >
            <Animated.View
              style={[styles.stroke, { backgroundColor }, lineStyle]}
            />
            {/* Rounds the corner to the next line. */}
            <Animated.View
              style={[styles.corner, { backgroundColor }, dotStyle]}
            />
          </View>
        );
      })}
      {start ? (
        <Animated.View
          style={[
            styles.start,
            {
              left: start.x - START_SIZE / 2,
              top: start.y - START_SIZE / 2,
              borderColor: colors.route,
            },
            dotStyle,
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { position: "absolute", height: WIDTH, transformOrigin: "left" },
  stroke: { height: WIDTH },
  corner: {
    position: "absolute",
    right: -WIDTH / 2,
    width: WIDTH,
    height: WIDTH,
    borderRadius: WIDTH / 2,
  },
  start: {
    position: "absolute",
    width: START_SIZE,
    height: START_SIZE,
    borderRadius: START_SIZE / 2,
    borderWidth: 4,
    backgroundColor: "#ffffff",
  },
});
