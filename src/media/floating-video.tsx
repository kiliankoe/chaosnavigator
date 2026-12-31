import { type VideoPlayer, VideoView } from "expo-video";
import {
  type ReactNode,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { StyleSheet } from "react-native";
import { type Floating, FloatingContext } from "./use-floating";

const START_INTERVAL_MS = 500;
const MAX_STARTS = 10;
const OPENING_MS = 2000;

type Shown = {
  floating: Floating;
  isWanted: boolean;
  /** Waits until this one has closed, since removing it would not close it. */
  next: Floating | null;
  key: number;
};

/** Lets videos go on in picture in picture when their page is left. */
export function FloatingVideo({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const control = useMemo(
    () => ({
      show: (floating: Floating) =>
        setShown((current) => {
          if (!current) return { floating, isWanted: true, next: null, key: 0 };
          return current.isWanted && current.floating.player === floating.player
            ? current
            : { ...current, isWanted: false, next: floating };
        }),
      close: (player?: VideoPlayer) =>
        setShown((current) => {
          if (!current) return null;
          const { floating, isWanted, next } = current;
          const closes = (one: Floating | null) =>
            !player || one?.player === player;
          return {
            ...current,
            isWanted: isWanted && !closes(floating),
            next: closes(next) ? null : next,
          };
        }),
    }),
    [],
  );
  const onClosed = (key: number) =>
    setShown((current) => {
      if (current?.key !== key) return current;
      return current.next
        ? { floating: current.next, isWanted: true, next: null, key: key + 1 }
        : null;
    });

  return (
    <FloatingContext value={control}>
      {shown ? (
        <Picture
          key={shown.key}
          floating={shown.floating}
          isWanted={shown.isWanted}
          onClosed={() => onClosed(shown.key)}
        />
      ) : null}
      {children}
    </FloatingContext>
  );
}

/**
 * iOS only starts picture in picture from a view on the screen, and has already
 * removed the page when we hear of it. This view is covered by the app instead.
 */
function Picture({
  floating: { player, onReturn },
  isWanted,
  onClosed,
}: {
  floating: Floating;
  /** Closes the picture when it changes to false. */
  isWanted: boolean;
  onClosed: () => void;
}) {
  const view = useRef<VideoView>(null);
  const [hasFrame, setHasFrame] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const starts = useRef(0);

  const start = useEffectEvent(() => {
    starts.current += 1;
    // Without picture in picture, only the sound goes on.
    if (starts.current > MAX_STARTS) onClosed();
    else view.current?.startPictureInPicture().catch(onClosed);
  });
  useEffect(() => {
    if (!isWanted || !hasFrame || isOpen) return;
    start();
    // iOS ignores a start that comes too early, without an error.
    const interval = setInterval(start, START_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isWanted, hasFrame, isOpen]);

  const remove = useEffectEvent(onClosed);
  useEffect(() => {
    if (isWanted) return;
    // Removing the view would leave the picture open.
    if (isOpen) {
      view.current?.stopPictureInPicture().catch(remove);
      return;
    }
    // It may still be opening.
    const timeout = setTimeout(remove, OPENING_MS);
    return () => clearTimeout(timeout);
  }, [isWanted, isOpen]);

  return (
    <VideoView
      ref={view}
      player={player}
      allowsPictureInPicture
      nativeControls={false}
      accessibilityElementsHidden
      onFirstFrameRender={() => setHasFrame(true)}
      onPictureInPictureStart={() => setIsOpen(true)}
      onPictureInPictureStop={() => {
        // Closing the picture pauses the video, unlike returning to the app.
        // The library has no other way to tell them apart, so returning with a
        // paused video only closes the picture.
        if (isWanted && player.playing) onReturn();
        onClosed();
      }}
      style={styles.behind}
    />
  );
}

const styles = StyleSheet.create({
  behind: { position: "absolute", width: "100%", aspectRatio: 16 / 9 },
});
