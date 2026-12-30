import { useRouter, useTheme } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Tab } from "@/components/tab";
import type { FoundPerson } from "@/schedule/people";
import { Avatar } from "./avatar";

export function PersonRow({
  found: { person, sessions },
  tab,
}: {
  found: FoundPerson;
  tab: Tab;
}) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.push({
          pathname: `/${tab}/person/[id]`,
          params: { id: person.id },
        })
      }
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Avatar person={person} size={40} />
      <View style={styles.text}>
        <Text style={[styles.name, { color: colors.text }]}>{person.name}</Text>
        {/* Tells people with the same name apart. */}
        <Text numberOfLines={1} style={[styles.detail, { color: colors.text }]}>
          {sessions.map(({ title }) => title).join(", ")}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 17 },
  detail: { fontSize: 15, opacity: 0.6 },
});
