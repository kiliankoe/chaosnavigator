import { Stack, useTheme } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, StyleSheet, Text } from "react-native";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { ScheduleLoading } from "@/components/schedule-loading";
import { createSearch } from "@/schedule/search";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

export default function SearchScreen() {
  const { colors } = useTheme();
  const { schedule } = useSchedule();
  const [query, setQuery] = useState("");
  // Building the index is slow, and the React Compiler does not cache it.
  const search = useMemo(() => schedule && createSearch(schedule), [schedule]);

  return (
    <>
      <Stack.SearchBar
        placeholder="Sessions, people, places"
        onChangeText={(event) => setQuery(event.nativeEvent.text)}
        onCancelButtonPress={() => setQuery("")}
      />
      {schedule && search ? (
        <BesideTabBar>
          <FlatList
            data={search(query)}
            keyExtractor={(session) => session.id}
            renderItem={({ item }) => (
              <SessionRow session={item} schedule={schedule} tab="search" />
            )}
            contentInsetAdjustmentBehavior="automatic"
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              query.trim() ? (
                <Text style={[styles.message, { color: colors.text }]}>
                  No sessions found.
                </Text>
              ) : undefined
            }
          />
        </BesideTabBar>
      ) : (
        <ScheduleLoading />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  message: { textAlign: "center", padding: 24, fontSize: 17, opacity: 0.6 },
});
