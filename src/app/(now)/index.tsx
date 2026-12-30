import { Stack, useRouter } from "expo-router";
import { Placeholder } from "@/components/placeholder";

export default function NowScreen() {
  const router = useRouter();

  return (
    <>
      {/* The iPhone shows five tabs at most, and search is one of them. */}
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          icon="ellipsis"
          accessibilityLabel="More"
          onPress={() => router.push("/more")}
        />
      </Stack.Toolbar>
      <Placeholder text="What is on, and what is next for you." />
    </>
  );
}
