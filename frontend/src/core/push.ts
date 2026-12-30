// Phone notifications. Expo Go cannot receive remote notifications on Android, and a build needs
// an EAS project id (`eas init`): without them this does nothing and the in-app updates still work.
import Constants from "expo-constants";
import { Platform } from "react-native";
import { me } from "./api/endpoints";
import { tr } from "./i18n/i18n";

let registered: string | null = null;

export async function registerPush() {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (Platform.OS === "web" || Constants.executionEnvironment === "storeClient" || !projectId) return;
  try {
    const push = await import("expo-notifications");
    push.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    // Android asks for the permission only once a channel exists.
    if (Platform.OS === "android")
      await push.setNotificationChannelAsync("default", { name: tr("Results", "Résultats"), importance: push.AndroidImportance.DEFAULT });
    if (!(await push.requestPermissionsAsync()).granted) return;
    const { data } = await push.getExpoPushTokenAsync({ projectId });
    await me.setPushToken(data, true);
    registered = data;
  } catch (error) {
    console.warn("Push registration failed:", (error as Error).message);
  }
}

// Before signing out: the next user of this phone must not receive these updates.
export async function unregisterPush() {
  if (!registered) return;
  await me.setPushToken(registered, false).catch(() => {});
  registered = null;
}
