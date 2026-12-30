import { Image } from "expo-image";
import { useTheme } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { source } from "@/config/source";
import type { Person } from "@/schedule/schedule";
import { useSchedule } from "@/schedule/use-schedule";

/** The picture of a person, or their initial if there is none. */
export function Avatar({ person, size }: { person: Person; size: number }) {
  const { colors } = useTheme();
  const { profiles } = useSchedule();
  const uri = profiles?.get(person.id)?.avatar;

  return (
    <View
      // The name always stands next to it.
      aria-hidden
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.border,
        },
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[styles.initial, { color: colors.text, fontSize: size / 2 }]}
      >
        {Array.from(person.name.trim())[0]?.toUpperCase()}
      </Text>
      {uri ? (
        <Image source={source(uri)} style={StyleSheet.absoluteFill} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initial: { fontWeight: "500", opacity: 0.6 },
});
