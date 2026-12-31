import { useNavigation, useRouter } from "expo-router";
import { ActionButton } from "@/components/action-button";
import type { Tab } from "@/components/tab";

// Expo Router does not export the type of its stack navigation.
type StackNavigation = { popToTop(): void };

/** Leads from an entry's details to its place in the calendar. */
export function ShowInCalendar({
  tab,
  ...target
}: {
  /** The tab that shows the details. */
  tab: Tab | "angel";
} & ({ session: string } | { shift: string })) {
  const router = useRouter();
  const navigation = useNavigation<StackNavigation>();

  return (
    <ActionButton
      title="Show in calendar"
      symbol="sf:calendar"
      onPress={() => {
        router.dismissTo({ pathname: "/calendar", params: target });
        // The search then opens with its results, not with these details.
        // Together with the change of tabs, iOS would keep the search field on
        // top of the calendar.
        if (tab === "search") {
          requestAnimationFrame(() => navigation.popToTop());
        }
      }}
    />
  );
}
