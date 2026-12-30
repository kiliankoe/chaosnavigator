import { Stack, useTheme } from "expo-router";
import { useState } from "react";
import { SectionList, StyleSheet, Text } from "react-native";
import { ELSEWHERE, roomColumns } from "@/calendar/layout";
import { RoomRow } from "@/calendar/room-row";
import { SectionTitle } from "@/components/section-title";
import type { Room, RoomType } from "@/schedule/schedule";
import { searchNames } from "@/schedule/search";
import { useSchedule } from "@/schedule/use-schedule";

const TITLES: Record<RoomType, string> = {
  LECTURE_HALL: "Lecture halls",
  STAGE: "Stages",
  WORKSHOP: "Workshops",
  OTHER: "Other places",
};

/** Lists the columns of the calendar, to jump to one of them. */
export default function RoomsScreen() {
  const { schedule } = useSchedule();
  const { colors } = useTheme();
  const [query, setQuery] = useState("");
  if (!schedule) return null;

  const columns: Room[] = [
    ...roomColumns(schedule).map(({ room }) => room),
    { id: ELSEWHERE, name: "Elsewhere", type: "OTHER" },
  ];
  const found = searchNames(columns, ({ name }) => name)(query);
  const sections = Object.entries(TITLES)
    .map(([type, title]) => ({
      key: type,
      title,
      data: found.filter((room) => room.type === type),
    }))
    .filter(({ data }) => data.length > 0);

  return (
    <>
      <Stack.SearchBar
        placement="stacked"
        hideWhenScrolling={false}
        placeholder="Rooms"
        onChangeText={(event) => setQuery(event.nativeEvent.text)}
        onCancelButtonPress={() => setQuery("")}
      />
      <SectionList
        sections={sections}
        keyExtractor={({ id }) => id}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={
          <Text style={[styles.message, { color: colors.text }]}>
            No rooms found.
          </Text>
        }
        renderSectionHeader={({ section }) => (
          <SectionTitle>{section.title}</SectionTitle>
        )}
        renderItem={({ item }) => <RoomRow id={item.id} name={item.name} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  message: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
});
