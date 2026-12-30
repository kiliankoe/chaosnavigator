import { useEffect } from "react";
import { AppState } from "react-native";

/** Calls a stable function whenever the app comes back from the background. */
export function useOnReturn(callback: () => void) {
  useEffect(() => {
    // iOS also reports "active" after a glance at the Control Center.
    let wasInBackground = false;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") wasInBackground = true;
      if (state !== "active" || !wasInBackground) return;
      wasInBackground = false;
      callback();
    });
    return () => subscription.remove();
  }, [callback]);
}
