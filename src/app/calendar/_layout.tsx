import { Stack } from "expo-router";

export default function CalendarLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: "Calendar" }} />
      <Stack.Screen name="[id]" options={{ title: "" }} />
      <Stack.Screen name="hour" options={{ title: "" }} />
    </Stack>
  );
}
