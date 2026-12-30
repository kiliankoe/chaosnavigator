import { Stack } from "expo-router";

export default function SearchLayout() {
  return (
    <Stack>
      {/* iOS opens the search field at once, a title would only flash up. */}
      <Stack.Screen name="index" options={{ title: "" }} />
      <Stack.Screen name="[id]" options={{ title: "" }} />
      <Stack.Screen name="shift/[id]" options={{ title: "" }} />
      <Stack.Screen name="person/[id]" options={{ title: "" }} />
    </Stack>
  );
}
