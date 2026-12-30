import { useLocalSearchParams, useTheme } from "expo-router";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useNow } from "@/clock";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { Markdown } from "@/components/markdown";
import { SectionTitle } from "@/components/section-title";
import type { Tab } from "@/components/tab";
import { findPerson } from "@/schedule/people";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";
import { Avatar } from "./avatar";

/** The person given by the route's `id`. */
export function PersonProfile({ tab }: { tab: Tab }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { schedule, profiles } = useSchedule();
  const { colors } = useTheme();
  const now = useNow();

  const found = schedule && findPerson(schedule, id);
  if (!found) {
    return (
      <BesideTabBar>
        <Text style={[styles.missing, { color: colors.text }]}>
          This person is no longer in the schedule.
        </Text>
      </BesideTabBar>
    );
  }

  const { person, sessions } = found;
  const profile = profiles?.get(id);

  return (
    <BesideTabBar>
      <FlatList
        contentInsetAdjustmentBehavior="automatic"
        data={sessions}
        keyExtractor={(session) => session.id}
        renderItem={({ item }) => (
          <SessionRow session={item} schedule={schedule} now={now} tab={tab} />
        )}
        ListHeaderComponent={
          <>
            <View style={styles.header}>
              <Avatar person={person} size={96} />
              <Text
                selectable
                accessibilityRole="header"
                style={[styles.name, { color: colors.text }]}
              >
                {person.name}
              </Text>
              {profile?.biography ? (
                <View style={styles.biography}>
                  <Markdown base={profile.url}>{profile.biography}</Markdown>
                </View>
              ) : null}
            </View>
            <SectionTitle>
              {sessions.length === 1 ? "Session" : "Sessions"}
            </SectionTitle>
          </>
        }
      />
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  missing: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
  header: { alignItems: "center", gap: 12, paddingHorizontal: 16 },
  name: { fontSize: 28, fontWeight: "700", textAlign: "center" },
  biography: { alignSelf: "stretch" },
});
