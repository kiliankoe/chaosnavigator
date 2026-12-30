import type { PropsWithChildren } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-screens/experimental";

/** Keeps text clear of the tab bar, which is at the side on iPhone Duo. */
export function BesideTabBar({
  children,
  isActive = true,
}: PropsWithChildren<{ isActive?: boolean }>) {
  return (
    <SafeAreaView
      edges={{ left: isActive, right: isActive }}
      style={styles.container}
    >
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ container: { flex: 1 } });
