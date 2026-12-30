import { useTheme } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, TextInput } from "react-native";
import { PlaceRow } from "./place-row";
import { createPlaceSearch } from "./places";
import { findPlace } from "./selection";
import { Heading } from "./sheet-parts";
import { addressOf, showRoute } from "./show-on-map";
import { useMap } from "./use-map";

/** Asks where to start. A tap on the map answers as well. */
export function StartPicker({ to }: { to: string }) {
  const { colors } = useTheme();
  const { places } = useMap();
  const [query, setQuery] = useState("");
  const search = useMemo(() => createPlaceSearch(places ?? []), [places]);
  const destination = findPlace(to, places ?? []);

  return (
    <FlatList
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <>
          <Heading
            title={destination ? `To ${destination.title}` : "Directions"}
            subtitle="Where do you start? Tap the map or search."
            address={addressOf(to)}
          />
          <TextInput
            inputMode="search"
            accessibilityLabel="Search for the start"
            placeholder="Search for the start"
            placeholderTextColor="#8e8e93"
            autoCorrect={false}
            clearButtonMode="while-editing"
            onChangeText={setQuery}
            style={[
              styles.field,
              { color: colors.text, backgroundColor: colors.border },
            ]}
          />
        </>
      }
      ListEmptyComponent={
        query.trim() ? (
          <Text style={[styles.message, { color: colors.text }]}>
            {places ? "Nothing found." : "The places could not be loaded."}
          </Text>
        ) : undefined
      }
      data={query.trim() ? search(query) : []}
      keyExtractor={({ id }) => String(id)}
      renderItem={({ item }) => (
        <PlaceRow place={item} onPress={() => showRoute(to, item.slug)} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 28, paddingBottom: 16 },
  message: { textAlign: "center", padding: 24, fontSize: 17, opacity: 0.6 },
  field: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 12,
    borderRadius: 12,
    fontSize: 17,
  },
});
