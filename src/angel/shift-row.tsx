import { Image } from "expo-image";
import { useRouter, useTheme } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { formatPeriod } from "@/schedule/format";
import type { Schedule } from "@/schedule/schedule";
import { SHIFT_COLOR } from "./color";
import type { Shift } from "./shifts";

export function ShiftRow({
  shift,
  schedule,
  now,
  tab,
  saysEnded = true,
}: {
  shift: Shift;
  schedule: Schedule;
  now: number;
  /** The tab whose stack opens the details. */
  tab: "angel" | "calendar" | "search";
  /** Not needed below a heading that says so. */
  saysEnded?: boolean;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const hasEnded = shift.end <= now;
  const type = shift.type === shift.title ? null : shift.type;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.5}
      onPress={() =>
        router.push({
          pathname: `/${tab}/shift/[id]`,
          params: { id: shift.id },
        })
      }
      style={[styles.row, { borderColor: colors.border }]}
    >
      <View style={styles.heading}>
        <Text
          style={[
            styles.title,
            { color: colors.text, opacity: hasEnded ? 0.6 : 1 },
          ]}
        >
          {shift.title}
        </Text>
        <View accessible accessibilityLabel="Angel shift">
          <Image
            source="sf:heart.fill"
            tintColor={SHIFT_COLOR}
            style={styles.icon}
          />
        </View>
      </View>
      {type ? (
        <Text style={[styles.detail, { color: colors.text }]}>{type}</Text>
      ) : null}
      <Text style={[styles.detail, { color: colors.text }]}>
        {[
          hasEnded && saysEnded && "Ended",
          formatPeriod(shift, schedule),
          shift.place,
        ]
          .filter(Boolean)
          .join(" · ")}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: 12,
    marginHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  heading: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, fontSize: 17 },
  icon: { width: 17, height: 17 },
  detail: { fontSize: 15, opacity: 0.6 },
});
