import { Image } from "expo-image";
import { useTheme } from "expo-router";
import {
  Fragment,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  scrollTo,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScrollViewMarker } from "react-native-screens/experimental";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { useNow } from "@/clock";
import { FAVORITE_COLOR } from "@/favorites/color";
import { useFavorites } from "@/favorites/use-favorites";
import { formatTime } from "@/schedule/format";
import type { Schedule, Session } from "@/schedule/schedule";
import { HourBlock, SessionBlock } from "./blocks";
import { HOUR_MS, pointsFor } from "./geometry";
import {
  columnOf,
  ELSEWHERE,
  elsewhere,
  groupByHour,
  occupying,
  placeInLanes,
  roomColumns,
} from "./layout";
import { PULSE_DELAY_MS, PULSE_MS } from "./pulse";
import { MAX_FONT_SCALE, useGridScale } from "./use-grid-scale";

const TIME_WIDTH = 48;
const HEADER_HEIGHT = 32;
const COLUMN_WIDTH = 140;
const NOW_HEIGHT = 18;
// Overlapping favorites are marked side by side. A third bar would run into
// the time labels.
const MARK_WIDTH = 3;

// The visible part is redrawn in steps of this size, with one step to spare on
// each side. Drawing all sessions at once takes seconds.
const STEP_COLUMNS = 2;
const STEP_HOURS = 3;

// With more parallel sessions than this, a room's blocks get too narrow.
const MAX_LANES = 2;

export type CalendarGridHandle = {
  /** Keeps the position along an axis without a target. */
  scrollTo(target: { time?: number; column?: string }, animated: boolean): void;
  /** Scrolls to a session and lets its block pulse. */
  showSession(session: Session): void;
};

type Props = {
  schedule: Schedule;
  initialTime: number;
  /** Reports the time at the top edge, once per hour scrolled. */
  onTimeChange: (time: number) => void;
  onPickRoom: () => void;
  ref: Ref<CalendarGridHandle>;
};

function columnsOf(schedule: Schedule) {
  const rooms = roomColumns(schedule).map(
    ({ room: { id, name }, sessions }) => {
      const placed = placeInLanes(sessions);
      const isCrowded = placed.some(({ lanes }) => lanes > MAX_LANES);
      return isCrowded
        ? { id, name, placed: [], groups: groupByHour(sessions) }
        : { id, name, placed, groups: [] };
    },
  );
  return [
    ...rooms,
    {
      id: ELSEWHERE,
      name: "Elsewhere",
      placed: [],
      groups: elsewhere(schedule),
    },
  ];
}

export function CalendarGrid({
  schedule,
  initialTime,
  onTimeChange,
  onPickRoom,
  ref,
}: Props) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const now = useNow();
  const scale = useGridScale();
  const timeWidth = TIME_WIDTH * scale;
  const headerHeight = HEADER_HEIGHT * scale;
  const columnWidth = COLUMN_WIDTH * scale;
  const hourHeight = pointsFor(HOUR_MS, scale);
  const stepX = STEP_COLUMNS * columnWidth;
  const stepY = STEP_HOURS * hourHeight;

  const start = schedule.days[0]?.start ?? 0;
  const end = schedule.days.at(-1)?.end ?? start;
  const height = pointsFor(end - start, scale);
  const hours = Array.from(
    { length: Math.round((end - start) / HOUR_MS) },
    (_, index) => start + index * HOUR_MS,
  );

  // The React Compiler does not cache this, and scrolling renders often.
  const columns = useMemo(() => columnsOf(schedule), [schedule]);
  const width = columns.length * columnWidth;

  const favorites = useFavorites();
  const occupied = useMemo(
    () =>
      placeInLanes(occupying(schedule, favorites)).map(({ entry, lane }) => ({
        id: entry.id,
        lane,
        position: {
          top: pointsFor(entry.start - start, scale),
          height: pointsFor(entry.end - entry.start, scale),
        },
      })),
    [schedule, favorites, start, scale],
  );

  // Leaves some of the past visible above the target.
  const offsetFor = (time: number) =>
    Math.max(0, pointsFor(time - start, scale) - pointsFor(HOUR_MS, scale));
  const [initialOffset] = useState(() => ({ x: 0, y: offsetFor(initialTime) }));

  const insets = useSafeAreaInsets();
  // A notch in landscape takes the same space on both sides, a tab bar only on
  // one. iOS then keeps the space of a closed search field in the bottom inset.
  const tabBar =
    insets.right > insets.left
      ? { right: insets.right, bottom: 0 }
      : { right: insets.right, bottom: insets.bottom };

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const scrollX = useSharedValue(initialOffset.x);
  const scrollY = useSharedValue(initialOffset.y);
  const onScroll = useAnimatedScrollHandler(({ contentOffset }) => {
    scrollX.set(contentOffset.x);
    scrollY.set(contentOffset.y);
  });

  const [step, setStep] = useState(() => ({
    x: 0,
    y: Math.floor(initialOffset.y / stepY),
  }));
  useAnimatedReaction(
    () => ({
      x: Math.floor(scrollX.get() / stepX),
      y: Math.floor(scrollY.get() / stepY),
    }),
    (next, previous) => {
      if (next.x !== previous?.x || next.y !== previous?.y) {
        scheduleOnRN(setStep, next);
      }
    },
  );

  const reportHour = (hour: number) => onTimeChange(start + hour * HOUR_MS);
  useAnimatedReaction(
    // Leaves out the past shown above the target of a jump.
    () => Math.floor(scrollY.get() / hourHeight) + 1,
    (hour, previous) => {
      if (previous !== null && hour !== previous) {
        scheduleOnRN(reportHour, hour);
      }
    },
  );

  const scrollToTarget: CalendarGridHandle["scrollTo"] = (
    { time, column },
    animated,
  ) => {
    const y = time === undefined ? null : offsetFor(time);
    const index = columns.findIndex(({ id }) => id === column);
    const x = index < 0 ? null : index * columnWidth;
    scheduleOnUI(() => {
      scrollTo(scrollRef, x ?? scrollX.get(), y ?? scrollY.get(), animated);
    });
  };

  const [shown, setShown] = useState<Session | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: A calendar that was never open learns the tab bar's width only while it scrolls, and would stop below it.
  useEffect(() => {
    if (!shown) return;
    // iOS limits the scrolling by the inset, which is only applied by then.
    const frame = requestAnimationFrame(() =>
      scrollToTarget(
        { time: shown.start, column: columnOf(schedule, shown) },
        true,
      ),
    );
    // Otherwise the block would pulse again when it scrolls back into view. Far
    // away blocks are only drawn, and start to pulse, during the scrolling.
    const timer = setTimeout(
      () => setShown(null),
      2 * PULSE_DELAY_MS + PULSE_MS,
    );
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [shown, tabBar.right]);

  useImperativeHandle(ref, () => ({
    scrollTo: scrollToTarget,
    showSession: setShown,
  }));

  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -scrollX.get() }],
  }));
  const timesStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: scrollX.get() }],
  }));

  const left = (step.x - 1) * stepX;
  const right = (step.x + 2) * stepX + window.width;
  const top = start + ((step.y - 1) * stepY * HOUR_MS) / hourHeight;
  const bottom =
    start + (((step.y + 2) * stepY + window.height) * HOUR_MS) / hourHeight;

  const isVisibleColumn = (index: number) => {
    const x = index * columnWidth;
    return x + columnWidth > left && x < right;
  };
  const isVisibleTime = (span: { start: number; end: number }) =>
    span.end > top && span.start < bottom;

  const isNowVisible = now >= start && now < end;

  return (
    <View style={styles.grid}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Rooms"
        hitSlop={8}
        onPress={onPickRoom}
        style={({ pressed }) => [
          styles.rooms,
          {
            width: timeWidth,
            height: headerHeight,
            opacity: pressed ? 0.5 : 1,
          },
        ]}
      >
        <Image
          source="sf:list.bullet"
          tintColor={String(colors.primary)}
          style={{ width: 18 * scale, height: 18 * scale }}
        />
      </Pressable>
      <View
        style={[
          styles.header,
          {
            height: headerHeight,
            marginLeft: timeWidth,
            borderColor: colors.border,
          },
        ]}
      >
        <Animated.View style={[{ width }, headerStyle]}>
          {columns.map(({ id, name }, index) =>
            isVisibleColumn(index) ? (
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                key={id}
                numberOfLines={1}
                style={[
                  styles.headerText,
                  {
                    color: colors.text,
                    left: index * columnWidth,
                    width: columnWidth,
                    top: (headerHeight - 18 * scale) / 2,
                  },
                ]}
              >
                {name}
              </Text>
            ) : null,
          )}
        </Animated.View>
      </View>

      {/* The tab bar only finds the scroll view by itself if it comes first. */}
      <ScrollViewMarker style={styles.grid}>
        <Animated.ScrollView
          // Only iOS scrolls a single view along both axes.
          ref={scrollRef}
          contentOffset={initialOffset}
          // A tap on the status bar would lead to the morning of day 1.
          scrollsToTop={false}
          onScroll={onScroll}
          // The content runs below the tab bar, but can be scrolled clear of it.
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustsScrollIndicatorInsets={false}
          contentInset={tabBar}
          scrollIndicatorInsets={{ bottom: tabBar.bottom }}
          contentContainerStyle={{ width: timeWidth + width, height }}
        >
          {occupied.map(({ id, position }) => (
            <View key={id} style={[styles.occupied, position]} />
          ))}

          {hours.map((hour) => (
            <View
              key={hour}
              style={[
                styles.hourLine,
                {
                  top: pointsFor(hour - start, scale),
                  backgroundColor: colors.border,
                },
              ]}
            />
          ))}

          <View style={[styles.columns, { left: timeWidth }]}>
            {columns.map(({ id, name, placed, groups }, index) =>
              isVisibleColumn(index) ? (
                <Fragment key={id}>
                  {placed
                    .filter(({ entry }) => isVisibleTime(entry))
                    .map(({ entry, lane, lanes }) => (
                      <SessionBlock
                        key={entry.id}
                        session={entry}
                        isFavorite={favorites.has(entry.id)}
                        pulses={entry.id === shown?.id}
                        room={name}
                        timeZone={schedule.timeZone}
                        scrollY={scrollY}
                        top={pointsFor(entry.start - start, scale)}
                        left={
                          index * columnWidth + (lane * columnWidth) / lanes
                        }
                        width={columnWidth / lanes}
                      />
                    ))}
                  {groups
                    .filter((group) =>
                      isVisibleTime({
                        start: group.start,
                        end: group.start + HOUR_MS,
                      }),
                    )
                    .map((group) => (
                      <HourBlock
                        key={group.start}
                        group={group}
                        // One that runs for days would mark every hour.
                        hasFavorite={
                          group.sessions.some(({ id }) => favorites.has(id)) ||
                          group.running.some((session) =>
                            occupied.some(({ id }) => id === session.id),
                          )
                        }
                        pulses={group.sessions.some(
                          ({ id }) => id === shown?.id,
                        )}
                        column={{ id, name }}
                        timeZone={schedule.timeZone}
                        top={pointsFor(group.start - start, scale)}
                        left={index * columnWidth}
                        width={columnWidth}
                      />
                    ))}
                </Fragment>
              ) : null,
            )}
          </View>

          {isNowVisible ? (
            <View
              pointerEvents="none"
              style={[styles.nowLine, { top: pointsFor(now - start, scale) }]}
            />
          ) : null}

          <Animated.View
            style={[
              { width: timeWidth, height, backgroundColor: colors.background },
              timesStyle,
            ]}
          >
            {occupied.map(({ id, lane, position }) => (
              <View
                key={id}
                style={[
                  styles.occupiedMark,
                  position,
                  { right: Math.min(lane, 1) * (MARK_WIDTH + 1) },
                ]}
              />
            ))}
            {hours.slice(1).map((hour) => (
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                key={hour}
                style={[
                  styles.time,
                  {
                    color: colors.text,
                    top: pointsFor(hour - start, scale) - 8 * scale,
                  },
                ]}
              >
                {formatTime(hour, schedule.timeZone)}
              </Text>
            ))}
            {isNowVisible ? (
              <Text
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={[
                  styles.nowTime,
                  {
                    top:
                      pointsFor(now - start, scale) - (NOW_HEIGHT * scale) / 2,
                  },
                ]}
              >
                {formatTime(now, schedule.timeZone)}
              </Text>
            ) : null}
          </Animated.View>
        </Animated.ScrollView>
      </ScrollViewMarker>
    </View>
  );
}

const NOW_COLOR = "#ff3b30";

const styles = StyleSheet.create({
  grid: { flex: 1 },
  rooms: {
    position: "absolute",
    zIndex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    overflow: "hidden",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
    position: "absolute",
    paddingHorizontal: 6,
    lineHeight: 18,
    fontSize: 13,
    fontWeight: "600",
  },
  time: {
    position: "absolute",
    right: 9,
    fontSize: 11,
    lineHeight: 16,
    opacity: 0.6,
    fontVariant: ["tabular-nums"],
  },
  hourLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  // Overlapping favorites add up to a stronger color.
  occupied: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: FAVORITE_COLOR,
    opacity: 0.12,
  },
  occupiedMark: {
    position: "absolute",
    width: MARK_WIDTH,
    backgroundColor: FAVORITE_COLOR,
  },
  columns: { position: "absolute", top: 0, bottom: 0, right: 0 },
  nowTime: {
    position: "absolute",
    left: 0,
    right: 4,
    borderRadius: 9,
    overflow: "hidden",
    backgroundColor: NOW_COLOR,
    color: "white",
    fontSize: 11,
    fontWeight: "600",
    lineHeight: NOW_HEIGHT,
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  nowLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: NOW_COLOR,
  },
});
