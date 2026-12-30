import { Image } from "expo-image";
import { router, useTheme } from "expo-router";
import type { PropsWithChildren } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { ActionButton } from "@/components/action-button";

type HeadingProps = {
  title: string;
  subtitle: string;
  /** What to share. */
  address: string;
};

export function Heading({ title, subtitle, address }: HeadingProps) {
  const { colors } = useTheme();
  const text = { color: colors.text };
  return (
    <View style={styles.heading}>
      <View style={styles.names}>
        <Text
          selectable
          accessibilityRole="header"
          style={[styles.title, text]}
        >
          {title}
        </Text>
        <Text selectable style={[styles.subtitle, text]}>
          {subtitle}
        </Text>
      </View>
      <IconButton
        label="Share"
        symbol="sf:square.and.arrow.up"
        onPress={() =>
          Share.share({ url: address, message: title }).catch(() => undefined)
        }
      />
      <IconButton
        label="Close"
        symbol="sf:xmark"
        onPress={() => router.dismiss()}
      />
    </View>
  );
}

type IconButtonProps = {
  label: string;
  symbol: `sf:${string}`;
  onPress: () => void;
};

function IconButton({ label, symbol, onPress }: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.icon,
        { backgroundColor: colors.border, opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <Image
        source={symbol}
        tintColor={String(colors.text)}
        style={styles.symbol}
      />
    </Pressable>
  );
}

/** A row of buttons. */
export function Actions({ children }: PropsWithChildren) {
  return <View style={styles.actions}>{children}</View>;
}

export function RetryButton({ onPress }: { onPress: () => void }) {
  return (
    <Actions>
      <ActionButton
        title="Try again"
        symbol="sf:arrow.clockwise"
        onPress={onPress}
      />
    </Actions>
  );
}

type FailureProps = { problem: "unknown" | "failed"; onRetry: () => void };

export function Failure({ problem, onRetry }: FailureProps) {
  const { colors } = useTheme();
  return (
    <>
      <Text style={[styles.failure, { color: colors.text }]}>
        {problem === "unknown"
          ? "c3nav does not know this place."
          : "c3nav could not be reached."}
      </Text>
      {problem === "failed" ? <RetryButton onPress={onRetry} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: "row",
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  names: { flex: 1 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  symbol: { width: 16, height: 16 },
  title: { fontSize: 22, fontWeight: "700" },
  subtitle: { fontSize: 15, opacity: 0.6, marginTop: 2 },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 8,
  },
  failure: {
    marginHorizontal: 16,
    marginTop: 12,
    fontSize: 15,
    opacity: 0.6,
  },
});
