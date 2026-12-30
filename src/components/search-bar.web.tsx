import { useTheme } from "expo-router";
import { StyleSheet, TextInput } from "react-native";
import type { SearchBarProps } from "./search-bar";

/** The header's own field hides behind an icon and forgets the text. */
export function SearchBar({ placeholder, onChangeText }: SearchBarProps) {
  const { colors } = useTheme();

  return (
    <TextInput
      autoFocus
      inputMode="search"
      accessibilityLabel={placeholder}
      placeholder={placeholder}
      placeholderTextColor="#8e8e93"
      onChangeText={onChangeText}
      style={[
        styles.field,
        { color: colors.text, backgroundColor: colors.card },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  field: { margin: 16, padding: 12, borderRadius: 10, fontSize: 17 },
});
