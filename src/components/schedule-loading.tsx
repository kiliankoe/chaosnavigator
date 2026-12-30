import { useTheme } from "expo-router";
import {
  ActivityIndicator,
  Button,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSchedule } from "@/schedule/use-schedule";
import { BesideTabBar } from "./beside-tab-bar";

/** Stands in for a screen until there is a schedule to show. */
export function ScheduleLoading() {
  const { failed, refresh } = useSchedule();
  const { colors } = useTheme();

  return (
    <BesideTabBar>
      <View style={styles.center}>
        {failed ? (
          <>
            <Text style={[styles.message, { color: colors.text }]}>
              The schedule could not be loaded.
            </Text>
            <Button title="Try again" onPress={refresh} />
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
