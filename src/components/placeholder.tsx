import { useTheme } from "expo-router";
import { ScrollView, StyleSheet, Text } from "react-native";

export function Placeholder({ text }: { text: string }) {
  const { colors } = useTheme();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  text: { fontSize: 17 },
});
