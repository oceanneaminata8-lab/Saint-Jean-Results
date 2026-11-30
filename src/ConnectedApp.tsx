import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
  TextInput,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  api,
  ApiError,
  Challenge,
  getSnapshot,
  login,
  logout,
  restoreSession,
  Snapshot,
} from "./api";
import { LandingPage } from "./LandingPage";
import { LiveWorkspace } from "./LiveWorkspace";
import {
  Body,
  Button,
  Busy,
  Card,
  Chips,
  Field,
  Heading,
  Hero,
  Icon,
  IconName,
  Info,
  Link,
  Pair,
  colors,
  ui,
} from "./components/ui";

const home = (data: Snapshot) =>
  data.user.role === "Student"
    ? "Home"
    : data.user.role === "Teacher"
      ? "My assigned courses"
      : data.user.role === "Results Officer"
        ? "Approval queue"
        : "Administration";
export default function ConnectedApp() {
  const authEpoch = useRef(0);
  const [data, setData] = useState<Snapshot | null>(null);
  const [page, setPage] = useState("Welcome");
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(true);
  const [notice, setNotice] = useState("");
  const [offline, setOffline] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [matricule, setMatricule] = useState("");
  const [code, setCode] = useState("");
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [activationToken, setActivationToken] = useState("");
  const [purpose, setPurpose] = useState<"register" | "reset" | "invite">(
    "register",
  );
  const [testAccounts, setTestAccounts] = useState(false);
  const [year, setYear] = useState("2026–2027");
  const [semester, setSemester] = useState(1);
  const [courseId, setCourseId] = useState("");
  const [assessment, setAssessment] = useState("CA 2");
  const [markId, setMarkId] = useState("");
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const navigate = (target: string) => {
    setPage(target);
    setNotice("");
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const refresh = async () => {
    const epoch = authEpoch.current;
    try {
      const snapshot = await getSnapshot();
      if (epoch !== authEpoch.current) return snapshot;
      setData(snapshot);
      setOffline(false);
      return snapshot;
    } catch (error) {
      if (epoch !== authEpoch.current) throw error;
      if (error instanceof ApiError && error.status === 401) {
        setData(null);
        setPassword("");
        setPage("Sign in");
      }
      if (error instanceof ApiError && error.status === 0) setOffline(true);
      throw error;
    }
  };
  const mutate = async (
    action: () => Promise<unknown>,
    message = "",
    target?: string,
    refreshAfter = true,
  ) => {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      await action();
      if (refreshAfter) await refresh();
      if (target) navigate(target);
      setNotice(message);
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const authenticate = async () => {
    authEpoch.current++;
    setBusy(true);
    setNotice("");
    try {
      await login(email, password);
      const snapshot = await refresh();
      setYear(snapshot.settings.currentYear);
      setSemester(snapshot.settings.currentSemester);
      setCourseId(snapshot.courses[0]?.id || "");
      setPassword("");
      setConfirm("");
      navigate(home(snapshot));
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const signOut = async () => {
    authEpoch.current++;
    setBusy(true);
    try {
      await logout();
      setData(null);
      setPassword("");
      setConfirm("");
      setChallenge(null);
      navigate("Sign in");
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await restoreSession();
        const snapshot = await getSnapshot();
        if (mounted) {
          setData(snapshot);
          setYear(snapshot.settings.currentYear);
          setSemester(snapshot.settings.currentSemester);
          setCourseId(snapshot.courses[0]?.id || "");
          setPage(home(snapshot));
        }
      } catch (error) {
        if (mounted && error instanceof ApiError && error.status === 0)
          setOffline(true);
      } finally {
        if (mounted) setRestoring(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    if (!data) return;
    const timer = setInterval(() => {
      if (
        !busy &&
        ![
          "Enter marks",
          "Correct a mark",
          "Academic setup",
          "Student accounts",
          "Final marks",
        ].includes(page)
      )
        refresh().catch(() => {});
    }, 30000);
    return () => clearInterval(timer);
  }, [data?.user.id, page, busy]);
  const back = () => {
    if (!data) {
      navigate(
        page === "Sign in"
          ? "Welcome"
          : page === "Check your inbox"
            ? purpose === "register"
              ? "Verify your identity"
              : purpose === "invite"
                ? "Activate staff invitation"
                : "Reset password"
            : page === "Secure your account"
              ? "Check your inbox"
              : "Sign in",
      );
      return;
    }
    const parents: Record<string, string> = {
      "Course results": "My results",
      "Normal session": "My results",
      "Final results": "Normal session",
      "Correct a mark": "Enter marks",
      "Review submission": "Approval queue",
      "Publish results": "Review submission",
      "Publish batch position": "Final marks",
    };
    navigate(parents[page] || home(data));
  };
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      if (page === "Welcome" || (data && page === home(data))) return false;
      back();
      return true;
    });
    return () => handler.remove();
  }, [page, data?.user.id]);
  const requestCode = async () => {
    setBusy(true);
    setNotice("");
    try {
      const response = await api<Challenge>(
        purpose === "register"
          ? "/auth/register"
          : purpose === "invite"
            ? "/auth/invitation"
            : "/auth/forgot-password",
        "POST",
        { email, matricule },
      );
      setChallenge(response);
      setCode("");
      navigate("Check your inbox");
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const verifyCode = async () => {
    setBusy(true);
    try {
      const response = await api<{ activationToken: string }>(
        "/auth/verify",
        "POST",
        { challengeId: challenge?.challengeId, code },
      );
      setActivationToken(response.activationToken);
      setPassword("");
      setConfirm("");
      navigate("Secure your account");
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const activate = async () => {
    setBusy(true);
    try {
      if (password !== confirm) throw Error("The passwords do not match.");
      await api("/auth/activate", "POST", {
        challengeId: challenge?.challengeId,
        activationToken,
        password,
      });
      setPassword("");
      setConfirm("");
      setChallenge(null);
      setActivationToken("");
      navigate("Sign in");
      setNotice(
        purpose === "reset"
          ? "Password reset. Sign in with your new password."
          : "Your account is active. Sign in to continue.",
      );
    } catch (error) {
      setNotice((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  let content: React.ReactNode;
  if (restoring) content = <Busy />;
  else if (data)
    content = (
      <LiveWorkspace
        data={data}
        page={page}
        navigate={navigate}
        year={year}
        semester={semester}
        setYear={setYear}
        setSemester={setSemester}
        courseId={courseId}
        setCourseId={setCourseId}
        assessment={assessment}
        setAssessment={setAssessment}
        markId={markId}
        setMarkId={setMarkId}
        mutate={mutate}
        busy={busy}
        signOut={signOut}
      />
    );
  else if (page === "Welcome")
    content = (
      <>
        <Text style={styles.welcome}>Your progress. Your future.</Text>
        <Card tone="blue">
          <Heading white icon="book-outline">
            Every result,{"\n"}in one trusted place.
          </Heading>
          <Body white>
            View your published academic results securely, wherever you are.
          </Body>
          <Text style={styles.journey}>CA → Session → Final</Text>
          <View style={styles.pill}>
            <Text style={styles.pillText}>Published results only</Text>
          </View>
        </Card>
        <Info
          title="A clear view of your journey"
          text="Follow your semester, review each published mark and check your official academic status."
        />
        <Pair label="Verified identity" value="Your matricule & email" />
        <Pair label="Personal results" value="Only you can view them" />
        <Button label="Sign in" onPress={() => navigate("Sign in")} />
        <Button
          label="Create a student account"
          secondary
          icon="person-add-outline"
          onPress={() => {
            setPurpose("register");
            navigate("Verify your identity");
          }}
        />
      </>
    );
  else if (page === "Sign in")
    content = (
      <>
        <Body>Sign in to your Saint Jean account.</Body>
        <Field
          label="Institutional email"
          value={email}
          onChange={setEmail}
          placeholder="name@institutsaintjean.org"
        />
        <Field
          label="Password"
          value={password}
          onChange={setPassword}
          secure
        />
        <Link
          onPress={() => {
            setPurpose("reset");
            navigate("Reset password");
          }}
        >
          Forgot password?
        </Link>
        <Link
          onPress={() => {
            setPurpose("invite");
            navigate("Activate staff invitation");
          }}
        >
          Activate staff invitation
        </Link>
        <Button
          label={busy ? "Signing in…" : "Sign in"}
          onPress={authenticate}
          disabled={busy}
        />
        <Info
          title="One account. The right access."
          text="Your institutional role opens your student, teacher, results officer or administrator workspace."
        />
        <Button
          label="New student? Create an account"
          secondary
          icon="person-add-outline"
          onPress={() => {
            setPurpose("register");
            navigate("Verify your identity");
          }}
        />
        {__DEV__ && (
          <>
            <Link onPress={() => setTestAccounts(!testAccounts)}>
              Local test accounts
            </Link>
            {testAccounts && (
              <Card tone="yellow">
                <Body>
                  These accounts contain fictional records. Choose one to fill
                  the form, then sign in.
                </Body>
                {[
                  ["Student", "amina.ndi@institutsaintjean.org", "Student123!"],
                  ["Teacher", "paul.meka@institutsaintjean.org", "Teacher123!"],
                  [
                    "Results Officer",
                    "results@institutsaintjean.org",
                    "Officer123!",
                  ],
                  ["Administrator", "admin@institutsaintjean.org", "Admin123!"],
                ].map(([label, address, pw]) => (
                  <Link
                    key={label}
                    onPress={() => {
                      setEmail(address);
                      setPassword(pw);
                    }}
                  >
                    {label} · {address}
                  </Link>
                ))}
              </Card>
            )}
          </>
        )}
      </>
    );
  else if (
    page === "Verify your identity" ||
    page === "Reset password" ||
    page === "Activate staff invitation"
  )
    content = (
      <>
        <Body>
          {purpose === "register"
            ? "Let’s match you with the official student records."
            : purpose === "invite"
              ? "Verify your invited institutional email to activate your staff account."
              : "Request a one-time code to reset your password."}
        </Body>
        {purpose === "register" && (
          <Field label="Matricule" value={matricule} onChange={setMatricule} />
        )}
        <Field label="Institutional email" value={email} onChange={setEmail} />
        <Info
          title={
            purpose === "register"
              ? "Use your registered email"
              : purpose === "invite"
                ? "Verify your staff invitation"
                : "Secure account recovery"
          }
          text={
            purpose === "register"
              ? "Your email must match the official record linked to your matricule."
              : purpose === "invite"
                ? "Use the institutional email invited by your administrator."
                : "If the account is eligible, we will queue a reset code for its institutional email."
          }
        />
        <Button
          label="Verify and send code"
          icon="paper-plane-outline"
          onPress={requestCode}
          disabled={busy}
        />
        <Link onPress={() => navigate("Sign in")}>
          Already registered? Sign in
        </Link>
        {__DEV__ && purpose === "register" && (
          <Body small>
            Registration test record: Sarah Etame · ISJ26-SE-0144 ·
            sarah.etame@institutsaintjean.org
          </Body>
        )}
      </>
    );
  else if (page === "Check your inbox")
    content = (
      <>
        <Body>Check your institutional email for the verification code.</Body>
        <Text style={ui.heading}>{email}</Text>
        <CodeInput value={code} onChange={setCode} />
        <Body small>
          The code expires after 10 minutes and allows five attempts.
        </Body>
        <Button
          label="Confirm email"
          icon="checkmark-circle-outline"
          onPress={verifyCode}
          disabled={busy || code.length !== 6}
        />
        <Button
          label="Resend verification code"
          secondary
          icon="refresh-outline"
          onPress={requestCode}
          disabled={busy}
        />
        <Info
          title="Didn’t receive a code?"
          text="Check your spam folder and confirm your registered email address."
        />
        {challenge?.developmentCode && (
          <Info
            yellow
            title="Development email inbox"
            text={`No real email is sent in local mode. Your test code is ${challenge.developmentCode}.`}
          />
        )}
        <Link
          onPress={() =>
            navigate(
              purpose === "register"
                ? "Verify your identity"
                : purpose === "invite"
                  ? "Activate staff invitation"
                  : "Reset password",
            )
          }
        >
          Change email address
        </Link>
      </>
    );
  else if (page === "Secure your account")
    content = (
      <>
        <Info
          title="Email verified"
          text="Choose a password to secure your account."
        />
        <Field
          label="Create password"
          value={password}
          onChange={setPassword}
          secure
        />
        <Field
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          secure
        />
        <Body small>
          Use at least eight characters, including a letter and a number.
        </Body>
        <Button
          label={purpose === "reset" ? "Reset password" : "Activate my account"}
          icon="shield-checkmark-outline"
          onPress={activate}
          disabled={busy}
        />
      </>
    );
  else
    content = (
      <Button label="Return to sign in" onPress={() => navigate("Sign in")} />
    );
  const isRoot = data && page === home(data);
  const title =
    page === "Welcome"
      ? ""
      : page === "Sign in"
        ? "Welcome back"
        : page === "Home"
          ? `Good morning, ${data?.user.name.split(" ")[0] || ""}`
          : page === "Course results"
            ? data?.courses.find((c) => c.id === courseId)?.name || page
            : page;
  const nav: [string, IconName, string][] = !data
    ? []
    : data.user.role === "Student"
      ? [
          ["Home", "home-outline", "Home"],
          ["Results", "book-outline", "My results"],
          ["Status", "stats-chart-outline", "Academic status"],
          ["Profile", "person-outline", "Profile and security"],
        ]
      : data.user.role === "Teacher"
        ? [
            ["Courses", "book-outline", "My assigned courses"],
            ["Marks", "create-outline", "Enter marks"],
            ["Account", "person-outline", "Profile and security"],
          ]
        : data.user.role === "Results Officer"
          ? [
              ["Approval", "shield-checkmark-outline", "Approval queue"],
              ["Final marks", "calculator-outline", "Final marks"],
              ["Ranking", "ribbon-outline", "Publish batch position"],
              ["Account", "person-outline", "Profile and security"],
            ]
          : [
              ["Overview", "grid-outline", "Administration"],
              ["Accounts", "people-outline", "Student accounts"],
              ["Academic", "calendar-outline", "Academic setup"],
              ["Audit", "time-outline", "Audit trail"],
            ];
  const selectedNav =
    page === "Course results" ||
    page === "Normal session" ||
    page === "Final results"
      ? "My results"
      : page === "Correct a mark"
        ? "Enter marks"
        : page === "Review submission" || page === "Publish results"
          ? "Approval queue"
          : page;
  if (!data && !restoring && page === "Welcome")
    return (
      <SafeAreaProvider>
        <SafeAreaView
          style={{
            flex: 1,
            width: "100%",
            alignSelf: "stretch",
            backgroundColor: "#DFEDFB",
          }}
        >
          <StatusBar style="dark" />
          <LandingPage
            onSignIn={() => navigate("Sign in")}
            onRegister={() => {
              setPurpose("register");
              navigate("Verify your identity");
            }}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        <View style={styles.shell}>
          <View style={styles.header}>
            <Image
              source={require("../assets/saint-jean-logo.png")}
              resizeMode="contain"
              accessibilityLabel="Saint Jean Ingénieur"
              style={styles.logo}
            />
            <View style={{ alignItems: "flex-end", gap: 4 }}>
              <Text style={styles.role}>
                {data?.user.role.toUpperCase() || "ACCOUNT ACCESS"}
              </Text>
              {data && (
                <Pressable
                  accessibilityLabel="Open notifications"
                  onPress={() => navigate("Notifications")}
                >
                  <View style={ui.row}>
                    <Icon name="notifications-outline" size={16} />
                    {data.notifications.some((n) => !n.read) && (
                      <Text style={styles.badge}>
                        {data.notifications.filter((n) => !n.read).length}
                      </Text>
                    )}
                  </View>
                </Pressable>
              )}
            </View>
          </View>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              ref={scroll}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              {title && !restoring && (
                <View style={styles.titleRow}>
                  {!isRoot && page !== "Welcome" && (
                    <Pressable accessibilityLabel="Go back" onPress={back}>
                      <Icon name="arrow-back" />
                    </Pressable>
                  )}
                  <Text style={styles.title}>{title}</Text>
                </View>
              )}
              {offline && (
                <Info
                  yellow
                  title="Connection unavailable"
                  text="The last loaded workspace remains visible. Reconnect before saving changes."
                />
              )}
              {notice && (
                <Pressable onPress={() => setNotice("")} style={styles.notice}>
                  <Text
                    style={styles.noticeText}
                    accessibilityLiveRegion="polite"
                  >
                    {notice}
                  </Text>
                </Pressable>
              )}
              {content}
              {(offline || notice) && (
                <Button
                  label="Refresh workspace"
                  secondary
                  icon="refresh-outline"
                  onPress={() => {
                    setBusy(true);
                    refresh()
                      .then(() => setNotice("Workspace refreshed."))
                      .catch((e) => setNotice(e.message))
                      .finally(() => setBusy(false));
                  }}
                  disabled={busy}
                />
              )}
              <View style={styles.footer}>
                <Icon
                  name="lock-closed-outline"
                  size={11}
                  color={colors.muted}
                />
                <Body small>SAINT JEAN / Secure academic access</Body>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
          {data && (
            <View style={styles.nav}>
              {nav.map(([label, icon, target]) => (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: selectedNav === target }}
                  onPress={() => navigate(target)}
                  style={styles.navItem}
                >
                  <View
                    style={[
                      styles.navIcon,
                      selectedNav === target && {
                        backgroundColor: colors.soft,
                      },
                    ]}
                  >
                    <Icon
                      name={icon}
                      color={
                        selectedNav === target ? colors.blue : colors.muted
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.navLabel,
                      selectedNav === target && { color: colors.blue },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
function CodeInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (s: string) => void;
}) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable
      onPress={() => ref.current?.focus()}
      accessibilityLabel="Enter verification code"
    >
      <View style={{ flexDirection: "row", gap: 7 }}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={styles.codeCell}>
            <Text style={styles.codeNumber}>{value[i] || ""}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel="Six digit verification code"
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, "").slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
      />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#E9EDF4" },
  shell: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    alignSelf: "center",
    backgroundColor: colors.bg,
  },
  header: {
    paddingHorizontal: 21,
    paddingTop: 12,
    paddingBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logo: { width: 94, height: 44 },
  role: {
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: colors.blue,
  },
  badge: { fontSize: 9, color: colors.blue, fontWeight: "700" },
  content: {
    paddingHorizontal: 21,
    paddingTop: 3,
    paddingBottom: 18,
    gap: 12,
    flexGrow: 1,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.5,
    color: colors.ink,
    flex: 1,
  },
  welcome: { fontSize: 23, fontWeight: "700", color: colors.ink },
  journey: { fontSize: 24, color: "white", fontWeight: "700" },
  pill: {
    backgroundColor: "#FFDA62",
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: 18,
    alignSelf: "flex-start",
  },
  pillText: { fontSize: 9, color: colors.ink, fontWeight: "600" },
  notice: {
    padding: 13,
    backgroundColor: colors.yellow,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#F4DE9B",
  },
  noticeText: { fontSize: 11, color: "#72520C", lineHeight: 18 },
  nav: {
    flexDirection: "row",
    justifyContent: "space-around",
    backgroundColor: "white",
    paddingTop: 8,
    paddingBottom: 11,
    borderTopWidth: 1,
    borderColor: "#EAF0FA",
  },
  navItem: { alignItems: "center", gap: 4, minWidth: 50 },
  navIcon: { paddingVertical: 7, paddingHorizontal: 13, borderRadius: 7 },
  navLabel: { fontSize: 8, color: colors.muted },
  footer: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 25,
    marginTop: "auto",
  },
  codeCell: {
    flex: 1,
    height: 48,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#D9E6FF",
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  codeNumber: { fontSize: 22, fontWeight: "600", color: colors.ink },
});
