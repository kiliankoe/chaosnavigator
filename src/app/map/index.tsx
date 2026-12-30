import SegmentedControl from "@react-native-segmented-control/segmented-control";
import { useIsFocused } from "expo-router";
import { useState } from "react";
import { Platform, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-screens/experimental";
import { Loading } from "@/components/loading";
import { Placeholder } from "@/components/placeholder";
import { MapView } from "@/map/map-view";
import { useMap } from "@/map/use-map";

export default function MapScreen() {
  return Platform.OS === "ios" ? (
    <IndoorMap />
  ) : (
    <Placeholder text="Find rooms, assemblies and the way there." />
  );
}

function IndoorMap() {
  const isVisible = useIsFocused();
  const { map, failed, retry } = useMap(isVisible);
  const [chosen, setChosen] = useState<number>();

  if (!map) {
    return (
      <Loading
        failed={failed}
        message="The map could not be loaded. c3nav often opens it only once the event is under way."
        onRetry={retry}
      />
    );
  }

  const { settings, bounds, levels, labels, version } = map;
  const isLevel = (id?: number) => levels.some((level) => level.id === id);
  const level = [chosen, settings.initialLevel].find(isLevel) ?? levels[0]?.id;
  if (level === undefined) return <Placeholder text="There is no map." />;

  // The safe area covers the status bar and the tab bar, both at the side on
  // iPhone Duo.
  return (
    <SafeAreaView edges={{ top: true, left: true }} style={styles.screen}>
      <SafeAreaView edges={{ right: true }} style={styles.levels}>
        <SegmentedControl
          values={levels.map(({ title }) => title)}
          selectedIndex={levels.findIndex(({ id }) => id === level)}
          onChange={({ nativeEvent }) =>
            setChosen(levels[nativeEvent.selectedSegmentIndex]?.id)
          }
        />
      </SafeAreaView>
      <MapView
        tileServer={settings.tileServer}
        version={version}
        bounds={bounds}
        initialBounds={settings.initialBounds}
        level={level}
        labels={labels}
        isVisible={isVisible}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  levels: { flex: 0, marginHorizontal: 16, marginVertical: 8 },
});
