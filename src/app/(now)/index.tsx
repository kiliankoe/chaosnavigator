import { Stack, useIsFocused, useRouter, useTheme } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNow } from "@/clock";
import { ActionButton } from "@/components/action-button";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { ScheduleLoading } from "@/components/schedule-loading";
import { SectionTitle } from "@/components/section-title";
import { StreamRow } from "@/media/stream-row";
import { useStreams } from "@/media/use-media";
import { useSchedule } from "@/schedule/use-schedule";

const PICTURE_MAX_AGE_MS = 10 * 60_000;

export default function NowScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { schedule } = useSchedule();
  const isFocused = useIsFocused();
  const { content: streams, failed, retry } = useStreams(isFocused);
  const now = useNow();
  const [picturesFrom, setPicturesFrom] = useState(now);
  // The tab stays open behind the others.
  if (isFocused && now - picturesFrom > PICTURE_MAX_AGE_MS)
    setPicturesFrom(now);

  return (
    <>
      {/* The iPhone shows five tabs at most, and search is one of them. */}
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="ellipsis"
          accessibilityLabel="More"
          onPress={() => router.push("/more")}
        />
      </Stack.Toolbar>
      {schedule ? (
        <BesideTabBar>
          <ScrollView
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={styles.content}
          >
            <SectionTitle title="Live streams" />
            {streams?.map((stream) => (
              <StreamRow
                key={stream.slug}
                stream={stream}
                schedule={schedule}
                now={now}
                pictureVersion={picturesFrom}
              />
            ))}
            {streams?.length === 0 || (!streams && failed) ? (
              <Text style={[styles.message, { color: colors.text }]}>
                {streams
                  ? "Nothing is streamed right now."
                  : "The streams could not be loaded."}
              </Text>
            ) : null}
            {!streams && failed ? (
              <View style={styles.action}>
                <ActionButton
                  title="Try again"
                  symbol="sf:arrow.clockwise"
                  onPress={retry}
                />
              </View>
            ) : null}
          </ScrollView>
        </BesideTabBar>
      ) : (
        <ScheduleLoading />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 16 },
  action: { marginHorizontal: 16, marginTop: 8 },
  message: { marginHorizontal: 16, fontSize: 15, opacity: 0.6 },
});
