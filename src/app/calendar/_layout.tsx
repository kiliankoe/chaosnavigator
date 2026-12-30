import { Stack } from "expo-router";

export default function CalendarLayout() {
  return (
    <Stack>
      {/* The title still names the back button. */}
      <Stack.Screen
        name="index"
        options={{ title: "Fahrplan", headerShown: false }}
      />
      <Stack.Screen name="[id]" options={{ title: "" }} />
      <Stack.Screen name="hour" options={{ title: "" }} />
      <Stack.Screen name="person/[id]" options={{ title: "" }} />
    </Stack>
  );
}
