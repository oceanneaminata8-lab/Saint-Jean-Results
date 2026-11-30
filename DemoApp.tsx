import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  Role,
  Mark,
  Permit,
  Stage,
  courses,
  initialMarks,
  mobileCourse,
  mobileMarks,
  validScore,
  transition,
  correctMark,
  finalScore,
  publishedResults,
} from "./src/domain";

import { LandingPage } from "./src/LandingPage";
import {
  StaffScreen,
  staffPages,
  Account,
  AcademicConfig,
} from "./src/StaffScreens";
import { ReferenceScreen, referencePages } from "./src/ReferenceScreens";

const blue = "#195BDC",
  ink = "#15315E",
  muted = "#7C8DA8";
type IconName = React.ComponentProps<typeof Ionicons>["name"];
function Icon({
  name,
  color = blue,
  size = 19,
}: {
  name: IconName;
  color?: string;
  size?: number;
}) {
  return <Ionicons name={name} size={size} color={color} />;
}
function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && s.secondary,
        { opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
      ]}
    >
      <Text style={[s.buttonText, secondary && { color: blue }]}>{title}</Text>
      <Icon name="arrow-forward" color={secondary ? blue : "white"} size={17} />
    </Pressable>
  );
}
function Card({
  children,
  tone = "white",
}: {
  children: React.ReactNode;
  tone?: "white" | "blue" | "yellow" | "soft";
}) {
  return (
    <View
      style={[
        s.card,
        tone === "blue" && s.blueCard,
        tone === "yellow" && s.yellowCard,
        tone === "soft" && s.softCard,
      ]}
    >
      {children}
    </View>
  );
}
function Note({ title, text }: { title: string; text: string }) {
  return (
    <Card tone="soft">
      <View style={s.row}>
        <Icon name="shield-checkmark-outline" />
        <Text style={s.cardTitle}>{title}</Text>
      </View>
      <Text style={s.caption}>{text}</Text>
    </Card>
  );
}
function Field({
  label,
  value,
  onChangeText,
  secure = false,
  placeholder,
  numeric = false,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  secure?: boolean;
  placeholder?: string;
  numeric?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        secureTextEntry={secure}
        autoCapitalize="none"
        keyboardType={numeric ? "decimal-pad" : "default"}
        placeholder={placeholder}
        placeholderTextColor={muted}
        style={s.input}
      />
    </View>
  );
}
const roles: Role[] = [
  "Student",
  "Teacher",
  "Results Officer",
  "Administrator",
];
export default function App() {
  const previewIndex =
    Platform.OS === "web"
      ? Number(new URLSearchParams(globalThis.location?.search).get("screen"))
      : 0;
  const previewPage = referencePages[previewIndex - 1];
  const [showWorkspaces, setShowWorkspaces] = useState(false);
  const [page, setPage] = useState(previewPage || "Welcome");
  const [role, setRole] = useState<Role>(
    previewIndex >= 21
      ? "Administrator"
      : previewIndex >= 16
        ? "Results Officer"
        : previewIndex >= 13
          ? "Teacher"
          : "Student",
  );
  const [tab, setTab] = useState("Home");
  const [marks, setMarks] = useState(() =>
    [...initialMarks, ...mobileMarks].map((m) =>
      m.id === "INP3286-ca2" && previewIndex >= 17
        ? {
            ...m,
            stage: (previewIndex === 18 ? "VALIDATED" : "SUBMITTED") as Stage,
          }
        : m,
    ),
  );
  const [permits, setPermits] = useState<Permit[]>([]);
  const [audit, setAudit] = useState<string[]>([]);
  const [selected, setSelected] = useState(courses[0].id);
  const [assessment, setAssessment] = useState(
    previewIndex >= 13 ? "CA 2" : "CA 1",
  );
  const [year, setYear] = useState("2026–2027");
  const [semester, setSemester] = useState(1);
  const [email, setEmail] = useState("amina.ndi@institutsaintjean.org");
  const [matricule, setMatricule] = useState("ISJ26-SE-0142");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState(previewIndex === 4 ? "482619" : "");
  const [verified, setVerified] = useState(false);
  const [score, setScore] = useState("15");
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const [disabled, setDisabled] = useState(false);
  const [filter, setFilter] = useState<Stage>("SUBMITTED");
  const [weight, setWeight] = useState("30");
  const [finalPublished, setFinalPublished] = useState(!!previewPage);
  const [calculated, setCalculated] = useState(
    previewIndex === 19 || previewIndex === 20,
  );
  const [rankingPublished, setRankingPublished] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([
    {
      id: "amina",
      name: "Amina Ndi",
      email: "amina.ndi@institutsaintjean.org",
      matricule: "ISJ26-SE-0142",
      programme: "Software engineering",
      role: "Student",
      disabled: false,
      verified: true,
    },
    {
      id: "daniel",
      name: "Daniel Foba",
      email: "daniel.foba@institutsaintjean.org",
      matricule: "ISJ26-SE-0143",
      programme: "Software engineering",
      role: "Student",
      disabled: true,
      verified: true,
    },
    {
      id: "meka",
      name: "Dr. Paul Meka",
      email: "paul.meka@institutsaintjean.org",
      matricule: "Staff · ISJ-T-008",
      programme: "Software engineering",
      role: "Teacher",
      disabled: false,
      verified: true,
    },
  ]);
  const [academicConfig, setAcademicConfig] = useState<AcademicConfig>({
    year: "2026–2027",
    semester: 1,
    teacher: "Dr. Paul Meka",
    credits: "6",
  });
  const previousMarks = React.useRef(marks);
  useEffect(() => {
    if (previousMarks.current !== marks) {
      setFinalPublished(false);
      setCalculated(false);
      setRankingPublished(false);
    }
    previousMarks.current = marks;
  }, [marks]);
  const [search, setSearch] = useState("");
  const [extraCourses, setExtraCourses] = useState<typeof courses>([]);
  const [years, setYears] = useState(["2026–2027", "2025–2026"]);
  const courseList = [...courses, mobileCourse, ...extraCourses];
  const course = courseList.find((c) => c.id === selected) || courseList[0];
  const auth = [
    "Welcome",
    "Sign in",
    "Verify your identity",
    "Check your inbox",
    "Secure your account",
    "Reset password",
  ].includes(page);
  const navigate = (p: string) => {
    setNotice("");
    setPage(p);
  };
  const log = (action: string) =>
    setAudit((a) => [
      `${new Date().toLocaleString()} · ${role} · ${action}`,
      ...a,
    ]);
  const run = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      setNotice((e as Error).message);
    }
  };
  const current = marks.find(
    (m) => m.course === selected && m.assessment === assessment,
  );
  const visible = publishedResults(marks, "ISJ26-SE-0142", year, semester);
  const chooseCourse = (id: string, p: string) => {
    setSelected(id);
    const mark = marks.find(
      (m) => m.course === id && m.assessment === assessment,
    );
    setScore(String(mark?.score ?? ""));
    navigate(p);
  };
  const switchTab = (t: string) => {
    setTab(t);
    const routes: Record<string, string> = {
      Marks: "Enter marks",
      Submissions: "Approval queue",
      Approval: "Approval queue",
      "Final marks": "Final marks",
      Ranking: "Publish batch position",
      Accounts: "Student accounts",
      Academic: "Academic setup",
      Audit: "Audit trail",
      Account: "Profile and security",
      Profile: "Profile and security",
      Results: "My results",
      Status: "Academic status",
    };
    if (t === "Home" || t === "Courses" || t === "Overview")
      navigate(
        role === "Student"
          ? "Home"
          : role === "Teacher"
            ? "My assigned courses"
            : role === "Results Officer"
              ? "Approval queue"
              : "Administration",
      );
    else navigate(routes[t] || "Profile and security");
  };
  const signedIn = () => {
    if (disabled && role === "Student")
      throw Error(
        "This demo student account is disabled. Re-enable it in Administration.",
      );
    setPassword("");
    switchTab("Home");
  };
  const updateStage = (id: string, next: Stage) => {
    const mark = marks.find((m) => m.id === id)!;
    const changed = transition(mark, next, role);
    setMarks((a) => a.map((m) => (m.id === id ? changed : m)));
    log(`${mark.course} ${mark.assessment}: ${mark.stage} → ${next}`);
    setNotice(`Mark ${next.toLowerCase()}.`);
  };
  const save = () => {
    const n = validScore(score);
    if (!current) throw Error("No assigned assessment selected.");
    const permit = permits.find(
      (p) => p.markId === current.id && p.decision === "GRANTED" && !p.used,
    );
    const changed = correctMark(
      current,
      n,
      current.stage === "DRAFT" ? "Draft entry" : reason,
      role,
      permit,
    );
    setMarks((a) => a.map((m) => (m.id === current.id ? changed : m)));
    if (permit)
      setPermits((a) =>
        a.map((p) => (p === permit ? { ...p, used: true } : p)),
      );
    log(`${current.id}: ${current.score} → ${n}; ${reason || "Draft entry"}`);
    setNotice("Mark saved. Submit it when it is ready for review.");
  };
  const hero = (eyebrow: string, value: string, detail: string) => (
    <Card tone="blue">
      <Text style={s.heroLabel}>{eyebrow}</Text>
      <Text style={s.heroValue}>{value}</Text>
      <Text style={s.heroDetail}>{detail}</Text>
    </Card>
  );
  let content: React.ReactNode;
  if (page === "Reset password")
    content = (
      <>
        <Field
          label="Institutional email"
          value={email}
          onChangeText={setEmail}
        />
        <Note
          title="Account recovery"
          text="Password recovery requires the institutional backend. This demo does not send reset emails or store passwords."
        />
        <Button title="Back to sign in" onPress={() => navigate("Sign in")} />
      </>
    );
  else if (page === "Compute final results")
    content = (
      <>
        <Field
          label="CA weight (%)"
          value={weight}
          onChangeText={(v) => {
            setWeight(v);
            setFinalPublished(false);
          }}
          numeric
        />
        <Note
          title="Configurable academic formula"
          text="The normal session uses the remaining percentage. These sample weights require institutional confirmation. Rankings cannot be produced from a single demo student."
        />
        <Button
          title="Validate and publish demo final results"
          onPress={() =>
            run(() => {
              finalScore(0, 0, Number(weight));
              if (!weight.trim()) throw Error("Enter a CA weight.");
              if (
                !courses.every(
                  (c) =>
                    marks.some(
                      (m) =>
                        m.course === c.id &&
                        m.assessment === "CA 1" &&
                        m.stage === "PUBLISHED",
                    ) &&
                    marks.some(
                      (m) =>
                        m.course === c.id &&
                        m.assessment === "Normal session" &&
                        m.stage === "PUBLISHED",
                    ),
                )
              )
                throw Error(
                  "Publish all required CA and normal session results first.",
                );
              setFinalPublished(true);
              log(`Published final results; CA weight ${weight}%`);
              setNotice(
                "Demo final results published for semester 1 of 2026–2027.",
              );
            })
          }
        />
      </>
    );
  else if (page === "Correction requests")
    content = (
      <>
        {!permits.length && (
          <Note
            title="No correction requests"
            text="Teachers can request permission from an individual submitted mark."
          />
        )}
        {permits.map((p, i) => (
          <Card key={i}>
            <Text style={s.cardTitle}>{p.markId}</Text>
            <Text style={s.caption}>{p.reason}</Text>
            <Text style={s.link}>
              {p.decision}
              {p.used
                ? " · Used"
                : p.decision === "GRANTED"
                  ? " · Valid for 24 hours"
                  : ""}
            </Text>
            {role === "Administrator" && p.decision === "PENDING" && (
              <>
                <Button
                  title="Grant authorisation"
                  onPress={() => {
                    setPermits((a) =>
                      a.map((x) =>
                        x === p
                          ? {
                              ...x,
                              decision: "GRANTED",
                              expiresAt: Date.now() + 86400000,
                            }
                          : x,
                      ),
                    );
                    log(`Granted correction for ${p.markId}`);
                  }}
                />
                <Button
                  secondary
                  title="Deny request"
                  onPress={() => {
                    setPermits((a) =>
                      a.map((x) =>
                        x === p ? { ...x, decision: "DENIED" } : x,
                      ),
                    );
                    log(`Denied correction for ${p.markId}`);
                  }}
                />
              </>
            )}
          </Card>
        ))}
      </>
    );
  else
    content = (
      <Note
        title="Page unavailable"
        text="Return to your workspace using the navigation below."
      />
    );
  if (referencePages.includes(page))
    content = (
      <ReferenceScreen
        page={page}
        role={role}
        email={email}
        matricule={matricule}
        password={password}
        confirm={confirm}
        code={code}
        year={year}
        semester={semester}
        score={score}
        reason={reason}
        assessment={assessment}
        selected={selected}
        marks={marks}
        visible={visible}
        current={current}
        filter={filter}
        disabled={disabled}
        finalPublished={
          finalPublished &&
          (!!previewPage ||
            courses.every(
              (c) =>
                visible.some(
                  (m) => m.course === c.id && m.assessment === "CA 1",
                ) &&
                visible.some(
                  (m) => m.course === c.id && m.assessment === "Normal session",
                ),
            ))
        }
        notice={notice}
        search={search}
        weight={weight}
        designPreview={!!previewPage}
        rankingPublished={rankingPublished}
        setEmail={setEmail}
        setMatricule={setMatricule}
        setPassword={setPassword}
        setConfirm={setConfirm}
        setCode={setCode}
        setScore={setScore}
        setReason={setReason}
        setAssessment={setAssessment}
        setFilter={setFilter}
        setSearch={setSearch}
        navigate={navigate}
        choose={(id, target) => {
          if (target === "Review submission") {
            const m = marks.find((m) => m.course === id && m.stage === filter);
            if (m) {
              setSelected(id);
              setAssessment(m.assessment);
              setScore(String(m.score));
              navigate(target);
              return;
            }
          }
          chooseCourse(id, target);
        }}
        selectYear={() =>
          setYear(years[(years.indexOf(year) + 1) % years.length])
        }
        selectSemester={() => setSemester(semester === 1 ? 2 : 1)}
        signIn={() => run(signedIn)}
        verify={() =>
          run(() => {
            if (
              disabled ||
              matricule !== "ISJ26-SE-0142" ||
              email.toLowerCase() !== "amina.ndi@institutsaintjean.org"
            )
              throw Error("No active matching demo student record found.");
            setVerified(false);
            setCode("482619");
            navigate("Check your inbox");
          })
        }
        confirmCode={() =>
          run(() => {
            if (code !== "482619")
              throw Error("The verification code is incorrect.");
            setVerified(true);
            navigate("Secure your account");
          })
        }
        activate={() =>
          run(() => {
            if (
              !verified ||
              password.length < 8 ||
              !/\d/.test(password) ||
              !/[a-z]/i.test(password) ||
              password !== confirm
            )
              throw Error(
                "Use matching passwords with at least 8 characters, a letter and a number.",
              );
            setRole("Student");
            setPassword("");
            setConfirm("");
            navigate("Home");
          })
        }
        resend={() => {
          setCode("482619");
          setNotice("Demo verification code: 482619. No email is sent.");
        }}
        save={() => run(save)}
        submit={() =>
          run(() => {
            if (!current) throw Error("Choose an assessment.");
            updateStage(current.id, "SUBMITTED");
          })
        }
        requestCorrection={() =>
          run(() => {
            if (!current || !reason.trim())
              throw Error("Enter a correction reason.");
            if (
              permits.some(
                (p) =>
                  p.markId === current.id &&
                  (p.decision === "PENDING" ||
                    (p.decision === "GRANTED" &&
                      !p.used &&
                      p.expiresAt > Date.now())),
              )
            )
              throw Error("An active request already exists.");
            setPermits((a) => [
              ...a,
              {
                markId: current.id,
                reason,
                decision: "PENDING",
                expiresAt: 0,
                used: false,
              },
            ]);
            log("Requested correction: " + current.id + "; " + reason);
            setNotice("Correction authorisation requested.");
          })
        }
        validate={() =>
          run(() => {
            if (!current) return;
            updateStage(current.id, "VALIDATED");
            navigate("Publish results");
          })
        }
        publish={() =>
          run(() => {
            if (!current) return;
            updateStage(current.id, "PUBLISHED");
          })
        }
        reject={() =>
          run(() => {
            if (!current) return;
            updateStage(current.id, "DRAFT");
            navigate("Approval queue");
          })
        }
        signOut={() => {
          setVerified(false);
          setPassword("");
          navigate("Welcome");
        }}
        switchRole={(r) => {
          setRole(r);
          setTab("Home");
          if (r === "Teacher") {
            setAssessment("CA 2");
            setScore("15");
          }
          navigate(
            r === "Student"
              ? "Home"
              : r === "Teacher"
                ? "My assigned courses"
                : r === "Results Officer"
                  ? "Approval queue"
                  : "Administration",
          );
        }}
      />
    );
  if (staffPages.includes(page))
    content = (
      <StaffScreen
        key={page}
        page={page}
        preview={!!previewPage}
        year={year}
        semester={semester}
        selected={selected}
        marks={marks}
        weight={weight}
        calculated={calculated}
        finalPublished={finalPublished}
        rankingPublished={rankingPublished}
        accounts={accounts.map((a) =>
          a.id === "amina" ? { ...a, disabled } : a,
        )}
        audit={audit}
        config={academicConfig}
        catalogue={courseList.map((c) =>
          c.id === selected
            ? { ...c, credits: Number(academicConfig.credits) }
            : c,
        )}
        navigate={navigate}
        setWeight={(v) => {
          setWeight(v);
          setCalculated(false);
          setFinalPublished(false);
          setRankingPublished(false);
        }}
        calculate={() =>
          run(() => {
            if (role !== "Results Officer")
              throw Error("Only a results officer can calculate final marks.");
            finalScore(0, 0, Number(weight));
            if (!weight.trim()) throw Error("Enter an assessment weight.");
            if (
              !courses.every(
                (c) =>
                  marks.some(
                    (m) =>
                      m.course === c.id &&
                      m.assessment === "CA 1" &&
                      m.stage === "PUBLISHED",
                  ) &&
                  marks.some(
                    (m) =>
                      m.course === c.id &&
                      m.assessment === "Normal session" &&
                      m.stage === "PUBLISHED",
                  ),
              )
            )
              throw Error(
                "Publish the required assessment results before calculation.",
              );
            setCalculated(true);
            log("Final marks calculated; CA weight " + weight + "%");
            setNotice(
              "Final marks calculated. Review and publish them when ready.",
            );
          })
        }
        publishFinal={() =>
          run(() => {
            if (role !== "Results Officer" || !calculated)
              throw Error("Calculate the final marks before publication.");
            setFinalPublished(true);
            log("Final results published");
            setNotice("Demo final results published.");
          })
        }
        publishRanking={() =>
          run(() => {
            if (role !== "Results Officer")
              throw Error("Only a results officer can publish positions.");
            if (!finalPublished && !previewPage)
              throw Error(
                "Calculate, validate and publish the final results first.",
              );
            setRankingPublished(true);
            log(
              "Sample batch positions published; individual student visibility only",
            );
            setNotice(
              "Sample private positions published in this demo session.",
            );
          })
        }
        toggleAccount={(id) =>
          run(() => {
            if (role !== "Administrator")
              throw Error("Administrator access required.");
            const account = accounts.find((a) => a.id === id);
            if (!account) return;
            const wasDisabled = id === "amina" ? disabled : account.disabled;
            if (id === "amina") setDisabled(!disabled);
            setAccounts((a) =>
              a.map((x) =>
                x.id === id ? { ...x, disabled: !wasDisabled } : x,
              ),
            );
            log(
              (wasDisabled ? "Account activated: " : "Account deactivated: ") +
                account.name +
                " · " +
                account.matricule,
            );
          })
        }
        saveAccount={(account) =>
          run(() => {
            if (role !== "Administrator")
              throw Error("Administrator access required.");
            if (!account.name.trim() || !account.email.includes("@"))
              throw Error("Enter a full name and valid institutional email.");
            setAccounts((a) =>
              a.map((x) => (x.id === account.id ? account : x)),
            );
            if (account.id === "amina") setEmail(account.email);
            log(
              "Account record updated: " +
                account.name +
                " · " +
                account.matricule,
            );
            setNotice("Account record saved.");
          })
        }
        addAccount={(name, address, id) =>
          run(() => {
            if (role !== "Administrator")
              throw Error("Administrator access required.");
            if (
              !name.trim() ||
              !address.toLowerCase().endsWith("@institutsaintjean.org") ||
              !id.trim()
            )
              throw Error("Enter a name, institutional email and matricule.");
            if (
              accounts.some(
                (a) =>
                  a.email.toLowerCase() === address.toLowerCase() ||
                  a.matricule.toLowerCase() === id.toLowerCase(),
              )
            )
              throw Error("An account already uses this email or matricule.");
            setAccounts((a) => [
              ...a,
              {
                id: id.trim(),
                name: name.trim(),
                email: address.trim(),
                matricule: id.trim(),
                programme: "Software engineering",
                role: "Student",
                disabled: true,
                verified: false,
              },
            ]);
            log("Account created: " + name + " · " + id);
            setNotice(
              "Account created as inactive pending identity verification.",
            );
          })
        }
        saveAcademic={(config) =>
          run(() => {
            if (role !== "Administrator")
              throw Error("Administrator access required.");
            if (
              !/^\d{4}[–-]\d{4}$/.test(config.year) ||
              Number(config.year.slice(5)) !==
                Number(config.year.slice(0, 4)) + 1
            )
              throw Error(
                "Use consecutive academic years, for example 2026–2027.",
              );
            if (
              !config.teacher.trim() ||
              !Number.isInteger(Number(config.credits)) ||
              Number(config.credits) < 1 ||
              Number(config.credits) > 30
            )
              throw Error(
                "Enter a teacher and course credits between 1 and 30.",
              );
            const normalized = {
              ...config,
              year: config.year.replace("-", "–"),
            };
            setAcademicConfig(normalized);
            if (!years.includes(normalized.year))
              setYears((a) => [...a, normalized.year]);
            setYear(normalized.year);
            setSemester(normalized.semester);
            log(
              "Academic structure updated: " +
                normalized.year +
                " · Semester " +
                normalized.semester +
                " · " +
                normalized.teacher,
            );
            setNotice("Academic changes saved.");
          })
        }
        addCourse={(id, title) =>
          run(() => {
            if (role !== "Administrator")
              throw Error("Administrator access required.");
            if (!id.trim() || !title.trim())
              throw Error("Enter a course code and title.");
            if (
              courseList.some(
                (c) => c.id.toLowerCase() === id.trim().toLowerCase(),
              )
            )
              throw Error("Course code already exists.");
            setExtraCourses((a) => [
              ...a,
              { id: id.trim().toUpperCase(), name: title.trim(), credits: 3 },
            ]);
            log("Course created: " + id + " · " + title);
            setNotice("Course added to the catalogue.");
          })
        }
      />
    );
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      if (
        page === "Welcome" ||
        [
          "Home",
          "My assigned courses",
          "Approval queue",
          "Administration",
        ].includes(page)
      )
        return false;
      if (auth) navigate(page === "Sign in" ? "Welcome" : "Sign in");
      else switchTab("Home");
      return true;
    });
    return () => listener.remove();
  }, [page, role]);
  const title =
    page === "Welcome"
      ? ""
      : page === "Sign in"
        ? "Welcome back"
        : page === "Course results"
          ? course.name
          : page === "Home"
            ? "Good morning, Amina"
            : page;
  const goBack = () => {
    const parents: Record<string, string> = {
      "Sign in": "Welcome",
      "Verify your identity": "Sign in",
      "Check your inbox": "Verify your identity",
      "Secure your account": "Check your inbox",
      "Course results": "My results",
      "Normal session": "My results",
      "Final results": "Normal session",
      "Correct a mark": "Enter marks",
      "Review submission": "Approval queue",
      "Publish results": "Review submission",
      "Final marks": "Approval queue",
      "Publish batch position": "Final marks",
      "Student accounts": "Administration",
      "Academic setup": "Administration",
      "Audit trail": "Administration",
    };
    if (parents[page]) navigate(parents[page]);
    else switchTab("Home");
  };
  const activeTab =
    role === "Administrator"
      ? page === "Student accounts"
        ? "Accounts"
        : page === "Academic setup"
          ? "Academic"
          : page === "Audit trail"
            ? "Audit"
            : "Overview"
      : role === "Results Officer"
        ? page === "Final marks" || page === "Compute final results"
          ? "Final marks"
          : page === "Publish batch position"
            ? "Ranking"
            : "Approval"
        : role === "Teacher"
          ? page === "Enter marks" || page === "Correct a mark"
            ? "Marks"
            : page === "Profile and security"
              ? "Account"
              : "Courses"
          : [
                "My results",
                "Course results",
                "Normal session",
                "Final results",
              ].includes(page)
            ? "Results"
            : page === "Profile and security"
              ? "Profile"
              : page === "Academic status"
                ? "Status"
                : "Home";
  const navItems: [string, IconName][] =
    role === "Student"
      ? [
          ["Home", "home-outline"],
          ["Results", "book-outline"],
          ["Status", "stats-chart-outline"],
          ["Profile", "person-outline"],
        ]
      : role === "Teacher"
        ? [
            ["Courses", "book-outline"],
            ["Marks", "create-outline"],
            ["Account", "person-outline"],
          ]
        : role === "Results Officer"
          ? [
              ["Approval", "shield-checkmark-outline"],
              ["Final marks", "calculator-outline"],
              ["Ranking", "ribbon-outline"],
            ]
          : [
              ["Overview", "grid-outline"],
              ["Accounts", "people-outline"],
              ["Academic", "calendar-outline"],
              ["Audit", "time-outline"],
            ];
  if (page === "Welcome")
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
            onRegister={() => navigate("Verify your identity")}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safe}>
        <StatusBar style="dark" />
        <View style={s.shell}>
          {Platform.OS === "web" && (
            <View style={s.statusBar}>
              <Text style={s.statusTime}>9:41</Text>
              <View style={s.statusIcons}>
                <Icon name="cellular" size={10} color={ink} />
                <Icon name="wifi" size={10} color={ink} />
                <Icon name="battery-full" size={12} color={ink} />
              </View>
            </View>
          )}
          <View style={s.header}>
            <Image
              source={require("./assets/saint-jean-logo.png")}
              accessibilityLabel="Saint Jean Ingénieur"
              resizeMode="contain"
              style={s.brandLogo}
            />
            <Pressable
              accessibilityLabel="Switch workspace"
              onPress={() => setShowWorkspaces(!showWorkspaces)}
            >
              <Text style={s.role}>
                {auth
                  ? page === "Welcome"
                    ? "RESULTS APP"
                    : page === "Sign in"
                      ? "ACCOUNT ACCESS"
                      : page === "Verify your identity"
                        ? "REGISTRATION · 1 OF 4"
                        : page === "Check your inbox"
                          ? "REGISTRATION · 2 OF 4"
                          : "REGISTRATION · 3 OF 4"
                  : role.toUpperCase()}
              </Text>
            </Pressable>
          </View>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              contentContainerStyle={s.content}
              keyboardShouldPersistTaps="handled"
            >
              {showWorkspaces && (
                <View style={s.workspacePanel}>
                  <Text style={s.cardTitle}>Switch workspace</Text>
                  {roles.map((r) => (
                    <Pressable
                      key={r}
                      style={s.workspaceOption}
                      onPress={() => {
                        setShowWorkspaces(false);
                        setRole(r);
                        setTab("Home");
                        if (r === "Teacher") {
                          setAssessment("CA 2");
                          setScore("15");
                        }
                        navigate(
                          r === "Student"
                            ? "Home"
                            : r === "Teacher"
                              ? "My assigned courses"
                              : r === "Results Officer"
                                ? "Approval queue"
                                : "Administration",
                        );
                      }}
                    >
                      <Text style={s.link}>{r}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {title ? (
                <View style={s.titleRow}>
                  {![
                    "Home",
                    "My assigned courses",
                    "Approval queue",
                    "Administration",
                    "Publish results",
                    "Publish batch position",
                    "Student accounts",
                    "Academic setup",
                    "Audit trail",
                  ].includes(page) && (
                    <Pressable accessibilityLabel="Go back" onPress={goBack}>
                      <Icon name="arrow-back" />
                    </Pressable>
                  )}
                  <Text style={s.title}>{title}</Text>
                </View>
              ) : null}
              {notice ? (
                <Pressable onPress={() => setNotice("")} style={s.notice}>
                  <Text accessibilityLiveRegion="polite" style={s.noticeText}>
                    {notice}
                  </Text>
                </Pressable>
              ) : null}
              {content}
              {auth && page !== "Welcome" && (
                <View style={s.footer}>
                  <Icon name="lock-closed-outline" size={12} color={muted} />
                  <Text style={s.small}>
                    SAINT JEAN / Secure academic access
                  </Text>
                </View>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
          {!auth && (
            <View style={s.nav}>
              {navItems.map(([t, ic]) => (
                <Pressable
                  key={t}
                  accessibilityRole="tab"
                  accessibilityState={{
                    selected:
                      (t === "Results" &&
                        [
                          "My results",
                          "Course results",
                          "Normal session",
                          "Final results",
                        ].includes(page)) ||
                      (t === "Marks" &&
                        ["Enter marks", "Correct a mark"].includes(page)) ||
                      activeTab === t,
                  }}
                  onPress={() => switchTab(t)}
                  style={s.navItem}
                >
                  <View
                    style={[
                      s.navIcon,
                      activeTab === t && { backgroundColor: "#EAF1FF" },
                    ]}
                  >
                    <Icon name={ic} color={activeTab === t ? blue : muted} />
                  </View>
                  <Text style={[s.navText, activeTab === t && { color: blue }]}>
                    {t}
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
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#E9EDF4" },
  shell: {
    flex: 1,
    backgroundColor: "#F7FAFF",
    width: "100%",
    maxWidth: 390,
    alignSelf: "center",
  },
  statusBar: {
    height: 26,
    backgroundColor: "#F7FAFF",
    paddingHorizontal: 23,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusTime: { fontSize: 10, color: ink, fontWeight: "600" },
  statusIcons: { flexDirection: "row", gap: 4, alignItems: "center" },
  header: {
    paddingHorizontal: 21,
    paddingTop: 3,
    paddingBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandLogo: { width: 94, height: 40 },
  role: {
    fontSize: 7,
    color: blue,
    fontWeight: "700",
    letterSpacing: 1,
    maxWidth: 145,
    textAlign: "right",
  },
  content: {
    paddingHorizontal: 21,
    paddingTop: 2,
    paddingBottom: 18,
    gap: 12,
    flexGrow: 1,
  },
  titleRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginBottom: 3,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: ink,
    flex: 1,
    letterSpacing: -0.5,
  },
  welcome: { fontSize: 22, fontWeight: "700", color: ink },
  subtitle: { fontSize: 11, color: muted, lineHeight: 18 },
  card: {
    backgroundColor: "white",
    borderRadius: 9,
    padding: 16,
    gap: 9,
    borderWidth: 1,
    borderColor: "#EAF0F8",
  },
  blueCard: { backgroundColor: blue, borderColor: blue, padding: 18 },
  yellowCard: { backgroundColor: "#FFF6D9", borderColor: "#FFF0BE" },
  softCard: { backgroundColor: "#EDF3FF", borderColor: "#EDF3FF" },
  cardTitle: { fontSize: 12, fontWeight: "600", color: ink, flexShrink: 1 },
  caption: { fontSize: 10, color: muted, lineHeight: 17 },
  body: { fontSize: 11, color: ink, lineHeight: 18 },
  small: { fontSize: 8, color: muted, lineHeight: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  heroLabel: { fontSize: 10, color: "#DCE8FF", fontWeight: "600" },
  heroValue: {
    fontSize: 34,
    fontWeight: "700",
    color: "white",
    marginVertical: 4,
  },
  heroDetail: { fontSize: 9, color: "#DFE9FF", lineHeight: 16 },
  button: {
    backgroundColor: blue,
    borderRadius: 7,
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 43,
  },
  secondary: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DDE7FA",
  },
  buttonText: {
    color: "white",
    fontSize: 11,
    fontWeight: "600",
    flexShrink: 1,
  },
  input: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DFE7F2",
    borderRadius: 6,
    padding: 11,
    fontSize: 11,
    color: ink,
    minHeight: 43,
  },
  label: { fontSize: 10, fontWeight: "600", color: ink },
  link: { fontSize: 10, fontWeight: "600", color: blue, lineHeight: 18 },
  section: { fontSize: 13, fontWeight: "700", color: ink },
  chips: { flexDirection: "row", gap: 7, flexWrap: "wrap" },
  chip: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: "#EAF0FA",
  },
  activeChip: { backgroundColor: blue },
  chipText: { fontSize: 9, color: blue, fontWeight: "600" },
  filters: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    backgroundColor: "#ECF2FD",
    borderRadius: 7,
  },
  filterText: { fontSize: 10, color: blue },
  score: { fontSize: 10, color: ink, fontWeight: "600" },
  tableRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 9,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderColor: "#F0F3F9",
    alignItems: "center",
  },
  nav: {
    backgroundColor: "white",
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 8,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderColor: "#EAF0F8",
  },
  navItem: { alignItems: "center", gap: 3, minWidth: 49 },
  navIcon: { paddingVertical: 6, paddingHorizontal: 13, borderRadius: 7 },
  navText: { fontSize: 8, color: muted },
  footer: {
    flexDirection: "row",
    gap: 5,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 24,
    marginTop: "auto",
    paddingBottom: 5,
  },
  notice: {
    padding: 12,
    borderRadius: 7,
    backgroundColor: "#FFF2CD",
    borderWidth: 1,
    borderColor: "#F4D88D",
  },
  noticeText: { fontSize: 11, color: "#72520C", lineHeight: 18 },
  demo: { fontSize: 9, textAlign: "center", color: muted },
  workspacePanel: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DDE7FA",
    padding: 16,
    borderRadius: 8,
    gap: 8,
  },
  workspaceOption: { paddingVertical: 7 },
});
