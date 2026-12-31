import type { VideoPlayer } from "expo-video";
import { createContext, use } from "react";

export type Floating = {
  player: VideoPlayer;
  /** Someone wants the video back in its page. */
  onReturn: () => void;
};

type FloatingControl = {
  /** Shows a video above the app, unless it is there already. */
  show: (floating: Floating) => void;
  /** Closes the video of this player only, or any without one. */
  close: (player?: VideoPlayer) => void;
};

export const FloatingContext = createContext<FloatingControl | null>(null);

export function useFloating(): FloatingControl {
  const control = use(FloatingContext);
  if (!control) throw new Error("A floating video needs a FloatingVideo");
  return control;
}
