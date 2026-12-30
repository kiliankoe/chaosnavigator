import { Stack, useTheme } from "expo-router";
import { Platform } from "react-native";
import { SHEET_DETENTS } from "@/map/layout";

// Puts the map below a place that is opened by its address.
// biome-ignore lint/style/useComponentExportOnlyModules: Expo Router reads it from the layout.
export const unstable_settings = { anchor: "index" };

export default function MapLayout() {
  const { dark, colors } = useTheme();

  return (
    <Stack>
      {/* The title still names the back button. */}
      <Stack.Screen
        name="index"
        options={{ title: "Map", headerShown: Platform.OS !== "ios" }}
      />
      <Stack.Screen
        name="[place]"
        // Another place takes over the open sheet.
        dangerouslySingular={() => "place"}
        options={{
          headerShown: false,
          presentation: "formSheet",
          sheetAllowedDetents: SHEET_DETENTS,
          sheetInitialDetentIndex: 1,
          sheetLargestUndimmedDetentIndex: 1,
          sheetGrabberVisible: true,
          // A flick moves it out of the way, only its button closes it.
          gestureEnabled: false,
          // The light map would shine through and make text hard to read.
          contentStyle: dark ? { backgroundColor: colors.card } : undefined,
        }}
      />
    </Stack>
  );
}
