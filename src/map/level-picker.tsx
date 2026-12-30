import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { useTheme } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import type { Level } from "./map";

type Props = {
  /** From the bottom up, like the floors of a building. */
  levels: Level[];
  selected: number;
  onSelect: (id: number) => void;
};

export function LevelPicker({ levels, selected, onSelect }: Props) {
  const { dark, colors } = useTheme();

  return (
    <GlassView
      isInteractive
      colorScheme={dark ? "dark" : "light"}
      style={[
        styles.picker,
        !isLiquidGlassAvailable() && { backgroundColor: colors.card },
      ]}
    >
      {levels.map(({ id, title, name }) => {
        const isSelected = id === selected;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(id)}
            style={styles.level}
          >
            <Text
              maxFontSizeMultiplier={1.3}
              style={[
                styles.name,
                isSelected && styles.selected,
                {
                  color: isSelected
                    ? colors.primary
                    : dark
                      ? "#ffffff"
                      : colors.text,
                },
              ]}
            >
              {name}
            </Text>
          </Pressable>
        );
      })}
    </GlassView>
  );
}

const styles = StyleSheet.create({
  picker: { flexDirection: "row", borderRadius: 22, height: 44 },
  level: { width: 44, alignItems: "center", justifyContent: "center" },
  name: { fontSize: 17, fontWeight: "500" },
  selected: { fontWeight: "700" },
});
