import { createContext, use, useEffect } from "react";
import { Platform } from "react-native";
import type { Bounds, Level, MapSettings, Place } from "./map";

type MapState = {
  /** Null until there is enough to draw it. */
  map: {
    version: string;
    settings: MapSettings;
    bounds: Bounds;
    levels: Level[];
  } | null;
  places: Place[] | null;
  placesFailed: boolean;
  /** The last download failed, and there is no older map. */
  failed: boolean;
  /** Asks c3nav for what is due. For screens that show something of it. */
  refresh: () => void;
  retry: () => void;
};

export const MapContext = createContext<MapState | null>(null);

export function useMap(): MapState {
  const state = use(MapContext);
  if (!state) throw new Error("useMap needs a MapProvider");
  return state;
}

/** For screens that lead to places. Asks c3nav once they are needed. */
export function usePlaces(isNeeded = true): Place[] | null {
  const { places, refresh } = useMap();
  useEffect(() => {
    // Other platforms have no map yet.
    if (isNeeded && Platform.OS === "ios") refresh();
  }, [isNeeded, refresh]);
  return places;
}
