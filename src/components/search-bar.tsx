import { Stack } from "expo-router";
import type { ComponentProps } from "react";

export type SearchBarProps = Pick<
  ComponentProps<typeof Stack.SearchBar>,
  "placement" | "hideWhenScrolling"
> & {
  placeholder: string;
  onChangeText: (text: string) => void;
};

/** Adds the system's search field to the screen. */
export function SearchBar({ onChangeText, ...props }: SearchBarProps) {
  return (
    <Stack.SearchBar
      {...props}
      onChangeText={(event) => onChangeText(event.nativeEvent.text)}
      onCancelButtonPress={() => onChangeText("")}
    />
  );
}
