import { useTheme } from "expo-router";
import { EnrichedMarkdownText } from "react-native-enriched-markdown";
import { openLink } from "./open-link";

export function Markdown({
  children,
  base,
}: {
  children: string;
  /** The page that relative links start from. */
  base?: string | null;
}) {
  const { colors } = useTheme();
  // The theme's colors are plain strings, its type also allows platform colors.
  const color = String(colors.text);
  const body = { fontSize: 17, lineHeight: 24, color };
  const heading = { fontSize: 20, lineHeight: 26, color };

  return (
    <EnrichedMarkdownText
      markdown={children}
      markdownStyle={{
        paragraph: body,
        list: body,
        blockquote: body,
        link: { color: String(colors.primary) },
        h1: heading,
        h2: heading,
        h3: heading,
        h4: heading,
        h5: heading,
        h6: heading,
      }}
      onLinkPress={({ url }) => openLink(url, base)}
    />
  );
}
