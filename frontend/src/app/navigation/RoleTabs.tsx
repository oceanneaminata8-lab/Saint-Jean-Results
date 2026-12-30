// Bottom tabs of each role (Student, Teacher, Results Officer, Course Administrator, Administrator).
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, Keyboard, Platform, Pressable, View, Text, StyleSheet } from "react-native";
import { createBottomTabNavigator, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Icon, IconName, colors } from "../../ui/ui";
import { APP_NAME } from "../../ui/theme";
import { useMe } from "../../core/auth/AuthContext";
import { tr, useLang } from "../../core/i18n/i18n";
import { useReducedMotion } from "../../features/auth/landing/LandingArt";
import type { Role } from "../../domain/types";
import { StudentHomeScreen } from "../../features/student/screens/StudentHomeScreen";
import { MyResultsScreen } from "../../features/student/screens/MyResultsScreen";
import { AcademicStatusScreen } from "../../features/student/screens/AcademicStatusScreen";
import { ProfileScreen } from "../../features/shared/screens/ProfileScreen";
import { ProgrammeScreen } from "../../features/shared/screens/ProgrammeScreen";
import { AssignedCoursesScreen } from "../../features/teacher/screens/AssignedCoursesScreen";
import { AuthorisationsScreen } from "../../features/shared/screens/AuthorisationsScreen";
import { ApprovalQueueScreen } from "../../features/officer/screens/ApprovalQueueScreen";
import { FinalMarksScreen } from "../../features/officer/screens/FinalMarksScreen";
import { PublishPositionScreen } from "../../features/officer/screens/PublishPositionScreen";
import { AdministrationScreen } from "../../features/admin/screens/AdministrationScreen";
import { AccountsScreen } from "../../features/admin/screens/AccountsScreen";
import { AcademicSetupScreen } from "../../features/admin/screens/AcademicSetupScreen";
import { AuditTrailScreen } from "../../features/admin/screens/AuditTrailScreen";
import { CourseManagementScreen } from "../../features/courses/screens/CourseManagementScreen";
import { AttestationsScreen } from "../../features/officer/screens/AttestationsScreen";

type TabSpec = { name: string; title: string; label: string; icon: IconName; component: React.ComponentType<any> };

// Evaluated at render time so the labels follow the language.
const tabs = (role: Role): TabSpec[] => {
  const account: TabSpec = { name: "Account", title: tr("Profile and security", "Profil et sécurité"), label: tr("Account", "Compte"), icon: "person-outline", component: ProfileScreen };
  const courseMgmt: TabSpec = { name: "Courses", title: tr("Course management", "Gestion des cours"), label: tr("Courses", "Cours"), icon: "book-outline", component: CourseManagementScreen };
  switch (role) {
    case "STUDENT":
      return [
        { name: "Home", title: tr("Home", "Accueil"), label: tr("Home", "Accueil"), icon: "home-outline", component: StudentHomeScreen },
        { name: "Results", title: tr("My results", "Mes résultats"), label: tr("Results", "Résultats"), icon: "book-outline", component: MyResultsScreen },
        { name: "Programme", title: tr("My programme", "Mon programme"), label: tr("Programme", "Programme"), icon: "school-outline", component: ProgrammeScreen },
        { name: "Status", title: tr("Academic status", "Situation académique"), label: tr("Status", "Statut"), icon: "stats-chart-outline", component: AcademicStatusScreen },
        account,
      ];
    case "TEACHER":
      return [
        { name: "Courses", title: tr("My assigned courses", "Mes cours attribués"), label: tr("Courses", "Cours"), icon: "book-outline", component: AssignedCoursesScreen },
        { name: "Requests", title: tr("Correction requests", "Demandes de correction"), label: tr("Requests", "Demandes"), icon: "shield-checkmark-outline", component: AuthorisationsScreen },
        account,
      ];
    case "RESULTS_OFFICER":
      return [
        { name: "Approval", title: tr("Approval queue", "File d'approbation"), label: tr("Approval", "Approbation"), icon: "shield-checkmark-outline", component: ApprovalQueueScreen },
        { name: "Finals", title: tr("Final marks", "Notes finales"), label: tr("Finals", "Finales"), icon: "calculator-outline", component: FinalMarksScreen },
        { name: "Ranking", title: tr("Batch positions", "Rangs de la promotion"), label: tr("Ranking", "Classement"), icon: "ribbon-outline", component: PublishPositionScreen },
        { name: "Attestations", title: tr("Attestations of rank", "Attestations de rang"), label: tr("Attestations", "Attestations"), icon: "document-text-outline", component: AttestationsScreen },
        account,
      ];
    case "COURSE_ADMIN":
      return [
        courseMgmt,
        { name: "Programme", title: tr("Programme", "Programme"), label: tr("Programme", "Programme"), icon: "school-outline", component: ProgrammeScreen },
        account,
      ];
    default:
      return [
        { name: "Overview", title: tr("Administration", "Administration"), label: tr("Overview", "Aperçu"), icon: "grid-outline", component: AdministrationScreen },
        { name: "Accounts", title: tr("Accounts", "Comptes"), label: tr("Accounts", "Comptes"), icon: "people-outline", component: AccountsScreen },
        { name: "Academic", title: tr("Academic setup", "Configuration académique"), label: tr("Academic", "Académique"), icon: "calendar-outline", component: AcademicSetupScreen },
        courseMgmt,
        { name: "Audit", title: tr("Audit trail", "Journal d'audit"), label: tr("Audit", "Audit"), icon: "time-outline", component: AuditTrailScreen },
      ];
  }
};

const Tab = createBottomTabNavigator();
// Inactive tab label: 4.5:1 or better on the pale glass bar.
const MUTED = "#4A5E82";

function TabIcon({ icon, size, focused }: { icon: IconName; size: number; focused: boolean }) {
  const focus = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const rotation = useRef(new Animated.Value(0)).current;
  const reduced = useReducedMotion();
  useEffect(() => {
    const useNativeDriver = Platform.OS !== "web";
    Animated.spring(focus, { toValue: focused ? 1 : 0, useNativeDriver, speed: 22, bounciness: 8 }).start();
    // Reduce Motion: keep the focus state, drop the endless halo spin.
    if (!focused || reduced) {
      rotation.stopAnimation();
      rotation.setValue(0);
      return;
    }
    const shimmer = Animated.loop(
      Animated.timing(rotation, { toValue: 1, duration: 8000, easing: Easing.linear, useNativeDriver }),
    );
    shimmer.start();
    return () => shimmer.stop();
  }, [focused, focus, rotation, reduced]);
  const scale = focus.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const lift = focus.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const spin = rotation.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  return (
    <Animated.View style={[styles.tabIcon, { transform: [{ translateY: lift }] }]}>
      <Animated.View pointerEvents="none" style={[styles.tabIconHalo, { opacity: focus, transform: [{ rotate: spin }] }]}>
        <LinearGradient
          colors={["#FFFFFF", "#5BC8FF", "#2671F2", "#B6E9FF", "#FFFFFF"]}
          start={{ x: 0.05, y: 0 }}
          end={{ x: 0.95, y: 1 }}
          style={styles.tabIconHaloGradient}
        />
      </Animated.View>
      <Animated.View style={[styles.tabIconBubble, focused && styles.tabIconBubbleActive, { transform: [{ scale }] }]}>
        {focused && (
          <LinearGradient
            colors={["#5FA9FF", "#2869E8", "#174CC0"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}
        <Icon name={icon} color={focused ? "white" : colors.blue} size={size} />
      </Animated.View>
    </Animated.View>
  );
}

function HeaderLogo() {
  return (
    <Image
      source={require("../../../assets/saint-jean-logo.png")}
      accessibilityLabel={APP_NAME}
      resizeMode="contain"
      style={{ width: 70, height: 34, marginLeft: 14 }}
    />
  );
}

function NotificationBell() {
  useLang();
  const me = useMe();
  const navigation = useNavigation();
  const unread = me.notifications.filter((n) => !n.read).length;
  if (me.user.role !== "STUDENT") return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(`Notifications, ${unread} unread`, `Notifications, ${unread} non lue(s)`)}
      onPress={() => navigation.navigate("Notifications")}
      style={({ pressed }) => [styles.bell, pressed && styles.bellPressed]}
      hitSlop={10}
    >
      <Icon name={unread ? "notifications" : "notifications-outline"} size={22} />
      {unread > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread}</Text>
        </View>
      )}
    </Pressable>
  );
}

// Own tab bar: a floating pill centred on the screen, every tab the same width, icon and label centred in it.
function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  useLang();
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = React.useState(false);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", () => setKeyboard(true));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  if (keyboard) return null;
  return (
    <View pointerEvents="box-none" style={[styles.barWrap, { bottom: Math.max(insets.bottom - 8, 12), paddingHorizontal: 16 + Math.max(insets.left, insets.right) }]}>
      <View style={styles.bar}>
        <LinearGradient
          colors={["rgba(255,255,255,0.94)", "rgba(232,241,255,0.9)", "rgba(220,234,255,0.86)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.tabBarGlass}
        />
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : route.name;
          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={onPress}
              style={styles.barItem}
            >
              {options.tabBarIcon?.({ focused, color: focused ? colors.blue : MUTED, size: 22 })}
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
                style={[styles.barLabel, { color: focused ? colors.blue : MUTED }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function RoleTabs() {
  useLang();
  const me = useMe();
  return (
    <Tab.Navigator
      key={me.user.role}
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerLeft: () => <HeaderLogo />,
        headerRight: () => <NotificationBell />,
        headerTitleStyle: { color: colors.ink, fontWeight: "700", fontSize: 17 },
        headerStyle: { backgroundColor: "rgba(246,249,255,0.88)" },
        headerShadowVisible: false,
      }}
    >
      {tabs(me.user.role).map((t) => (
        <Tab.Screen
          key={t.name}
          name={t.name}
          component={t.component}
          options={{
            title: t.title,
            tabBarLabel: t.label,
            tabBarIcon: ({ size, focused }) => <TabIcon icon={t.icon} size={size} focused={focused} />,
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bell: { marginRight: 16, padding: 6, borderRadius: 16 },
  bellPressed: { backgroundColor: "rgba(24,91,221,0.12)", transform: [{ scale: 0.9 }], boxShadow: "0 0 0 3px rgba(24,91,221,0.1)" },
  barWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  bar: {
    width: "100%",
    maxWidth: 680,
    minHeight: 74,
    flexDirection: "row",
    alignItems: "stretch",
    borderRadius: 30,
    boxShadow: "0 12px 30px rgba(24,67,145,0.18), 0 3px 8px rgba(24,67,145,0.08)",
  },
  barItem: { flex: 1, minHeight: 74, paddingVertical: 4, alignItems: "center", justifyContent: "center", gap: 1 },
  barLabel: { fontSize: 11, fontWeight: "700", textAlign: "center" },
  tabBarGlass: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderRadius: 30, borderWidth: 1, borderColor: "rgba(255,255,255,0.96)" },
  tabIcon: { width: 54, height: 46, alignItems: "center", justifyContent: "center" },
  tabIconHalo: { position: "absolute", top: 0, width: 46, height: 46, borderRadius: 23 },
  tabIconHaloGradient: { flex: 1, borderRadius: 23 },
  tabIconBubble: { width: 38, height: 38, borderRadius: 14, alignItems: "center", justifyContent: "center", overflow: "hidden", backgroundColor: "rgba(237,244,255,0.86)", borderWidth: 1, borderColor: "rgba(78,133,236,0.42)", boxShadow: "0 3px 9px rgba(24,91,221,0.12)" },
  tabIconBubbleActive: { borderColor: "rgba(255,255,255,0.82)", boxShadow: "0 5px 14px rgba(27,87,206,0.34), inset 0 1px 0 rgba(255,255,255,0.34)" },
  badge: {
    position: "absolute",
    top: -2,
    right: -4,
    backgroundColor: colors.danger,
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { color: "white", fontSize: 11, fontWeight: "700" },
});
