import { useState } from "react";
import { RefreshControl } from "react-native";
import { angel } from "./use-angel";

/** The control that updates shifts and news when the list of one is pulled down. */
export function usePullToRefresh(shown: "shifts" | "news") {
  const [isRefreshing, setIsRefreshing] = useState(false);

  return (
    <RefreshControl
      refreshing={isRefreshing}
      onRefresh={async () => {
        setIsRefreshing(true);
        await angel.refresh(shown);
        setIsRefreshing(false);
      }}
    />
  );
}
