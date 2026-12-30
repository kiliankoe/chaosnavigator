import { useNavigation } from "expo-router";
import { useEffect, useState } from "react";
import { Keyboard } from "react-native";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { SHEET_DETENTS } from "@/map/layout";
import { PlaceDetails } from "@/map/place-details";

type SheetNavigation = {
  addListener(
    event: "sheetDetentChange",
    listener: (event: { data: { index: number } }) => void,
  ): () => void;
};

export default function PlaceScreen() {
  const navigation = useNavigation<SheetNavigation>();
  const [isExpanded, setIsExpanded] = useState(false);
  useEffect(
    () =>
      navigation.addListener("sheetDetentChange", ({ data }) =>
        setIsExpanded(data.index === SHEET_DETENTS.length - 1),
      ),
    [navigation],
  );

  // The keyboard also expands the sheet, which is not reported.
  const [hasKeyboard, setHasKeyboard] = useState(false);
  useEffect(() => {
    const subscriptions = [
      Keyboard.addListener("keyboardWillShow", () => setHasKeyboard(true)),
      Keyboard.addListener("keyboardWillHide", () => setHasKeyboard(false)),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, []);

  // Only then does the sheet reach the clock of a folded iPhone Duo.
  return (
    <BesideTabBar isActive={isExpanded || hasKeyboard}>
      <PlaceDetails />
    </BesideTabBar>
  );
}
