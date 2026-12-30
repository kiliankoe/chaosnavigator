import { Link } from "expo-router";
import type { ReactNode } from "react";
import {
  type StyleProp,
  StyleSheet,
  TouchableOpacity,
  type ViewStyle,
} from "react-native";
import type { Tab } from "@/components/tab";
import { toggleFavorite, useIsFavorite } from "@/favorites/use-favorites";
import type { Session } from "@/schedule/schedule";

/** Opens the details of a session, and a menu on a long press. */
export function SessionLink({
  session,
  tab,
  label,
  style,
  children,
}: {
  session: Session;
  /** The tab whose stack opens the details. */
  tab: Tab;
  /** Replaces the texts inside for VoiceOver. */
  label?: string;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const isFavorite = useIsFavorite(session.id);

  return (
    <Link
      asChild
      push
      href={{ pathname: `/${tab}/[id]`, params: { id: session.id } }}
    >
      <Link.Trigger>
        {/* Link only takes a plain style, not the function of a Pressable. */}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={label}
          activeOpacity={0.5}
          style={StyleSheet.flatten(style)}
        >
          {children}
        </TouchableOpacity>
      </Link.Trigger>
      <Link.Menu>
        <Link.MenuAction
          icon={isFavorite ? "star.slash" : "star"}
          onPress={() => toggleFavorite(session.id)}
        >
          {isFavorite ? "Remove from favorites" : "Add to favorites"}
        </Link.MenuAction>
      </Link.Menu>
    </Link>
  );
}
