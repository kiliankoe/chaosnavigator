import { useLocalSearchParams, useTheme } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNow } from "@/clock";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { Loading } from "@/components/loading";
import { SectionTitle } from "@/components/section-title";
import { sessionsAround } from "@/media/program";
import { useStreams } from "@/media/use-media";
import { Video } from "@/media/video";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

/** The live stream given by the route's `slug`. */
export default function StreamScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { colors } = useTheme();
  const { schedule } = useSchedule();
  const { content: streams, failed, retry } = useStreams(true);
  const now = useNow();
  if (!schedule || !streams) {
    return (
      <Loading
        failed={failed}
        message="The stream could not be loaded."
        onRetry={retry}
      />
    );
  }

  const stream = streams.find((candidate) => candidate.slug === slug);
  const { current, next } = sessionsAround(
    schedule,
    stream?.roomId ?? null,
    now,
  );

  return (
    <BesideTabBar>
      <ScrollView contentInsetAdjustmentBehavior="automatic">
        <View style={styles.video}>
          <Text
            accessibilityRole="header"
            style={[styles.title, { color: colors.text }]}
          >
            {stream?.name ?? slug}
          </Text>
          <Video
            source={
              stream
                ? {
                    url: stream.url,
                    poster: stream.poster,
                    title: current?.title ?? stream.name,
                    artist: stream.name,
                    isLive: true,
                  }
                : null
            }
          >
            <Text style={[styles.message, { color: colors.text }]}>
              This stream is not available right now.
            </Text>
          </Video>
        </View>
        {[
          { title: "Now", session: current },
          { title: "Next", session: next },
        ].map(({ title, session }) =>
          session ? (
            <View key={title}>
              <SectionTitle title={title} />
              <SessionRow
                session={session}
                schedule={schedule}
                now={now}
                tab="now"
              />
            </View>
          ) : null,
        )}
      </ScrollView>
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  video: { padding: 16, gap: 16 },
  title: { fontSize: 28, fontWeight: "700" },
  message: { fontSize: 17, opacity: 0.6 },
});
