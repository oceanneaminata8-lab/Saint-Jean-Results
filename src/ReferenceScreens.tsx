import React, { useRef, useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { courses, Mark, Role, Stage, finalScore, mobileCourse } from "./domain";

type Glyph = React.ComponentProps<typeof Ionicons>["name"];
type Props = {
  page: string;
  role: Role;
  email: string;
  matricule: string;
  password: string;
  confirm: string;
  code: string;
  year: string;
  semester: number;
  score: string;
  reason: string;
  assessment: string;
  selected: string;
  marks: Mark[];
  visible: Mark[];
  current?: Mark;
  filter: Stage;
  disabled: boolean;
  finalPublished: boolean;
  notice: string;
  search: string;
  weight: string;
  designPreview: boolean;
  rankingPublished: boolean;
  setEmail: (v: string) => void;
  setMatricule: (v: string) => void;
  setPassword: (v: string) => void;
  setConfirm: (v: string) => void;
  setCode: (v: string) => void;
  setScore: (v: string) => void;
  setReason: (v: string) => void;
  setAssessment: (v: string) => void;
  setFilter: (v: Stage) => void;
  setSearch: (v: string) => void;
  navigate: (v: string) => void;
  choose: (id: string, page: string) => void;
  selectYear: () => void;
  selectSemester: () => void;
  signIn: () => void;
  verify: () => void;
  confirmCode: () => void;
  activate: () => void;
  resend: () => void;
  save: () => void;
  submit: () => void;
  requestCorrection: () => void;
  validate: () => void;
  publish: () => void;
  reject: () => void;
  signOut: () => void;
  switchRole: (r: Role) => void;
};
export const referencePages = [
  "Welcome",
  "Sign in",
  "Verify your identity",
  "Check your inbox",
  "Secure your account",
  "Home",
  "My results",
  "Course results",
  "Normal session",
  "Final results",
  "Academic status",
  "Profile and security",
  "My assigned courses",
  "Enter marks",
  "Correct a mark",
  "Approval queue",
  "Review submission",
  "Publish results",
  "Final marks",
  "Publish batch position",
  "Administration",
  "Student accounts",
  "Academic setup",
  "Audit trail",
];
export const C = {
  blue: "#185BDD",
  ink: "#13356B",
  muted: "#8798B2",
  bg: "#F7FAFF",
  soft: "#ECF3FF",
  yellow: "#FFF6D7",
};
export function Glyph({
  name,
  color = C.blue,
  size = 17,
}: {
  name: Glyph;
  color?: string;
  size?: number;
}) {
  return <Ionicons name={name} color={color} size={size} />;
}
function Box({
  children,
  tone = "white",
}: {
  children: React.ReactNode;
  tone?: "white" | "blue" | "soft" | "yellow";
}) {
  return (
    <View
      style={[
        r.box,
        tone === "blue" && r.blue,
        tone === "soft" && r.soft,
        tone === "yellow" && r.yellow,
      ]}
    >
      {children}
    </View>
  );
}
function Body({
  children,
  small = false,
  white = false,
}: {
  children: React.ReactNode;
  small?: boolean;
  white?: boolean;
}) {
  return (
    <Text style={[small ? r.small : r.body, white && { color: "#D8E6FF" }]}>
      {children}
    </Text>
  );
}
function Heading({
  children,
  white = false,
  icon,
}: {
  children: React.ReactNode;
  white?: boolean;
  icon?: Glyph;
}) {
  return (
    <View style={r.row}>
      {icon && <Glyph name={icon} color={white ? "white" : C.blue} />}
      <Text style={[r.heading, white && { color: "white" }]}>{children}</Text>
    </View>
  );
}
function Action({
  label,
  onPress,
  secondary = false,
  icon = "arrow-forward",
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  icon?: Glyph;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        r.action,
        secondary && r.secondary,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={r.actionIcon}>
        <Glyph name={icon} color={secondary ? C.blue : "white"} size={17} />
      </View>
      <Text style={[r.actionText, secondary && { color: C.blue }]}>
        {label}
      </Text>
    </Pressable>
  );
}
function Link({
  children,
  onPress,
}: {
  children: React.ReactNode;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Text style={r.link}>{children}</Text>
    </Pressable>
  );
}
function Input({
  label,
  value,
  onChange,
  icon = "mail-outline",
  secure = false,
  placeholder,
  numeric = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  icon?: Glyph;
  secure?: boolean;
  placeholder?: string;
  numeric?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <View style={r.field}>
      <Text style={r.label}>{label}</Text>
      <View style={r.inputWrap}>
        <Glyph name={icon} size={16} color={C.muted} />
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChange}
          autoCapitalize="none"
          placeholder={placeholder}
          placeholderTextColor={C.muted}
          keyboardType={numeric ? "decimal-pad" : "default"}
          secureTextEntry={secure && !show}
          style={r.input}
        />
        {secure && (
          <Pressable
            accessibilityLabel={show ? "Hide password" : "Show password"}
            onPress={() => setShow(!show)}
          >
            <Glyph
              name={show ? "eye-off-outline" : "eye-outline"}
              size={16}
              color={C.muted}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}
function Info({
  title,
  text,
  yellow = false,
  icon = "information-circle-outline",
}: {
  title: string;
  text: string;
  yellow?: boolean;
  icon?: Glyph;
}) {
  return (
    <Box tone={yellow ? "yellow" : "soft"}>
      <Heading icon={icon}>{title}</Heading>
      <Body>{text}</Body>
    </Box>
  );
}
function Pair({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={r.between}>
      <Text style={r.body}>{label}</Text>
      <Text style={[r.value, accent && { color: C.blue }]}>{value}</Text>
    </View>
  );
}
function Hero({
  label,
  value,
  detail,
  extra,
  icon = "book-outline",
}: {
  label: string;
  value: string;
  detail?: string;
  extra?: string;
  icon?: Glyph;
}) {
  return (
    <Box tone="blue">
      <Heading white icon={icon}>
        {label}
      </Heading>
      {detail && (
        <Body small white>
          {detail}
        </Body>
      )}
      <Text style={r.heroNumber}>{value}</Text>
      {extra && (
        <Body small white>
          {extra}
        </Body>
      )}
    </Box>
  );
}
function Selectors({ p }: { p: Props }) {
  return (
    <View style={r.selectors}>
      <Pressable onPress={p.selectYear} style={r.select}>
        <Text style={r.selectText}>{p.year}</Text>
        <Glyph name="chevron-down" size={12} />
      </Pressable>
      <Pressable
        onPress={p.selectSemester}
        style={[r.select, { justifyContent: "flex-end" }]}
      >
        <Text style={[r.selectText, { color: C.ink, fontWeight: "600" }]}>
          Semester {p.semester}
        </Text>
        <Glyph name="chevron-down" size={12} />
      </Pressable>
    </View>
  );
}
function CourseRow({
  name,
  code,
  detail,
  score,
  onPress,
}: {
  name: string;
  code: string;
  detail?: string;
  score?: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      <Box>
        <Heading icon="book-outline">{name}</Heading>
        <Body small>{code}</Body>
        <View style={r.between}>
          <Text style={r.small}>{detail}</Text>
          {score && (
            <View style={r.row}>
              <Text style={r.value}>{score}</Text>
              <Glyph name="chevron-forward" size={12} />
            </View>
          )}
        </View>
      </Box>
    </Pressable>
  );
}
function Otp({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable
      accessibilityLabel="Verification code"
      onPress={() => ref.current?.focus()}
    >
      <View style={r.otpRow}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={r.otpCell}>
            <Text style={r.otpText}>{value[i] || ""}</Text>
          </View>
        ))}
      </View>
      <TextInput
        ref={ref}
        accessibilityLabel="6-digit verification code"
        value={value}
        maxLength={6}
        keyboardType="number-pad"
        onChangeText={(v) => onChange(v.replace(/\D/g, ""))}
        style={r.hiddenInput}
      />
    </Pressable>
  );
}

export function ReferenceScreen(p: Props) {
  const { page } = p;
  const course =
    [...courses, mobileCourse].find((c) => c.id === p.selected) || courses[0];
  const published = (assessment: string, id = p.selected) =>
    p.visible.find((m) => m.course === id && m.assessment === assessment);
  const finalCourses = courses.map((c, i) => ({
    ...c,
    score: p.designPreview
      ? [14.8, 15.7, 14.7, 14.2, 14.8, 14.9][i]
      : finalScore(
          published("CA 1", c.id)?.score ?? 0,
          published("Normal session", c.id)?.score ?? 0,
          Math.min(100, Math.max(0, Number(p.weight) || 0)),
        ),
  }));
  const average = p.designPreview
    ? "14.8"
    : (
        finalCourses.reduce((sum, c) => sum + c.score * c.credits, 0) /
        finalCourses.reduce((sum, c) => sum + c.credits, 0)
      ).toFixed(2);
  const results = (exam = false) =>
    courses
      .slice(0, 4)
      .filter((c) => published(exam ? "Normal session" : "CA 1", c.id))
      .map((c) => (
        <CourseRow
          key={c.id}
          name={c.name}
          code={c.id + " · CA 1"}
          detail={exam ? "Normal session" : "Published result"}
          score={`${published(exam ? "Normal session" : "CA 1", c.id)?.score} / 20`}
          onPress={() => p.choose(c.id, "Course results")}
        />
      ));
  if (page === "Welcome")
    return (
      <>
        <Text style={r.welcomeTitle}>Your progress. Your future.</Text>
        <Box tone="blue">
          <Heading white icon="book-outline">
            Every result,{"\n"}in one trusted place.
          </Heading>
          <Body white>
            The official results app for Institut Universitaire Saint Jean
            students.
          </Body>
          <Body small white>
            ALL RESULTS FOLLOW ONE JOURNEY
          </Body>
          <Text style={r.journey}>CA → Session → Final</Text>
          <View style={r.yellowPill}>
            <Text style={r.yellowPillText}>Published results only</Text>
          </View>
        </Box>
        <Info
          title="A clear view of your journey"
          text="See published marks, follow your semester and check your official academic status."
        />
        <View style={r.welcomePairs}>
          <Pair label="Verified identity" value="Your matricule & email" />
          <Pair label="Personal results" value="Only you can view them" />
        </View>
        <Action label="Sign in" onPress={() => p.navigate("Sign in")} />
        <Action
          label="Create a student account"
          secondary
          icon="person-add-outline"
          onPress={() => p.navigate("Verify your identity")}
        />
        <Text style={r.centerSmall}>
          Your account is matched to your official institutional identity.
        </Text>
      </>
    );
  if (page === "Sign in")
    return (
      <>
        <Body>Sign in to your Saint Jean account.</Body>
        <Input
          label="Institutional email"
          value={p.email}
          onChange={p.setEmail}
        />
        <Input
          label="Password"
          value={p.password}
          onChange={p.setPassword}
          secure
          icon="lock-closed-outline"
        />
        <Link onPress={() => p.navigate("Reset password")}>
          Forgot password?
        </Link>
        <Action label="Sign in" onPress={p.signIn} />
        <Info
          title="One account. The right access."
          text="Your assigned role opens your student, teacher, results officer or administrator workspace."
          icon="shield-checkmark-outline"
        />
        <Action
          label="New student? Create an account"
          secondary
          icon="person-add-outline"
          onPress={() => p.navigate("Verify your identity")}
        />
        <Body small>Your results stay confidential and protected.</Body>
      </>
    );
  if (page === "Verify your identity")
    return (
      <>
        <Body>Let’s match you with the official student records.</Body>
        <Input
          label="Matricule"
          value={p.matricule}
          onChange={p.setMatricule}
          icon="card-outline"
        />
        <Input
          label="Institutional email"
          value={p.email}
          onChange={p.setEmail}
        />
        <Info
          title="Use your registered email"
          text="Your email must match the official record linked to your matricule."
        />
        <Action
          label="Verify and send code"
          icon="paper-plane-outline"
          onPress={p.verify}
        />
        <Body small>
          We check your registered identity. Once it is confirmed, we’ll send a
          verification code to your institutional email.
        </Body>
        <Link onPress={() => p.navigate("Sign in")}>
          Already registered? Sign in
        </Link>
      </>
    );
  if (page === "Check your inbox")
    return (
      <>
        <Body>We sent a verification code to</Body>
        <Text style={r.value}>{p.email}</Text>
        <Otp value={p.code} onChange={p.setCode} />
        <Body small>Code expires in 04:52</Body>
        <Action
          label="Confirm email"
          icon="checkmark-circle-outline"
          onPress={p.confirmCode}
        />
        <Action
          label="Resend verification code"
          secondary
          icon="refresh-outline"
          onPress={p.resend}
        />
        <Info
          title="Didn’t receive a code?"
          text="Check your spam folder and confirm you used your institutional email."
        />
        <Link onPress={() => p.navigate("Verify your identity")}>
          Change email address
        </Link>
      </>
    );
  if (page === "Secure your account")
    return (
      <>
        <Info
          title="Email verified"
          text="Your matricule and institutional email are confirmed."
          icon="shield-checkmark-outline"
        />
        <Input
          label="Create password"
          value={p.password}
          onChange={p.setPassword}
          secure
          icon="lock-closed-outline"
        />
        <Input
          label="Confirm password"
          value={p.confirm}
          onChange={p.setConfirm}
          secure
          icon="lock-closed-outline"
        />
        <View style={{ gap: 6 }}>
          <Text style={r.checkLine}>✓ At least 8 characters</Text>
          <Text style={r.checkLine}>✓ Include a number and a letter</Text>
        </View>
        <Action
          label="Activate my account"
          icon="shield-checkmark-outline"
          onPress={p.activate}
        />
        <Body small>
          You can access your published results as soon as your account is
          active.
        </Body>
      </>
    );
  if (page === "Home")
    return (
      <>
        <Hero
          label="Your semester at a glance"
          detail={`${p.year} · Semester ${p.semester}`}
          value={`${Math.min(4, new Set(p.visible.map((m) => m.course)).size)} of 6`}
          extra="Courses with published results"
          icon="stats-chart-outline"
        />
        <Pressable onPress={() => p.choose(courses[0].id, "Course results")}>
          <Box tone="yellow">
            <View style={r.between}>
              <Text style={r.heading}>NEW · Software engineering CA 1</Text>
              <Glyph name="chevron-forward" size={13} />
            </View>
            <Body small>Your result is ready to view.</Body>
          </Box>
        </Pressable>
        <Text style={r.section}>Recently published</Text>
        {results().slice(0, 2)}
        <Action
          label="View all my results"
          onPress={() => p.navigate("My results")}
        />
        <Body small>Only officially published marks appear here.</Body>
      </>
    );
  if (page === "My results")
    return (
      <>
        <Selectors p={p} />
        <Text style={r.section}>Continuous assessment</Text>
        <Body small>
          {Math.min(4, p.visible.filter((m) => m.assessment === "CA 1").length)}{" "}
          of 6 courses have published results.
        </Body>
        {results()}
        {!p.visible.length && (
          <Info
            title="No results published yet"
            text="Your marks appear here after the academic office publishes them."
          />
        )}
        <Action
          label="View normal session"
          secondary
          icon="refresh-outline"
          onPress={() => p.navigate("Normal session")}
        />
      </>
    );
  if (page === "Course results")
    return (
      <>
        <Body small>
          {course.id} · Semester {p.semester} · {course.credits} credits
        </Body>
        <Hero
          label="Continuous assessment"
          detail="Published results only"
          value={`${published("CA 1")?.score ?? "—"} / 20`}
          extra="CA 1 · Published 10 Nov 2026"
        />
        <Box>
          <Heading icon="clipboard-outline">Assessment breakdown</Heading>
          <Pair
            label="CA 1 · Published"
            value={
              published("CA 1")
                ? `${published("CA 1")!.score} / 20`
                : "Not published"
            }
          />
          <Pair
            label="CA 2 · Report"
            value={
              published("CA 2")
                ? `${published("CA 2")!.score} / 20`
                : "Not published"
            }
          />
        </Box>
        {!published("CA 2") && (
          <Info
            yellow
            title="CA 2 isn’t available yet"
            text="You’ll see the mark here as soon as the academic office validates, approves and publishes it."
          />
        )}
        <Box>
          <Heading>Normal session</Heading>
          <Body small>The published examination result is available.</Body>
          <Pressable onPress={() => p.navigate("Normal session")}>
            <View style={r.between}>
              <Text style={r.body}>Written examination</Text>
              <Text style={r.value}>
                {published("Normal session")?.score ?? "—"} / 20 ›
              </Text>
            </View>
          </Pressable>
        </Box>
        <Body small>Only your own academic information is shown.</Body>
      </>
    );
  if (page === "Normal session")
    return (
      <>
        <Selectors p={p} />
        <Hero
          label="Examination results"
          detail="Officially published · Nov 2026"
          value={`Semester ${p.semester}`}
          icon="school-outline"
        />
        {results(true)}
        <Body small>The marks shown here are officially published.</Body>
        <Action
          label="View final results"
          secondary
          icon="stats-chart-outline"
          onPress={() => p.navigate("Final results")}
        />
      </>
    );
  if (page === "Final results")
    return (
      <>
        <Selectors p={p} />
        {p.finalPublished ? (
          <>
            <Hero
              label="Published semester average"
              detail="Official results · Software engineering, Level 3"
              value={`${average} / 20`}
              extra="Semester 2 · Published 15 Jul 2026"
              icon="ribbon-outline"
            />
            <Box>
              <Heading icon="clipboard-outline">Course summary</Heading>
              {finalCourses.map((c) => (
                <Pair
                  key={c.id}
                  label={c.name}
                  value={`${c.score.toFixed(1)} / 20`}
                />
              ))}
            </Box>
          </>
        ) : (
          <Info
            title="Final results are not published"
            text="The academic office will publish your semester average when all required results are approved."
          />
        )}
        <Info
          title="How final marks are calculated"
          text="Final marks use the institution’s official approved assessment weightings. Only validated and published results are shown."
        />
        <Body small>
          Contact the academic office if you have a question about your results.
        </Body>
      </>
    );
  if (page === "Academic status")
    return (
      <>
        <Selectors p={p} />
        <Hero
          label="Enrolment confirmed"
          detail="Software engineering · Level 3"
          value="Active student"
          extra="Official status published 15 Sep 2026"
          icon="shield-checkmark-outline"
        />
        <Box>
          <Heading icon="ribbon-outline">Your batch position</Heading>
          <Text
            style={[
              r.rank,
              !(p.designPreview || p.rankingPublished) && { fontSize: 23 },
            ]}
          >
            {p.designPreview || p.rankingPublished
              ? "12 / 84"
              : "Awaiting publication"}
          </Text>
          <Body small>2026–2027 · Semester 2 · Software engineering</Body>
          <View style={r.between}>
            <Body small>Ranking published</Body>
            <Text style={r.published}>
              {p.designPreview || p.rankingPublished
                ? "◉ Published"
                : "Pending"}
            </Text>
          </View>
        </Box>
        <Info
          title="Your position is private"
          text="You can see your own official position, not the results or names of other students."
        />
        <Box>
          <Heading icon="clipboard-outline">Academic record</Heading>
          <Pair label="Matricule" value="ISJ26-SE-0142" />
          <Pair label="Academic year" value={p.year} />
          <Pair label="Programme" value="Software engineering" />
        </Box>
      </>
    );
  if (page === "Profile and security")
    return (
      <>
        <Hero
          label="Amina Ndi"
          detail="Student · Verified institutional identity"
          value="ISJ26-SE-0142"
          icon="person-outline"
        />
        <Box>
          <Heading icon="person-circle-outline">Personal information</Heading>
          <Body small>Full name</Body>
          <Text style={r.value}>Amina Ndi</Text>
          <Body small>{p.email}</Body>
          <Pair label="Programme" value="Software engineering" />
          <Pair label="Level" value="3" />
        </Box>
        <Box>
          <Heading icon="shield-checkmark-outline">Account security</Heading>
          <Pair label="Email verification" value="◉ Verified" />
          <Pair
            label="Account status"
            value={p.disabled ? "Disabled" : "◉ Active"}
          />
          <Link onPress={() => p.navigate("Reset password")}>
            ‹ Change password
          </Link>
        </Box>
        <Info
          title="Need to correct your records?"
          text="Contact the academic office to update your matricule, name or institutional email."
        />
        <Action
          label="Sign out"
          secondary
          icon="log-out-outline"
          onPress={p.signOut}
        />
      </>
    );
  if (page === "My assigned courses")
    return (
      <>
        <Hero
          label="Good morning, Dr. Meka"
          detail="Teacher / Marker · 2026–2027"
          value="3 courses"
          extra="Only your assigned courses are available."
          icon="briefcase-outline"
        />
        {[courses[0], courses[1], mobileCourse].map((c, i) => (
          <Pressable key={c.id} onPress={() => p.choose(c.id, "Enter marks")}>
            <Box>
              <Heading icon="book-outline">{c.name}</Heading>
              <Body small>{c.id} · Level 3 · Semester 1</Body>
              <View style={r.between}>
                <Body small>{[84, 80, 72][i]} students</Body>
                <Text style={r.value}>
                  {i === 0
                    ? "CA 1 · Draft"
                    : i === 1
                      ? "Submitted for review"
                      : "No marks entered"}
                </Text>
              </View>
              {i === 0 && (
                <Action
                  label="Continue mark entry"
                  icon="create-outline"
                  onPress={() => p.choose(c.id, "Enter marks")}
                />
              )}
            </Box>
          </Pressable>
        ))}
        <Info
          title="Classes are assigned"
          text="Contact the academic office to request an assignment change."
        />
      </>
    );
  if (page === "Enter marks")
    return (
      <>
        <Box tone="soft">
          <View style={r.between}>
            <Text style={r.heading}>{course.name}</Text>
            <Glyph name="chevron-down" size={13} />
          </View>
          <View style={r.between}>
            <Body small>
              Semester {p.semester} · {p.year}
            </Body>
            <Pressable
              onPress={() => {
                const a =
                  p.assessment === "CA 1"
                    ? "CA 2"
                    : p.assessment === "CA 2"
                      ? "Normal session"
                      : "CA 1";
                p.setAssessment(a);
                p.setScore(
                  String(
                    p.marks.find(
                      (m) => m.course === p.selected && m.assessment === a,
                    )?.score ?? "",
                  ),
                );
              }}
            >
              <Text style={r.value}>{p.assessment}⌄</Text>
            </Pressable>
          </View>
        </Box>
        <View style={r.between}>
          <Body small>
            Draft ·{" "}
            {p.current?.stage === "DRAFT"
              ? "80 of 84 entered"
              : "Review entered marks"}
          </Body>
          <Text style={r.value}>Max: 20</Text>
        </View>
        <Input
          label="Search student"
          value={p.search}
          onChange={p.setSearch}
          icon="search-outline"
          placeholder="Search name or matricule"
        />
        <Box>
          <Heading icon="clipboard-outline">Student marks</Heading>
          <Pressable onPress={() => p.choose(p.selected, "Correct a mark")}>
            <Pair
              label="Amina Ndi · 0142"
              value={`${p.current?.score ?? 15} / 20`}
            />
          </Pressable>
          {[
            ["David Foe · 0143", "14 / 20"],
            ["Sarah Etame · 0144", "18 / 20"],
            ["Kevin Abena · 0145", "— / 20"],
          ]
            .filter(([n]) => n.toLowerCase().includes(p.search.toLowerCase()))
            .map(([n, v]) => (
              <Pair key={n} label={n} value={v} />
            ))}
        </Box>
        <Body small>Showing 1–4 of 84 · ‹ 1 2 3 ›</Body>
        <Info
          yellow
          title="4 scores still required"
          text="Save marks now and finish the remaining entries before submitting the list for review."
        />
        <Action label="Save draft" icon="save-outline" onPress={p.save} />
        <Link onPress={p.submit}>Submit for review</Link>
        <Body small>
          Saved marks remain private until officially published.
        </Body>
      </>
    );
  if (page === "Correct a mark")
    return (
      <>
        <Hero
          label="Amina Ndi"
          detail={`ISJ26-SE-0142 · ${course.name}`}
          value={`${p.assessment} / ${p.current?.stage === "DRAFT" ? "Draft" : p.current?.stage.toLowerCase()}`}
          icon="person-outline"
        />
        <Pair
          label="Current saved score"
          value={`${p.current?.score ?? "—"} / 20`}
        />
        <Input
          label="Enter corrected score · out of 20"
          value={p.score}
          onChange={p.setScore}
          icon="create-outline"
          numeric
        />
        <Input
          label="Reason for correction"
          value={p.reason}
          onChange={p.setReason}
          icon="create-outline"
          placeholder="Rechecked question 3 as per verified…"
        />
        <Info
          title="A traceable correction"
          text="The previous score, your reason, author and date are preserved in the audit trail."
          icon="shield-checkmark-outline"
        />
        <Action label="Save correction" icon="save-outline" onPress={p.save} />
        {p.role === "Teacher" && p.current?.stage !== "DRAFT" && (
          <Action
            secondary
            label="Request authorisation"
            icon="shield-checkmark-outline"
            onPress={p.requestCorrection}
          />
        )}
        <Action
          label="Cancel"
          secondary
          icon="close-outline"
          onPress={() => p.navigate("Enter marks")}
        />
        <Body small>
          Submitted marks require administrator authorisation before a teacher
          can correct them.
        </Body>
      </>
    );
  if (page === "Approval queue") {
    const groups = courses.filter((c) =>
      p.marks.some((m) => m.course === c.id && m.stage === p.filter),
    );
    return (
      <>
        <Hero
          label="Ready for your review"
          detail="Semester 1 · 2026–2027"
          value={`${groups.length} submissions`}
          extra="Review → Validate → Publish"
          icon="clipboard-outline"
        />
        <View style={r.queueTabs}>
          {(["SUBMITTED", "VALIDATED", "PUBLISHED"] as Stage[]).map((t) => (
            <Pressable key={t} onPress={() => p.setFilter(t)}>
              <Text
                style={[
                  r.tab,
                  p.filter === t && { color: C.blue, fontWeight: "700" },
                ]}
              >
                {t[0] + t.slice(1).toLowerCase()}{" "}
                {p.marks.filter((m) => m.stage === t).length}
              </Text>
            </Pressable>
          ))}
        </View>
        {groups.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => p.choose(c.id, "Review submission")}
          >
            <Box>
              <Heading icon="book-outline">{c.name}</Heading>
              <Body small>{c.id} · CA 2</Body>
              <View style={r.between}>
                <Body small>Dr. Meka · Teacher</Body>
                <Text style={r.value}>84 marks ›</Text>
              </View>
            </Box>
          </Pressable>
        ))}
        <Info
          title="Only submitted lists appear here"
          text="Review each submission before validating and publishing its marks."
        />
        <Link onPress={() => p.navigate("Final marks")}>
          Compute final results
        </Link>
      </>
    );
  }
  if (page === "Review submission")
    return (
      <>
        <Box>
          <Heading icon="book-outline">{course.name}</Heading>
          <Body small>
            {course.id} · {p.assessment} · Dr. Meka
          </Body>
          <Pair
            label="Status"
            value={
              p.current?.stage === "VALIDATED"
                ? "Validated"
                : p.current?.stage === "PUBLISHED"
                  ? "Published"
                  : "Submitted"
            }
          />
          <Pair label="Coverage" value="84 / 84 students" />
          <Pair label="Range check" value="All scores within 0–20" />
        </Box>
        <Box>
          <Heading icon="clipboard-outline">Mark preview</Heading>
          <Pressable
            onPress={() => {
              p.setScore(String(p.current?.score ?? ""));
              p.navigate("Correct a mark");
            }}
          >
            <Pair
              label="Amina Ndi · 0142"
              value={`${p.current?.score ?? 15} / 20`}
            />
          </Pressable>
          <Pair label="David Foe · 0143" value="14 / 20" />
          <Pair label="Sarah Etame · 0144" value="18 / 20" />
          <Link onPress={() => p.navigate("Enter marks")}>
            View all 84 records
          </Link>
        </Box>
        <Info
          yellow
          title="Review before validating"
          text="Confirm student identities and mark ranges. You may return the list for correction."
        />
        {p.current?.stage === "SUBMITTED" ? (
          <Action
            label="Validate all marks"
            icon="shield-checkmark-outline"
            onPress={p.validate}
          />
        ) : (
          <Action
            label="Continue to publication"
            icon="shield-checkmark-outline"
            onPress={() => p.navigate("Publish results")}
          />
        )}
        <Action
          label="Return for correction with reason"
          secondary
          icon="return-down-back-outline"
          onPress={p.reject}
        />
      </>
    );
  if (page === "Publish results")
    return (
      <>
        <Hero
          label="Ready to publish"
          detail={`${course.name} · ${p.assessment}`}
          value="84 marks"
          extra="Validated · 20 Nov 2026, 10:24"
          icon="shield-checkmark-outline"
        />
        <Box>
          <Heading icon="clipboard-outline">Publication checklist</Heading>
          <View style={{ gap: 10 }}>
            {[
              "All marks reviewed",
              "All scores validated",
              "84 enrolled students",
              `${p.year} · S${p.semester}`,
            ].map((t) => (
              <View key={t} style={r.between}>
                <Body>{t}</Body>
                <Glyph name="checkmark" size={14} />
              </View>
            ))}
          </View>
        </Box>
        <Info
          yellow
          title="Each student sees only their mark"
          text="Publishing makes these validated results visible to their owners. Your action is recorded in the audit trail."
        />
        <Action
          label="Confirm publication"
          icon="checkmark-circle-outline"
          onPress={p.publish}
        />
        <Action
          label="Back to review"
          secondary
          icon="arrow-back"
          onPress={() => p.navigate("Review submission")}
        />
        <Body small>
          This action is recorded with your identity and publication time.
        </Body>
      </>
    );
  return null;
}
const r = StyleSheet.create({
  box: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 16,
    gap: 9,
    borderWidth: 1,
    borderColor: "#EAF0FA",
  },
  blue: { backgroundColor: C.blue, borderColor: C.blue, padding: 18 },
  soft: { backgroundColor: C.soft, borderColor: C.soft },
  yellow: { backgroundColor: C.yellow, borderColor: C.yellow },
  row: { flexDirection: "row", alignItems: "center", gap: 7 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  heading: {
    fontSize: 13,
    fontWeight: "600",
    color: C.ink,
    flexShrink: 1,
    lineHeight: 18,
  },
  body: { fontSize: 11, color: C.muted, lineHeight: 17 },
  small: { fontSize: 9, color: C.muted, lineHeight: 15 },
  section: { fontSize: 14, fontWeight: "700", color: C.ink, marginVertical: 1 },
  value: { fontSize: 11, fontWeight: "600", color: C.ink, lineHeight: 17 },
  heroNumber: {
    fontSize: 36,
    color: "white",
    fontWeight: "700",
    letterSpacing: -0.6,
    lineHeight: 44,
    marginVertical: 1,
  },
  rank: { fontSize: 36, fontWeight: "600", color: C.blue, lineHeight: 43 },
  published: { fontSize: 9, color: C.blue },
  welcomeTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: C.ink,
    letterSpacing: -0.3,
    marginBottom: 3,
  },
  journey: {
    fontSize: 24,
    fontWeight: "700",
    color: "white",
    letterSpacing: -0.4,
  },
  yellowPill: {
    backgroundColor: "#FFDA62",
    borderRadius: 18,
    paddingVertical: 7,
    paddingHorizontal: 11,
    alignSelf: "flex-start",
  },
  yellowPillText: { fontSize: 9, fontWeight: "600", color: C.ink },
  welcomePairs: { gap: 9, paddingVertical: 1 },
  centerSmall: {
    fontSize: 9,
    color: C.muted,
    textAlign: "center",
    lineHeight: 15,
  },
  action: {
    minHeight: 43,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 7,
    backgroundColor: C.blue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  secondary: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DFE9FA",
  },
  actionIcon: { position: "absolute", left: 13 },
  actionText: {
    fontSize: 11,
    fontWeight: "600",
    color: "white",
    textAlign: "center",
    paddingHorizontal: 18,
  },
  link: { fontSize: 10, fontWeight: "600", color: C.blue, lineHeight: 18 },
  field: { gap: 7 },
  label: { fontSize: 10, color: C.ink, fontWeight: "600" },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "white",
    borderColor: "#DFE8F5",
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    minHeight: 43,
  },
  input: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 11,
    color: C.ink,
    minWidth: 0,
  },
  checkLine: { fontSize: 10, color: C.muted },
  selectors: {
    flexDirection: "row",
    backgroundColor: C.soft,
    borderRadius: 7,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginBottom: 2,
  },
  select: { flex: 1, flexDirection: "row", alignItems: "center", gap: 7 },
  selectText: { fontSize: 10, color: C.muted },
  otpRow: { flexDirection: "row", gap: 7 },
  otpCell: {
    flex: 1,
    height: 48,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#D9E6FF",
    borderRadius: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  otpText: { fontSize: 22, color: C.ink, fontWeight: "600" },
  hiddenInput: { position: "absolute", opacity: 0, width: 1, height: 1 },
  queueTabs: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 5,
    paddingVertical: 7,
  },
  tab: { fontSize: 10, color: C.muted },
});
