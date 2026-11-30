import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Platform,
  StyleSheet,
} from "react-native";
import {
  api,
  downloadStatement,
  Mark,
  parseStudentCsv,
  Snapshot,
  Student,
} from "./api";
import {
  Body,
  Button,
  Card,
  Chips,
  Field,
  Heading,
  Hero,
  Icon,
  Info,
  Link,
  Pair,
  colors,
  ui,
} from "./components/ui";

type Props = {
  data: Snapshot;
  page: string;
  navigate: (p: string) => void;
  year: string;
  semester: number;
  setYear: (v: string) => void;
  setSemester: (v: number) => void;
  courseId: string;
  setCourseId: (v: string) => void;
  assessment: string;
  setAssessment: (v: string) => void;
  markId: string;
  setMarkId: (v: string) => void;
  mutate: (
    fn: () => Promise<unknown>,
    message?: string,
    next?: string,
    refreshAfter?: boolean,
  ) => Promise<void>;
  busy: boolean;
  signOut: () => void;
};
const assess = ["CA 1", "CA 2", "Normal session"];
export function LiveWorkspace(p: Props) {
  const [selectedBatch, setSelectedBatch] = useState(
    p.data.students.find((s) => s.enrolmentStatus === "ACTIVE")?.batch || "",
  );
  const d = p.data,
    role = d.user.role;
  const student = d.students.find((s) => s.id === d.user.studentId);
  const courses = d.courses.filter(
    (c) => c.year === p.year && c.semester === p.semester,
  );
  const course =
    (role === "Administrator" ? d.courses : courses).find(
      (c) => c.id === p.courseId,
    ) || (role === "Administrator" ? d.courses : courses)[0];
  const selected = { year: p.year, semester: p.semester };
  const scopeMarks = d.marks.filter(
    (m) => m.year === p.year && m.semester === p.semester,
  );
  const list = scopeMarks.filter(
    (m) => m.course === course?.id && m.assessment === p.assessment,
  );
  const roster = d.students.filter(
    (s) =>
      course &&
      s.courseIds.includes(course.id) &&
      s.enrolmentStatus === "ACTIVE",
  );
  const current = d.marks.find((m) => m.id === p.markId) || list[0];
  const ownMarks = scopeMarks.filter(
    (m) => m.studentId === d.user.studentId && m.stage === "PUBLISHED",
  );
  const ownFinal = d.finals.find(
    (f) =>
      f.studentId === d.user.studentId &&
      f.year === p.year &&
      f.semester === p.semester &&
      f.stage === "PUBLISHED",
  );
  const ownRank = d.rankings.find(
    (r) =>
      r.studentId === d.user.studentId &&
      r.year === p.year &&
      r.semester === p.semester &&
      r.stage === "PUBLISHED",
  );
  const [filter, setFilter] = useState("SUBMITTED");
  const [query, setQuery] = useState("");
  const [showCourses, setShowCourses] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [correction, setCorrection] = useState("");
  const [reason, setReason] = useState("");
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnReason, setReturnReason] = useState("");
  const [weightOpen, setWeightOpen] = useState(false);
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [staffRole, setStaffRole] = useState("Teacher");
  const [accountTab, setAccountTab] = useState("Students");
  const [addOpen, setAddOpen] = useState(false);
  const [recordName, setRecordName] = useState("");
  const [recordEmail, setRecordEmail] = useState("");
  const [recordMatricule, setRecordMatricule] = useState("");
  const [csv, setCsv] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [editCourseIds, setEditCourseIds] = useState<string[]>([]);
  const [editing, setEditing] = useState("");
  const [editName, setEditName] = useState("");
  const [editProgramme, setEditProgramme] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [academicYear, setAcademicYear] = useState(d.settings.currentYear);
  const [academicSemester, setAcademicSemester] = useState(
    d.settings.currentSemester,
  );
  const [teacherId, setTeacherId] = useState(course?.teacherIds[0] || "");
  const [credits, setCredits] = useState(String(course?.credits || 3));
  const [courseOpen, setCourseOpen] = useState(false);
  const [newCourseId, setNewCourseId] = useState("");
  const [newCourseName, setNewCourseName] = useState("");
  const [auditFilter, setAuditFilter] = useState("All actions");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [issueMessage, setIssueMessage] = useState("");
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [mailbox, setMailbox] = useState<
    {
      id: string;
      to: string;
      subject: string;
      body: string;
      createdAt: string;
    }[]
  >([]);
  const versionKey = list.map((m) => m.id + ":" + m.version).join("|");
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const s of roster) {
      const mark = list.find((m) => m.studentId === s.id);
      next[s.id] =
        mark?.score === null || mark?.score === undefined
          ? ""
          : String(mark.score);
    }
    setDrafts(next);
  }, [course?.id, p.assessment, p.year, p.semester, versionKey]);
  useEffect(() => {
    setCorrection(
      current?.score === null || current?.score === undefined
        ? ""
        : String(current.score),
    );
    setReason("");
  }, [current?.id, current?.version]);
  useEffect(() => {
    setWeights(
      Object.fromEntries(
        assess.map((a) => [a, String(d.settings.weights[a] || 0)]),
      ),
    );
  }, [JSON.stringify(d.settings.weights)]);
  useEffect(() => {
    setTeacherId(course?.teacherIds[0] || "");
    setCredits(String(course?.credits || 3));
  }, [course?.id, course?.credits, course?.teacherIds.join(",")]);
  useEffect(() => {
    setQuery("");
  }, [p.page]);
  const mutate = p.mutate;
  const selectors = (
    <View style={s.selectors}>
      <Pressable
        onPress={() =>
          p.setYear(
            d.settings.years[
              (d.settings.years.indexOf(p.year) + 1) % d.settings.years.length
            ],
          )
        }
      >
        <Text style={s.selectText}>{p.year} ⌄</Text>
      </Pressable>
      <Pressable onPress={() => p.setSemester(p.semester === 1 ? 2 : 1)}>
        <Text style={s.selectText}>Semester {p.semester} ⌄</Text>
      </Pressable>
    </View>
  );
  const chooseCourse = (id: string, target: string) => {
    p.setCourseId(id);
    p.setMarkId("");
    p.navigate(target);
  };
  const courseSelector = (
    <>
      <Pressable onPress={() => setShowCourses(!showCourses)}>
        <Card tone="soft">
          <View style={ui.between}>
            <Heading>{course?.name || "Select a course"}</Heading>
            <Icon name="chevron-down" size={13} />
          </View>
          <View style={ui.between}>
            <Body small>
              {p.year} · Semester {p.semester}
            </Body>
            <Pressable
              onPress={() => {
                p.setAssessment(
                  assess[(assess.indexOf(p.assessment) + 1) % assess.length],
                );
                p.setMarkId("");
              }}
            >
              <Text style={ui.link}>{p.assessment} ⌄</Text>
            </Pressable>
          </View>
        </Card>
      </Pressable>
      {showCourses && (
        <Chips
          items={courses.map((c) => c.name)}
          value={course?.name || ""}
          onChange={(name) => {
            const c = courses.find((c) => c.name === name);
            if (c) {
              p.setCourseId(c.id);
              p.setMarkId("");
            }
            setShowCourses(false);
          }}
        />
      )}
    </>
  );
  const scoreLabel = (mark?: Mark) =>
    mark?.score === null || mark?.score === undefined
      ? "Not published"
      : `${mark.score} / 20`;
  const studentName = (id: string) =>
    d.students.find((s) => s.id === id)?.name || "Student";
  const publishedFor = (courseId: string, assessment: string) =>
    ownMarks.find((m) => m.course === courseId && m.assessment === assessment);
  const row = (c: (typeof d.courses)[number], assessment: string) => (
    <Pressable key={c.id} onPress={() => chooseCourse(c.id, "Course results")}>
      <Card>
        <Heading icon="book-outline">{c.name}</Heading>
        <Body small>
          {c.id} · {c.credits} credits
        </Body>
        <Pair
          label={assessment}
          value={`${scoreLabel(publishedFor(c.id, assessment))} ›`}
        />
      </Card>
    </Pressable>
  );
  const saveDrafts = async () => {
    if (!course) throw Error("Select an assigned course.");
    const changes = roster.flatMap((student) => {
      const mark = list.find((m) => m.studentId === student.id);
      const value = (drafts[student.id] || "").trim();
      if (
        !value ||
        (mark && (mark.stage !== "DRAFT" || mark.everSubmitted)) ||
        (mark?.score !== null &&
          mark?.score !== undefined &&
          Number(value) === mark.score)
      )
        return [];
      if (!Number.isFinite(Number(value)))
        throw Error(`Enter a valid mark for ${student.name}.`);
      return [
        {
          studentId: student.id,
          score: Number(value),
          version: mark?.version || 0,
        },
      ];
    });
    if (changes.length)
      await api("/marks", "POST", {
        ...selected,
        course: course.id,
        assessment: p.assessment,
        scores: changes,
      });
    return changes.length;
  };
  const groupIds = (stage: string) =>
    list.filter((m) => m.stage === stage).map((m) => m.id);
  const batch = student?.batch || selectedBatch;
  const batchChoices = Array.from(
    new Set(
      d.students
        .filter((s) => s.enrolmentStatus === "ACTIVE")
        .map((s) => s.batch),
    ),
  );
  const batchSelector = (
    <Chips items={batchChoices} value={batch} onChange={setSelectedBatch} />
  );

  if (p.page === "Home")
    return (
      <>
        {selectors}
        <Hero
          label="Your semester at a glance"
          detail={`${p.year} · Semester ${p.semester}`}
          value={`${new Set(ownMarks.map((m) => m.course)).size} of ${courses.length}`}
          extra="Courses with published results"
        />
        {d.notifications.some((n) => !n.read) && (
          <Pressable onPress={() => p.navigate("Notifications")}>
            <Info
              yellow
              title="New updates are ready"
              text="Open your notifications to see recently published results and responses."
            />
          </Pressable>
        )}
        <Text style={ui.section}>Recently published</Text>
        {courses
          .filter((c) => ownMarks.some((m) => m.course === c.id))
          .slice(0, 2)
          .map((c) => row(c, "CA 1"))}
        {!ownMarks.length && (
          <Info
            title="No results published yet"
            text="Your marks will appear here when the academic office publishes them."
          />
        )}
        <Button
          label="View all my results"
          onPress={() => p.navigate("My results")}
        />
        <Body small>Only your own officially published marks appear here.</Body>
      </>
    );
  if (p.page === "My results" || p.page === "Normal session")
    return (
      <>
        {selectors}
        {p.page === "Normal session" ? (
          <Hero
            label="Examination results"
            detail="Officially published marks"
            value={`Semester ${p.semester}`}
          />
        ) : (
          <>
            <Text style={ui.section}>Continuous assessment</Text>
            <Body small>
              {
                courses.filter(
                  (c) =>
                    publishedFor(c.id, "CA 1") || publishedFor(c.id, "CA 2"),
                ).length
              }{" "}
              of {courses.length} courses have published assessments.
            </Body>
          </>
        )}
        {courses
          .filter((c) =>
            p.page === "Normal session"
              ? publishedFor(c.id, "Normal session")
              : publishedFor(c.id, "CA 1") || publishedFor(c.id, "CA 2"),
          )
          .map((c) =>
            row(
              c,
              p.page === "Normal session"
                ? "Normal session"
                : publishedFor(c.id, "CA 1")
                  ? "CA 1"
                  : "CA 2",
            ),
          )}
        {!ownMarks.length && (
          <Info
            title="No published results"
            text="Try another semester or wait for publication."
          />
        )}
        <Button
          secondary
          label={
            p.page === "Normal session"
              ? "View final results"
              : "View normal session"
          }
          icon="stats-chart-outline"
          onPress={() =>
            p.navigate(
              p.page === "Normal session" ? "Final results" : "Normal session",
            )
          }
        />
      </>
    );
  if (p.page === "Course results")
    return (
      <>
        {selectors}
        <Body small>
          {course?.id} · {course?.credits} credits
        </Body>
        <Hero
          label="Continuous assessment"
          detail="Published results only"
          value={scoreLabel(publishedFor(course?.id || "", "CA 1"))}
        />
        <Card>
          <Heading icon="clipboard-outline">Assessment breakdown</Heading>
          {assess.map((a) => (
            <Pair
              key={a}
              label={a}
              value={scoreLabel(publishedFor(course?.id || "", a))}
            />
          ))}
        </Card>
        <Info
          yellow
          title="Results arrive progressively"
          text="An assessment remains hidden until it has been approved and published."
        />
        <Button
          secondary
          label="Report a suspected mark error"
          icon="chatbubble-ellipses-outline"
          onPress={() => {
            p.setMarkId(
              ownMarks.find((m) => m.course === course?.id)?.id || "",
            );
            p.navigate("Report a mark issue");
          }}
        />
        <Button
          secondary
          label="View normal session"
          onPress={() => p.navigate("Normal session")}
        />
      </>
    );
  if (p.page === "Final results")
    return (
      <>
        {selectors}
        {ownFinal ? (
          <>
            <Hero
              label="Published semester average"
              detail={`${student?.programme} · Level ${student?.level}`}
              value={`${ownFinal.average.toFixed(2)} / 20`}
              extra={`${p.year} · Semester ${p.semester}`}
            />
            <Card>
              <Heading icon="clipboard-outline">Course summary</Heading>
              {ownFinal.courses.map((c) => (
                <Pair
                  key={c.course}
                  label={c.name}
                  value={`${c.score.toFixed(2)} / 20`}
                />
              ))}
            </Card>
            <Info
              title="How final marks are calculated"
              text={Object.entries(ownFinal.weights)
                .map(([a, w]) => `${a}: ${w}%`)
                .join(" · ")}
            />
          </>
        ) : (
          <Info
            title="Final results are not published"
            text="Your official semester average appears here after calculation, validation and publication."
          />
        )}
        <Button
          label="Download my result statement"
          icon="download-outline"
          onPress={() =>
            mutate(
              () => downloadStatement(p.year, p.semester),
              "Result statement downloaded.",
            )
          }
          disabled={p.busy || !ownMarks.length}
        />
      </>
    );
  if (p.page === "Academic status")
    return (
      <>
        {selectors}
        {student?.statusPublished ? (
          <Hero
            label="Enrolment confirmed"
            detail={`${student.programme} · Level ${student.level}`}
            value={
              student.enrolmentStatus === "ACTIVE"
                ? "Active student"
                : student.enrolmentStatus
            }
          />
        ) : (
          <Info
            title="Status not published"
            text="Contact the academic office for your enrolment status."
          />
        )}
        <Card>
          <Heading icon="ribbon-outline">Your batch position</Heading>
          <Text style={s.rank}>
            {ownRank
              ? `${ownRank.position} / ${ownRank.total}`
              : "Awaiting publication"}
          </Text>
          <Body small>
            {student?.programme} · {p.year} · Semester {p.semester}
          </Body>
          <Body small>
            {ownRank
              ? "Published · Competition ranking with shared positions for ties"
              : "Your position stays hidden until official publication."}
          </Body>
        </Card>
        <Info
          title="Your position is private"
          text="You can see only your own position, never the results or names of other students in your batch."
        />
        <Card>
          <Heading icon="clipboard-outline">Academic record</Heading>
          <Pair label="Matricule" value={student?.matricule || "—"} />
          <Pair label="Programme" value={student?.programme || "—"} />
          <Pair label="Academic year" value={p.year} />
        </Card>
      </>
    );
  if (p.page === "Profile and security")
    return (
      <>
        <Hero
          label={d.user.name}
          detail={`${role} · Verified institutional identity`}
          value={student?.matricule || "Staff account"}
        />
        <Card>
          <Heading icon="person-circle-outline">Personal information</Heading>
          <Pair label="Full name" value={d.user.name} />
          <Body small>{d.user.email}</Body>
          {student && (
            <>
              <Pair label="Programme" value={student.programme} />
              <Pair label="Level" value={String(student.level)} />
            </>
          )}
        </Card>
        <Card>
          <Heading icon="shield-checkmark-outline">Account security</Heading>
          <Pair
            label="Email verification"
            value={d.user.verified ? "Verified" : "Pending"}
          />
          <Pair label="Account status" value={d.user.status} />
          <Link onPress={() => p.navigate("Change password")}>
            Change password
          </Link>
        </Card>
        <Info
          title="Need to correct your records?"
          text="Contact the academic office to update your identity or institutional email."
        />
        {role === "Teacher" && (
          <Button
            secondary
            label="My correction requests"
            onPress={() => p.navigate("Correction requests")}
          />
        )}
        <Button
          secondary
          label="Sign out"
          icon="log-out-outline"
          onPress={p.signOut}
          disabled={p.busy}
        />
      </>
    );
  if (p.page === "Change password")
    return (
      <>
        <Field
          label="Current password"
          value={oldPassword}
          onChange={setOldPassword}
          secure
        />
        <Field
          label="New password"
          value={newPassword}
          onChange={setNewPassword}
          secure
        />
        <Field
          label="Confirm new password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          secure
        />
        <Info
          title="Protect your account"
          text="Changing your password signs out all existing sessions. You will sign in again with your new password."
        />
        <Button
          label="Change password"
          onPress={() =>
            mutate(
              async () => {
                if (newPassword !== confirmPassword)
                  throw Error("The new passwords do not match.");
                await api("/auth/change-password", "POST", {
                  currentPassword: oldPassword,
                  newPassword,
                });
                await p.signOut();
              },
              "Password changed. Sign in again.",
              undefined,
              false,
            )
          }
          disabled={p.busy}
        />
      </>
    );
  if (p.page === "Notifications")
    return (
      <>
        {d.notifications.length ? (
          d.notifications
            .slice()
            .reverse()
            .map((n) => (
              <Pressable
                key={n.id}
                onPress={() =>
                  mutate(
                    () => api(`/notifications/${n.id}/read`, "PATCH", {}),
                    "",
                  )
                }
              >
                <Card tone={n.read ? "white" : "soft"}>
                  <Heading icon="notifications-outline">{n.title}</Heading>
                  <Body>{n.body}</Body>
                  <Body small>
                    {new Date(n.createdAt).toLocaleString()} ·{" "}
                    {n.read ? "Read" : "Unread"}
                  </Body>
                </Card>
              </Pressable>
            ))
        ) : (
          <Info
            title="You’re up to date"
            text="Publication updates and replies from the academic office will appear here."
          />
        )}
      </>
    );
  if (p.page === "My assigned courses")
    return (
      <>
        {selectors}
        <Hero
          label={`Welcome, ${d.user.name}`}
          detail={`Teacher / Marker · ${p.year}`}
          value={`${courses.length} courses`}
          extra="Only your assigned courses are available."
        />
        {courses.map((c) => {
          const drafts = scopeMarks.filter(
            (m) => m.course === c.id && m.stage === "DRAFT",
          );
          return (
            <Pressable
              key={c.id}
              onPress={() => chooseCourse(c.id, "Enter marks")}
            >
              <Card>
                <Heading icon="book-outline">{c.name}</Heading>
                <Body small>
                  {c.id} · Level {c.level} · Semester {c.semester}
                </Body>
                <Pair
                  label={`${d.students.filter((s) => s.courseIds.includes(c.id) && s.enrolmentStatus === "ACTIVE").length} students`}
                  value={drafts.length ? "Drafts available" : "Review marks"}
                />
                <Button
                  label="Continue mark entry"
                  icon="create-outline"
                  onPress={() => chooseCourse(c.id, "Enter marks")}
                />
              </Card>
            </Pressable>
          );
        })}
        {!courses.length && (
          <Info
            title="No courses assigned"
            text="Choose another semester or contact the academic office."
          />
        )}
        <Info
          title="Choose an assessment"
          text="CA and normal session marks follow the same controlled review process."
        />
      </>
    );
  if (p.page === "Enter marks")
    return (
      <>
        {selectors}
        {courseSelector}
        {!course ? (
          <Info
            title="No assigned course"
            text="Contact the academic office to request an assignment."
          />
        ) : (
          <>
            <Pair
              label={`${list.filter((m) => m.score !== null).length} of ${roster.length} entered`}
              value="Max: 20"
            />
            <Field
              label="Search student"
              value={query}
              onChange={setQuery}
              placeholder="Search name or matricule"
            />
            <Card>
              <Heading icon="clipboard-outline">Student marks</Heading>
              {roster
                .filter((s) =>
                  `${s.name} ${s.matricule}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((s0) => {
                  const mark = list.find((m) => m.studentId === s0.id);
                  const editable =
                    !mark || (mark.stage === "DRAFT" && !mark.everSubmitted);
                  return (
                    <View key={s0.id} style={s.markRow}>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={ui.heading}>{s0.name}</Text>
                        <Body small>
                          {s0.matricule} · {mark?.stage || "Not entered"}
                        </Body>
                      </View>
                      {editable ? (
                        <TextInput
                          accessibilityLabel={`Mark for ${s0.name}`}
                          keyboardType="decimal-pad"
                          value={drafts[s0.id] || ""}
                          onChangeText={(v) =>
                            setDrafts({ ...drafts, [s0.id]: v })
                          }
                          placeholder="—"
                          style={s.markInput}
                        />
                      ) : (
                        <Pressable
                          onPress={() => {
                            p.setMarkId(mark.id);
                            p.navigate("Correct a mark");
                          }}
                        >
                          <Text style={ui.value}>{mark.score} / 20 ✎</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
            </Card>
            <Info
              yellow
              title="Save before submitting"
              text="Drafts are private. Every active student needs a mark before the assessment list can be submitted."
            />
            <Button
              label="Save draft"
              icon="save-outline"
              disabled={p.busy}
              onPress={() =>
                mutate(async () => {
                  const count = await saveDrafts();
                  if (!count)
                    throw Error("There are no changed draft marks to save.");
                }, "Draft marks saved.")
              }
            />
            <Button
              secondary
              label="Save and submit for review"
              icon="paper-plane-outline"
              disabled={p.busy}
              onPress={() =>
                mutate(async () => {
                  if (
                    roster.some((s0) => {
                      const m = list.find((m) => m.studentId === s0.id);
                      return (
                        (!m || m.score === null) &&
                        !(drafts[s0.id] || "").trim()
                      );
                    })
                  )
                    throw Error(
                      "Enter a mark for every active student before submitting.",
                    );
                  await saveDrafts();
                  await api("/marks/submit", "POST", {
                    ...selected,
                    course: course.id,
                    assessment: p.assessment,
                  });
                }, "Assessment list submitted for review.")
              }
            />
          </>
        )}
      </>
    );
  if (p.page === "Correct a mark") {
    const holder = d.students.find((s0) => s0.id === current?.studentId);
    const permit = d.permits.find(
      (x) =>
        x.markId === current?.id &&
        x.decision === "GRANTED" &&
        !x.used &&
        x.expiresAt > Date.now(),
    );
    return current ? (
      <>
        <Hero
          label={holder?.name || "Student"}
          detail={`${holder?.matricule} · ${d.courses.find((c) => c.id === current.course)?.name}`}
          value={`${current.assessment} / ${current.stage.toLowerCase()}`}
        />
        <Pair label="Current saved score" value={scoreLabel(current)} />
        <Field
          label="Enter corrected score · out of 20"
          value={correction}
          onChange={setCorrection}
          numeric
        />
        <Field
          label="Reason for correction"
          value={reason}
          onChange={setReason}
          multiline
        />
        <Info
          title="A traceable correction"
          text="The previous score, your reason, identity and date are preserved in the audit trail. Changed results require approval again."
        />
        {role === "Teacher" &&
        (current.everSubmitted || current.stage !== "DRAFT") &&
        !permit ? (
          <Button
            label="Request correction authorisation"
            icon="shield-checkmark-outline"
            onPress={() =>
              mutate(
                () =>
                  api(`/marks/${current.id}/modification-requests`, "POST", {
                    reason,
                  }),
                "Correction request sent to the administrator.",
              )
            }
            disabled={p.busy}
          />
        ) : (
          <Button
            label="Save correction"
            icon="save-outline"
            onPress={() =>
              mutate(async () => {
                if (!correction.trim()) throw Error("Enter a corrected score.");
                await api(`/marks/${current.id}`, "PATCH", {
                  score: Number(correction),
                  reason,
                  version: current.version,
                });
              }, "Correction saved. Review and publication are required again.")
            }
            disabled={p.busy}
          />
        )}
        <Button
          secondary
          label="Cancel"
          onPress={() =>
            p.navigate(role === "Teacher" ? "Enter marks" : "Review submission")
          }
        />
      </>
    ) : (
      <Info
        title="Select a mark"
        text="Open a student mark from the class list to correct it."
      />
    );
  }
  if (p.page === "Approval queue") {
    const grouped = new Map<string, Mark[]>();
    for (const m of scopeMarks.filter((m) => m.stage === filter)) {
      const key = `${m.course}:${m.assessment}`;
      grouped.set(key, [...(grouped.get(key) || []), m]);
    }
    return (
      <>
        {selectors}
        <Hero
          label="Ready for your review"
          detail={`${p.year} · Semester ${p.semester}`}
          value={`${grouped.size} submissions`}
          extra="Review → Validate → Publish"
        />
        <Chips
          items={["SUBMITTED", "VALIDATED", "PUBLISHED"]}
          value={filter}
          onChange={setFilter}
        />
        {Array.from(grouped, ([key, marks]) => (
          <Pressable
            key={key}
            onPress={() => {
              p.setCourseId(marks[0].course);
              p.setAssessment(marks[0].assessment);
              p.setMarkId(marks[0].id);
              p.navigate("Review submission");
            }}
          >
            <Card>
              <Heading icon="book-outline">
                {d.courses.find((c) => c.id === marks[0].course)?.name}
              </Heading>
              <Body small>
                {marks[0].course} · {marks[0].assessment}
              </Body>
              <Pair
                label={filter.toLowerCase()}
                value={`${marks.length} marks ›`}
              />
            </Card>
          </Pressable>
        ))}
        {!grouped.size && (
          <Info
            title="No submissions in this category"
            text="New assessment lists will appear when teachers submit their marks."
          />
        )}
        <Button
          secondary
          label={`Student mark enquiries · ${d.issues.filter((i) => i.status === "OPEN").length} open`}
          icon="chatbubble-ellipses-outline"
          onPress={() => p.navigate("Student enquiries")}
        />
      </>
    );
  }
  if (p.page === "Review submission")
    return (
      <>
        {courseSelector}
        <Card>
          <Heading icon="book-outline">
            {course?.name || "No selected course"}
          </Heading>
          <Body small>
            {course?.id} · {p.assessment}
          </Body>
          <Pair label="Status" value={list[0]?.stage || "No marks"} />
          <Pair
            label="Coverage"
            value={`${list.filter((m) => m.score !== null).length} / ${roster.length} students`}
          />
          <Pair
            label="Range check"
            value={
              list.every(
                (m) => m.score !== null && m.score >= 0 && m.score <= 20,
              )
                ? "All scores within 0–20"
                : "Review required"
            }
          />
        </Card>
        <Card>
          <Heading icon="clipboard-outline">Mark preview</Heading>
          {list.map((m) => (
            <Pressable
              key={m.id}
              onPress={() => {
                p.setMarkId(m.id);
                p.navigate("Correct a mark");
              }}
            >
              <Pair
                label={studentName(m.studentId)}
                value={`${scoreLabel(m)}  ✎`}
              />
            </Pressable>
          ))}
        </Card>
        <Info
          yellow
          title="Review before validating"
          text="Confirm student identities, coverage and marks before approving this list."
        />
        {groupIds("SUBMITTED").length > 0 && (
          <Button
            label={`Validate ${groupIds("SUBMITTED").length} marks`}
            icon="shield-checkmark-outline"
            disabled={p.busy}
            onPress={() =>
              mutate(
                () =>
                  api("/marks/transition", "POST", {
                    ids: groupIds("SUBMITTED"),
                    to: "VALIDATED",
                  }),
                "Marks validated.",
                "Publish results",
              )
            }
          />
        )}
        <Button
          secondary
          label="Continue to publication"
          disabled={!groupIds("VALIDATED").length || p.busy}
          onPress={() => p.navigate("Publish results")}
        />
        <Button
          secondary
          label="Return for correction with reason"
          icon="return-down-back-outline"
          onPress={() => setReturnOpen(!returnOpen)}
        />
        {returnOpen && (
          <>
            <Field
              label="Reason for returning this list"
              value={returnReason}
              onChange={setReturnReason}
              multiline
            />
            <Button
              label="Return submitted marks"
              disabled={p.busy || !groupIds("SUBMITTED").length}
              onPress={() =>
                mutate(
                  () =>
                    api("/marks/transition", "POST", {
                      ids: groupIds("SUBMITTED"),
                      to: "DRAFT",
                      reason: returnReason,
                    }),
                  "Marks returned. Teacher corrections still require administrator authorisation.",
                  "Approval queue",
                )
              }
            />
          </>
        )}
      </>
    );
  if (p.page === "Publish results")
    return (
      <>
        <Hero
          label={
            groupIds("VALIDATED").length
              ? "Ready to publish"
              : "Publication status"
          }
          detail={`${course?.name} · ${p.assessment}`}
          value={`${list.length} marks`}
          extra={`${groupIds("VALIDATED").length} validated · ${groupIds("PUBLISHED").length} published`}
        />
        <Card>
          <Heading icon="clipboard-outline">Publication checklist</Heading>
          <Pair label="Marks reviewed" value={String(list.length)} />
          <Pair
            label="Validated marks"
            value={String(groupIds("VALIDATED").length)}
          />
          <Pair label="Enrolled students" value={String(roster.length)} />
          <Pair label="Academic period" value={`${p.year} · S${p.semester}`} />
        </Card>
        <Info
          yellow
          title="Each student sees only their mark"
          text="Publishing makes the validated results visible to their owners and creates private notifications."
        />
        <Button
          label="Confirm publication"
          icon="checkmark-circle-outline"
          disabled={!groupIds("VALIDATED").length || p.busy}
          onPress={() =>
            mutate(
              () =>
                api("/marks/transition", "POST", {
                  ids: groupIds("VALIDATED"),
                  to: "PUBLISHED",
                }),
              "Results published and student notifications created.",
            )
          }
        />
        <Button
          secondary
          label="Back to review"
          icon="arrow-back"
          onPress={() => p.navigate("Review submission")}
        />
      </>
    );
  if (p.page === "Final marks") {
    const finals = d.finals.filter(
      (f) =>
        f.year === p.year && f.semester === p.semester && f.batch === batch,
    );
    const example = finals[0];
    const computed = finals.length > 0;
    return (
      <>
        {selectors}
        {batchSelector}
        <Card>
          <Heading icon="options-outline">Assessment weights</Heading>
          <Body small>Configurable institutional formula</Body>
          {assess.map((a) => (
            <Pressable key={a} onPress={() => setWeightOpen(!weightOpen)}>
              <Pair label={a} value={`${weights[a] || 0}%  ⌄`} />
            </Pressable>
          ))}
          <Pair
            label="Total weight"
            value={`${Object.values(weights).reduce((sum, w) => sum + Number(w || 0), 0)}%`}
          />
          {weightOpen &&
            assess.map((a) => (
              <Field
                key={a}
                label={`${a} weight (%)`}
                value={weights[a] || "0"}
                onChange={(v) => setWeights({ ...weights, [a]: v })}
                numeric
              />
            ))}
        </Card>
        <Card>
          <Heading icon="calculator-outline">Calculation preview</Heading>
          {example ? (
            <>
              <Body small>{studentName(example.studentId)}</Body>
              {example.courses.map((c) => (
                <Pair
                  key={c.course}
                  label={c.name}
                  value={`${c.score.toFixed(2)} / 20`}
                />
              ))}
              <Pair
                label="Credit-weighted average"
                value={`${example.average.toFixed(2)} / 20`}
              />
            </>
          ) : (
            <Body>
              Calculate final marks to see the course and semester preview.
            </Body>
          )}
        </Card>
        <Info
          yellow
          title="Readiness is checked before calculation"
          text="Every required assessment must be published for every active student in the batch. Weights must total 100%."
        />
        <Button
          label="Calculate final marks"
          icon="calculator-outline"
          disabled={p.busy}
          onPress={() =>
            mutate(
              () =>
                api("/finals/compute", "POST", {
                  ...selected,
                  batch,
                  weights: Object.fromEntries(
                    assess.map((a) => [a, Number(weights[a] || 0)]),
                  ),
                }),
              "Final marks calculated. Review before publication.",
            )
          }
        />
        {computed && (
          <>
            <Pair
              label={`${finals.length} final results`}
              value={
                finals.every((f) => f.stage === "PUBLISHED")
                  ? "Published"
                  : finals.every((f) => f.stage === "VALIDATED")
                    ? "Validated"
                    : "Draft"
              }
            />
            <Button
              label="Validate and publish final results"
              icon="shield-checkmark-outline"
              disabled={p.busy || finals.every((f) => f.stage === "PUBLISHED")}
              onPress={() =>
                mutate(async () => {
                  if (finals.some((f) => f.stage === "DRAFT"))
                    await api("/finals/validate", "POST", {
                      ...selected,
                      batch,
                    });
                  await api("/finals/publish", "POST", { ...selected, batch });
                }, "Final results published.")
              }
            />
          </>
        )}
        <Link onPress={() => p.navigate("Publish batch position")}>
          Calculate ranking · Review final averages ›
        </Link>
      </>
    );
  }
  if (p.page === "Publish batch position") {
    const population = d.students.filter(
      (s) => s.batch === batch && s.enrolmentStatus === "ACTIVE",
    );
    const finals = d.finals.filter(
      (f) =>
        f.batch === batch && f.year === p.year && f.semester === p.semester,
    );
    const ranks = d.rankings.filter(
      (r) =>
        r.batch === batch && r.year === p.year && r.semester === p.semester,
    );
    return (
      <>
        {selectors}
        {batchSelector}
        <Hero
          label={`${population[0]?.programme || "Selected batch"} · Level ${population[0]?.level || "—"}`}
          detail={`${p.year} · Semester ${p.semester}`}
          value={`${population.length} students`}
          extra={`${finals.filter((f) => f.stage === "PUBLISHED").length} published final results`}
        />
        <Card>
          <Heading icon="ribbon-outline">Ranking configuration</Heading>
          <Pair label="Population" value={batch || "No batch"} />
          <Pair label="Sort order" value="Final average ↓" />
          <Pair label="Tie handling" value="Shared competition positions" />
        </Card>
        <Card>
          <Heading icon="person-outline">Private position preview</Heading>
          {ranks.length ? (
            ranks
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((rank) => (
                <Pair
                  key={rank.id}
                  label={studentName(rank.studentId)}
                  value={`${rank.position} / ${rank.total}`}
                />
              ))
          ) : (
            <Body>
              Calculate positions after the entire batch’s final results are
              published.
            </Body>
          )}
        </Card>
        <Info
          yellow
          title="Publish only individual positions"
          text="Each student sees only their own official position. The batch list is available only to the results officer."
        />
        <Button
          secondary
          label="Calculate batch positions"
          icon="calculator-outline"
          disabled={p.busy}
          onPress={() =>
            mutate(
              () => api("/rankings/compute", "POST", { ...selected, batch }),
              "Private batch positions calculated.",
            )
          }
        />
        <Button
          label="Validate and publish positions"
          icon="shield-checkmark-outline"
          disabled={
            p.busy ||
            !ranks.length ||
            ranks.every((r) => r.stage === "PUBLISHED")
          }
          onPress={() =>
            mutate(
              () => api("/rankings/publish", "POST", { ...selected, batch }),
              "Private batch positions published.",
            )
          }
        />
      </>
    );
  }
  if (p.page === "Administration")
    return (
      <>
        <Hero
          label="A connected academic office"
          detail="Manage access. Keep records."
          value={`${d.students.length} students`}
          extra={`${d.teachers.length} teachers · ${d.courses.length} courses · ${new Set(d.students.map((s) => s.programme)).size} programmes`}
        />
        <Text style={ui.section}>Manage your institution</Text>
        {[
          [
            "Student & staff accounts",
            "Activate access, import student records and manage accounts.",
            "Student accounts",
            "people-outline",
          ],
          [
            "Academic structure",
            "Years, semesters, courses and teacher assignments.",
            "Academic setup",
            "calendar-outline",
          ],
          [
            "Audit trail",
            "Read the protected history of changes and publications.",
            "Audit trail",
            "time-outline",
          ],
        ].map(([title, description, target, icon]) => (
          <Pressable key={target} onPress={() => p.navigate(target)}>
            <Card>
              <Heading icon={icon as "people-outline"}>{title}</Heading>
              <Body>{description}</Body>
              <Text style={ui.link}>Open workspace ›</Text>
            </Card>
          </Pressable>
        ))}
        <Info
          title="Clear separation of duties"
          text="Account access and result publication are managed separately. Only results officers publish academic marks."
        />
        <Button
          secondary
          label={`Correction authorisations · ${d.permits.filter((x) => x.decision === "PENDING").length} pending`}
          icon="shield-checkmark-outline"
          onPress={() => p.navigate("Correction requests")}
        />
        {d.emailMode === "development" && (
          <Button
            secondary
            label="Development email inbox"
            icon="mail-outline"
            onPress={() =>
              mutate(
                async () => {
                  const result = await api<{ messages: typeof mailbox }>(
                    "/dev/mailbox",
                  );
                  setMailbox(result.messages);
                },
                "",
                "Development email inbox",
              )
            }
          />
        )}
        <Button
          secondary
          label="My account"
          icon="person-outline"
          onPress={() => p.navigate("Profile and security")}
        />
      </>
    );
  if (p.page === "Student accounts") {
    const staff = d.users.filter((u) => u.role !== "Student");
    const records = d.students.filter((s) =>
      `${s.name} ${s.matricule} ${s.email}`
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
    return (
      <>
        <Field
          label="Search matricule, name or email"
          value={query}
          onChange={setQuery}
        />
        <View style={ui.between}>
          <Chips
            items={["Students", "Staff", "All"]}
            value={accountTab}
            onChange={setAccountTab}
          />
          <Link onPress={() => setAddOpen(!addOpen)}>＋ Add</Link>
        </View>
        {addOpen && (
          <Card tone="soft">
            <Heading icon="person-add-outline">
              {accountTab === "Staff"
                ? "Invite a staff member"
                : "Add institutional student record"}
            </Heading>
            <Field
              label="Full name"
              value={recordName}
              onChange={setRecordName}
            />
            {accountTab !== "Staff" && (
              <Field
                label="Matricule"
                value={recordMatricule}
                onChange={setRecordMatricule}
              />
            )}
            <Field
              label="Institutional email"
              value={recordEmail}
              onChange={setRecordEmail}
            />
            {accountTab === "Staff" && (
              <Chips
                items={["Teacher", "Results Officer", "Administrator"]}
                value={staffRole}
                onChange={setStaffRole}
              />
            )}
            <Button
              label={
                accountTab === "Staff"
                  ? "Send staff invitation"
                  : "Add student record"
              }
              disabled={p.busy}
              onPress={() =>
                mutate(
                  () =>
                    accountTab === "Staff"
                      ? api("/staff/invite", "POST", {
                          name: recordName,
                          email: recordEmail,
                          role: staffRole,
                        })
                      : api("/students/import", "POST", {
                          records: [
                            {
                              name: recordName,
                              matricule: recordMatricule,
                              email: recordEmail,
                              programme: "Software engineering",
                              level: 3,
                              batch: "SE-L3",
                            },
                          ],
                        }),
                  accountTab === "Staff"
                    ? "Invitation queued. The staff member must verify their email and choose a password."
                    : "Student record added. They can now register and verify their email.",
                )
              }
            />
          </Card>
        )}
        {accountTab !== "Staff" &&
          records.map((st) => {
            const user = d.users.find((u) => u.studentId === st.id);
            return (
              <Card key={st.id}>
                <Heading icon="person-outline">{st.name}</Heading>
                <Body small>
                  {st.matricule} · {st.programme}
                </Body>
                <Pair
                  label="Account status"
                  value={
                    user
                      ? user.status === "ACTIVE"
                        ? "Active"
                        : "Disabled"
                      : "Not registered"
                  }
                />
                <Pair
                  label="Identity"
                  value={user?.verified ? "Verified" : "Awaiting verification"}
                />
                <Pair label="Enrolment" value={st.enrolmentStatus} />
                <View style={s.links}>
                  {user && (
                    <Link
                      onPress={() =>
                        mutate(
                          () =>
                            api(
                              `/users/${user.id}/${user.status === "ACTIVE" ? "disable" : "enable"}`,
                              "PATCH",
                              {},
                            ),
                          "Account access updated.",
                        )
                      }
                    >
                      {user.status === "ACTIVE"
                        ? "Deactivate account"
                        : "Activate account"}
                    </Link>
                  )}
                  <Link
                    onPress={() => {
                      setEditing(editing === st.id ? "" : st.id);
                      setEditName(st.name);
                      setEditProgramme(st.programme);
                      setEditCourseIds(st.courseIds);
                    }}
                  >
                    Edit record
                  </Link>
                </View>
                {editing === st.id && (
                  <>
                    <Field
                      label="Full name"
                      value={editName}
                      onChange={setEditName}
                    />
                    <Field
                      label="Programme"
                      value={editProgramme}
                      onChange={setEditProgramme}
                    />
                    <Body small>Enrolled courses</Body>
                    <Chips
                      items={d.courses.map((c) => c.id)}
                      value=""
                      selected={editCourseIds}
                      onChange={(id) =>
                        setEditCourseIds(
                          editCourseIds.includes(id)
                            ? editCourseIds.filter((c) => c !== id)
                            : [...editCourseIds, id],
                        )
                      }
                    />
                    <Body small>
                      {editCourseIds.join(" · ") || "No courses selected"}
                    </Body>
                    <Button
                      label="Save student record"
                      icon="save-outline"
                      disabled={p.busy}
                      onPress={() =>
                        mutate(
                          () =>
                            api(`/students/${st.id}`, "PATCH", {
                              name: editName,
                              programme: editProgramme,
                              courseIds: editCourseIds,
                            }),
                          "Student record saved.",
                        )
                      }
                    />
                    <Chips
                      items={["ACTIVE", "SUSPENDED", "WITHDRAWN"]}
                      value={st.enrolmentStatus}
                      onChange={(status) =>
                        mutate(
                          () =>
                            api(`/students/${st.id}`, "PATCH", {
                              enrolmentStatus: status,
                            }),
                          "Enrolment updated independently of account access.",
                        )
                      }
                    />
                    <Button
                      secondary
                      label={
                        st.statusPublished
                          ? "Academic status published"
                          : "Publish academic status"
                      }
                      disabled={p.busy || st.statusPublished}
                      onPress={() =>
                        mutate(
                          () =>
                            api(`/students/${st.id}`, "PATCH", {
                              statusPublished: true,
                            }),
                          "Academic status published.",
                        )
                      }
                    />
                  </>
                )}
              </Card>
            );
          })}
        {accountTab !== "Students" &&
          staff
            .filter((u) =>
              `${u.name} ${u.email}`
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .map((user) => (
              <Card key={user.id}>
                <Heading icon="briefcase-outline">{user.name}</Heading>
                <Body small>
                  {user.email} · {user.role}
                </Body>
                <Pair label="Account access" value={user.status} />
                <Link
                  onPress={() =>
                    mutate(
                      () =>
                        api(
                          `/users/${user.id}/${user.status === "ACTIVE" ? "disable" : "enable"}`,
                          "PATCH",
                          {},
                        ),
                      "Staff account access updated.",
                    )
                  }
                >
                  {user.status === "ACTIVE"
                    ? "Deactivate account"
                    : "Activate account"}
                </Link>
                {user.role === "Teacher" && (
                  <Link onPress={() => p.navigate("Academic setup")}>
                    Manage course assignments
                  </Link>
                )}
              </Card>
            ))}
        <Button
          secondary
          label="Import official student CSV"
          icon="cloud-upload-outline"
          onPress={() => setImportOpen(!importOpen)}
        />
        {importOpen && (
          <Card tone="soft">
            <Body small>
              Columns: matricule,name,email,programme,level,batch. Optional
              courseIds uses semicolons.
            </Body>
            {Platform.OS === "web" && (
              <Button
                secondary
                label="Choose CSV file"
                onPress={() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = ".csv,text/csv";
                  input.onchange = async () => {
                    const file = input.files?.[0];
                    if (file) setCsv(await file.text());
                  };
                  input.click();
                }}
              />
            )}
            <Field
              label="CSV contents"
              value={csv}
              onChange={setCsv}
              multiline
              placeholder="matricule,name,email,programme,level,batch"
            />
            <Button
              label="Validate and import records"
              disabled={p.busy}
              onPress={() =>
                mutate(
                  () =>
                    api("/students/import", "POST", {
                      records: parseStudentCsv(csv),
                    }),
                  "Student records imported.",
                )
              }
            />
          </Card>
        )}
        <Info
          yellow
          title="Account access is independent"
          text="Deactivating access never deletes student marks, identity records or audit history."
        />
      </>
    );
  }
  if (p.page === "Academic setup")
    return (
      <>
        <Card>
          <Heading icon="calendar-outline">Academic calendar</Heading>
          <Pair label="Academic year" value={academicYear} />
          <Pair
            label="Current semester"
            value={`Semester ${academicSemester}`}
          />
          <Link onPress={() => setCalendarOpen(!calendarOpen)}>
            ＋ Add year · Edit calendar
          </Link>
          {calendarOpen && (
            <>
              <Field
                label="Academic year"
                value={academicYear}
                onChange={setAcademicYear}
              />
              <Chips
                items={["Semester 1", "Semester 2"]}
                value={`Semester ${academicSemester}`}
                onChange={(v) => setAcademicSemester(v.endsWith("1") ? 1 : 2)}
              />
            </>
          )}
        </Card>
        <Card>
          <Heading icon="book-outline">Course catalogue</Heading>
          {d.courses.map((c) => (
            <Pressable key={c.id} onPress={() => p.setCourseId(c.id)}>
              <Pair
                label={`${c.id} · ${c.name}`}
                value={`${c.credits} credits ${c.id === course?.id ? "✓" : "›"}`}
              />
            </Pressable>
          ))}
          <Link onPress={() => setCourseOpen(!courseOpen)}>＋ Add course</Link>
          {courseOpen && (
            <>
              <Field
                label="Course code"
                value={newCourseId}
                onChange={setNewCourseId}
              />
              <Field
                label="Course title"
                value={newCourseName}
                onChange={setNewCourseName}
              />
              <Button
                label="Add course"
                disabled={p.busy}
                onPress={() =>
                  mutate(
                    () =>
                      api("/courses", "POST", {
                        id: newCourseId,
                        name: newCourseName,
                        year: academicYear,
                        semester: academicSemester,
                        credits: 3,
                        programme: "Software engineering",
                        level: 3,
                      }),
                    "Course added. Import student enrolments to include it in class lists.",
                  )
                }
              />
            </>
          )}
        </Card>
        <Card>
          <Heading icon="school-outline">
            Selected course · {course?.id || "—"}
          </Heading>
          <Pair label="Maximum score" value="20" />
          <Field
            label="Course credits"
            value={credits}
            onChange={setCredits}
            numeric
          />
          <Body small>Assign teacher</Body>
          <Chips
            items={d.teachers.map((t) => t.name)}
            value={d.teachers.find((t) => t.id === teacherId)?.name || ""}
            onChange={(name) =>
              setTeacherId(d.teachers.find((t) => t.name === name)?.id || "")
            }
          />
        </Card>
        <Info
          title="Keep academic records consistent"
          text="Every course belongs to its programme, level, year and semester. Teachers access only their assigned courses."
        />
        <Button
          label="Save academic changes"
          icon="save-outline"
          disabled={p.busy}
          onPress={() =>
            mutate(
              () =>
                api("/academic", "PATCH", {
                  year: academicYear,
                  semester: academicSemester,
                  ...(course
                    ? {
                        course: course.id,
                        credits: Number(credits),
                        ...(teacherId ? { teacherId } : {}),
                      }
                    : {}),
                }),
              "Academic changes saved.",
            )
          }
        />
      </>
    );
  if (p.page === "Audit trail") {
    const rows = d.audit
      .slice()
      .reverse()
      .filter(
        (a) =>
          `${a.actorName} ${a.action} ${a.resource} ${JSON.stringify(a.before)} ${JSON.stringify(a.after)}`
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (auditFilter === "All actions" || a.action.includes(auditFilter)),
      );
    return (
      <>
        <Field
          label="Search user, action or record"
          value={query}
          onChange={setQuery}
        />
        <Chips
          items={[
            "All actions",
            "PUBLISHED",
            "CORRECTED",
            "ACCOUNT",
            "CORRECTION",
          ]}
          value={auditFilter}
          onChange={setAuditFilter}
        />
        <Text style={ui.section}>Recorded activity · {rows.length}</Text>
        {rows.map((a) => (
          <Card key={a.id}>
            <Heading icon="time-outline">
              {a.action.replaceAll("_", " ")}
            </Heading>
            <Body small>
              {new Date(a.createdAt).toLocaleString()} · {a.actorName} ·{" "}
              {a.role}
            </Body>
            <Body small>{a.resource}</Body>
            {a.action === "MARK_CORRECTED" && (
              <Body>
                {String((a.before as Mark)?.score)} →{" "}
                {String((a.after as Mark)?.score)} / 20
              </Body>
            )}
            <Link onPress={() => setEditing(editing === a.id ? "" : a.id)}>
              {editing === a.id ? "Hide record" : "View record"}
            </Link>
            {editing === a.id && (
              <Body small>
                {JSON.stringify({ before: a.before, after: a.after }, null, 2)}
              </Body>
            )}
          </Card>
        ))}
        <Info
          yellow
          title="Protected history"
          text="These records are read-only. Every sensitive change is stored with its author and timestamp."
        />
      </>
    );
  }
  if (p.page === "Correction requests")
    return (
      <>
        {d.permits.length ? (
          d.permits
            .slice()
            .reverse()
            .map((permit) => (
              <Card key={permit.id}>
                <Heading icon="shield-checkmark-outline">
                  Correction authorisation
                </Heading>
                <Body small>Mark: {permit.markId}</Body>
                <Body>{permit.reason}</Body>
                <Pair label="Requested by" value={permit.requestedName} />
                <Pair
                  label="Decision"
                  value={permit.decision + (permit.used ? " · Used" : "")}
                />
                {permit.decision === "GRANTED" && !permit.used && (
                  <Body small>
                    Expires {new Date(permit.expiresAt).toLocaleString()}
                  </Body>
                )}
                {role === "Administrator" && permit.decision === "PENDING" && (
                  <>
                    <Button
                      label="Grant for 24 hours"
                      disabled={p.busy}
                      onPress={() =>
                        mutate(
                          () =>
                            api(
                              `/modification-authorisations/${permit.id}`,
                              "PATCH",
                              { decision: "GRANTED" },
                            ),
                          "One-use authorisation granted.",
                        )
                      }
                    />
                    <Button
                      secondary
                      label="Deny request"
                      disabled={p.busy}
                      onPress={() =>
                        mutate(
                          () =>
                            api(
                              `/modification-authorisations/${permit.id}`,
                              "PATCH",
                              { decision: "DENIED" },
                            ),
                          "Request denied.",
                        )
                      }
                    />
                  </>
                )}
                {role === "Teacher" &&
                  permit.decision === "GRANTED" &&
                  !permit.used && (
                    <Link
                      onPress={() => {
                        const m = d.marks.find((m) => m.id === permit.markId);
                        if (m) {
                          p.setCourseId(m.course);
                          p.setAssessment(m.assessment);
                        }
                        p.setMarkId(permit.markId);
                        p.navigate("Correct a mark");
                      }}
                    >
                      Open mark for correction
                    </Link>
                  )}
              </Card>
            ))
        ) : (
          <Info
            title="No correction requests"
            text="Teachers can request an authorisation from a previously submitted mark."
          />
        )}
      </>
    );
  if (p.page === "Development email inbox")
    return (
      <>
        <Info
          title="Local test email"
          text="These messages are stored in the local database. No real emails are sent in development mode."
        />
        {mailbox
          .slice()
          .reverse()
          .map((m) => (
            <Card key={m.id}>
              <Heading icon="mail-outline">{m.subject}</Heading>
              <Body small>
                {m.to} · {new Date(m.createdAt).toLocaleString()}
              </Body>
              <Body>{m.body}</Body>
            </Card>
          ))}
        {!mailbox.length && <Body>No messages have been queued yet.</Body>}
      </>
    );
  if (p.page === "Report a mark issue")
    return (
      <>
        <Info
          title="Ask the academic office to review a mark"
          text="Reporting an issue does not change a mark. The results officer will respond after reviewing it."
        />
        <Chips
          items={ownMarks.map((m) => `${m.course} · ${m.assessment}`)}
          value={
            ownMarks.find((m) => m.id === p.markId)
              ? `${ownMarks.find((m) => m.id === p.markId)!.course} · ${ownMarks.find((m) => m.id === p.markId)!.assessment}`
              : ""
          }
          onChange={(label) =>
            p.setMarkId(
              ownMarks.find((m) => `${m.course} · ${m.assessment}` === label)
                ?.id || "",
            )
          }
        />
        <Field
          label="Describe the suspected error"
          value={issueMessage}
          onChange={setIssueMessage}
          multiline
        />
        <Button
          label="Send enquiry"
          disabled={p.busy}
          onPress={() =>
            mutate(
              () =>
                api("/issues", "POST", {
                  markId: p.markId,
                  message: issueMessage,
                }),
              "Your enquiry was sent to the academic office.",
            )
          }
        />
        {d.issues.map((i) => (
          <Card key={i.id}>
            <Pair label="Your enquiry" value={i.status} />
            <Body>{i.message}</Body>
            {i.response && <Body>{i.response}</Body>}
          </Card>
        ))}
      </>
    );
  if (p.page === "Student enquiries")
    return (
      <>
        {d.issues.length ? (
          d.issues.map((issue) => (
            <Card key={issue.id}>
              <Heading icon="chatbubble-ellipses-outline">
                {studentName(issue.studentId)}
              </Heading>
              <Pair label="Mark enquiry" value={issue.status} />
              <Body>{issue.message}</Body>
              <Body small>Mark: {issue.markId}</Body>
              {issue.status === "OPEN" ? (
                <>
                  <Field
                    label="Response to student"
                    value={responses[issue.id] || ""}
                    onChange={(v) =>
                      setResponses({ ...responses, [issue.id]: v })
                    }
                    multiline
                  />
                  <Button
                    label="Send response and resolve"
                    disabled={p.busy}
                    onPress={() =>
                      mutate(
                        () =>
                          api(`/issues/${issue.id}`, "PATCH", {
                            response: responses[issue.id] || "",
                          }),
                        "Response sent to the student.",
                      )
                    }
                  />
                </>
              ) : (
                <Body>{issue.response}</Body>
              )}
            </Card>
          ))
        ) : (
          <Info
            title="No student enquiries"
            text="Reports of suspected mark errors will appear here."
          />
        )}
      </>
    );
  return (
    <Info
      title="Choose a workspace page"
      text="Use the navigation below to continue."
    />
  );
}
const s = StyleSheet.create({
  selectors: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: colors.soft,
    borderRadius: 7,
    padding: 12,
  },
  selectText: { fontSize: 10, color: colors.ink },
  rank: { fontSize: 29, fontWeight: "600", color: colors.blue, lineHeight: 39 },
  markRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderColor: "#EDF2FA",
  },
  markInput: {
    minWidth: 61,
    maxWidth: 70,
    borderWidth: 1,
    borderColor: "#DDE7F5",
    borderRadius: 6,
    padding: 9,
    fontSize: 12,
    color: colors.ink,
    textAlign: "center",
  },
  links: { flexDirection: "row", gap: 14, flexWrap: "wrap" },
});
