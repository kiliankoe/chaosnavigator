import { Stack } from "expo-router";

export default function AngelLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: "Angel", headerLargeTitleEnabled: true }}
      />
      <Stack.Screen name="news/index" options={{ title: "Angel news" }} />
      <Stack.Screen name="news/[id]" options={{ title: "" }} />
      <Stack.Screen name="shift/[id]" options={{ title: "" }} />
    </Stack>
  );
}
