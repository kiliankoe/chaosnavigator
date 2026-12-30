import { Stack } from "expo-router";
import { FAVORITE_COLOR } from "./color";
import { toggleFavorite, useIsFavorite } from "./use-favorites";

/** Adds a button to the header of the screen that shows the session. */
export function FavoriteButton({ id }: { id: string }) {
  const isFavorite = useIsFavorite(id);

  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        icon={isFavorite ? "star.fill" : "star"}
        tintColor={isFavorite ? FAVORITE_COLOR : undefined}
        accessibilityLabel={
          isFavorite ? "Remove from favorites" : "Add to favorites"
        }
        onPress={() => toggleFavorite(id)}
      />
    </Stack.Toolbar>
  );
}
