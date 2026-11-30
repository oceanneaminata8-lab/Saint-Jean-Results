import React from "react";
import { Platform } from "react-native";
import ConnectedApp from "./src/ConnectedApp";
import DemoApp from "./DemoApp";
export default function App() {
  const preview =
    __DEV__ &&
    Platform.OS === "web" &&
    new URLSearchParams(globalThis.location?.search).has("screen");
  return preview ? <DemoApp /> : <ConnectedApp />;
}
