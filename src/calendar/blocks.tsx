import { Image } from "expo-image";
import { useRouter, useTheme } from "expo-router";
import { memo, type ReactNode } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { SHIFT_COLOR } from "@/angel/color";
import { FavoriteStar } from "@/favorites/favorite-star";
import { formatTime } from "@/schedule/format";
import type { Session } from "@/schedule/schedule";
import { SessionLink } from "@/sessions/session-link";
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
  isFavorite,
  isNotRecorded,
  pulses,
  room,
  timeZone,
  scrollY,
  ...position
}: Position & {
  session: Session;
  isFavorite: boolean;
  isNotRecorded: boolean;
  pulses: boolean;
  room: string;
  timeZone: string;
  scrollY: SharedValue<number>;
}) {
  const time = formatTime(session.start, timeZone);
  const people = session.people.map(({ name }) => name).join(", ");

  return (
    <Block
      {...position}
      session={session}
      pulses={pulses}
      duration={session.end - session.start}
      scrollY={scrollY}
      color={session.track?.color ?? NEUTRAL_COLOR}
      isFavorite={isFavorite}
      isNotRecorded={isNotRecorded}
      label={[
        session.title,
        isFavorite && "favorite",
        people,
        room,
        time,
        isNotRecorded && "not recorded",
      ]
        .filter(Boolean)
        .join(", ")}
      text={session.title}
      time={time}
      people={people}
    />
  );
});

/** Names the shift that is drawn behind a column, where the column is free. */
export const ShiftLabel = memo(function ShiftLabel({
  title,
  duration,
  scrollY,
  top,
  left,
  width,
}: Position & {
  title: string;
  duration: number;
  scrollY: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const scale = useGridScale();
  const height = pointsFor(duration, scale);

  return (
    <View
      // The shift itself takes the taps and speaks for VoiceOver.
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.position, styles.row, { top, left, width, height }]}
    >
      <Sticky scrollY={scrollY} top={top} height={height}>
        <View style={styles.label}>
          <Image
            source="sf:heart.fill"
            tintColor={SHIFT_COLOR}
            style={{ width: 11 * scale, height: 11 * scale }}
          />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            numberOfLines={1}
            style={[styles.text, styles.labelText, { color: colors.text }]}
          >
            {title}
          </Text>
        </View>
      </Sticky>
    </View>
  );
});

/** Stands for all sessions of a column within one hour. */
export function HourBlock({
  group,
  hasFavorite,
  pulses,
  column,
  timeZone,
  ...position
}: Position & {
  group: HourGroup;
  hasFavorite: boolean;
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
      isFavorite={hasFavorite}
      label={[
        count,
        hasFavorite && "with a favorite",
        column.name,
        formatTime(group.start, timeZone),
      ]
        .filter(Boolean)
        .join(", ")}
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
  session,
  pulses,
  duration,
  scrollY,
  color,
  isFavorite,
  isNotRecorded = false,
  label,
  onPress,
  text,
  time,
  people,
}: Position & {
  /** Opened by the block, unless there is an `onPress` instead. */
  session?: Session;
  pulses: boolean;
  duration: number;
  scrollY?: SharedValue<number>;
  color: string;
  isFavorite: boolean;
  isNotRecorded?: boolean;
  label: string;
  onPress?: () => void;
  text: string;
  time?: string;
  people?: string;
}) {
  const { colors } = useTheme();
  const scale = useGridScale();
  const height = pointsFor(duration, scale) - 2;
  const lines = Math.floor((height - 2 * PADDING) / (LINE_HEIGHT * scale));
  const showsDetail = time !== undefined && lines > 1;
  const marks = Number(isFavorite) + Number(isNotRecorded);
  const title = time && !showsDetail ? `${time} ${text}` : text;

  const content = (
    <View
      style={[
        styles.content,
        { paddingVertical: lines < 1 ? 0 : PADDING },
        marks > 0 && { paddingRight: 5 + 13 * scale * marks },
      ]}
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
      {marks > 0 ? (
        <View
          style={[
            styles.marks,
            { top: lines < 1 ? 1 : PADDING + ((LINE_HEIGHT - 11) / 2) * scale },
          ]}
        >
          {isNotRecorded ? (
            <Image
              source="sf:video.slash.fill"
              tintColor={String(colors.text)}
              contentFit="contain"
              style={{ width: 11 * scale, height: 11 * scale, opacity: 0.6 }}
            />
          ) : null}
          {isFavorite ? <FavoriteStar size={11 * scale} /> : null}
        </View>
      ) : null}
    </View>
  );

  const surface = (
    <>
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
    </>
  );
  // Opaque, so that hour lines do not run through the text.
  const style = [styles.block, { backgroundColor: colors.card }];

  return (
    <Animated.View
      style={[
        styles.position,
        { top: top + 1, left: left + 1, width: width - 2, height },
        pulses && styles.pulse,
      ]}
    >
      {session ? (
        <SessionLink
          session={session}
          tab="calendar"
          label={label}
          style={style}
        >
          {surface}
        </SessionLink>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={label}
          activeOpacity={0.5}
          onPress={onPress}
          style={style}
        >
          {surface}
        </TouchableOpacity>
      )}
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
  row: { flexDirection: "row" },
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
  marks: { position: "absolute", right: 4, flexDirection: "row", gap: 2 },
  label: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    padding: PADDING,
  },
  labelText: { flexShrink: 1 },
  text: { fontSize: 12, lineHeight: LINE_HEIGHT, fontWeight: "500" },
  detail: { fontSize: 12, lineHeight: LINE_HEIGHT, opacity: 0.7 },
});
