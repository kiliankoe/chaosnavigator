import { Stack } from "expo-router";

// Gives a page that is opened by its address a way back.
// biome-ignore lint/style/useComponentExportOnlyModules: Expo Router reads it from the layout.
export const unstable_settings = { anchor: "index" };

export default function NowLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: "Now", headerLargeTitleEnabled: true }}
      />
      <Stack.Screen name="more" options={{ title: "More" }} />
      <Stack.Screen name="stream/[slug]" options={{ title: "" }} />
      <Stack.Screen name="now/[id]" options={{ title: "" }} />
      <Stack.Screen name="now/person/[id]" options={{ title: "" }} />
    </Stack>
  );
}
