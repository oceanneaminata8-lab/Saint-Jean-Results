// Root navigation: authentication screens when signed out; role tabs and the
// detail screens when signed in. The Android back button follows the stack.
import React from "react";
import { ActivityIndicator, Image, View } from "react-native";
import { DefaultTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "../../core/auth/AuthContext";
import { AcademicProvider } from "../../core/academic/AcademicContext";
import { colors } from "../../ui/theme";
import type { RootStackParamList } from "./types";
import { RoleTabs } from "./RoleTabs";
import { WelcomeScreen } from "../../features/auth/screens/WelcomeScreen";
import { SignInScreen } from "../../features/auth/screens/SignInScreen";
import { RequestCodeScreen } from "../../features/auth/screens/RequestCodeScreen";
import { VerifyCodeScreen } from "../../features/auth/screens/VerifyCodeScreen";
import { SetPasswordScreen } from "../../features/auth/screens/SetPasswordScreen";
import { CourseResultsScreen } from "../../features/student/screens/CourseResultsScreen";
import { NormalSessionScreen } from "../../features/student/screens/NormalSessionScreen";
import { FinalResultsScreen } from "../../features/student/screens/FinalResultsScreen";
import { ReportIssueScreen } from "../../features/student/screens/ReportIssueScreen";
import { NotificationsScreen } from "../../features/shared/screens/NotificationsScreen";
import { ChangePasswordScreen } from "../../features/shared/screens/ChangePasswordScreen";
import { ProfileScreen } from "../../features/shared/screens/ProfileScreen";
import { ProgrammeScreen } from "../../features/shared/screens/ProgrammeScreen";
import { CorrectMarkScreen } from "../../features/shared/screens/CorrectMarkScreen";
import { AuthorisationsScreen } from "../../features/shared/screens/AuthorisationsScreen";
import { EnterMarksScreen } from "../../features/teacher/screens/EnterMarksScreen";
import { ReviewSubmissionScreen } from "../../features/officer/screens/ReviewSubmissionScreen";
import { PublishResultsScreen } from "../../features/officer/screens/PublishResultsScreen";
import { StudentEnquiriesScreen } from "../../features/officer/screens/StudentEnquiriesScreen";
import { AccountsScreen } from "../../features/admin/screens/AccountsScreen";
import { DevMailboxScreen } from "../../features/admin/screens/DevMailboxScreen";
import { AttestationsScreen } from "../../features/officer/screens/AttestationsScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: colors.blue, background: colors.bg, text: colors.ink } };
const screenOptions = {
  headerTintColor: colors.blue,
  headerTitleStyle: { color: colors.ink, fontWeight: "700" as const },
  headerStyle: { backgroundColor: "rgba(255,255,255,0.88)" },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};

function Splash() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 20, backgroundColor: colors.bg }}>
      <Image source={require("../../../assets/saint-jean-logo.png")} style={{ width: 180, height: 88 }} resizeMode="contain" />
      <ActivityIndicator color={colors.blue} />
    </View>
  );
}

export function RootNavigator() {
  const { status } = useAuth();
  if (status === "restoring") return <Splash />;
  return (
    <NavigationContainer theme={theme}>
      {status === "signedOut" ? (
        <Stack.Navigator screenOptions={screenOptions}>
          <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="SignIn" component={SignInScreen} options={{ headerShown: false }} />
          <Stack.Screen name="RequestCode" component={RequestCodeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="VerifyCode" component={VerifyCodeScreen} options={{ headerShown: false }} />
          <Stack.Screen name="SetPassword" component={SetPasswordScreen} options={{ headerShown: false }} />
        </Stack.Navigator>
      ) : (
        <AcademicProvider>
          <Stack.Navigator screenOptions={screenOptions}>
            <Stack.Screen name="Tabs" component={RoleTabs} options={{ headerShown: false }} />
            <Stack.Screen name="CourseResults" component={CourseResultsScreen} options={{ title: "Course results" }} />
            <Stack.Screen name="NormalSession" component={NormalSessionScreen} options={{ title: "Normal session" }} />
            <Stack.Screen name="FinalResults" component={FinalResultsScreen} options={{ title: "Final results" }} />
            <Stack.Screen name="ReportIssue" component={ReportIssueScreen} options={{ title: "Report a mark issue" }} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: "Change password" }} />
            <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: "Profile and security" }} />
            <Stack.Screen name="Programme" component={ProgrammeScreen} options={{ title: "Programme" }} />
            <Stack.Screen name="EnterMarks" component={EnterMarksScreen} options={{ title: "Enter marks" }} />
            <Stack.Screen name="CorrectMark" component={CorrectMarkScreen} options={{ title: "Correct a mark" }} />
            <Stack.Screen name="ReviewSubmission" component={ReviewSubmissionScreen} options={{ title: "Review submission" }} />
            <Stack.Screen name="PublishResults" component={PublishResultsScreen} options={{ title: "Publish results" }} />
            <Stack.Screen name="StudentEnquiries" component={StudentEnquiriesScreen} options={{ title: "Student enquiries" }} />
            <Stack.Screen name="StudentStatusAdmin" component={AccountsScreen} options={{ title: "Students’ academic status" }} />
            <Stack.Screen name="CorrectionAuthorisations" component={AuthorisationsScreen} options={{ title: "Correction authorisations" }} />
            <Stack.Screen name="Attestations" component={AttestationsScreen} options={{ title: "Attestations of rank" }} />
            <Stack.Screen name="DevMailbox" component={DevMailboxScreen} options={{ title: "Development email inbox" }} />
          </Stack.Navigator>
        </AcademicProvider>
      )}
    </NavigationContainer>
  );
}
