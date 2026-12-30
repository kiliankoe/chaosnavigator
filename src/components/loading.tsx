import { useTheme } from "expo-router";
import {
  ActivityIndicator,
  Button,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BesideTabBar } from "./beside-tab-bar";

type Props = { failed: boolean; message: string; onRetry: () => void };

/** Stands in for a screen until its content is there. */
export function Loading({ failed, message, onRetry }: Props) {
  const { colors } = useTheme();

  return (
    <BesideTabBar>
      <View style={styles.center}>
        {failed ? (
          <>
            <Text style={[styles.message, { color: colors.text }]}>
              {message}
            </Text>
            <Button title="Try again" onPress={onRetry} />
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 8 },
  message: { textAlign: "center", padding: 24, fontSize: 17, opacity: 0.6 },
});
