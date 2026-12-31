import { useTheme } from "expo-router";
import {
  ActivityIndicator,
  Button,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useNow } from "@/clock";
import type { Schedule, Session } from "@/schedule/schedule";
import { phaseOf } from "./program";
import { useRecording, useRelive, useStreams } from "./use-media";
import { Video, type VideoSource } from "./video";

/** The live stream of a session, later its recording. */
export function SessionVideo({
  session,
  schedule,
}: {
  session: Session;
  schedule: Schedule;
}) {
  const now = useNow();
  const phase =
    session.recording === "expected"
      ? phaseOf(session, schedule.sessions, now)
      : null;

  const streams = useStreams(phase === "live");
  const recording = useRecording(phase === "ended" ? session.id : null);
  const lacksRecording = phase === "ended" && recording.problem !== null;
  const relive = useRelive(lacksRecording);

  const about = {
    title: session.title,
    artist: session.people.map(({ name }) => name).join(", "),
  };
  let source: VideoSource | null = null;
  let status = null;
  if (phase === "live") {
    const stream = streams.content?.find(
      ({ roomId }) => roomId === session.roomId,
    );
    if (stream) source = { ...stream, ...about, isLive: true };
    else if (streams.content) {
      status = <Status text="There is no live stream right now." />;
    } else if (streams.failed) {
      status = (
        <Status
          text="The live stream could not be loaded."
          onRetry={streams.retry}
        />
      );
    } else status = <ActivityIndicator />;
  } else if (lacksRecording) {
    const url = relive.content?.get(session.id);
    // media.ccc.de does not tell browsers that a recording is missing.
    const isMissing = recording.problem === "unknown" || Platform.OS === "web";
    if (url) {
      source = {
        // The published recording is cut, so its times differ.
        id: `${session.id}-uncut`,
        url,
        poster: null,
        ...about,
        badge: "Uncut recording",
      };
    } else if (!relive.content && !relive.failed)
      status = <ActivityIndicator />;
    else if (isMissing && !relive.failed)
      status = <Status text="There is no recording yet." />;
    else {
      status = (
        <Status
          text="The recording could not be loaded."
          onRetry={() => {
            if (!isMissing) recording.retry();
            if (relive.failed) relive.retry();
          }}
        />
      );
    }
  } else if (phase === "ended") {
    if (recording.content) {
      source = { id: session.id, ...recording.content, ...about };
    } else status = <ActivityIndicator />;
  }

  return <Video source={source}>{status}</Video>;
}

function Status({ text, onRetry }: { text: string; onRetry?: () => void }) {
  const { colors } = useTheme();

  return (
    <View style={styles.status}>
      <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
      {onRetry ? <Button title="Try again" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  status: { alignItems: "flex-start" },
  text: { fontSize: 15, opacity: 0.6 },
});
