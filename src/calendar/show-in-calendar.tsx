import { useNavigation, useRouter, useTheme } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

// Expo Router does not export the type of its stack navigation.
type StackNavigation = { popToTop(): void };

/** Leads from an entry's details to its place in the calendar. */
export function ShowInCalendar({
  tab,
  ...target
}: {
  /** The tab that shows the details. */
  tab: "angel" | "calendar" | "search";
} & ({ session: string } | { shift: string })) {
  const router = useRouter();
  const navigation = useNavigation<StackNavigation>();
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        router.dismissTo({ pathname: "/calendar", params: target });
        // The search then opens with its results, not with these details.
        // Together with the change of tabs, iOS would keep the search field on
        // top of the calendar.
        if (tab === "search") {
          requestAnimationFrame(() => navigation.popToTop());
        }
      }}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Text style={[styles.title, { color: colors.primary }]}>
        Show in calendar
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 44,
    marginVertical: -8,
  },
  title: { fontSize: 17 },
});
