import { useRouter, useTheme } from "expo-router";
import { memo, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { formatTime } from "@/schedule/format";
import type { Session } from "@/schedule/schedule";
import { HOUR_MS, pointsFor } from "./geometry";
import type { HourGroup } from "./layout";
import { PULSE_DELAY_MS, PULSE_MS } from "./pulse";
import { MAX_FONT_SCALE, useGridScale } from "./use-grid-scale";

const LINE_HEIGHT = 15;
const PADDING = 4;
const NEUTRAL_COLOR = "#8e8e93";

type Position = { top: number; left: number; width: number };

// Scrolling renders the grid again in steps, mostly with the same blocks.
export const SessionBlock = memo(function SessionBlock({
  session,
  pulses,
  room,
  timeZone,
  scrollY,
  ...position
}: Position & {
  session: Session;
  pulses: boolean;
  room: string;
  timeZone: string;
  scrollY: SharedValue<number>;
}) {
  const router = useRouter();
  const time = formatTime(session.start, timeZone);
  const people = session.people.map(({ name }) => name).join(", ");

  return (
    <Block
      {...position}
      pulses={pulses}
      duration={session.end - session.start}
      scrollY={scrollY}
      color={session.track?.color ?? NEUTRAL_COLOR}
      label={[session.title, people, room, time].filter(Boolean).join(", ")}
      onPress={() =>
        router.push({ pathname: "/calendar/[id]", params: { id: session.id } })
      }
      text={session.title}
      time={time}
      people={people}
    />
  );
});

/** Stands for all sessions of a column within one hour. */
export function HourBlock({
  group,
  pulses,
  column,
  timeZone,
  ...position
}: Position & {
  group: HourGroup;
  pulses: boolean;
  column: { id: string; name: string };
  timeZone: string;
}) {
  const router = useRouter();
  const { sessions, running } = group;
  const count = [
    sessions.length > 0 && `${sessions.length} starting`,
    running.length > 0 && `${running.length} running`,
  ]
    .filter(Boolean)
    .join(", ");
  const titles = [...sessions, ...running].map(({ title }) => title).join(", ");

  return (
    <Block
      {...position}
      pulses={pulses}
      duration={HOUR_MS}
      color={NEUTRAL_COLOR}
      label={`${count}, ${column.name}, ${formatTime(group.start, timeZone)}`}
      onPress={() =>
        router.push({
          pathname: "/calendar/hour",
          params: { column: column.id, start: group.start },
        })
      }
      text={`${count}\n${titles}`}
    />
  );
}

function Block({
  top,
  left,
  width,
  pulses,
  duration,
  scrollY,
  color,
  label,
  onPress,
  text,
  time,
  people,
}: Position & {
  pulses: boolean;
  duration: number;
  scrollY?: SharedValue<number>;
  color: string;
  label: string;
  onPress: () => void;
  text: string;
  time?: string;
  people?: string;
}) {
  const { colors } = useTheme();
  const scale = useGridScale();
  const height = pointsFor(duration, scale) - 2;
  const lines = Math.floor((height - 2 * PADDING) / (LINE_HEIGHT * scale));
  const showsDetail = time !== undefined && lines > 1;
  const title = time && !showsDetail ? `${time} ${text}` : text;

  const content = (
    <View
      style={[styles.content, { paddingVertical: lines < 1 ? 0 : PADDING }]}
    >
      <Text
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        numberOfLines={Math.max(1, showsDetail ? lines - 1 : lines)}
        style={[styles.text, { color: colors.text }]}
      >
        {title}
      </Text>
      {showsDetail ? (
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={1}
          style={[styles.detail, { color: colors.text }]}
        >
          {[time, people].filter(Boolean).join(" · ")}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Animated.View
      style={[
        styles.position,
        { top: top + 1, left: left + 1, width: width - 2, height },
        pulses && styles.pulse,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={({ pressed }) => [
          styles.block,
          {
            // Opaque, so that hour lines do not run through the text.
            backgroundColor: colors.card,
            opacity: pressed ? 0.6 : 1,
          },
        ]}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: color, opacity: 0.25 },
          ]}
        />
        <View style={[styles.bar, { backgroundColor: color }]} />
        {scrollY ? (
          <Sticky scrollY={scrollY} top={top} height={height}>
            {content}
          </Sticky>
        ) : (
          content
        )}
      </Pressable>
    </Animated.View>
  );
}

/** Keeps the text of a session in view while its start is scrolled out. */
function Sticky({
  scrollY,
  top,
  height,
  children,
}: {
  scrollY: SharedValue<number>;
  top: number;
  height: number;
  children: ReactNode;
}) {
  const contentHeight = useSharedValue(height);
  const style = useAnimatedStyle(() => {
    const room = height - contentHeight.get();
    return {
      transform: [
        { translateY: Math.max(0, Math.min(scrollY.get() - top, room)) },
      ],
    };
  });

  return (
    <Animated.View
      onLayout={({ nativeEvent }) => {
        contentHeight.set(nativeEvent.layout.height);
      }}
      style={[styles.sticky, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  position: { position: "absolute" },
  pulse: {
    // Above the neighbors it grows over.
    zIndex: 1,
    animationName: { "50%": { transform: [{ scale: 1.12 }] } },
    animationDelay: PULSE_DELAY_MS,
    animationDuration: PULSE_MS,
    animationTimingFunction: "ease-in-out",
  },
  block: {
    flex: 1,
    flexDirection: "row",
    borderRadius: 6,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  bar: { width: 3 },
  sticky: { flex: 1, flexDirection: "row", alignSelf: "flex-start" },
  content: { flex: 1, paddingHorizontal: 5 },
  text: { fontSize: 12, lineHeight: LINE_HEIGHT, fontWeight: "500" },
  detail: { fontSize: 12, lineHeight: LINE_HEIGHT, opacity: 0.7 },
});
