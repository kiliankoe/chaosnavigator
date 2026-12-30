import { useLocalSearchParams, useTheme } from "expo-router";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { formatPeriod } from "@/schedule/format";
import type { Session } from "@/schedule/schedule";
import { useSchedule } from "@/schedule/use-schedule";

/** The session given by the route's `id`. */
export function SessionDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { schedule } = useSchedule();
  const { colors } = useTheme();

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
  // The theme's colors are plain strings, its type also allows platform colors.
  const color = String(colors.text);
  const body = { fontSize: 17, lineHeight: 24, color };
  const heading = { fontSize: 20, lineHeight: 26, color };
  const markdownStyle = {
    paragraph: body,
    list: body,
    blockquote: body,
    link: { color: String(colors.primary) },
    h1: heading,
    h2: heading,
    h3: heading,
    h4: heading,
    h5: heading,
    h6: heading,
  };
  const texts = [session.abstract, localizedDescription(session)].filter(
    (markdown) => typeof markdown === "string",
  );
  const facts = [
    formatPeriod(session, schedule),
    session.place,
    session.people.join(", "),
    session.track?.name,
    languages(session),
  ].filter(Boolean);

  return (
    <BesideTabBar>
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

        {texts.map((markdown) => (
          <EnrichedMarkdownText
            key={markdown}
            markdown={markdown}
            markdownStyle={markdownStyle}
            onLinkPress={({ url }) => openLink(url, session)}
          />
        ))}

        {session.links.map(({ title, url }) => (
          <Text
            key={`${title}-${url}`}
            accessibilityRole="link"
            onPress={() => openLink(url, session)}
            style={[styles.link, { color: colors.primary }]}
          >
            {title}
          </Text>
        ))}
      </ScrollView>
    </BesideTabBar>
  );
}

async function openLink(url: string, session: Session) {
  try {
    // Descriptions also link relative to their page in the Hub.
    await Linking.openURL(new URL(url, session.url ?? undefined).href);
  } catch {
    // The link is malformed, or there is no app for it.
  }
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
  fact: { fontSize: 15, opacity: 0.7 },
  link: { fontSize: 17 },
});
