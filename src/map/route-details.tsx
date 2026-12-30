import { useTheme } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
} from "react-native";
import { ActionButton } from "@/components/action-button";
import { isPoint } from "./selection";
import { Actions, Failure, Heading, RetryButton } from "./sheet-parts";
import { addressOfRoute, showRoute } from "./show-on-map";
import { useMap } from "./use-map";
import { useRoute } from "./use-route";

/** The way between two places, on the sheet above the map. */
export function RouteDetails({ from, to }: { from: string; to: string }) {
  const { colors } = useTheme();
  const { places, placesFailed, retry: retryPlaces } = useMap();
  const { content, problem, retry } = useRoute(from, to, places);
  const route = content && "path" in content ? content : null;
  const lacksPlaces =
    !places && placesFailed && !(isPoint(from) && isPoint(to));
  const text = { color: colors.text };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Heading
        title={route ? `To ${route.destination}` : "Directions"}
        subtitle={route ? `From ${route.origin}` : " "}
        address={addressOfRoute(from, to)}
      />
      {route ? (
        <Text selectable style={[styles.summary, text]}>
          {route.summary}
        </Text>
      ) : null}
      <Actions>
        <ActionButton
          title="Change start"
          symbol="sf:mappin.and.ellipse"
          onPress={() => showRoute(to)}
        />
      </Actions>
      {route?.steps.map((step, index) => (
        <Pressable
          // biome-ignore lint/suspicious/noArrayIndexKey: Steps can repeat and never move.
          key={index}
          accessibilityRole="button"
          onPress={() => showRoute(to, from, index)}
          style={({ pressed }) => [
            styles.step,
            { borderColor: colors.border, opacity: pressed ? 0.5 : 1 },
          ]}
        >
          <Text style={[styles.text, text]}>{step.text}</Text>
        </Pressable>
      ))}
      {content && "error" in content ? (
        <>
          <Text style={[styles.message, text]}>{content.error}</Text>
          <RetryButton onPress={retry} />
        </>
      ) : null}
      {content || problem || lacksPlaces ? null : <ActivityIndicator />}
      {problem ? <Failure problem={problem} onRetry={retry} /> : null}
      {lacksPlaces ? <Failure problem="failed" onRetry={retryPlaces} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 28, paddingBottom: 16 },
  summary: { marginHorizontal: 16, fontSize: 17, fontWeight: "600" },
  step: {
    justifyContent: "center",
    minHeight: 44,
    marginHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { fontSize: 17 },
  message: { marginHorizontal: 16, fontSize: 17, opacity: 0.6 },
});
