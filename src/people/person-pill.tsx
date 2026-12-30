import { useRouter, useTheme } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import type { Tab } from "@/components/tab";
import type { Person } from "@/schedule/schedule";
import { Avatar } from "./avatar";

export function PersonPill({ person, tab }: { person: Person; tab: Tab }) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={person.name}
      onPress={() =>
        router.push({
          pathname: `/${tab}/person/[id]`,
          params: { id: person.id },
        })
      }
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: colors.card, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Avatar person={person} size={32} />
      <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
        {person.name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: "100%",
    minHeight: 44,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: 22,
  },
  name: { flexShrink: 1, fontSize: 15, fontWeight: "500" },
});
