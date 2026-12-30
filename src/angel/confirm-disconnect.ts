import { Alert } from "react-native";
import { angel } from "./use-angel";

export function confirmDisconnect() {
  Alert.alert(
    "Disconnect from Engelsystem?",
    "Your shifts and the news are removed from this app. You stay signed up for your shifts.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Disconnect",
        style: "destructive",
        onPress: () =>
          angel
            .disconnect()
            .catch(() =>
              Alert.alert(
                "Your data could not be removed",
                "Restart the app and disconnect again.",
              ),
            ),
      },
    ],
  );
}
