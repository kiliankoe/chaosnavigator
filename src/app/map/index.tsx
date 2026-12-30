import { useGlobalSearchParams, useNavigation, useSegments } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-screens/experimental";
import { Loading } from "@/components/loading";
import { Placeholder } from "@/components/placeholder";
import { useOnReturn } from "@/components/use-on-return";
import { GRID_BAR } from "@/map/layout";
import { LevelPicker } from "@/map/level-picker";
import type { Place } from "@/map/map";
import { MapView } from "@/map/map-view";
import { endOf, partOf } from "@/map/route";
import { select, slugAt } from "@/map/selection";
import { showOnMap, showRoute } from "@/map/show-on-map";
import { useMap } from "@/map/use-map";
import { useRoute } from "@/map/use-route";

type Params = { place?: string; from?: string; step?: string; tap?: string };
type StackNavigation = { getState(): { index: number }; popToTop(): void };

export default function MapScreen() {
  return Platform.OS === "ios" ? (
    <IndoorMap />
  ) : (
    <Placeholder text="Find rooms, assemblies and the way there." />
  );
}

function IndoorMap() {
  // The sheet with a place takes the focus, but the map stays visible.
  const segments: string[] = useSegments();
  const isVisible = segments[0] === "map";
  const params = useGlobalSearchParams<Params>();
  // The tab keeps the parameters after the sheet was closed.
  const {
    place: slug,
    from,
    step,
    tap,
  }: Params = isVisible && segments[1] === "[place]" ? params : {};
  const { map, places, failed, refresh, retry } = useMap();
  const [level, setLevel] = useState<number>();
  const answer = useRoute(from, slug, places).content;
  const route = answer && "path" in answer ? answer : null;
  const [shownSlug, setShownSlug] = useState<string>();

  useEffect(() => {
    if (isVisible) refresh();
  }, [isVisible, refresh]);
  useOnReturn(
    useCallback(() => {
      if (isVisible) refresh();
    }, [isVisible, refresh]),
  );

  // The sheet would stay above the other tabs.
  const navigation = useNavigation<StackNavigation>();
  useEffect(() => {
    if (!isVisible && navigation.getState().index > 0) navigation.popToTop();
  }, [isVisible, navigation]);

  const levels = map?.levels ?? [];
  const selection = useMemo(
    () =>
      map && slug
        ? route
          ? endOf(route, map.levels)
          : select(slug, places ?? [], map.levels)
        : null,
    [map, slug, places, route],
  );
  const focus = useMemo(
    () =>
      map && route
        ? partOf(route, `${from}>${slug}@${tap}`, step, map.levels)
        : selection,
    [map, route, from, slug, step, tap, selection],
  );
  // Another tab has no place, but the map should look the same on return.
  if (isVisible && focus?.slug !== shownSlug) {
    setShownSlug(focus?.slug);
    if (focus) setLevel(focus.position.level);
  }

  if (!map) {
    return (
      <Loading
        failed={failed}
        message="The map could not be loaded. c3nav often opens it only once the event is under way."
        onRetry={retry}
      />
    );
  }

  const { settings, bounds, version } = map;
  const shownLevel =
    levels.find(({ id }) => id === level) ??
    levels.find(({ id }) => id === settings.initialLevel) ??
    levels[0];
  if (!shownLevel) return <Placeholder text="There is no map." />;

  // The sheet is asking for the start of a route.
  const isAsking = slug !== undefined && from === "";
  const open = (tapped: string) =>
    isAsking ? showRoute(slug, tapped) : showOnMap(tapped);

  // The safe area covers the status bar and the tab bar, both at the side on
  // iPhone Duo.
  return (
    <SafeAreaView edges={{ top: true, left: true }} style={styles.screen}>
      <MapView
        tileServer={settings.tileServer}
        version={version}
        bounds={bounds}
        initialBounds={settings.initialBounds}
        grid={settings.grid}
        level={shownLevel}
        places={places ?? NO_PLACES}
        selection={selection}
        focus={focus}
        route={route}
        isVisible={isVisible}
        onPress={(point) =>
          open(slugAt({ level: shownLevel.id, point }, levels))
        }
        onPressPlace={open}
      />
      <View style={styles.controls}>
        <LevelPicker
          levels={levels}
          selected={shownLevel.id}
          onSelect={setLevel}
        />
      </View>
    </SafeAreaView>
  );
}

const NO_PLACES: Place[] = [];

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // Inside of the grid's names.
  controls: { position: "absolute", top: GRID_BAR + 4, left: GRID_BAR + 4 },
});
