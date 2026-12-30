import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useColorScheme } from "react-native";
import { ScheduleProvider } from "@/schedule/schedule-provider";

export default function RootLayout() {
  const theme = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;

  return (
    <ThemeProvider value={theme}>
      <ScheduleProvider>
        <NativeTabs>
          <NativeTabs.Trigger name="(now)">
            <NativeTabs.Trigger.Icon sf="sparkles" md="bolt" />
            <NativeTabs.Trigger.Label>Now</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="calendar">
            <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
            <NativeTabs.Trigger.Label>Calendar</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="map">
            <NativeTabs.Trigger.Icon sf="map" md="map" />
            <NativeTabs.Trigger.Label>Map</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="angel">
            <NativeTabs.Trigger.Icon sf="heart" md="favorite" />
            <NativeTabs.Trigger.Label>Angel</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="more">
            <NativeTabs.Trigger.Icon sf="ellipsis" md="more_horiz" />
            <NativeTabs.Trigger.Label>More</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        </NativeTabs>
      </ScheduleProvider>
    </ThemeProvider>
  );
}
