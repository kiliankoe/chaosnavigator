import SegmentedControl from "@react-native-segmented-control/segmented-control";
import { Image } from "expo-image";
import {
  useLocalSearchParams,
  useNavigation,
  useRouter,
  useTheme,
} from "expo-router";
import { useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-screens/experimental";
import type { Shift } from "@/angel/shifts";
import { useAngel } from "@/angel/use-angel";
import {
  CalendarGrid,
  type CalendarGridHandle,
} from "@/calendar/calendar-grid";
import { columnOf, dayAt, openingTime, programStart } from "@/calendar/layout";
import { now } from "@/clock";
import { ScheduleLoading } from "@/components/schedule-loading";
import { formatDay } from "@/schedule/format";
import type { Schedule } from "@/schedule/schedule";
import { useSchedule } from "@/schedule/use-schedule";

// Expo Router does not export the type of its native tab events.
type TabNavigation = {
  addListener(type: "tabPress", listener: () => void): () => void;
};

// A new list each time would lay out the calendar again.
const NO_SHIFTS: Shift[] = [];

const LONG_ABSENCE_MS = 10 * 60_000;

export default function CalendarScreen() {
  const { schedule } = useSchedule();

  return schedule ? <Calendar schedule={schedule} /> : <ScheduleLoading />;
}

function Calendar({ schedule }: { schedule: Schedule }) {
  const grid = useRef<CalendarGridHandle>(null);
  const [initialTime] = useState(() => openingTime(schedule, now()));
  const [visibleTime, setVisibleTime] = useState(initialTime);

  const navigation = useNavigation();
  useEffect(
    () =>
      navigation.getParent<TabNavigation>()?.addListener("tabPress", () => {
        // Still false when the press opens the tab or returns to the calendar.
        if (!navigation.isFocused()) return;
        grid.current?.scrollTo({ time: openingTime(schedule, now()) }, true);
      }),
    [navigation, schedule],
  );

  const router = useRouter();
  const { colors } = useTheme();
  const { shifts } = useAngel();
  const target = useLocalSearchParams<{
    column?: string;
    session?: string;
    shift?: string;
  }>();
  useEffect(() => {
    if (!target.column && !target.session && !target.shift) return;
    const session = schedule.sessions.find(({ id }) => id === target.session);
    const shift = shifts?.find(({ id }) => id === target.shift);
    if (session) {
      grid.current?.show(session, columnOf(schedule, session));
    } else if (shift) grid.current?.show(shift);
    else grid.current?.scrollTo({ column: target.column }, true);
    // Otherwise the same target could not be chosen again.
    router.setParams({
      column: undefined,
      session: undefined,
      shift: undefined,
    });
  }, [target.column, target.session, target.shift, schedule, shifts, router]);

  const day = dayAt(schedule.days, visibleTime);

  useEffect(() => {
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAt = Date.now();
      if (state !== "active" || leftAt === null) return;
      if (Date.now() - leftAt > LONG_ABSENCE_MS) {
        grid.current?.scrollTo({ time: openingTime(schedule, now()) }, false);
      }
      leftAt = null;
    });
    return () => subscription.remove();
  }, [schedule]);

  // The safe area covers the status bar and the tab bar, both at the side on
  // iPhone Duo.
  return (
    <SafeAreaView edges={{ top: true, left: true }} style={styles.calendar}>
      <SafeAreaView edges={{ right: true }} style={styles.days}>
        <SegmentedControl
          style={styles.dayPicker}
          values={schedule.days.map(({ index }) => formatDay(index))}
          selectedIndex={schedule.days.indexOf(day)}
          onChange={(event) => {
            const next = schedule.days[event.nativeEvent.selectedSegmentIndex];
            if (!next) return;
            grid.current?.scrollTo(
              { time: programStart(schedule, next) },
              true,
            );
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="My plan"
          hitSlop={10}
          onPress={() => router.push("/calendar/plan")}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Image
            source="sf:star"
            tintColor={String(colors.primary)}
            style={styles.star}
          />
        </Pressable>
      </SafeAreaView>
      <CalendarGrid
        ref={grid}
        schedule={schedule}
        shifts={shifts ?? NO_SHIFTS}
        initialTime={initialTime}
        onTimeChange={setVisibleTime}
        onPickRoom={() => router.push("/calendar/rooms")}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  calendar: { flex: 1 },
  days: {
    flex: 0,
    // The web makes the row flat without it.
    flexBasis: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  dayPicker: { flex: 1 },
  star: { width: 24, height: 24 },
});
