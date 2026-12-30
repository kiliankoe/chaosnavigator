import { Stack } from "expo-router";

// Gives a page that is opened by its address a way back.
// biome-ignore lint/style/useComponentExportOnlyModules: Expo Router reads it from the layout.
export const unstable_settings = { anchor: "index" };

export default function SearchLayout() {
  return (
    <Stack>
      {/* iOS opens the search field at once, a title would only flash up. */}
      <Stack.Screen name="index" options={{ title: "" }} />
      <Stack.Screen name="[id]" options={{ title: "" }} />
      <Stack.Screen name="news/[id]" options={{ title: "" }} />
      <Stack.Screen name="shift/[id]" options={{ title: "" }} />
      <Stack.Screen name="person/[id]" options={{ title: "" }} />
    </Stack>
  );
}
