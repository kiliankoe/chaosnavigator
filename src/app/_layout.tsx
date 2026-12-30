import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";
import { useColorScheme } from "react-native";
import { useAngelUpdates } from "@/angel/use-angel";
import { ScheduleProvider } from "@/schedule/schedule-provider";

export default function RootLayout() {
  const theme = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  useAngelUpdates();

  return (
    <ThemeProvider value={theme}>
      <ScheduleProvider>
        <NativeTabs minimizeBehavior="onScrollDown">
          <NativeTabs.Trigger name="(now)">
            <NativeTabs.Trigger.Icon sf="sparkles" md="bolt" />
            <NativeTabs.Trigger.Label>Now</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          {/* The calendar scrolls to the current time instead. */}
          <NativeTabs.Trigger name="calendar" disableScrollToTop>
            <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
            <NativeTabs.Trigger.Label>Fahrplan</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="map">
            <NativeTabs.Trigger.Icon sf="map" md="map" />
            <NativeTabs.Trigger.Label>Map</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="angel">
            <NativeTabs.Trigger.Icon sf="heart" md="favorite" />
            <NativeTabs.Trigger.Label>Angel</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="search" role="search">
            <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
            <NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label>
          </NativeTabs.Trigger>
        </NativeTabs>
      </ScheduleProvider>
    </ThemeProvider>
  );
}
