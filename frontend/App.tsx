// Saint Jean Results — React Native (Expo) client. Presentation tier of the
// three-tier architecture (TRS Table 6, Figure 10).
import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/core/auth/AuthContext";
import { RootNavigator } from "./src/app/navigation/RootNavigator";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
