import { Image } from "expo-image";
import { FAVORITE_COLOR } from "./color";

/** Marks a favorite. Labels are up to the element that shows it. */
export function FavoriteStar({ size }: { size: number }) {
  return (
    <Image
      source="sf:star.fill"
      tintColor={FAVORITE_COLOR}
      style={{ width: size, height: size }}
    />
  );
}
