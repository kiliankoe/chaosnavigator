import { Stack, useTheme } from "expo-router";
import { useState } from "react";
import {
  Alert,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
} from "react-native";
import { ConnectForm } from "@/angel/connect-form";
import { ShiftRow } from "@/angel/shift-row";
import { angel, useAngel } from "@/angel/use-angel";
import { agenda } from "@/calendar/agenda";
import { useNow } from "@/clock";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { openLink } from "@/components/open-link";
import { ScheduleLoading } from "@/components/schedule-loading";
import { SectionTitle } from "@/components/section-title";
import config from "@/config/config.json";
import { formatDay } from "@/schedule/format";
import type { Schedule } from "@/schedule/schedule";
import { useSchedule } from "@/schedule/use-schedule";

export default function AngelScreen() {
  const { schedule } = useSchedule();
  const { connected } = useAngel();

  if (connected === null) return null;
  if (!connected) return <ConnectForm />;
  return schedule ? <Shifts schedule={schedule} /> : <ScheduleLoading />;
}

function Shifts({ schedule }: { schedule: Schedule }) {
  const { colors } = useTheme();
  const { shifts, problem } = useAngel();
  const now = useNow();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const sections = agenda(schedule.days, shifts ?? [], now).map(
    ({ day, data }) => ({
      title: day === null ? "Ended" : formatDay(day),
      data,
    }),
  );

  return (
    <BesideTabBar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Menu icon="ellipsis" accessibilityLabel="More">
          {MENU.map(({ title, ...action }) => (
            <Stack.Toolbar.MenuAction key={title} {...action}>
              {title}
            </Stack.Toolbar.MenuAction>
          ))}
        </Stack.Toolbar.Menu>
      </Stack.Toolbar>
      <SectionList
        sections={sections}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => (
          <ShiftRow
            shift={item}
            schedule={schedule}
            now={now}
            tab="angel"
            saysEnded={false}
          />
        )}
        renderSectionHeader={({ section }) => (
          <SectionTitle>{section.title}</SectionTitle>
        )}
        stickySectionHeadersEnabled={false}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={async () => {
              setIsRefreshing(true);
              await angel.refresh();
              setIsRefreshing(false);
            }}
          />
        }
        ListHeaderComponent={
          problem ? (
            <Text style={[styles.problem, { color: colors.notification }]}>
              {problem === "rejected"
                ? "The Engelsystem no longer accepts your API key. Disconnect, then connect with the new one."
                : "Your shifts could not be updated."}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          shifts ? (
            <Text style={[styles.empty, { color: colors.text }]}>
              You have no shifts yet.
            </Text>
          ) : undefined
        }
      />
    </BesideTabBar>
  );
}

function confirmDisconnect() {
  Alert.alert(
    "Disconnect from Engelsystem?",
    "Your shifts are removed from this app. You stay signed up for them.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Disconnect",
        style: "destructive",
        onPress: () =>
          angel
            .disconnect()
            .catch(() =>
              Alert.alert(
                "Your data could not be removed",
                "Restart the app and disconnect again.",
              ),
            ),
      },
    ],
  );
}

const MENU = [
  {
    title: "Find shifts in Engelsystem",
    icon: "safari",
    onPress: () => openLink(`${config.engelsystemUrl}/user-shifts`),
  },
  {
    title: "Disconnect",
    icon: "rectangle.portrait.and.arrow.right",
    destructive: true,
    onPress: confirmDisconnect,
  },
] as const;

const styles = StyleSheet.create({
  problem: { marginHorizontal: 16, marginTop: 8, fontSize: 15 },
  empty: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
});
