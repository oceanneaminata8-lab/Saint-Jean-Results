// Bottom tabs of each role (Student, Teacher, Results Officer, Course Administrator, Administrator).
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Image, Platform, Pressable, View, Text, StyleSheet, useWindowDimensions } from "react-native";
import { createBottomTabNavigator, type BottomTabBarButtonProps } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Icon, IconName, colors } from "../../ui/ui";
import { APP_NAME } from "../../ui/theme";
import { useMe } from "../../core/auth/AuthContext";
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

type TabSpec = { name: string; title: string; icon: IconName; component: React.ComponentType<any> };

const TABS: Record<Role, TabSpec[]> = {
  STUDENT: [
    { name: "Home", title: "Home", icon: "home-outline", component: StudentHomeScreen },
    { name: "Results", title: "My results", icon: "book-outline", component: MyResultsScreen },
    { name: "Programme", title: "My programme", icon: "school-outline", component: ProgrammeScreen },
    { name: "Status", title: "Academic status", icon: "stats-chart-outline", component: AcademicStatusScreen },
    { name: "Account", title: "Profile and security", icon: "person-outline", component: ProfileScreen },
  ],
  TEACHER: [
    { name: "Courses", title: "My assigned courses", icon: "book-outline", component: AssignedCoursesScreen },
    { name: "Requests", title: "Correction requests", icon: "shield-checkmark-outline", component: AuthorisationsScreen },
    { name: "Account", title: "Profile and security", icon: "person-outline", component: ProfileScreen },
  ],
  RESULTS_OFFICER: [
    { name: "Approval", title: "Approval queue", icon: "shield-checkmark-outline", component: ApprovalQueueScreen },
    { name: "Finals", title: "Final marks", icon: "calculator-outline", component: FinalMarksScreen },
    { name: "Ranking", title: "Batch positions", icon: "ribbon-outline", component: PublishPositionScreen },
    { name: "Attestations", title: "Attestations of rank", icon: "document-text-outline", component: AttestationsScreen },
    { name: "Account", title: "Profile and security", icon: "person-outline", component: ProfileScreen },
  ],
  COURSE_ADMIN: [
    { name: "Courses", title: "Course management", icon: "book-outline", component: CourseManagementScreen },
    { name: "Programme", title: "Programme", icon: "school-outline", component: ProgrammeScreen },
    { name: "Account", title: "Profile and security", icon: "person-outline", component: ProfileScreen },
  ],
  ADMIN: [
    { name: "Overview", title: "Administration", icon: "grid-outline", component: AdministrationScreen },
    { name: "Accounts", title: "Accounts", icon: "people-outline", component: AccountsScreen },
    { name: "Academic", title: "Academic setup", icon: "calendar-outline", component: AcademicSetupScreen },
    { name: "Courses", title: "Course management", icon: "book-outline", component: CourseManagementScreen },
    { name: "Audit", title: "Audit trail", icon: "time-outline", component: AuditTrailScreen },
  ],
};

const Tab = createBottomTabNavigator();

function TabIcon({ icon, size, focused }: { icon: IconName; size: number; focused: boolean }) {
  const focus = useRef(new Animated.Value(focused ? 1 : 0)).current;
  const rotation = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const useNativeDriver = Platform.OS !== "web";
    Animated.spring(focus, { toValue: focused ? 1 : 0, useNativeDriver, speed: 22, bounciness: 8 }).start();
    if (!focused) {
      rotation.stopAnimation();
      rotation.setValue(0);
      return;
    }
    const shimmer = Animated.loop(
      Animated.timing(rotation, { toValue: 1, duration: 8000, easing: Easing.linear, useNativeDriver }),
    );
    shimmer.start();
    return () => shimmer.stop();
  }, [focused, focus, rotation]);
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

function TabBarButton({ style, ...props }: BottomTabBarButtonProps) {
  const [hovered, setHovered] = React.useState(false);
  return (
    <Pressable
      {...props}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[style, hovered && styles.tabButtonHovered]}
    />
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
  const me = useMe();
  const navigation = useNavigation();
  const unread = me.notifications.filter((n) => !n.read).length;
  if (me.user.role !== "STUDENT") return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Notifications, ${unread} unread`}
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

export function RoleTabs() {
  const me = useMe();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const safeWidth = width - insets.left - insets.right;
  const tabBarWidth = Math.min(Math.max(safeWidth - 32, 0), 680);
  const tabBarLeft = insets.left + (safeWidth - tabBarWidth) / 2;
  return (
    <Tab.Navigator
      screenOptions={{
        headerLeft: () => <HeaderLogo />,
        headerRight: () => <NotificationBell />,
        headerTitleStyle: { color: colors.ink, fontWeight: "700", fontSize: 17 },
        headerStyle: { backgroundColor: "rgba(246,249,255,0.88)" },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: "#667A9D",
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", marginTop: 2 },
        // Large phone font sizes must not cut labels ("Programme") or push the icons off centre.
        tabBarAllowFontScaling: false,
        tabBarItemStyle: { paddingVertical: 0, paddingHorizontal: 0, alignItems: "center", justifyContent: "center" },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          position: "absolute",
          bottom: Math.max(insets.bottom - 8, 12),
          left: tabBarLeft,
          right: undefined,
          width: tabBarWidth,
          height: 78,
          paddingTop: 7,
          paddingBottom: 7,
          backgroundColor: "transparent",
          borderTopWidth: 0,
          borderRadius: 30,
          elevation: 0,
          boxShadow: "0 12px 30px rgba(24,67,145,0.18), 0 3px 8px rgba(24,67,145,0.08)",
        },
        tabBarBackground: () => (
          <LinearGradient
            colors={["rgba(255,255,255,0.94)", "rgba(232,241,255,0.9)", "rgba(220,234,255,0.86)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.tabBarGlass}
          />
        ),
      }}
    >
      {TABS[me.user.role].map((t) => (
        <Tab.Screen
          key={t.name}
          name={t.name}
          component={t.component}
          options={{
            title: t.title,
            tabBarLabel: t.title.split(" ")[0] === "Profile" ? "Account" : t.name,
            tabBarIcon: ({ size, focused }) => <TabIcon icon={t.icon} size={size} focused={focused} />,
            tabBarButton: (props) => <TabBarButton {...props} />,
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bell: { marginRight: 16, padding: 6, borderRadius: 16 },
  bellPressed: { backgroundColor: "rgba(24,91,221,0.12)", transform: [{ scale: 0.9 }], boxShadow: "0 0 0 3px rgba(24,91,221,0.1)" },
  tabButtonHovered: { backgroundColor: "rgba(24,91,221,0.09)", borderRadius: 20, boxShadow: "0 0 0 1px rgba(24,91,221,0.14)" },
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
