import { useTheme } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { confirmDisconnect } from "./confirm-disconnect";
import { useAngel } from "./use-angel";

/** Says why the shown shifts or news may be old, if so. */
export function ProblemText({ shown }: { shown: "shifts" | "news" }) {
  const { problem, newsFailed } = useAngel();
  const { colors } = useTheme();
  const text = [styles.text, { color: colors.notification }];

  const hasFailed = shown === "news" ? newsFailed : problem !== null;
  if (!hasFailed) return null;
  return (
    <View style={styles.problem}>
      {problem === "rejected" ? (
        <>
          <Text style={text}>
            The Engelsystem no longer accepts your API key. Disconnect, then
            connect with the new one.
          </Text>
          <Text
            accessibilityRole="button"
            onPress={confirmDisconnect}
            style={[styles.action, { color: colors.primary }]}
          >
            Disconnect
          </Text>
        </>
      ) : (
        <Text style={text}>
          {shown === "news"
            ? "The news could not be updated."
            : "Your shifts could not be updated."}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  problem: { marginHorizontal: 16, marginTop: 8 },
  text: { fontSize: 15 },
  action: { fontSize: 17, paddingVertical: 12 },
});
