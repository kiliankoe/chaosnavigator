import { Stack } from "expo-router";
import { Platform } from "react-native";

export default function MapLayout() {
  return (
    <Stack>
      {/* The title still names the back button. */}
      <Stack.Screen
        name="index"
        options={{ title: "Map", headerShown: Platform.OS !== "ios" }}
      />
    </Stack>
  );
}
