import { Stack } from "expo-router";

export default function NowLayout() {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title: "Now", headerLargeTitleEnabled: true }}
      />
      <Stack.Screen name="more" options={{ title: "More" }} />
    </Stack>
  );
}
