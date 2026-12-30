// Saint Jean Results. React Native (Expo) presentation tier of the
// three-tier architecture (TRS Table 6, Figure 10).
import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "./src/core/auth/AuthContext";
import { I18nProvider } from "./src/core/i18n/i18n";
import { RootNavigator } from "./src/app/navigation/RootNavigator";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <I18nProvider>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
