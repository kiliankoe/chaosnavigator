import { Stack, useTheme } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { toggleFavorite, useIsFavorite } from "./use-favorites";

/** The web has no native toolbar, but its header takes any element. */
export function FavoriteButton({ id }: { id: string }) {
  return (
    <Stack.Screen options={{ headerRight: () => <HeaderButton id={id} /> }} />
  );
}

function HeaderButton({ id }: { id: string }) {
  const { colors } = useTheme();
  const isFavorite = useIsFavorite(id);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => toggleFavorite(id)}
      style={styles.button}
    >
      <Text style={[styles.label, { color: colors.primary }]}>
        {isFavorite ? "Remove from favorites" : "Add to favorites"}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 16, paddingVertical: 8 },
  label: { fontSize: 15 },
});
