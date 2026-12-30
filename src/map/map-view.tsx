import { Image } from "expo-image";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  PixelRatio,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { chooseLabels, MAX_LINES, sizeOf } from "./labels";
import type { Bounds, Label } from "./map";
import { createTileServer } from "./tile-server";
import { boundsOf, TILE_PIXELS, type Tile, tileLength, tilesIn } from "./tiles";

// The zooms c3nav has tiles for. Below, the map is so small that a few tiles
// cover all of it.
const MIN_TILE_ZOOM = 0;
const MAX_TILE_ZOOM = 5;
const MAX_ZOOM = 6;
const MAX_FONT_SCALE = 1.6;

// The scroll view's content is laid out at the largest zoom with tiles, since
// React Native rounds positions to whole pixels before the scroll view zooms.
const POINTS_PER_METER = 2 ** MAX_TILE_ZOOM;
const DENSITY = PixelRatio.get();

// Only a few tiles are downloaded at a time. Sharp ones wait until the map has
// almost stopped, so that those passed on the way do not hold up the rest.
const SETTLE_MS = 120;
const COARSER_BY = 2;

const server = createTileServer(Math.random);

// How c3nav draws the ground around the buildings.
const GROUND = "#dcdcdc";

/** What is visible, in steps, so that React only draws after a step. */
type Step = {
  tileZoom: number;
  labelZoom: number;
  /** In tiles from the top left of the map. */
  left: number;
  top: number;
  right: number;
  bottom: number;
};

type Settled = Step & { level: number };

type Props = {
  tileServer: string;
  /** Tiles are stored under it, so that a new one replaces them. */
  version: string;
  bounds: Bounds;
  initialBounds: Bounds;
  level: number;
  labels: Label[];
  isVisible: boolean;
};

/** Zooms with the system's scroll view, which only exists on iOS. */
export function MapView({ isVisible, ...props }: Props) {
  useEffect(() => server.setPaused(!isVisible), [isVisible]);
  const [size, setSize] = useState<{ width: number; height: number }>();

  return (
    <View
      style={styles.map}
      onLayout={({ nativeEvent: { layout } }) => {
        setSize({ width: layout.width, height: layout.height });
      }}
    >
      {size && size.width > 0 && size.height > 0 ? (
        <ZoomableMap
          // The scroll view cannot change its content's size while zoomed.
          key={Object.values(props.bounds).join()}
          {...props}
          size={size}
        />
      ) : null}
    </View>
  );
}

function ZoomableMap({
  tileServer,
  version,
  bounds,
  initialBounds,
  level,
  labels,
  size,
}: Omit<Props, "isVisible"> & { size: { width: number; height: number } }) {
  const width = (bounds.right - bounds.left) * POINTS_PER_METER;
  const height = (bounds.top - bounds.bottom) * POINTS_PER_METER;
  const minScale = Math.min(size.width / width, size.height / height);

  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  // Zero until the scroll view has reported its first position.
  const scale = useSharedValue(0);
  const scrollX = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(({ contentOffset, zoomScale }) => {
    scale.set(zoomScale ?? 1);
    scrollX.set(contentOffset.x);
    scrollY.set(contentOffset.y);
  });

  const [step, setStep] = useState<Step>();
  useAnimatedReaction(
    () => {
      if (scale.get() === 0) return null;
      const zoom = Math.log2(scale.get()) + MAX_TILE_ZOOM;
      const tileZoom = Math.min(
        MAX_TILE_ZOOM,
        // Slightly blurred tiles are hard to notice, and far fewer.
        Math.max(MIN_TILE_ZOOM, Math.floor(zoom + Math.log2(DENSITY) + 0.25)),
      );
      const tileSize =
        TILE_PIXELS * 2 ** (MAX_TILE_ZOOM - tileZoom) * scale.get();
      return {
        tileZoom,
        labelZoom: Math.floor(zoom * 3) / 3,
        left: Math.floor(scrollX.get() / tileSize),
        top: Math.floor(scrollY.get() / tileSize),
        right: Math.ceil((scrollX.get() + size.width) / tileSize),
        bottom: Math.ceil((scrollY.get() + size.height) / tileSize),
      };
    },
    (next, previous) => {
      if (!next) return;
      if (
        next.tileZoom !== previous?.tileZoom ||
        next.labelZoom !== previous.labelZoom ||
        next.left !== previous.left ||
        next.top !== previous.top ||
        next.right !== previous.right ||
        next.bottom !== previous.bottom
      ) {
        scheduleOnRN(setStep, next);
      }
    },
  );

  // iOS also lays out the screen again while the app is in the background.
  const hasStarted = useRef(false);
  const showInitialBounds = () => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    scrollRef.current?.scrollResponderZoomTo({
      x: (initialBounds.left - bounds.left) * POINTS_PER_METER,
      y: (bounds.top - initialBounds.top) * POINTS_PER_METER,
      width: (initialBounds.right - initialBounds.left) * POINTS_PER_METER,
      height: (initialBounds.top - initialBounds.bottom) * POINTS_PER_METER,
      animated: false,
    });
  };

  // The last of these comes with the sharp tiles to show, the one before with
  // those of another zoom, which stay below until the new ones have arrived.
  const [settled, setSettled] = useState<Settled[]>([]);
  useEffect(() => {
    if (!step) return;
    const timer = setTimeout(
      () =>
        setSettled((steps) => [
          ...steps.filter((kept) => kept.tileZoom !== step.tileZoom).slice(-1),
          { ...step, level },
        ]),
      SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [step, level]);

  // Labels reach beyond their points, so those just outside count as well.
  const labelBounds = step
    ? visibleBounds(
        {
          ...step,
          left: step.left - 1,
          top: step.top - 1,
          right: step.right + 1,
          bottom: step.bottom + 1,
        },
        bounds,
      )
    : null;
  const tiles = visibleTiles(step, settled, level, bounds);

  const fontScale = Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
  const labelZoom = step?.labelZoom;
  // The React Compiler does not cache this, and scrolling renders often.
  const chosen = useMemo(
    () =>
      labelZoom === undefined
        ? []
        : chooseLabels(
            labels.filter((label) => label.level === level),
            labelZoom,
            fontScale,
          ),
    [labels, level, labelZoom, fontScale],
  );

  // Keeps labels at their size while the content around them zooms.
  const labelStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 / scale.get() }],
  }));

  return (
    <Animated.ScrollView
      ref={scrollRef}
      style={styles.map}
      contentContainerStyle={{ width, height }}
      minimumZoomScale={minScale}
      maximumZoomScale={2 ** (MAX_ZOOM - MAX_TILE_ZOOM)}
      centerContent
      contentInsetAdjustmentBehavior="never"
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      scrollsToTop={false}
      onLayout={showInitialBounds}
      onScroll={onScroll}
      scrollEventThrottle={1}
    >
      {tiles.map(({ tile, priority }) => {
        const { left, top, right } = boundsOf(tile);
        const address = `${level}/${tile.zoom}/${tile.x}/${tile.y}`;
        // c3nav draws one more pixel on the right and at the bottom, which
        // hides the seams.
        const tileSize =
          ((right - left) * POINTS_PER_METER * (TILE_PIXELS + 1)) / TILE_PIXELS;
        return (
          <TileImage
            key={address}
            url={`${tileServer}${address}.webp`}
            cacheKey={`${tileServer}${address}@${version}`}
            priority={priority}
            position={{
              left: (left - bounds.left) * POINTS_PER_METER,
              top: (bounds.top - top) * POINTS_PER_METER,
              width: tileSize,
              height: tileSize,
            }}
          />
        );
      })}
      {chosen.map((label) => {
        const { point } = label;
        if (!labelBounds || !contains(labelBounds, point)) return null;
        const box = sizeOf(label, fontScale);
        return (
          <Animated.View
            key={label.id}
            style={[
              styles.placed,
              styles.label,
              box,
              {
                left:
                  (point.x - bounds.left) * POINTS_PER_METER - box.width / 2,
                top: (bounds.top - point.y) * POINTS_PER_METER - box.height / 2,
              },
              labelStyle,
            ]}
          >
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              numberOfLines={MAX_LINES}
              style={[styles.text, { fontSize: label.fontSize }]}
            >
              {label.text}
            </Text>
          </Animated.View>
        );
      })}
    </Animated.ScrollView>
  );
}

type Priority = "high" | "normal" | "low";

type TileImageProps = {
  url: string;
  cacheKey: string;
  priority: Priority;
  position: { left: number; top: number; width: number; height: number };
};

/**
 * Tries again after a failed download, which an image does not do by itself.
 * While the server is down, new tiles only show what is stored.
 */
function TileImage({ url, cacheKey, priority, position }: TileImageProps) {
  const image = useRef<Image>(null);
  const [mayLoad, setMayLoad] = useState(() => !server.isDown());
  const [tile] = useState(() =>
    server.createTile(() => {
      setMayLoad(true);
      // Unlike a new image, this keeps an older version of the tile visible.
      image.current?.reloadAsync();
    }),
  );

  useEffect(() => () => tile.stop(), [tile]);

  useEffect(() => {
    if (mayLoad) return;
    let isCurrent = true;
    tile.wait();
    Image.getCachePathAsync(cacheKey).then((path) => {
      if (path && isCurrent) setMayLoad(true);
    });
    return () => {
      isCurrent = false;
    };
  }, [mayLoad, tile, cacheKey]);

  return (
    <Image
      ref={image}
      source={mayLoad ? { uri: url, cacheKey } : null}
      priority={priority}
      onLoad={({ cacheType }) => {
        if (cacheType === "none") tile.succeeded();
        else tile.stop();
      }}
      onError={() => tile.failed()}
      style={[styles.placed, position]}
    />
  );
}

/** In drawing order. Coarse tiles are only seen until sharp ones arrive. */
function visibleTiles(
  step: Step | undefined,
  settled: Settled[],
  level: number,
  bounds: Bounds,
): { tile: Tile; priority: Priority }[] {
  if (!step) return [];
  const coarse = Math.max(MIN_TILE_ZOOM, step.tileZoom - COARSER_BY);
  const tiles: { tile: Tile; priority: Priority }[] = [];
  const add = (area: Bounds, zoom: number, priority: Priority) => {
    for (const tile of tilesIn(area, zoom)) tiles.push({ tile, priority });
  };

  // The coarsest tiles are few, and cover whatever comes into view.
  add(bounds, MIN_TILE_ZOOM, "high");
  const visible = visibleBounds(step, bounds);
  for (let zoom = MIN_TILE_ZOOM + 1; zoom <= coarse; zoom++) {
    add(visible, zoom, "high");
  }
  for (const sharp of settled) {
    const isKept = sharp !== settled.at(-1);
    // Kept tiles only help if they were already loaded for this level.
    if (sharp.tileZoom <= coarse || (isKept && sharp.level !== level)) continue;
    add(
      visibleBounds(sharp, bounds),
      sharp.tileZoom,
      isKept ? "low" : "normal",
    );
  }
  return tiles;
}

/** Within the map. */
function visibleBounds(step: Step, bounds: Bounds): Bounds {
  const length = tileLength(step.tileZoom);
  return {
    left: Math.max(bounds.left, bounds.left + step.left * length),
    top: Math.min(bounds.top, bounds.top - step.top * length),
    right: Math.min(bounds.right, bounds.left + step.right * length),
    bottom: Math.max(bounds.bottom, bounds.top - step.bottom * length),
  };
}

function contains(area: Bounds, { x, y }: { x: number; y: number }) {
  return x >= area.left && x <= area.right && y >= area.bottom && y <= area.top;
}

const styles = StyleSheet.create({
  map: { flex: 1, backgroundColor: GROUND },
  placed: { position: "absolute" },
  label: { justifyContent: "center", pointerEvents: "none" },
  text: {
    textAlign: "center",
    fontWeight: "500",
    // The map is light in dark mode, too.
    color: "#000000",
    textShadowColor: "#ffffff",
    textShadowRadius: 3,
  },
});
