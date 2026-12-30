// Route names and parameters of every screen.
import type { NavigatorScreenParams } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Challenge, Purpose, RegisterDetails } from "../../domain/types";

export type RootStackParamList = {
  // Signed out (UC2, Figure 4)
  Welcome: undefined;
  SignIn: { notice?: string } | undefined;
  RequestCode: { purpose: Purpose };
  VerifyCode: { purpose: Purpose; email: string; student?: RegisterDetails; challenge: Challenge };
  SetPassword: { purpose: Purpose; challengeId: string; activationToken: string };
  // Signed in: role tabs + detail screens
  Tabs: NavigatorScreenParams<Record<string, undefined>> | undefined;
  CourseResults: { courseId: string };
  NormalSession: undefined;
  FinalResults: undefined;
  ReportIssue: { markId?: string; tab?: "NEW" | "MINE" };
  Notifications: undefined;
  ChangePassword: undefined;
  EnterMarks: { courseId: string; assessmentId?: string };
  CorrectMark: { courseId: string; assessmentId: string; markId: string };
  ReviewSubmission: { courseId: string; assessmentId: string };
  PublishResults: { courseId: string; assessmentId: string };
  StudentEnquiries: undefined;
  StudentStatusAdmin: undefined;
  CorrectionAuthorisations: undefined;
  DevMailbox: undefined;
  Profile: undefined;
  Programme: { programId?: string } | undefined;
  Attestations: undefined;
};

export type ScreenProps<K extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, K>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
