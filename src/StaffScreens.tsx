import React, { useState } from "react";
import { View, Text, Pressable, TextInput, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { courses, finalScore, Mark } from "./domain";

export type Account = {
  id: string;
  name: string;
  email: string;
  matricule: string;
  programme: string;
  role: "Student" | "Teacher";
  disabled: boolean;
  verified: boolean;
};
export type AcademicConfig = {
  year: string;
  semester: number;
  teacher: string;
  credits: string;
};
export const staffPages = [
  "Final marks",
  "Publish batch position",
  "Administration",
  "Student accounts",
  "Academic setup",
  "Audit trail",
];
type Name = React.ComponentProps<typeof Ionicons>["name"];
type Props = {
  page: string;
  preview: boolean;
  year: string;
  semester: number;
  selected: string;
  marks: Mark[];
  weight: string;
  calculated: boolean;
  finalPublished: boolean;
  rankingPublished: boolean;
  accounts: Account[];
  audit: string[];
  config: AcademicConfig;
  catalogue: typeof courses;
  navigate: (page: string) => void;
  setWeight: (value: string) => void;
  calculate: () => void;
  publishFinal: () => void;
  publishRanking: () => void;
  toggleAccount: (id: string) => void;
  saveAccount: (account: Account) => void;
  addAccount: (name: string, email: string, matricule: string) => void;
  saveAcademic: (config: AcademicConfig) => void;
  addCourse: (code: string, title: string) => void;
};
const b = "#185BDD",
  ink = "#13356B",
  muted = "#8798B2";
function Icon({
  name,
  color = b,
  size = 16,
}: {
  name: Name;
  color?: string;
  size?: number;
}) {
  return <Ionicons name={name} color={color} size={size} />;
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
        tone === "blue" && s.blue,
        tone === "yellow" && s.yellow,
        tone === "soft" && s.soft,
      ]}
    >
      {children}
    </View>
  );
}
function Heading({
  children,
  icon,
  color = ink,
}: {
  children: React.ReactNode;
  icon?: Name;
  color?: string;
}) {
  return (
    <View style={s.row}>
      {icon && <Icon name={icon} color={color === "white" ? "white" : b} />}
      <Text style={[s.heading, { color }]}>{children}</Text>
    </View>
  );
}
function Small({
  children,
  white = false,
}: {
  children: React.ReactNode;
  white?: boolean;
}) {
  return (
    <Text style={[s.small, white && { color: "#D9E6FF" }]}>{children}</Text>
  );
}
function Pair({
  label,
  value,
  action,
}: {
  label: string;
  value: string;
  action?: () => void;
}) {
  return (
    <Pressable disabled={!action} onPress={action} style={s.between}>
      <Text style={s.body}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </Pressable>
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
  icon?: Name;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.action,
        secondary && s.secondary,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <View style={s.actionIcon}>
        <Icon name={icon} color={secondary ? b : "white"} />
      </View>
      <Text style={[s.actionText, secondary && { color: b }]}>{label}</Text>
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
    <Pressable onPress={onPress}>
      <Text style={s.link}>{children}</Text>
    </Pressable>
  );
}
function Info({
  title,
  text,
  yellow = false,
}: {
  title: string;
  text: string;
  yellow?: boolean;
}) {
  return (
    <Card tone={yellow ? "yellow" : "soft"}>
      <Heading icon="information-circle-outline">{title}</Heading>
      <Small>{text}</Small>
    </Card>
  );
}
function Input({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={muted}
        style={s.input}
      />
    </View>
  );
}
function Hero({
  title,
  detail,
  value,
  extra,
}: {
  title: string;
  detail: string;
  value: string;
  extra: string;
}) {
  return (
    <Card tone="blue">
      <Heading icon="shield-checkmark-outline" color="white">
        {title}
      </Heading>
      <Small white>{detail}</Small>
      <Text style={s.heroValue}>{value}</Text>
      <Small white>{extra}</Small>
    </Card>
  );
}

export function StaffScreen(p: Props) {
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [rankingSort, setRankingSort] = useState("Final average");
  const [query, setQuery] = useState("");
  const [accountTab, setAccountTab] = useState("Students");
  const [editing, setEditing] = useState<Account | null>(null);
  const [adding, setAdding] = useState(false);
  const [addName, setAddName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addMatricule, setAddMatricule] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [courseOpen, setCourseOpen] = useState(false);
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [config, setConfig] = useState(p.config);
  const [eventFilter, setEventFilter] = useState("All actions");
  const course = p.catalogue.find((c) => c.id === p.selected) || courses[0];
  const ca = p.marks.find(
    (m) =>
      m.course === p.selected &&
      m.assessment === "CA 1" &&
      m.stage === "PUBLISHED",
  );
  const exam = p.marks.find(
    (m) =>
      m.course === p.selected &&
      m.assessment === "Normal session" &&
      m.stage === "PUBLISHED",
  );
  const caScore = p.preview ? 16 : ca?.score;
  const examScore = p.preview ? 14 : exam?.score;
  const safeWeight = Math.min(100, Math.max(0, Number(p.weight) || 0));
  const result =
    caScore !== undefined && examScore !== undefined
      ? finalScore(caScore, examScore, safeWeight)
      : null;
  if (p.page === "Final marks")
    return (
      <>
        <Card>
          <Heading icon="options-outline">Assessment weights</Heading>
          <Small>Example configuration · Institution-approved rule</Small>
          <Pair
            label="Continuous assessment"
            value={`${p.weight}%  ⌄`}
            action={() => setWeightsOpen(!weightsOpen)}
          />
          <Pair
            label="Normal session"
            value={`${100 - safeWeight}%  ⌄`}
            action={() => setWeightsOpen(!weightsOpen)}
          />
          <Pair label="Total weight" value="100%" />
          {weightsOpen && (
            <Input
              label="Continuous assessment weight (%)"
              value={p.weight}
              onChange={p.setWeight}
            />
          )}
        </Card>
        <Card>
          <Heading icon="calculator-outline">Calculation preview</Heading>
          <Pair label={course.name} value="/ 20" />
          <Pair
            label="Continuous assessment"
            value={`${caScore ?? "—"} / 20`}
          />
          <Pair label="Normal session" value={`${examScore ?? "—"} / 20`} />
          <View style={s.formula}>
            <Text style={s.formulaText}>
              ({caScore ?? "CA"} × {safeWeight}%) + ({examScore ?? "NS"} ×{" "}
              {100 - safeWeight}%) = {result?.toFixed(1) ?? "—"}
            </Text>
          </View>
        </Card>
        <Info
          yellow
          title="Readiness check passed"
          text="All course marks are validated for the selected sample. Calculated final results still need approval and publication."
        />
        <Action
          label="Calculate final marks"
          icon="calculator-outline"
          onPress={p.calculate}
        />
        {p.calculated && (
          <Card tone="soft">
            <Heading icon="checkmark-circle-outline">
              Final marks calculated
            </Heading>
            <Small>
              Review the calculated marks before making them official.
            </Small>
            <Link onPress={p.publishFinal}>
              {p.finalPublished
                ? "Publish updated final results"
                : "Validate and publish final results"}
            </Link>
          </Card>
        )}
        <View style={s.linkRow}>
          <Link onPress={() => p.navigate("Publish batch position")}>
            Calculate ranking
          </Link>
          <Text style={s.separator}>·</Text>
          <Link onPress={() => p.navigate("Review submission")}>
            Review selected marks
          </Link>
          <Icon name="chevron-forward" size={12} />
        </View>
      </>
    );
  if (p.page === "Publish batch position")
    return (
      <>
        <Hero
          title="Level 3 · Software engineering"
          detail={`Semester ${p.semester} · ${p.year}`}
          value="84 students"
          extra={
            p.finalPublished || p.preview
              ? "Final results validated · Ready for ranking"
              : "Final results require validation before publication"
          }
        />
        <Card>
          <Heading icon="ribbon-outline">Ranking configuration</Heading>
          <Pair label="Population" value="Level 3 · SE" />
          <Pair
            label="Sort order"
            value={`${rankingSort}  ⌄`}
            action={() =>
              setRankingSort(
                rankingSort === "Final average"
                  ? "Final average ↓"
                  : "Final average",
              )
            }
          />
          <Pair
            label="Tie handling"
            value="Institutional rule  ⌄"
            action={() => setRankingSort("Final average")}
          />
        </Card>
        <Card>
          <Heading icon="person-outline">Private position preview</Heading>
          <Pair
            label="Amina Ndi · 0142"
            value={
              p.preview || p.rankingPublished ? "12 / 84" : "Not published"
            }
          />
          <Pair
            label="Final average"
            value={
              p.preview
                ? "14.8 / 20"
                : p.finalPublished
                  ? "Validated"
                  : "Pending"
            }
          />
          <Pair
            label="Ranking status"
            value={p.rankingPublished ? "Published" : "Calculated"}
          />
        </Card>
        <Info
          yellow
          title="Publish only individual positions"
          text="Each student sees only their own official position. No public leaderboard is displayed."
        />
        <Action
          label="Validate and publish positions"
          icon="shield-checkmark-outline"
          onPress={p.publishRanking}
        />
        <View style={s.linkRow}>
          <Link onPress={() => p.navigate("Final marks")}>
            Recalculate ranking
          </Link>
          <Text style={s.separator}>·</Text>
          <Link onPress={() => p.navigate("Final marks")}>
            Review all final averages
          </Link>
          <Icon name="chevron-forward" size={12} />
        </View>
      </>
    );
  if (p.page === "Administration")
    return (
      <>
        <Hero
          title="A connected academic office"
          detail="Manage access. Keep records."
          value="1,248 students"
          extra="36 teachers · 42 courses · 6 programmes"
        />
        <Text style={s.section}>Manage your institution</Text>
        <Pressable onPress={() => p.navigate("Student accounts")}>
          <Card>
            <Heading icon="people-outline">Student & staff accounts</Heading>
            <Small>Activate accounts and assign access roles.</Small>
            <View style={s.between}>
              <Text style={s.link}>Open workspace</Text>
              <Icon name="chevron-forward" size={12} />
            </View>
          </Card>
        </Pressable>
        <Pressable onPress={() => p.navigate("Academic setup")}>
          <Card>
            <Heading icon="calendar-outline">Academic structure</Heading>
            <Small>Years, semesters, programmes and courses.</Small>
            <View style={s.between}>
              <Text style={s.link}>Open workspace</Text>
              <Icon name="chevron-forward" size={12} />
            </View>
          </Card>
        </Pressable>
        <Pressable onPress={() => p.navigate("Audit trail")}>
          <Card>
            <Heading icon="time-outline">Audit trail</Heading>
            <Small>Review sensitive actions and corrections.</Small>
            <View style={s.between}>
              <Text style={s.link}>Open workspace</Text>
              <Icon name="chevron-forward" size={12} />
            </View>
          </Card>
        </Pressable>
        <Info
          title="Clear separation of duties"
          text="Student accounts manage access only. Results officers approve and publish academic marks."
        />
        <Link onPress={() => p.navigate("Correction requests")}>
          Review mark correction authorisations
        </Link>
      </>
    );
  if (p.page === "Student accounts") {
    const matches = p.accounts.filter(
      (a) =>
        (accountTab === "All" ||
          (accountTab === "Students"
            ? a.role === "Student"
            : a.role === "Teacher")) &&
        `${a.name} ${a.email} ${a.matricule}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
    return (
      <>
        <View style={s.search}>
          <Icon name="search-outline" color={muted} />
          <TextInput
            accessibilityLabel="Search student accounts"
            placeholder="Search matricule, name or email"
            placeholderTextColor={muted}
            value={query}
            onChangeText={setQuery}
            style={s.searchInput}
          />
        </View>
        <View style={s.between}>
          <View style={s.linkRow}>
            {["Students", "Staff", "All"].map((t) => (
              <Pressable key={t} onPress={() => setAccountTab(t)}>
                <Text
                  style={[
                    s.tab,
                    accountTab === t && { color: b, fontWeight: "700" },
                  ]}
                >
                  {t}
                  {t === "Students" ? " 1,248" : t === "Staff" ? " 36" : ""}
                </Text>
              </Pressable>
            ))}
          </View>
          <Link onPress={() => setAdding(!adding)}>＋ Add</Link>
        </View>
        {adding && (
          <Card tone="soft">
            <Heading icon="person-add-outline">Add student account</Heading>
            <Input label="Full name" value={addName} onChange={setAddName} />
            <Input
              label="Institutional email"
              value={addEmail}
              onChange={setAddEmail}
            />
            <Input
              label="Matricule"
              value={addMatricule}
              onChange={setAddMatricule}
            />
            <Action
              label="Create account"
              onPress={() => p.addAccount(addName, addEmail, addMatricule)}
              icon="person-add-outline"
            />
            <Link onPress={() => setAdding(false)}>Cancel</Link>
          </Card>
        )}
        {matches.map((a) => (
          <Card key={a.id}>
            <Heading
              icon={
                a.role === "Student" ? "person-outline" : "briefcase-outline"
              }
            >
              {a.name}
            </Heading>
            <Small>
              {a.matricule} · {a.role === "Student" ? a.programme : "Teacher"}
            </Small>
            <Pair
              label="Account status"
              value={a.disabled ? "◉ Inactive" : "◉ Active"}
            />
            {a.role === "Student" ? (
              <Pair
                label="Identity"
                value={a.verified ? "◉ Verified" : "Pending"}
              />
            ) : (
              <Pair label="Course access" value="3 assigned courses" />
            )}
            <View style={s.linkRow}>
              <Link onPress={() => p.toggleAccount(a.id)}>
                {a.disabled ? "Activate account" : "Deactivate account"}
              </Link>
              <Text style={s.separator}>·</Text>
              <Link onPress={() => setEditing({ ...a })}>
                {a.role === "Student"
                  ? "Edit record"
                  : "Manage role and assignments"}
              </Link>
            </View>
            {editing?.id === a.id && (
              <View style={s.editor}>
                <Input
                  label="Full name"
                  value={editing.name}
                  onChange={(v) => setEditing({ ...editing, name: v })}
                />
                <Input
                  label="Institutional email"
                  value={editing.email}
                  onChange={(v) => setEditing({ ...editing, email: v })}
                />
                <Input
                  label="Programme"
                  value={editing.programme}
                  onChange={(v) => setEditing({ ...editing, programme: v })}
                />
                <Action
                  label="Save record"
                  icon="save-outline"
                  onPress={() => p.saveAccount(editing)}
                />
                <Link onPress={() => setEditing(null)}>Close editor</Link>
              </View>
            )}
          </Card>
        ))}
        {!matches.length && (
          <Info
            title="No matching accounts"
            text="Try another name, matricule or email address."
          />
        )}
        <Info
          yellow
          title="Account access is independent"
          text="Deactivating access does not delete marks or change the published academic status."
        />
        <Small>
          Showing {matches.length ? "1" : "0"}–{matches.length} of{" "}
          {matches.length} · ‹ 1 ›
        </Small>
      </>
    );
  }
  if (p.page === "Academic setup")
    return (
      <>
        <Card>
          <Heading icon="calendar-outline">Academic calendar</Heading>
          <Pair
            label="Academic year"
            value={`${config.year}  ⌄`}
            action={() => setCalendarOpen(!calendarOpen)}
          />
          <Pair
            label="Current semester"
            value={`Semester ${config.semester}  ⌄`}
            action={() =>
              setConfig({ ...config, semester: config.semester === 1 ? 2 : 1 })
            }
          />
          <View style={s.linkRow}>
            <Link onPress={() => setCalendarOpen(!calendarOpen)}>
              ＋ Add year
            </Link>
            <Text style={s.separator}>·</Text>
            <Link
              onPress={() =>
                setConfig({
                  ...config,
                  semester: config.semester === 1 ? 2 : 1,
                })
              }
            >
              Add semester
            </Link>
            <Text style={s.separator}>·</Text>
            <Link onPress={() => setCalendarOpen(!calendarOpen)}>Edit</Link>
          </View>
          {calendarOpen && (
            <Input
              label="Academic year"
              value={config.year}
              onChange={(v) => setConfig({ ...config, year: v })}
              placeholder="2026–2027"
            />
          )}
        </Card>
        <Card>
          <Heading icon="book-outline">Course catalogue</Heading>
          <Small>
            Software engineering · Level 3 · Semester {config.semester}
          </Small>
          {p.catalogue.slice(0, 2).map((c) => (
            <Pair
              key={c.id}
              label={`${c.id} · ${c.name}`}
              value={`${c.credits} credits`}
            />
          ))}
          <View style={s.linkRow}>
            <Link onPress={() => setCourseOpen(!courseOpen)}>
              ＋ Add course
            </Link>
            <Text style={s.separator}>·</Text>
            <Link onPress={() => setAssignmentOpen(!assignmentOpen)}>
              Edit course
            </Link>
            <Icon name="chevron-forward" size={12} />
          </View>
          {courseOpen && (
            <View style={s.editor}>
              <Input
                label="Course code"
                value={courseCode}
                onChange={setCourseCode}
              />
              <Input
                label="Course title"
                value={courseTitle}
                onChange={setCourseTitle}
              />
              <Action
                label="Add course"
                icon="add-outline"
                onPress={() => p.addCourse(courseCode, courseTitle)}
              />
            </View>
          )}
          {p.catalogue.slice(6).map((c) => (
            <Pair
              key={c.id}
              label={`${c.id} · ${c.name}`}
              value={`${c.credits} credits`}
            />
          ))}
        </Card>
        <Card>
          <Heading icon="school-outline">Selected course · {course.id}</Heading>
          <Pair label="Maximum score" value="20" />
          <Pair label="Assigned teacher" value={config.teacher} />
          <View style={s.linkRow}>
            <Link onPress={() => setAssignmentOpen(!assignmentOpen)}>
              Assign programme, semester and teacher
            </Link>
            <Icon name="chevron-forward" size={12} />
          </View>
          {assignmentOpen && (
            <View style={s.editor}>
              <Input
                label="Assigned teacher"
                value={config.teacher}
                onChange={(v) => setConfig({ ...config, teacher: v })}
              />
              <Input
                label="Course credits"
                value={config.credits}
                onChange={(v) => setConfig({ ...config, credits: v })}
              />
            </View>
          )}
        </Card>
        <Info
          title="Keep academic records consistent"
          text="Every course is linked to its programme, level, year and semester. Teachers access only their assigned courses."
        />
        <Action
          label="Save academic changes"
          icon="save-outline"
          onPress={() => p.saveAcademic(config)}
        />
      </>
    );
  if (p.page === "Audit trail") {
    const examples = [
      "10:32 · Results Officer · Results published · INP3286 · Results Officer · Software engineering · CA 1 · 84 marks",
      "09:18 · Teacher · Mark corrected · ISJ26-SE-0142 · INP3286 · CA 1 · 15 → 16 / 20 · Reason: Rechecked question 3 as per printed script.",
      "08:50 · Administrator · Account deactivated · J. Atanga · ISJ26-SE-0183 · Account status: Active → Inactive",
    ];
    const events = (p.audit.length ? p.audit : examples).filter(
      (e) =>
        `${e}`.toLowerCase().includes(query.toLowerCase()) &&
        (eventFilter === "All actions" ||
          e.toLowerCase().includes(eventFilter.toLowerCase())),
    );
    return (
      <>
        <Card tone="soft">
          <View style={s.between}>
            <Text style={s.body}>Nov 2026</Text>
            <Pressable
              onPress={() =>
                setEventFilter(
                  eventFilter === "All actions"
                    ? "Published"
                    : eventFilter === "Published"
                      ? "Corrected"
                      : eventFilter === "Corrected"
                        ? "Account"
                        : "All actions",
                )
              }
            >
              <View style={s.row}>
                <Text style={s.link}>{eventFilter}</Text>
                <Icon name="chevron-down" size={12} />
              </View>
            </Pressable>
          </View>
          <View style={s.search}>
            <Icon name="search-outline" color={muted} size={14} />
            <TextInput
              accessibilityLabel="Search audit trail"
              value={query}
              onChangeText={setQuery}
              placeholder="Search user, matricule or record"
              placeholderTextColor={muted}
              style={s.searchInput}
            />
          </View>
        </Card>
        <Text style={s.section}>Today’s activity</Text>
        {events.map((event, i) => {
          const parts = event.split(" · ");
          return (
            <Card key={`${event}-${i}`}>
              <Heading
                icon={
                  event.toLowerCase().includes("correct")
                    ? "create-outline"
                    : event.toLowerCase().includes("account")
                      ? "person-outline"
                      : "book-outline"
                }
              >
                {parts[0]} · {parts[2] || parts[1]}
              </Heading>
              <Small>{parts[1]}</Small>
              <Text style={s.body}>{parts.slice(3).join(" · ")}</Text>
              <Link onPress={() => setQuery(parts[3] || "")}>View record</Link>
            </Card>
          );
        })}
        {!events.length && (
          <Info
            title="No matching activity"
            text="Try another filter or search term."
          />
        )}
        <Info
          yellow
          title="Protected history"
          text="Audit records are read-only and visible only to authorised administrators."
        />
      </>
    );
  }
  return null;
}
const s = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 10,
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#EAF0FA",
    gap: 9,
  },
  blue: { backgroundColor: b, borderColor: b, padding: 18 },
  yellow: { backgroundColor: "#FFF6D7", borderColor: "#FFF6D7" },
  soft: { backgroundColor: "#ECF3FF", borderColor: "#ECF3FF" },
  heading: {
    fontSize: 13,
    fontWeight: "600",
    color: ink,
    lineHeight: 18,
    flexShrink: 1,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 7 },
  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  body: { fontSize: 10, color: muted, lineHeight: 16, flexShrink: 1 },
  small: { fontSize: 9, color: muted, lineHeight: 15 },
  value: {
    fontSize: 10,
    color: ink,
    fontWeight: "600",
    textAlign: "right",
    maxWidth: "55%",
    lineHeight: 16,
  },
  heroValue: {
    fontSize: 34,
    fontWeight: "700",
    color: "white",
    lineHeight: 43,
    letterSpacing: -0.5,
  },
  section: { fontSize: 14, fontWeight: "700", color: ink },
  link: { fontSize: 9, color: b, fontWeight: "600", lineHeight: 17 },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexWrap: "wrap",
  },
  separator: { fontSize: 10, color: muted },
  action: {
    minHeight: 43,
    borderRadius: 7,
    backgroundColor: b,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 11,
    paddingHorizontal: 25,
  },
  actionIcon: { position: "absolute", left: 12 },
  actionText: {
    fontSize: 11,
    fontWeight: "600",
    color: "white",
    textAlign: "center",
  },
  secondary: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DFE9FA",
  },
  formula: { padding: 10, borderRadius: 6, backgroundColor: "#EDF3FF" },
  formulaText: { fontSize: 11, fontWeight: "600", color: b },
  input: {
    borderWidth: 1,
    borderColor: "#DDE7F5",
    borderRadius: 6,
    padding: 10,
    backgroundColor: "white",
    fontSize: 11,
    color: ink,
    minHeight: 41,
  },
  label: { fontSize: 10, color: ink, fontWeight: "600" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#DFE8F5",
    borderRadius: 6,
    backgroundColor: "white",
    minHeight: 39,
  },
  searchInput: {
    fontSize: 10,
    color: ink,
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
  },
  tab: { fontSize: 9, color: muted },
  editor: {
    gap: 10,
    borderTopWidth: 1,
    borderColor: "#EAF0FA",
    paddingTop: 12,
  },
});
