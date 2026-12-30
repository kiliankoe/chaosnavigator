import { useTheme } from "expo-router";
import { TabList, TabSlot, Tabs, TabTrigger } from "expo-router/ui";
import { Pressable, type PressableProps, StyleSheet, Text } from "react-native";

/**
 * Leaves out the angel shifts, because the Engelsystem does not let other
 * websites read them.
 */
export function AppTabs() {
  const { colors } = useTheme();

  return (
    <Tabs>
      <TabList
        style={[
          styles.bar,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <TabTrigger name="(now)" href="/" asChild>
          <Tab label="Now" />
        </TabTrigger>
        <TabTrigger name="calendar" href="/calendar" asChild>
          <Tab label="Fahrplan" />
        </TabTrigger>
        <TabTrigger name="map" href="/map" asChild>
          <Tab label="Map" />
        </TabTrigger>
        <TabTrigger name="search" href="/search" asChild>
          <Tab label="Search" />
        </TabTrigger>
      </TabList>
      <TabSlot />
    </Tabs>
  );
}

function Tab({
  label,
  isFocused,
  ...props
}: PressableProps & { label: string; isFocused?: boolean }) {
  const { colors } = useTheme();

  return (
    <Pressable {...props} style={styles.tab}>
      <Text
        style={[
          styles.label,
          { color: isFocused ? colors.primary : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: { paddingHorizontal: 16, paddingVertical: 12 },
  label: { fontSize: 15, fontWeight: "500" },
});
