import { useTheme } from "expo-router";
import { ScrollView, StyleSheet, Text } from "react-native";
import { BesideTabBar } from "./beside-tab-bar";

export function Placeholder({ text }: { text: string }) {
  const { colors } = useTheme();

  return (
    <BesideTabBar>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <Text style={[styles.text, { color: colors.text }]}>{text}</Text>
      </ScrollView>
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16 },
  text: { fontSize: 17 },
});
