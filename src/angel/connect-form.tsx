import { ClipboardPasteButton, isPasteButtonAvailable } from "expo-clipboard";
import { useTheme } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Button,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { openLink } from "@/components/open-link";
import config from "@/config/config.json";
import { angel } from "./use-angel";

const MESSAGES = {
  unusable: "This is not an API key. Copy only the key, not a link.",
  rejected:
    "The Engelsystem does not accept this API key. It may have been reset.",
  failed: "The Engelsystem could not be reached. Please try again.",
};

/** Asks for the API key, which gives access to the angel's own shifts and the news. */
export function ConnectForm() {
  const { colors } = useTheme();
  const [input, setInput] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<keyof typeof MESSAGES | null>(null);
  const text = { color: colors.text };

  const connect = async (key: string) => {
    if (!/^\w+$/.test(key)) {
      setProblem("unusable");
      return;
    }
    setProblem(null);
    setIsBusy(true);
    // The form is gone once this succeeds.
    setProblem(await angel.connect(key));
    setIsBusy(false);
  };

  return (
    <BesideTabBar>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Text style={[styles.text, text]}>
          See your shifts here and in the Fahrplan. In the Engelsystem settings,
          tap “Show API key”, copy the key and paste it here.
        </Text>
        <Text
          accessibilityRole="link"
          onPress={() => openLink(`${config.engelsystemUrl}/settings/api`)}
          style={[styles.text, { color: colors.primary }]}
        >
          Open Engelsystem settings
        </Text>
        <TextInput
          accessibilityLabel="API key"
          placeholder="API key"
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => connect(input.trim())}
          secureTextEntry
          textContentType="none"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="go"
          style={[styles.field, text, { backgroundColor: colors.card }]}
        />
        {isPasteButtonAvailable && !isBusy ? (
          <ClipboardPasteButton
            acceptedContentTypes={["plain-text"]}
            onPress={(data) => {
              if (data.type !== "text") return;
              setInput(data.text);
              connect(data.text.trim());
            }}
            style={styles.paste}
          />
        ) : null}
        {problem ? (
          <Text style={[styles.text, { color: colors.notification }]}>
            {MESSAGES[problem]}
          </Text>
        ) : null}
        {isBusy ? (
          <ActivityIndicator />
        ) : (
          <Button
            title="Connect"
            disabled={!input.trim()}
            onPress={() => connect(input.trim())}
          />
        )}
        <Text style={[styles.note, text]}>
          The key is kept in the keychain of this device and only sent to the
          Engelsystem.
        </Text>
      </ScrollView>
    </BesideTabBar>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  text: { fontSize: 17 },
  field: { fontSize: 17, padding: 14, borderRadius: 12 },
  paste: { alignSelf: "center", width: 120, height: 44 },
  note: { fontSize: 13, opacity: 0.6 },
});
