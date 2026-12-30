import { useRouter, useTheme } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";

/** Jumps to a column of the calendar. */
export function RoomRow({ id, name }: { id: string; name: string }) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        router.dismissTo({ pathname: "/calendar", params: { column: id } })
      }
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Text
        // Some names go on with directions in further lines.
        numberOfLines={1}
        style={[styles.name, { color: colors.text }]}
      >
        {name}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    justifyContent: "center",
    minHeight: 44,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { fontSize: 17 },
});
