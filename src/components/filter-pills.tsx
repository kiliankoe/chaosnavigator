import { useTheme } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

type Props = {
  options: string[];
  /** Null for all. */
  selected: string | null;
  onSelect: (option: string | null) => void;
};

/** A row to narrow down a list to one kind of entry. */
export function FilterPills({ options, selected, onSelect }: Props) {
  const { colors } = useTheme();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.pills}
    >
      {[null, ...options].map((option) => {
        const isSelected = option === selected;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => onSelect(option)}
            style={({ pressed }) => [
              styles.pill,
              {
                backgroundColor: isSelected ? colors.primary : colors.card,
                opacity: pressed ? 0.5 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.name,
                { color: isSelected ? "#ffffff" : colors.text },
              ]}
            >
              {option ?? "All"}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pills: { gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  pill: {
    justifyContent: "center",
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
  },
  name: { fontSize: 15, fontWeight: "500" },
});
