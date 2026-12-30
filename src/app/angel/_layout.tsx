import { Stack } from "expo-router";

export default function AngelLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: "Angel", headerLargeTitleEnabled: true }}
      />
      <Stack.Screen name="shift/[id]" options={{ title: "" }} />
    </Stack>
  );
}
