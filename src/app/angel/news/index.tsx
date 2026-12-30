import { Stack, useRouter, useTheme } from "expo-router";
import { useEffect } from "react";
import { FlatList, StyleSheet, Text } from "react-native";
import { NewsRow } from "@/angel/news-row";
import { ProblemText } from "@/angel/problem-text";
import { markAsRead, useUnread } from "@/angel/read-news";
import { useAngel } from "@/angel/use-angel";
import { usePullToRefresh } from "@/angel/use-pull-to-refresh";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { ScheduleLoading } from "@/components/schedule-loading";
import { useSchedule } from "@/schedule/use-schedule";

export default function NewsListScreen() {
  const { schedule } = useSchedule();
  const { connected, news } = useAngel();
  const router = useRouter();
  const unread = useUnread(news ?? []);
  const { colors } = useTheme();
  const refreshControl = usePullToRefresh("news");

  useEffect(() => {
    if (connected === false) router.dismissTo("/angel");
  }, [connected, router]);

  if (!schedule) return <ScheduleLoading />;
  return (
    <BesideTabBar>
      {unread.length > 0 ? (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            icon="checkmark"
            accessibilityLabel="Mark all as read"
            onPress={() => markAsRead(unread)}
          />
        </Stack.Toolbar>
      ) : null}
      <FlatList
        data={news ?? []}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => (
          <NewsRow news={item} schedule={schedule} tab="angel" />
        )}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={refreshControl}
        ListHeaderComponent={<ProblemText shown="news" />}
        ListEmptyComponent={
          news ? (
            <Text style={[styles.empty, { color: colors.text }]}>
              There is no news yet.
            </Text>
          ) : undefined
        }
      />
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  empty: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
});
