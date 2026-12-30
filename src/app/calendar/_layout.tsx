import { Stack } from "expo-router";

// Gives a page that is opened by its address a way back.
// biome-ignore lint/style/useComponentExportOnlyModules: Expo Router reads it from the layout.
export const unstable_settings = { anchor: "index" };

export default function CalendarLayout() {
  return (
    <Stack>
      {/* The title still names the back button. */}
      <Stack.Screen
        name="index"
        options={{ title: "Fahrplan", headerShown: false }}
      />
      <Stack.Screen name="[id]" options={{ title: "" }} />
      <Stack.Screen name="plan" options={{ title: "My plan" }} />
      <Stack.Screen name="shift/[id]" options={{ title: "" }} />
      <Stack.Screen name="hour" options={{ title: "" }} />
      <Stack.Screen name="person/[id]" options={{ title: "" }} />
      <Stack.Screen
        name="rooms"
        options={{
          title: "Rooms",
          presentation: "formSheet",
          sheetAllowedDetents: [0.6, 1],
          sheetGrabberVisible: true,
        }}
      />
    </Stack>
  );
}
