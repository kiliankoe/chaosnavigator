import { Stack, useRouter, useTheme } from "expo-router";
import { SectionList, StyleSheet, Text } from "react-native";
import { confirmDisconnect } from "@/angel/confirm-disconnect";
import { ConnectForm } from "@/angel/connect-form";
import { NewsRow } from "@/angel/news-row";
import { ProblemText } from "@/angel/problem-text";
import { useUnread } from "@/angel/read-news";
import { ShiftRow } from "@/angel/shift-row";
import { useAngel } from "@/angel/use-angel";
import { usePullToRefresh } from "@/angel/use-pull-to-refresh";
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
  const { shifts, news } = useAngel();
  const latest = news?.[0];
  const unreadCount = useUnread(news ?? []).length;
  const now = useNow();
  const router = useRouter();
  const refreshControl = usePullToRefresh("shifts");

  const sections = agenda(schedule.days, shifts ?? [], now).map(
    ({ day, hasEnded, data }) => ({
      title: hasEnded ? `${formatDay(day)}, ended` : formatDay(day),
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
          <SectionTitle title={section.title} />
        )}
        stickySectionHeadersEnabled={false}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={refreshControl}
        ListHeaderComponent={
          <>
            <ProblemText shown="shifts" />
            {latest ? (
              <>
                <SectionTitle title="Latest news" />
                <NewsRow news={latest} schedule={schedule} tab="angel" />
                <Text
                  accessibilityRole="link"
                  onPress={() => router.push("/angel/news")}
                  style={[styles.allNews, { color: colors.primary }]}
                >
                  Show all news
                  {unreadCount > 0 ? ` (${unreadCount} unread)` : null}
                </Text>
              </>
            ) : null}
          </>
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
  allNews: { marginHorizontal: 16, paddingVertical: 12, fontSize: 17 },
  empty: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
});
