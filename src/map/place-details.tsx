import { useLocalSearchParams, useTheme } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ActionButton } from "@/components/action-button";
import { openLink } from "@/components/open-link";
import { SectionTitle } from "@/components/section-title";
import { fromJson } from "@/schedule/download";
import { type Fact, parseDetails, parseLocation } from "./details";
import type { Place } from "./map";
import { PlaceRow } from "./place-row";
import { RouteDetails } from "./route-details";
import { findPlace, isPoint } from "./selection";
import { Actions, Failure, Heading } from "./sheet-parts";
import { addressOf, showOnMap, showRoute } from "./show-on-map";
import { StartPicker } from "./start-picker";
import { useAnswer } from "./use-answer";
import { useMap } from "./use-map";

const readDetails = fromJson(parseDetails);
const readLocation = fromJson(parseLocation);

// Names inside of c3nav that say nothing to visitors.
const HIDDEN_FACTS =
  /^(ID|Type|Slug|(Sub)?title.*|searchable|can describe|icon|color|priority|short label|default height|outside only)$/i;
const MAX_NEARBY = 8;

/** The place given by the route's `place`, on a sheet above the map. */
export function PlaceDetails() {
  const { place: slug, from } = useLocalSearchParams<{
    place: string;
    from?: string;
  }>();
  const { places, placesFailed } = useMap();
  const place = findPlace(slug, places ?? []);
  // Stays, since another attempt must not ask about the point again.
  const [hasFailed, setHasFailed] = useState(placesFailed);
  if (placesFailed && !hasFailed) setHasFailed(true);
  // Only points can be looked up without knowing the places.
  if (!places && !hasFailed && !isPoint(slug)) {
    return <ActivityIndicator style={styles.loading} />;
  }
  if (from) return <RouteDetails from={from} to={slug} />;
  if (from === "") return <StartPicker to={slug} />;

  return place ? (
    <KnownPlace key={slug} place={place} places={places ?? []} />
  ) : (
    <Point key={slug} slug={slug} places={places ?? []} />
  );
}

function KnownPlace({ place, places }: { place: Place; places: Place[] }) {
  const { content, problem, retry } = useAnswer(
    `/map/locations/${place.id}/display/`,
    readDetails,
  );
  const link = content?.link;

  const details = (
    <>
      <Heading
        title={place.title}
        subtitle={place.subtitle}
        address={addressOf(place.slug)}
      />
      <Actions>
        <DirectionsButton slug={place.slug} />
        {link ? (
          <ActionButton
            title={link.title.charAt(0).toUpperCase() + link.title.slice(1)}
            symbol="sf:arrow.up.right"
            isLink
            onPress={() => openLink(link.url)}
          />
        ) : null}
      </Actions>
      {content?.facts
        .filter(({ title }) => !HIDDEN_FACTS.test(title))
        .map((fact) => (
          <FactRow key={`${fact.title}-${fact.text}`} fact={fact} />
        ))}
      {problem ? <Failure problem={problem} onRetry={retry} /> : null}
    </>
  );

  // Groups can have hundreds of members.
  return (
    <FlatList
      contentContainerStyle={styles.content}
      ListHeaderComponent={details}
      data={placesOf(place.members, places)}
      keyExtractor={({ id }) => String(id)}
      renderItem={({ item }) => <PlaceRow place={item} />}
    />
  );
}

function placesOf(ids: number[], places: Place[]) {
  const byId = new Map(places.map((place) => [place.id, place]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** A point that was tapped or shared, or a place the app does not know. */
function Point({ slug, places }: { slug: string; places: Place[] }) {
  const { content, problem, retry } = useAnswer(
    `/map/locations/by-slug/${encodeURIComponent(slug)}/`,
    readLocation,
  );
  const here = placesOf(content?.here ?? [], places);
  const nearby = placesOf(content?.nearby ?? [], places).slice(0, MAX_NEARBY);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Heading
        address={addressOf(slug)}
        title={
          content?.title ??
          (isPoint(slug) ? "Point on the map" : "Unknown place")
        }
        subtitle={content?.subtitle ?? " "}
      />
      {isPoint(slug) ? (
        <Actions>
          <DirectionsButton slug={slug} />
        </Actions>
      ) : null}
      {here.map((place) => (
        <PlaceRow key={place.id} place={place} />
      ))}
      {nearby.length > 0 ? <SectionTitle title="Nearby" /> : null}
      {nearby.map((place) => (
        <PlaceRow key={place.id} place={place} />
      ))}
      {problem ? <Failure problem={problem} onRetry={retry} /> : null}
    </ScrollView>
  );
}

function DirectionsButton({ slug }: { slug: string }) {
  return (
    <ActionButton
      title="Directions"
      symbol="sf:arrow.triangle.turn.up.right.diamond.fill"
      isProminent
      onPress={() => showRoute(slug)}
    />
  );
}

function FactRow({ fact: { title, text, slug } }: { fact: Fact }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderColor: colors.border }]}>
      <Text style={[styles.detail, { color: colors.text }]}>{title}</Text>
      <Text
        selectable={!slug}
        accessibilityRole={slug ? "link" : "text"}
        onPress={slug ? () => showOnMap(slug) : undefined}
        style={[styles.name, { color: slug ? colors.primary : colors.text }]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 28, paddingBottom: 16 },
  loading: { flex: 1 },
  row: {
    marginHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  name: { fontSize: 17 },
  detail: { fontSize: 15, opacity: 0.6 },
});
