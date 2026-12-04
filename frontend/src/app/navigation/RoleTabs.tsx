// Bottom tabs of each role (Student, Teacher, Results Officer, Course Administrator, Administrator).
import React from "react";
import { Image, Pressable, View, Text, StyleSheet } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import { Icon, IconName, colors } from "../../ui/ui";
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

function HeaderLogo() {
  return (
    <Image
      source={require("../../../assets/saint-jean-logo.png")}
      accessibilityLabel="Saint Jean Ingénieur"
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
      accessibilityLabel={`Notifications, ${unread} unread`}
      onPress={() => navigation.navigate("Notifications")}
      style={styles.bell}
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
  return (
    <Tab.Navigator
      screenOptions={{
        headerLeft: () => <HeaderLogo />,
        headerRight: () => <NotificationBell />,
        headerTitleStyle: { color: colors.ink, fontWeight: "700", fontSize: 17 },
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarStyle: { borderTopColor: colors.border, minHeight: 60, paddingTop: 4 },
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
            tabBarIcon: ({ color, size }) => <Icon name={t.icon} color={color} size={size} />,
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bell: { marginRight: 16, padding: 4 },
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
