import { useEventListener } from "expo";
import { Image } from "expo-image";
import { useIsFocused, useNavigation } from "expo-router";
import {
  CommonActions,
  StackActions,
  useRoute,
} from "expo-router/react-navigation";
import { useVideoPlayer, type VideoPlayer, VideoView } from "expo-video";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Button,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useOnReturn } from "@/components/use-on-return";
import { idStorage } from "@/stored-ids/storage";
import { createPlayback, languageOf, trackFor } from "./playback";
import { createPositions } from "./positions";
import { useFloating } from "./use-floating";

const positions = createPositions(idStorage("positions"));
const playback = createPlayback(idStorage("playback"));

/** How much is lost at most when the app is closed. */
const POSITION_INTERVAL_SECONDS = 5;

export type VideoSource = {
  /** Remembers where someone stopped. Live streams have none. */
  id?: string;
  url: string;
  poster: string | null;
  title: string;
  /** Who or what is shown, for the lock screen. */
  artist: string;
  /** Shown on the poster, e.g. "Uncut recording". */
  badge?: string;
  isLive?: boolean;
};

/** A video that loads once it is tapped, or the children without a source. */
export function Video({
  source,
  children,
}: {
  source: VideoSource | null;
  children?: ReactNode;
}) {
  // Stays the same while it plays: a live session can take longer than planned.
  const [started, setStarted] = useState<VideoSource | null>(null);

  if (!started && !source) return children;
  const badge = source?.isLive ? "Live" : source?.badge;

  return (
    <View style={styles.frame}>
      {started ? (
        <Player
          key={started.url}
          source={started}
          // The live stream of a session has ended, and there is a recording.
          onRetry={
            source && source.url !== started.url
              ? () => setStarted(source)
              : undefined
          }
        />
      ) : source ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={["Play video", badge].filter(Boolean).join(", ")}
          onPress={() => setStarted(source)}
          style={({ pressed }) => [styles.poster, pressed && styles.pressed]}
        >
          <Image
            source={source.poster}
            // Changes all the time at the same address.
            cachePolicy={source.isLive ? "none" : "disk"}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.play}>
            {/* Other platforms do not have the symbols. */}
            {Platform.OS === "ios" ? (
              <Image
                source="sf:play.fill"
                tintColor="#ffffff"
                contentFit="contain"
                style={styles.symbol}
              />
            ) : (
              <Text style={styles.badgeText}>Play</Text>
            )}
          </View>
          {badge ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badge}</Text>
            </View>
          ) : null}
        </Pressable>
      ) : null}
    </View>
  );
}

// The tabs stay open behind each other, and only one video should be heard.
let audible: VideoPlayer | null = null;

function Player({
  source,
  onRetry,
}: {
  source: VideoSource;
  /** Replaces the attempt to load the same video again. */
  onRetry?: () => void;
}) {
  const { id, url, poster, title, artist } = source;
  const video = {
    uri: url,
    metadata: { title, artist, ...(poster && { artwork: poster }) },
  };
  const player = useVideoPlayer(video, (created) => {
    created.staysActiveInBackground = true;
    created.showNowPlayingNotification = true;
    created.timeUpdateEventInterval = POSITION_INTERVAL_SECONDS;
    if (!source.isLive) created.playbackRate = playback.current().speed;
  });
  const [hasFailed, setHasFailed] = useState(false);
  const floating = useFloating();
  const navigation = useNavigation();
  const route = useRoute();
  const isFocused = useIsFocused();
  const position = useRef(id ? positions.get(id) : 0);
  // Before that, the player reports the start of the video.
  const isLoaded = useRef(false);
  /** Of the sound that plays. Null until the video has loaded. */
  const language = useRef<string | null>(null);
  const view = useRef<VideoView>(null);
  const isPicture = useRef(false);

  const keepPosition = () => {
    // The first second can be a report from before the jump to the position.
    if (!id || !isLoaded.current || player.currentTime < 1) return;
    position.current = player.currentTime;
    positions.remember(id, player.currentTime, player.duration);
  };

  useEventListener(player, "playingChange", ({ isPlaying }) => {
    if (!isPlaying) return keepPosition();
    if (audible !== player) audible?.pause();
    audible = player;
    // It can also start after its page was left, when it had to load.
    if (isFocused) floating.close();
    else float();
  });
  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "error") {
      isLoaded.current = false;
      // The next attempt starts with the language of the phone again.
      language.current = null;
      setHasFailed(true);
    }
    if (status === "readyToPlay") {
      setHasFailed(false);
      if (isLoaded.current) return;
      if (position.current > 0) player.currentTime = position.current;
      // Browsers reset it when they load a video again.
      if (!source.isLive) player.playbackRate = playback.current().speed;
      isLoaded.current = true;
    }
  });
  useEventListener(player, "timeUpdate", keepPosition);
  useEventListener(player, "sourceLoad", ({ availableAudioTracks }) => {
    // iOS would pick the interpretation into the language of the phone.
    const track = trackFor(availableAudioTracks, playback.current().language);
    language.current = track?.language ?? null;
    if (track) player.audioTrack = track;
  });
  useEventListener(player, "audioTrackChange", ({ audioTrack }) => {
    // Only what someone chose in the player, not what was set above.
    if (!language.current || !audioTrack) return;
    if (audioTrack.language === language.current) return;
    language.current = audioTrack.language;
    playback.change({ language: languageOf(audioTrack) });
  });
  useEventListener(player, "playbackRateChange", ({ playbackRate }) => {
    if (isLoaded.current && !source.isLive)
      playback.change({ speed: playbackRate });
  });
  useEffect(() => {
    // Browsers only play once the view exists.
    player.play();
    return () => {
      if (audible === player) audible = null;
    };
  }, [player]);

  const returnToPage = () => {
    const stack = navigation.getState();
    const tabs = navigation.getParent();
    const tab = tabs
      ?.getState()
      ?.routes.find(({ state }) => state?.key === stack?.key);
    if (tab) tabs?.dispatch(CommonActions.navigate(tab.name));
    // Closes what was opened on top of the page.
    const index = stack?.routes.findIndex(({ key }) => key === route.key);
    if (stack && index !== undefined && index >= 0 && index < stack.index)
      navigation.dispatch(StackActions.pop(stack.index - index));
  };
  const float = () => {
    // Android would shrink the whole app, and browsers need a click on the page.
    if (Platform.OS !== "ios" || isPicture.current) return;
    floating.show({ player, onReturn: returnToPage });
  };
  const closePicture = useCallback(() => {
    if (!isPicture.current) return;
    // Fails when the page is closed at the same time.
    view.current?.stopPictureInPicture().catch(() => {});
  }, []);
  const floatIfPlaying = useEffectEvent(() => {
    if (player.playing) float();
  });
  useEffect(() => {
    if (isFocused) {
      floating.close(player);
      closePicture();
    } else floatIfPlaying();
  }, [isFocused, player, floating, closePicture]);
  // Leaving the app has started it.
  useOnReturn(
    useCallback(() => {
      if (isFocused) closePicture();
    }, [isFocused, closePicture]),
  );
  useEffect(() => () => floating.close(player), [player, floating]);
  // Later, the view is gone, but its picture would stay.
  useLayoutEffect(() => closePicture, [closePicture]);

  const retry = async () => {
    setHasFailed(false);
    try {
      await player.replaceAsync(video);
      player.play();
    } catch {
      setHasFailed(true);
    }
  };

  return (
    <>
      <VideoView
        ref={view}
        player={player}
        allowsPictureInPicture
        // Setting it again after the return to the page is needed, since the view
        // of the floating video has taken it over.
        startsPictureInPictureAutomatically={isFocused}
        onPictureInPictureStart={() => {
          isPicture.current = true;
        }}
        onPictureInPictureStop={() => {
          isPicture.current = false;
          // See the floating video.
          if (!isFocused && player.playing) returnToPage();
        }}
        fullscreenOptions={{ enable: true }}
        style={StyleSheet.absoluteFill}
      />
      {hasFailed ? (
        <View style={[styles.poster, styles.failure]}>
          <Text style={styles.failureText}>The video could not be played.</Text>
          <Button title="Try again" onPress={onRetry ?? retry} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    maxWidth: 720,
    aspectRatio: 16 / 9,
    borderRadius: 12,
    borderCurve: "continuous",
    overflow: "hidden",
    // Stands out from a black screen.
    backgroundColor: "#1c1c1e",
  },
  poster: { flex: 1, alignItems: "center", justifyContent: "center" },
  pressed: { opacity: 0.6 },
  play: {
    alignItems: "center",
    justifyContent: "center",
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#000000a0",
  },
  symbol: { width: 28, height: 28 },
  badge: {
    position: "absolute",
    left: 8,
    bottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: "#000000a0",
  },
  failure: { gap: 4, backgroundColor: "#1c1c1e" },
  failureText: { color: "#ffffff", fontSize: 15 },
  badgeText: { color: "#ffffff", fontSize: 13, fontWeight: "600" },
});
