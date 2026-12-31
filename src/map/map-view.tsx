import { Image } from "expo-image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  PixelRatio,
  Pressable,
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
import { useMapColors } from "./colors";
import { GridLines, GridNames } from "./grid-view";
import { chooseLabels, LINE_HEIGHT, linesOf, sizeOf } from "./labels";
import { SHEET_HEIGHT } from "./layout";
import type { Bounds, Grid, Label, Level, Place, Point } from "./map";
import type { Route } from "./route";
import { RouteLine } from "./route-line";
import { findPlace, isOn, type Selection } from "./selection";
import { openRestrictedTiles } from "./tile-access";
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

const openTiles = createTileServer(Math.random);
// Without c3nav's permission they fail while the others are fine.
const restrictedTiles = createTileServer(Math.random);

/** A place is shown together with at least this much around it. */
const SURROUNDINGS_METERS = 60;
/** Zoomed out further, the place around a point cannot be told. */
const MIN_POINT_SCALE = 2;
const PIN = { width: 30, height: 44 };
/** For selected places that have no label otherwise. */
const DEFAULT_FONT_SIZE = 16;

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
  grid: Grid | null;
  level: Level;
  places: Place[];
  /** Gets a marker. */
  selection: Selection | null;
  /** What to move to when it changes. */
  focus: Selection | null;
  route: Route | null;
  isVisible: boolean;
  onPress: (point: Point) => void;
  /** Called with the slug of a place whose label was tapped. */
  onPressPlace: (slug: string) => void;
};

/** Zooms with the system's scroll view, which only exists on iOS. */
export function MapView({ isVisible, ...props }: Props) {
  useEffect(() => {
    openTiles.setPaused(!isVisible);
    restrictedTiles.setPaused(!isVisible);
  }, [isVisible]);
  // iOS does not finish movements that start while the tab is still changing.
  const [canAnimate, setCanAnimate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setCanAnimate(isVisible), 500);
    return () => clearTimeout(timer);
  }, [isVisible]);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const { ground } = useMapColors();

  return (
    <View
      style={[styles.map, { backgroundColor: ground }]}
      onLayout={({ nativeEvent: { layout } }) => {
        setSize({ width: layout.width, height: layout.height });
      }}
    >
      {size && size.width > 0 && size.height > 0 ? (
        <ZoomableMap
          // The scroll view cannot change its content's size while zoomed.
          key={Object.values(props.bounds).join()}
          {...props}
          isVisible={isVisible}
          canAnimate={canAnimate}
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
  grid,
  level,
  places,
  selection,
  focus,
  route,
  onPress,
  onPressPlace,
  isVisible,
  canAnimate,
  size,
}: Props & {
  canAnimate: boolean;
  size: { width: number; height: number };
}) {
  const colors = useMapColors();
  // c3nav veils the level below those in between, such as "0.5".
  const isVeiled = /^-?\d+\.\d+$/.test(level.index);
  const darkPrefix = colors.isDark
    ? isVeiled
      ? "dark-veiled-"
      : "dark-"
    : null;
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
  const [hasStarted, setHasStarted] = useState(false);
  const zoomTo = useCallback(
    ({ left, right, top, bottom }: Bounds, animated: boolean) => {
      const zoom = () =>
        scrollRef.current?.scrollResponderZoomTo(
          {
            x: (left - bounds.left) * POINTS_PER_METER,
            y: (bounds.top - top) * POINTS_PER_METER,
            width: (right - left) * POINTS_PER_METER,
            height: (top - bottom) * POINTS_PER_METER,
            animated,
          },
          // React Native ignores the one above.
          animated,
        );
      zoom();
      // Without an animation, iOS only gets the position right if the zoom
      // stays the same.
      if (!animated) zoom();
    },
    [scrollRef, bounds],
  );
  const showInitialBounds = () => {
    if (hasStarted) return;
    zoomTo(initialBounds, false);
    setHasStarted(true);
  };

  // Once per place and width, since people look around while its sheet is open.
  const revealed = useRef<{ slug?: string; width: number }>(undefined);
  useEffect(() => {
    if (!hasStarted || !isVisible) return;
    const { slug, width: shownWidth } = revealed.current ?? {};
    const isSameSize =
      // In the background, iOS also tries other sizes.
      shownWidth === size.width || AppState.currentState !== "active";
    if (focus?.slug === slug && isSameSize) return;
    revealed.current = { slug: focus?.slug, width: size.width };
    if (!focus) return;
    // In points per meter.
    const current = scale.get() * POINTS_PER_METER;
    const { x, y } = focus.position.point;
    // The sheet covers the rest.
    const freeHeight = size.height * (1 - SHEET_HEIGHT);
    let next = Math.max(current, MIN_POINT_SCALE);
    if (focus.bounds) {
      const { left, right, top, bottom } = focus.bounds;
      next = Math.min(
        size.width / (right - left + SURROUNDINGS_METERS),
        freeHeight / (top - bottom + SURROUNDINGS_METERS),
      );
    } else if (current >= MIN_POINT_SCALE) {
      const screenX = (x - bounds.left) * current - scrollX.get();
      const screenY = (bounds.top - y) * current - scrollY.get();
      const isFree =
        screenX > PIN.width &&
        screenX < size.width - PIN.width &&
        screenY > PIN.height &&
        screenY < freeHeight;
      if (isFree) return;
    }
    const left = x - size.width / 2 / next;
    const top = y + freeHeight / 2 / next;
    zoomTo(
      {
        left,
        top,
        right: left + size.width / next,
        bottom: top - size.height / next,
      },
      canAnimate,
    );
  }, [
    hasStarted,
    isVisible,
    canAnimate,
    focus,
    size,
    bounds,
    zoomTo,
    scale,
    scrollX,
    scrollY,
  ]);

  // The last of these comes with the sharp tiles to show, the one before with
  // those of another zoom, which stay below until the new ones have arrived.
  const [settled, setSettled] = useState<Settled[]>([]);
  useEffect(() => {
    if (!step) return;
    const timer = setTimeout(
      () =>
        setSettled((steps) => [
          ...steps.filter((kept) => kept.tileZoom !== step.tileZoom).slice(-1),
          { ...step, level: level.id },
        ]),
      SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [step, level.id]);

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
  const tiles = visibleTiles(step, settled, level.id, bounds);

  const fontScale = Math.min(useWindowDimensions().fontScale, MAX_FONT_SCALE);
  const labelZoom = step?.labelZoom;
  const selectedId = selection && findPlace(selection.slug, places)?.id;
  // The React Compiler does not cache this, and scrolling renders often.
  const chosen = useMemo(() => {
    if (labelZoom === undefined) return [];
    const labels = places.flatMap(({ id, title, label, position }): Label[] => {
      if (!position || !isOn(level, position.level)) return [];
      if (id !== selectedId) return label ? [label] : [];
      // Before all others, and also if it has no label otherwise.
      return [
        {
          id,
          ...position,
          text: label?.text ?? title,
          fontSize: label?.fontSize ?? DEFAULT_FONT_SIZE,
          minZoom: Number.NEGATIVE_INFINITY,
          maxZoom: Number.POSITIVE_INFINITY,
        },
      ];
    });
    return chooseLabels(labels, labelZoom, fontScale);
  }, [places, selectedId, level, labelZoom, fontScale]);

  // Keeps labels at their size while the content around them zooms.
  const labelStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 / scale.get() }],
  }));

  // iOS reports a pinch as a tap, too.
  const pressedAt = useRef<number[]>([]);
  const position = () => [scale.get(), scrollX.get(), scrollY.get()];

  // Labels keep their size, so a tap is compared in points.
  const press = (point: Point) => {
    const pointsPerMeter = scale.get() * POINTS_PER_METER;
    const label = chosen.find((candidate) => {
      const { width, height } = sizeOf(candidate, fontScale);
      const { x, y } = candidate.point;
      return (
        Math.abs(x - point.x) * pointsPerMeter < width / 2 &&
        Math.abs(y - point.y) * pointsPerMeter < height / 2
      );
    });
    const place = places.find(({ id }) => id === label?.id);
    if (place) onPressPlace(place.slug);
    else onPress(point);
  };
  const marker =
    selection?.position.level === level.id ? selection.position.point : null;
  const markedLabel = chosen.find(({ id }) => id === selectedId);
  // Above the name of the place.
  const markerHeight =
    PIN.height + (markedLabel ? sizeOf(markedLabel, fontScale).height / 2 : 0);

  return (
    <>
      <Animated.ScrollView
        ref={scrollRef}
        style={[styles.map, { backgroundColor: colors.ground }]}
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
          const address = `${level.id}/${tile.zoom}/${tile.x}/${tile.y}`;
          // c3nav draws one more pixel on the right and at the bottom, which
          // hides the seams.
          const tileSize =
            ((right - left) * POINTS_PER_METER * (TILE_PIXELS + 1)) /
            TILE_PIXELS;
          return (
            <TileImage
              key={address}
              url={`${tileServer}${address}.webp`}
              cacheKey={`${tileServer}${address}@${version}`}
              isRestricted={level.isRestricted}
              darkPrefix={darkPrefix}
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
        {grid ? (
          <GridLines
            {...{ grid, bounds, scale }}
            pointsPerMeter={POINTS_PER_METER}
          />
        ) : null}
        {route ? (
          <RouteLine
            path={route.path}
            {...{ level, bounds, scale }}
            pointsPerMeter={POINTS_PER_METER}
          />
        ) : null}
        {chosen.map((label) => {
          const { point } = label;
          if (!labelBounds || !contains(labelBounds, point)) return null;
          const box = sizeOf(label, fontScale);
          return (
            <Animated.View
              key={label.id}
              accessible
              accessibilityRole="button"
              accessibilityLabel={label.text}
              onAccessibilityTap={() => press(point)}
              style={[
                styles.placed,
                styles.label,
                box,
                {
                  left:
                    (point.x - bounds.left) * POINTS_PER_METER - box.width / 2,
                  top:
                    (bounds.top - point.y) * POINTS_PER_METER - box.height / 2,
                },
                labelStyle,
              ]}
            >
              {linesOf(label.text).map((line, index) => (
                <Text
                  // biome-ignore lint/suspicious/noArrayIndexKey: Lines can repeat and never move.
                  key={index}
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  numberOfLines={1}
                  style={[
                    styles.text,
                    {
                      color: colors.label,
                      backgroundColor: colors.labelBackground,
                      fontSize: label.fontSize,
                      lineHeight: label.fontSize * LINE_HEIGHT,
                    },
                  ]}
                >
                  {line}
                </Text>
              ))}
            </Animated.View>
          );
        })}
        {marker ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.placed,
              styles.marker,
              {
                height: markerHeight,
                left:
                  (marker.x - bounds.left) * POINTS_PER_METER - PIN.width / 2,
                top: (bounds.top - marker.y) * POINTS_PER_METER - markerHeight,
              },
              labelStyle,
            ]}
          >
            <Image source={require("../../assets/pin.svg")} style={PIN} />
          </Animated.View>
        ) : null}
        <Pressable
          accessible={false}
          onPressIn={() => {
            pressedAt.current = position();
          }}
          onPress={({ nativeEvent: { locationX, locationY } }) => {
            if (position().join() !== pressedAt.current.join()) return;
            press({
              x: bounds.left + locationX / POINTS_PER_METER,
              y: bounds.top - locationY / POINTS_PER_METER,
            });
          }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.ScrollView>
      {grid ? (
        <GridNames
          {...{ grid, bounds, scale, scrollX, scrollY }}
          pointsPerMeter={POINTS_PER_METER}
        />
      ) : null}
    </>
  );
}

type Priority = "high" | "normal" | "low";

type TileImageProps = {
  url: string;
  cacheKey: string;
  isRestricted: boolean;
  /** Leads to the loader in `modules/dark-tiles`, null for a light map. */
  darkPrefix: string | null;
  priority: Priority;
  position: { left: number; top: number; width: number; height: number };
};

/**
 * Tries again after a failed download, which an image does not do by itself.
 * While the server is down, new tiles only show what is stored.
 */
function TileImage({
  url,
  cacheKey,
  isRestricted,
  darkPrefix,
  priority,
  position,
}: TileImageProps) {
  const server = isRestricted ? restrictedTiles : openTiles;
  const isDark = darkPrefix !== null;
  const prefix = darkPrefix ?? "";
  const image = useRef<Image>(null);
  const isGone = useRef(false);
  const [mayLoad, setMayLoad] = useState(
    () => !isRestricted && !server.isDown(),
  );
  const [tile] = useState(() =>
    server.createTile(async () => {
      const isOpen = !isRestricted || (await openRestrictedTiles());
      if (isGone.current) return;
      if (!isOpen) {
        tile.failed();
        return;
      }
      setMayLoad(true);
      // Unlike a new image, this keeps an older version of the tile visible.
      image.current?.reloadAsync();
    }),
  );

  const hasFailed = useRef(false);
  useEffect(() => {
    isGone.current = false;
    hasFailed.current = false;
    return () => {
      isGone.current = true;
      tile.stop();
    };
  }, [tile]);

  useEffect(() => {
    if (mayLoad || hasFailed.current) return;
    let isCurrent = true;
    Image.getCachePathAsync(cacheKey).then((path) => {
      if (!isCurrent) return;
      if (path) setMayLoad(true);
      else tile.wait();
    });
    return () => {
      isCurrent = false;
    };
  }, [mayLoad, tile, cacheKey]);

  // Dark tiles only tell this by their progress.
  const hasProgress = useRef(false);

  return (
    <Image
      ref={image}
      source={
        mayLoad
          ? { uri: `${prefix}${url}`, cacheKey: `${prefix}${cacheKey}` }
          : null
      }
      // The module stores the light original instead.
      cachePolicy={isDark ? "none" : "disk"}
      priority={priority}
      onProgress={() => {
        hasProgress.current = true;
      }}
      onLoad={({ cacheType }) => {
        const isDownloaded = isDark
          ? hasProgress.current
          : cacheType === "none";
        hasProgress.current = false;
        if (isDownloaded) tile.succeeded();
        else tile.stop();
      }}
      onError={() => {
        hasFailed.current = true;
        tile.failed();
        // Any change to an image with a source would request it at once.
        setMayLoad(false);
      }}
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
  map: { flex: 1 },
  placed: { position: "absolute" },
  marker: {
    width: PIN.width,
    transformOrigin: "bottom",
    shadowColor: "#000000",
    shadowOpacity: 0.3,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  label: {
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },
  text: {
    paddingHorizontal: 2,
  },
});
