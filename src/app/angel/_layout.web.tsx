import { Redirect } from "expo-router";

/** The web version has no angel shifts. */
export default function AngelLayout() {
  return <Redirect href="/" />;
}
