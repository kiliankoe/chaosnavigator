import { DarkTheme, DefaultTheme, ThemeProvider } from "expo-router";
import { useColorScheme } from "react-native";
import { useAngelUpdates } from "@/angel/use-angel";
import { AppTabs } from "@/components/app-tabs";
import { MapProvider } from "@/map/map-provider";
import { MediaProvider } from "@/media/media-provider";
import { ScheduleProvider } from "@/schedule/schedule-provider";

export default function RootLayout() {
  const theme = useColorScheme() === "dark" ? DarkTheme : DefaultTheme;
  useAngelUpdates();

  return (
    <ThemeProvider value={theme}>
      <ScheduleProvider>
        <MapProvider>
          <MediaProvider>
            <AppTabs />
          </MediaProvider>
        </MapProvider>
      </ScheduleProvider>
    </ThemeProvider>
  );
}
