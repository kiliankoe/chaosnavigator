import {
  Stack,
  useLocalSearchParams,
  useNavigation,
  useRouter,
  useTheme,
} from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { Markdown } from "@/components/markdown";
import { openLink } from "@/components/open-link";
import type { Tab } from "@/components/tab";
import { FAVORITE_COLOR } from "@/favorites/color";
import { toggleFavorite, useIsFavorite } from "@/favorites/use-favorites";
import { PersonPill } from "@/people/person-pill";
import { formatPeriod } from "@/schedule/format";
import type { Session } from "@/schedule/schedule";
import { useSchedule } from "@/schedule/use-schedule";

// Expo Router does not export the type of its stack navigation.
type StackNavigation = { popToTop(): void };

/** The session given by the route's `id`. */
export function SessionDetails({ tab }: { tab: Tab }) {
  const router = useRouter();
  const navigation = useNavigation<StackNavigation>();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { schedule } = useSchedule();
  const { colors } = useTheme();
  const isFavorite = useIsFavorite(id);

  const session = schedule?.sessions.find((candidate) => candidate.id === id);
  if (!schedule || !session) {
    return (
      <BesideTabBar>
        <Text style={[styles.missing, { color: colors.text }]}>
          This session no longer exists.
        </Text>
      </BesideTabBar>
    );
  }

  const text = { color: colors.text };
  const texts = [session.abstract, localizedDescription(session)].filter(
    (markdown) => typeof markdown === "string",
  );
  const facts = [
    formatPeriod(session, schedule),
    session.place,
    session.track?.name,
    languages(session),
  ].filter(Boolean);

  return (
    <BesideTabBar>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon={isFavorite ? "star.fill" : "star"}
          tintColor={isFavorite ? FAVORITE_COLOR : undefined}
          accessibilityLabel={
            isFavorite ? "Remove from favorites" : "Add to favorites"
          }
          onPress={() => toggleFavorite(id)}
        />
      </Stack.Toolbar>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
      >
        <Text
          selectable
          accessibilityRole="header"
          style={[styles.title, text]}
        >
          {session.title}
        </Text>
        {session.subtitle ? (
          <Text selectable style={[styles.subtitle, text]}>
            {session.subtitle}
          </Text>
        ) : null}

        <View style={styles.facts}>
          {facts.map((fact) => (
            <Text key={fact} selectable style={[styles.fact, text]}>
              {fact}
            </Text>
          ))}
        </View>

        {session.people.length > 0 ? (
          <View style={styles.people}>
            {session.people.map((person) => (
              <PersonPill key={person.id} person={person} tab={tab} />
            ))}
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            router.dismissTo({
              pathname: "/calendar",
              params: { session: session.id },
            });
            // The search then opens with its results, not with this session.
            // Together with the change of tabs, iOS would keep the search field
            // on top of the calendar.
            if (tab === "search") {
              requestAnimationFrame(() => navigation.popToTop());
            }
          }}
          style={({ pressed }) => [
            styles.button,
            { opacity: pressed ? 0.5 : 1 },
          ]}
        >
          <Text style={[styles.link, { color: colors.primary }]}>
            Show in calendar
          </Text>
        </Pressable>

        {texts.map((markdown) => (
          <Markdown key={markdown} base={session.url}>
            {markdown}
          </Markdown>
        ))}

        {session.links.map(({ title, url }) => (
          <Text
            key={`${title}-${url}`}
            accessibilityRole="link"
            onPress={() => openLink(url, session.url)}
            style={[styles.link, { color: colors.primary }]}
          >
            {title}
          </Text>
        ))}
      </ScrollView>
    </BesideTabBar>
  );
}

function localizedDescription({ description }: Session): string | undefined {
  const locale = Intl.DateTimeFormat().resolvedOptions().locale;
  const language = locale.split("-")[0] ?? "en";
  return (
    description[language] ?? description.en ?? Object.values(description)[0]
  );
}

function languages({ languages, interpretations }: Session): string {
  const spoken = languages.join(", ");
  return interpretations.length > 0
    ? `${spoken}, interpreted into ${interpretations.join(", ")}`
    : spoken;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  missing: { padding: 24, textAlign: "center", fontSize: 17, opacity: 0.6 },
  title: { fontSize: 28, fontWeight: "700" },
  subtitle: { fontSize: 20, opacity: 0.6 },
  facts: { gap: 4 },
  people: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  fact: { fontSize: 15, opacity: 0.7 },
  button: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 44,
    marginVertical: -8,
  },
  link: { fontSize: 17 },
});
