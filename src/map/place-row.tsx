import { useTheme } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import type { Place } from "./map";
import { showOnMap } from "./show-on-map";

/** Leads to a place on the map, unless told otherwise. */
export function PlaceRow({
  place,
  onPress = () => showOnMap(place.slug),
}: {
  place: Place;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const text = { color: colors.text };

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderColor: colors.border, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Text style={[styles.name, text]}>{place.title}</Text>
      <Text numberOfLines={1} style={[styles.detail, text]}>
        {place.subtitle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    marginHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  name: { fontSize: 17 },
  detail: { fontSize: 15, opacity: 0.6 },
});
