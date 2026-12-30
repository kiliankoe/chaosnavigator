import { Image } from "expo-image";
import { useTheme } from "expo-router";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

type Props = {
  title: string;
  symbol: `sf:${string}`;
  onPress: () => void;
  /** For the main action of a screen. */
  isProminent?: boolean;
  /** For screen readers, when it leaves the screen for another app. */
  isLink?: boolean;
};

export function ActionButton({
  title,
  symbol,
  onPress,
  isProminent = false,
  isLink = false,
}: Props) {
  const { colors } = useTheme();
  const color = isProminent ? "#ffffff" : String(colors.primary);

  return (
    <Pressable
      accessibilityRole={isLink ? "link" : "button"}
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [styles.button, { opacity: pressed ? 0.5 : 1 }]}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: colors.primary, opacity: isProminent ? 1 : 0.14 },
        ]}
      />
      {/* Other platforms do not have the symbols. */}
      {Platform.OS === "ios" ? (
        <Image
          source={symbol}
          tintColor={color}
          contentFit="contain"
          style={styles.symbol}
        />
      ) : null}
      <Text numberOfLines={1} style={[styles.title, { color }]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    maxWidth: "100%",
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    overflow: "hidden",
  },
  symbol: { width: 18, height: 18 },
  title: { flexShrink: 1, fontSize: 16, fontWeight: "600" },
});
