// Course Administrator (and Administrator): manage offerings through the
// admission batch, programme, level and semester hierarchy.
import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Busy, Card, Chips, Field, Heading, Hero, Info, Link, Pair, Section, colors, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, programme, users } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { cohortsInYear, curriculumSemesterOf, formatHours, groupByTeachingUnit, yearStart } from "../../../domain/curriculum";
import type { Hours, TeachingUnit } from "../../../domain/types";
import type { ScreenProps } from "../../../app/navigation/types";

const HOUR_KEYS = ["cm", "td", "tp", "ti"] as const;
type HourForm = Record<(typeof HOUR_KEYS)[number], string>;
const EMPTY_HOURS: HourForm = { cm: "", td: "", tp: "", ti: "" };
const toHours = (h: HourForm): Partial<Hours> => {
  const values = Object.fromEntries(HOUR_KEYS.map((k) => [k, h[k].trim() ? Number(h[k]) : null])) as Record<string, number | null>;
  const filled = Object.values(values).filter((v): v is number => v !== null);
  return { ...values, total: filled.length ? filled.reduce((a, b) => a + b, 0) : null };
};

export function CourseManagementScreen({ navigation }: ScreenProps<"Tabs">) {
  const me = useMe();
  const { data: structure } = useAcademic();
  const [selectedIntakeYearId, setSelectedIntakeYearId] = useState("");
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const permittedPrograms = me.user.role === "ADMIN" && me.user.managedProgramIds && !me.user.managedProgramIds.includes("*")
    ? new Set(me.user.managedProgramIds)
    : null;
  const visiblePrograms = (structure?.programs ?? []).filter((p) => !permittedPrograms || permittedPrograms.has(p.id));
  const availableBatches = (structure?.batches ?? []).filter((batch) => visiblePrograms.some((p) => p.id === batch.programId));
  const intakeYears = (structure?.years ?? [])
    .filter((year) => availableBatches.some((batch) => batch.yearId === year.id))
    .sort((a, b) => b.label.localeCompare(a.label));
  const selectedIntakeYear = intakeYears.find((year) => year.id === selectedIntakeYearId);
  const intakeBatches = availableBatches.filter((batch) => batch.yearId === selectedIntakeYear?.id);
  const programsInIntake = visiblePrograms.filter((p) => intakeBatches.some((batch) => batch.programId === p.id));
  const program = programsInIntake.find((p) => p.id === selectedProgramId);
  const programLanguage = program?.language === "ANGLOPHONE" ? "Anglophone" : program?.language === "FRANCOPHONE" ? "Francophone" : "Not assigned";
  const selectedBatch = intakeBatches.find((batch) => batch.programId === program?.id);
  const levelOptions = program ? Array.from({ length: program.durationYears }, (_, i) => String(i + 1)) : [];
  const [selectedLevel, setSelectedLevel] = useState("");
  const [selectedSemesterNumber, setSelectedSemesterNumber] = useState("");
  const level = levelOptions.includes(selectedLevel) ? Number(selectedLevel) : null;
  const targetYearStart = selectedIntakeYear && level ? yearStart(selectedIntakeYear.label) + level - 1 : null;
  const targetAcademicYear = targetYearStart === null
    ? undefined
    : (structure?.years ?? []).find((year) => yearStart(year.label) === targetYearStart);
  const semesterNumber = selectedSemesterNumber === "1" || selectedSemesterNumber === "2" ? Number(selectedSemesterNumber) : null;
  const targetCurriculumSemester = level && semesterNumber ? curriculumSemesterOf(level, semesterNumber) : null;
  const targetSemester = structure?.semesters.find(
    (item) => item.yearId === targetAcademicYear?.id && item.number === semesterNumber,
  );
  const { data, loading, error, reload } = useQuery(async () => {
    if (!program) return { courses: [], teachers: [], curriculum: null };
    const [courses, teachers, curriculum] = await Promise.all([
      targetSemester && selectedBatch ? academic.courses(targetSemester.id, selectedBatch.id) : Promise.resolve([]),
      users.teachers(),
      academic.curriculum(program.id),
    ]);
    return { courses, teachers, curriculum };
  }, [targetSemester?.id, selectedBatch?.id, program?.id]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();

  // ── Offerings for the selected admission batch, level and semester ───────
  const courses = (data?.courses ?? []).filter(
    (course) =>
      course.programId === program?.id &&
      course.level === level &&
      course.curriculumSemester === targetCurriculumSemester &&
      !!selectedBatch &&
      (course.batchIds ?? []).includes(selectedBatch.id),
  );
  const [selectedId, setSelectedId] = useState("");
  const selected = courses.find((c) => c.id === selectedId) ?? courses[0];
  const selectedAssessmentTotal = selected?.assessments.reduce((total, assessment) => total + assessment.weight, 0) ?? 0;
  const selectedPlanConfigured = Math.abs(selectedAssessmentTotal - 100) < 0.001 && selected?.assessments.every((assessment) => assessment.method && assessment.procedure);
  const hasLegacyLevelThreeAssessments = selected?.level === 3 && selected.assessments.some((assessment) => assessment.type === "CA");
  const [coefficient, setCoefficient] = useState("");
  const [teacherIds, setTeacherIds] = useState<string[]>([]);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState("");
  const [proposalReason, setProposalReason] = useState("");
  useEffect(() => {
    if (!selected) return;
    setCoefficient(String(selected.coefficient));
    setTeacherIds(selected.teacherIds);
    setBatchIds(selected.batchIds ?? []);
    setConfirmDelete("");
    setProposalReason("");
  }, [selected?.id, data]);

  // Resolve the academic year from the intake year and selected study level.
  const cohorts = cohortsInYear(structure, targetAcademicYear?.id);
  const offeringBatches = selected
    ? cohorts.filter((c) => c.batch.programId === selected.programId && c.level === selected.level)
    : [];
  const openable = (data?.curriculum?.semesters ?? [])
    .filter((s) => s.curriculumSemester === targetCurriculumSemester)
    .flatMap((s) => s.teachingUnits);
  const [openUnitId, setOpenUnitId] = useState("");
  const [openCode, setOpenCode] = useState("");
  const openUnit = openable.find((u) => u.id === openUnitId);
  const offered = new Set(courses.map((c) => c.code));

  // ── Curriculum editor ────────────────────────────────────────────────────
  const semesters = data?.curriculum?.semesters ?? [];
  const curriculumSemester = semesters.find((s) => s.curriculumSemester === targetCurriculumSemester);
  const cs = targetCurriculumSemester ? String(targetCurriculumSemester) : "";
  const [unitForm, setUnitForm] = useState(false);
  const [unitCode, setUnitCode] = useState("");
  const [unitTitle, setUnitTitle] = useState("");
  const [unitCredits, setUnitCredits] = useState("");
  const [courseFor, setCourseFor] = useState("");
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [courseCoef, setCourseCoef] = useState("");
  const [hours, setHours] = useState<HourForm>(EMPTY_HOURS);
  const [confirmRemove, setConfirmRemove] = useState("");
  useEffect(() => {
    setOpenUnitId("");
    setOpenCode("");
    setUnitForm(false);
    setCourseFor("");
  }, [selectedIntakeYearId, selectedProgramId, selectedLevel, selectedSemesterNumber]);
  const resetCourseForm = () => {
    setCourseCode("");
    setCourseTitle("");
    setCourseCoef("");
    setHours(EMPTY_HOURS);
  };

  const unitCard = (unit: TeachingUnit) => (
    <Card key={unit.id}>
      <Heading icon="layers-outline">{`${unit.code} · ${unit.title}`}</Heading>
      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.blue }}>{unit.credits} credits</Text>
      {unit.courses.map((c) => {
        const key = `${unit.id}/${c.code}`;
        return (
          <View key={c.code} style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
            <Pair label={`${c.code} · ${c.title}`} value={`coef. ${c.coefficient}`} />
            <Body small>{formatHours(c.hours)}</Body>
            {confirmRemove === key ? (
              <View style={{ flexDirection: "row", gap: 16 }}>
                <Link onPress={() => run(() => programme.removeCourse(unit.id, c.code), `${c.code} removed from the programme.`, () => { setConfirmRemove(""); return reload(); })}>
                  Confirm removal
                </Link>
                <Link onPress={() => setConfirmRemove("")}>Cancel</Link>
              </View>
            ) : (
              <Link onPress={() => setConfirmRemove(key)}>Remove from the programme</Link>
            )}
          </View>
        );
      })}
      {!unit.courses.length && (
        <Link onPress={() => run(() => programme.deleteTeachingUnit(unit.id), `${unit.code} deleted.`, reload)}>Delete this empty teaching unit</Link>
      )}
      <Link onPress={() => { setCourseFor(courseFor === unit.id ? "" : unit.id); resetCourseForm(); }}>
        {courseFor === unit.id ? "Close" : "＋ Add a course to this unit"}
      </Link>
      {courseFor === unit.id && (
        <>
          <Field label="Course code" value={courseCode} onChange={setCourseCode} placeholder="INP3296" />
          <Field label="Course title" value={courseTitle} onChange={setCourseTitle} />
          <Field label="Coefficient" value={courseCoef} onChange={setCourseCoef} numeric />
          <View style={{ flexDirection: "row", gap: 8 }}>
            {HOUR_KEYS.map((k) => (
              <View key={k} style={{ flex: 1 }}>
                <Field label={k.toUpperCase()} value={hours[k]} onChange={(v) => setHours({ ...hours, [k]: v })} numeric />
              </View>
            ))}
          </View>
          <Button
            label="Add course to the programme"
            icon="add-circle-outline"
            disabled={busy || !courseCode.trim() || !courseTitle.trim() || !(Number(courseCoef) > 0)}
            onPress={() =>
              run(
                () => programme.addCourse(unit.id, { code: courseCode.trim(), title: courseTitle.trim(), coefficient: Number(courseCoef), hours: toHours(hours) }),
                `${courseCode.toUpperCase()} added to ${unit.code}. Open it below to enrol the class.`,
                () => { resetCourseForm(); setCourseFor(""); return reload(); },
              )
            }
          />
        </>
      )}
    </Card>
  );

  return (
    <Screen error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label="Manage courses by class"
        detail="Choose an admission batch, then open its level and semester."
        value={courses.length ? `${courses.length} courses` : "Class-first access"}
        extra="Batch → programme → level → semester"
      />
      <Section>1 · Admission batch</Section>
      {!structure ? (
        <Busy text="Loading admission batches…" />
      ) : intakeYears.length ? (
        <Chips
          items={intakeYears.map((year) => year.id)}
          labels={Object.fromEntries(intakeYears.map((year) => [year.id, year.label]))}
          value={selectedIntakeYear?.id ?? ""}
          onChange={(id) => {
            setSelectedIntakeYearId(id);
            setSelectedProgramId("");
            setSelectedLevel("");
            setSelectedSemesterNumber("");
            setSelectedId("");
          }}
        />
      ) : (
        <Info title="No admission batches yet" text="Create an admission batch in Student & staff accounts before managing its course offerings." />
      )}
      {selectedIntakeYear && (
        <Card>
          <Heading icon="school-outline">{`2 · Programme / class · ${selectedIntakeYear.label}`}</Heading>
          <Body small>Select the field and language class belonging to this admission batch.</Body>
          {programsInIntake.length ? (
            <Chips
              items={programsInIntake.map((item) => item.id)}
              labels={Object.fromEntries(programsInIntake.map((item) => [item.id, item.code]))}
              value={program?.id ?? ""}
              onChange={(id) => {
                setSelectedProgramId(id);
                setSelectedLevel("");
                setSelectedSemesterNumber("");
                setSelectedId("");
              }}
            />
          ) : (
            <Body>No accessible programme has a batch in this admission year.</Body>
          )}
          {program && <Body small>{`${program.field ?? program.name} · ${programLanguage}`}</Body>}
        </Card>
      )}
      {program && selectedBatch && (
        <Card>
          <Heading icon="people-outline">{`3 · Study level · ${selectedBatch.label}`}</Heading>
          <Pair label="Admission year" value={selectedIntakeYear?.label ?? "Not available"} />
          <Pair label="Programme" value={`${program.code} · ${program.field ?? program.name}`} />
          <Pair label="Language class" value={programLanguage} />
          <Chips
            items={levelOptions}
            labels={Object.fromEntries(levelOptions.map((item) => [item, `Level ${item}`]))}
            value={selectedLevel}
            onChange={(value) => {
              setSelectedLevel(value);
              setSelectedSemesterNumber("");
              setSelectedId("");
            }}
          />
        </Card>
      )}

      {level && (
        <Card>
          <Heading icon="calendar-outline">{`4 · Semester · Level ${level}`}</Heading>
          <Pair label="Academic year" value={targetAcademicYear?.label ?? "Not configured"} />
          <Chips
            items={["1", "2"]}
            labels={{ "1": "Semester 1", "2": "Semester 2" }}
            value={selectedSemesterNumber}
            onChange={(value) => {
              setSelectedSemesterNumber(value);
              setSelectedId("");
            }}
          />
          {!targetAcademicYear && (
            <Info
              title="Academic year not configured"
              text={`Create the academic year for Level ${level} in Academic setup before opening its course offerings.`}
            />
          )}
          {targetAcademicYear && !targetSemester && (
            <Info
              title="Semester not configured"
              text={`Create Semester ${semesterNumber} for ${targetAcademicYear.label} in Academic setup before managing course offerings.`}
            />
          )}
        </Card>
      )}

      {selectedIntakeYear && selectedBatch && program && level && semesterNumber && (
        <Card tone="soft">
          <Heading icon="checkmark-circle-outline">Selected class</Heading>
          <Pair label="Admission batch" value={`${selectedIntakeYear.label} · ${selectedBatch.label}`} />
          <Pair label="Programme / field" value={`${program.code} · ${program.field ?? program.name}`} />
          <Pair label="Language class" value={programLanguage} />
          <Pair label="Level and curriculum semester" value={`Level ${level} · S${targetCurriculumSemester}`} />
          <Pair label="Academic year / semester" value={targetSemester ? `${targetAcademicYear?.label} · ${targetSemester.name}` : "Semester not configured"} />
          <Link onPress={() => navigation.navigate("Programme", { programId: program.id })}>View the programme as students see it ›</Link>
        </Card>
      )}
      {targetAcademicYear && program && selectedBatch && level && semesterNumber && (
        <>
          <Info
            yellow
            title="Initialize the whole academic year"
            text={`This creates offerings for every level, semester and batch in ${program.code} for ${targetAcademicYear.label}; it is broader than the selected class.`}
          />
          <Button
            secondary
            label={`Initialize all ${program.code} classes · ${targetAcademicYear.label}`}
            icon="layers-outline"
            disabled={busy}
            onPress={() =>
              run(async () => {
                const result = await academic.openOfferings(program.id, targetAcademicYear.id);
                setNotice(
                  `${result.created} course(s) opened, ${result.enrolled} student record(s) enrolled · ` +
                    result.cohorts.map((c) => `${c.cohort} L${c.level}: ${c.courses} courses`).join(" · "),
                );
              }, "", reload)
            }
          />
        </>
      )}

      {targetSemester && selectedBatch && program && level && loading && <Busy text={`Loading ${selectedBatch.label} courses…`} />}
      {targetSemester && selectedBatch && program && level && !loading && data && (
      <Card>
        <Heading icon="book-outline">{`Courses offered · ${targetSemester.name}`}</Heading>
        {groupByTeachingUnit(courses).map(({ unit, items }) => (
          <React.Fragment key={unit.id}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.blue, marginTop: 6 }}>{`${unit.code} · ${unit.title} · ${unit.credits} credits`}</Text>
            {items.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityState={{ selected: c.id === selected?.id }}
                onPress={() => setSelectedId(c.id)}
                style={({ pressed }) => [c.id === selected?.id && ui.rowSelected, pressed && ui.pressFeedback]}
              >
                <Pair label={`${c.code} · ${c.title} (L${c.level})`} value={`coef. ${c.coefficient} ${c.id === selected?.id ? "✓" : "›"}`} />
              </Pressable>
            ))}
          </React.Fragment>
        ))}
        {!courses.length && <Body>No course is offered in this semester yet. Select a curriculum course below to open its offering for this class.</Body>}
        <Body small>{`Choose a curriculum course to open it for ${selectedBatch.label}; enrolled students are added automatically.`}</Body>
        <Chips
          items={openable.map((u) => u.id)}
          labels={Object.fromEntries(openable.map((u) => [u.id, `S${u.curriculumSemester} ${u.code}`]))}
          value={openUnitId}
          onChange={(id) => { setOpenUnitId(id); setOpenCode(""); }}
        />
        {openUnit && (
          <Chips
            items={openUnit.courses.filter((c) => !offered.has(c.code)).map((c) => c.code)}
            labels={Object.fromEntries(openUnit.courses.map((c) => [c.code, `${c.code} ${c.title}`]))}
            value={openCode}
            onChange={setOpenCode}
          />
        )}
        {openUnit && !openUnit.courses.some((c) => !offered.has(c.code)) && <Body small>Every course of this unit is already offered.</Body>}
        <Button
          secondary
          label="Create course offering"
          icon="add-circle-outline"
          disabled={busy || !openUnit || !openCode}
          onPress={() =>
            run(async () => {
              const created = await academic.createCourse({ code: openCode, teachingUnitId: openUnit!.id, semesterId: targetSemester.id });
              const planNotice = created.level === 3
                ? " No preset weights are used for Level 3; a teacher must propose the Medians and Normal Session plan for administrator approval."
                : " A teacher must propose methods, procedures and weights for administrator approval.";
              setNotice(
                `${created.code} opened (${created.assessments.map((assessment) => `${assessment.label} ${assessment.weight}%`).join(" · ")}); ${created.enrolled} student(s) enrolled.` +
                  `${planNotice} Final calculation is available after approval.`,
              );
              setSelectedId(created.id);
              setOpenCode("");
            }, "", reload)
          }
        />
      </Card>
      )}

      {selected && (
        <Card>
          <Heading icon="school-outline">{`${selected.code} · ${selected.title}`}</Heading>
          <Pair label="Teaching unit" value={`${selected.teachingUnit.code} · ${selected.teachingUnit.credits} credits`} />
          <Pair label="Curriculum" value={`L${selected.level} · S${selected.curriculumSemester}`} />
          <Pair label="Hours" value={formatHours(selected.hours)} />
          <Field label="Coefficient" value={coefficient} onChange={setCoefficient} numeric />
          <Body small>Assigned teachers</Body>
          <Chips
            items={(data?.teachers ?? []).map((t) => t.id)}
            labels={Object.fromEntries((data?.teachers ?? []).map((t) => [t.id, t.name]))}
            selected={teacherIds}
            onChange={(id) => setTeacherIds(teacherIds.includes(id) ? teacherIds.filter((t) => t !== id) : [...teacherIds, id])}
          />
          <Body small>Student batches enrolled in this course</Body>
          <Chips
            items={offeringBatches.map((c) => c.batch.id)}
            labels={Object.fromEntries(offeringBatches.map((c) => [c.batch.id, `${c.batch.label} · L${c.level}`]))}
            selected={batchIds}
            onChange={(id) => setBatchIds(batchIds.includes(id) ? batchIds.filter((b) => b !== id) : [...batchIds, id])}
          />
          <Button
            label="Save course"
            icon="save-outline"
            disabled={busy || !(Number(coefficient) > 0)}
            onPress={() => run(() => academic.updateCourse(selected.id, { coefficient: Number(coefficient), teacherIds, batchIds }), "Course and class roster saved.", reload)}
          />
          <Section>Approved evaluation plan</Section>
          {selected.assessments.map((assessment) => (
            <View key={assessment.id} style={{ gap: 3 }}>
              <Pair label={`${assessment.label} · ${assessment.weight}%`} value={assessment.method ?? "Method not yet specified"} />
              {assessment.procedure && <Body small>{assessment.procedure}</Body>}
            </View>
          ))}
          {!selectedPlanConfigured && (
            <Info
              yellow
              title={hasLegacyLevelThreeAssessments ? "Legacy Level 3 assessment plan needs approval" : selected.level === 3 ? "Level 3 assessment plan needs approval" : "Assessment plan needs approval"}
              text={
                hasLegacyLevelThreeAssessments
                  ? "This existing offering keeps its original CA records and marks. A teacher must submit methods, procedures and weights for administrator approval before final calculation."
                  : selected.level === 3
                    ? "There are no preset Medians or Normal Session weights. A teacher must submit both methods and procedures for administrator approval before final calculation."
                  : "A teacher must submit the methods, procedures and weights for every assessment. Administrator approval is required before final calculation."
              }
            />
          )}
          {hasLegacyLevelThreeAssessments && (
            <Info
              title="Legacy assessment history preserved"
              text="This existing offering retains its CA 1 and CA 2 labels and marks. Newly opened Level 3 offerings use one combined Medians assessment."
            />
          )}
          {selected.assessments.some((assessment) => assessment.proposal?.status === "PENDING") && (
            <Card tone="soft">
              <Heading icon="clipboard-outline">Teacher proposal · awaiting your decision</Heading>
              {selected.assessments.map((assessment) => {
                const proposal = assessment.proposal;
                if (!proposal) return null;
                return (
                  <View key={assessment.id} style={{ gap: 3, paddingTop: 8 }}>
                    <Pair label={`${assessment.label} · proposed ${proposal.weight}%`} value={proposal.method} />
                    <Body small>{proposal.procedure}</Body>
                  </View>
                );
              })}
              <Field label="Reason for requesting changes" value={proposalReason} onChange={setProposalReason} multiline placeholder="Explain what the teacher should revise." />
              <Button
                label="Approve evaluation plan"
                icon="checkmark-circle-outline"
                disabled={busy}
                onPress={() => run(() => academic.reviewAssessmentPlan(selected.id, "APPROVE"), "Evaluation plan approved.", reload)}
              />
              <Button
                secondary
                label="Request changes"
                icon="return-down-back-outline"
                disabled={busy || !proposalReason.trim()}
                onPress={() =>
                  run(
                    () => academic.reviewAssessmentPlan(selected.id, "REQUEST_CHANGES", proposalReason.trim()),
                    "Changes requested. The teacher can revise and resubmit the plan.",
                    () => { setProposalReason(""); return reload(); },
                  )
                }
              />
            </Card>
          )}
          {confirmDelete === selected.id ? (
            <Card tone="yellow">
              <Body>{`Delete ${selected.code} for ${targetSemester?.name}? Students are unenrolled and its assessments removed. A course that already has marks cannot be deleted.`}</Body>
              <Button
                label="Delete course offering"
                icon="trash-outline"
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    const { unenrolled } = await academic.deleteCourse(selected.id);
                    setNotice(`${selected.code} deleted; ${unenrolled} student(s) unenrolled.`);
                    setSelectedId("");
                  }, "", reload)
                }
              />
              <Link onPress={() => setConfirmDelete("")}>Cancel</Link>
            </Card>
          ) : (
            <Link onPress={() => setConfirmDelete(selected.id)}>Delete this course offering</Link>
          )}
        </Card>
      )}

      {program && targetCurriculumSemester && (
        <>
          <Section>{`Programme curriculum · S${targetCurriculumSemester}`}</Section>
          {curriculumSemester ? (
            <Card tone="soft">
              <Pair label={`Semester S${curriculumSemester.curriculumSemester} credits`} value={String(curriculumSemester.credits)} />
              <Pair label="Hours" value={formatHours(curriculumSemester.hours)} />
            </Card>
          ) : (
            <Body>{`No teaching unit in S${targetCurriculumSemester} yet.`}</Body>
          )}
          {curriculumSemester?.teachingUnits.map(unitCard)}
          <Link onPress={() => setUnitForm(!unitForm)}>{unitForm ? "Close" : `＋ Add a teaching unit to S${cs}`}</Link>
          {unitForm && (
            <Card tone="soft">
              <Field label="Teaching unit code" value={unitCode} onChange={setUnitCode} placeholder="LP316" />
              <Field label="Title" value={unitTitle} onChange={setUnitTitle} />
              <Field label="Credits" value={unitCredits} onChange={setUnitCredits} numeric />
              <Button
                label="Add teaching unit"
                disabled={busy || !unitCode.trim() || !unitTitle.trim() || !(Number(unitCredits) > 0)}
                onPress={() =>
                  run(
                    () => programme.addTeachingUnit(program.id, { code: unitCode.trim(), title: unitTitle.trim(), credits: Number(unitCredits), curriculumSemester: Number(cs) }),
                    `${unitCode.toUpperCase()} added to S${cs}.`,
                    () => { setUnitCode(""); setUnitTitle(""); setUnitCredits(""); setUnitForm(false); return reload(); },
                  )
                }
              />
            </Card>
          )}
        </>
      )}
      <Info
        title="Courses are dynamic"
        text="Changes to the programme apply to this year's and future offerings; past semesters keep their official record. A course with marks cannot be deleted."
      />
    </Screen>
  );
}
