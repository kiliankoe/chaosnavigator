import { Stack } from "expo-router";

/** The navigation stack of one tab. Native tabs bring no header of their own. */
export function TabStack({ title }: { title: string }) {
  return (
    <Stack>
      <Stack.Screen
        name="index"
        options={{ title, headerLargeTitleEnabled: true }}
      />
    </Stack>
  );
}
