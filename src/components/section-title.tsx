import { useTheme } from "expo-router";
import { StyleSheet, Text } from "react-native";

export function SectionTitle({ children }: { children: string }) {
  const { colors } = useTheme();

  return (
    <Text
      accessibilityRole="header"
      style={[styles.title, { color: colors.text }]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: {
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 4,
    fontSize: 20,
    fontWeight: "600",
  },
});
