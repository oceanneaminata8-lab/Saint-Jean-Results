// Course Administrator (and Administrator): the dynamic curriculum — teaching
// units and their courses — and this year's course offerings: open from the
// programme, create, delete, assign teachers, coefficient and assessment weights.
import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Chips, Field, Heading, Info, Link, Pair, Section, colors } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, programme, users } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { weightsTotal } from "../../../domain/marks";
import { cohortsInYear, curriculumSemesterOf, formatHours, groupByTeachingUnit } from "../../../domain/curriculum";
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
  const { data: structure, semester } = useAcademic();
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const permittedPrograms = me.user.role === "ADMIN" && me.user.managedProgramIds && !me.user.managedProgramIds.includes("*")
    ? new Set(me.user.managedProgramIds)
    : null;
  const visiblePrograms = (structure?.programs ?? []).filter((p) => !permittedPrograms || permittedPrograms.has(p.id));
  const program = visiblePrograms.find((p) => p.id === selectedProgramId) ?? visiblePrograms[0];
  const { data, loading, error, reload } = useQuery(async () => {
    const [courses, teachers, curriculum] = await Promise.all([
      academic.courses(semester?.id),
      users.teachers(),
      program ? academic.curriculum(program.id) : Promise.resolve(null),
    ]);
    return { courses, teachers, curriculum };
  }, [semester?.id, program?.id]);
  const { busy, notice, setNotice, run } = useAction();

  // ── Offerings of the selected semester ──────────────────────────────────
  const courses = (data?.courses ?? []).filter((course) => course.programId === program?.id);
  const [selectedId, setSelectedId] = useState("");
  const selected = courses.find((c) => c.id === selectedId) ?? courses[0];
  const [coefficient, setCoefficient] = useState("");
  const [teacherIds, setTeacherIds] = useState<string[]>([]);
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState("");
  useEffect(() => {
    if (!selected) return;
    setCoefficient(String(selected.coefficient));
    setTeacherIds(selected.teacherIds);
    setBatchIds(selected.batchIds ?? []);
    setWeights(Object.fromEntries(selected.assessments.map((a) => [a.label, String(a.weight)])));
    setConfirmDelete("");
  }, [selected?.id, data]);

  // Cohorts studying in the selected year and the curriculum semester each follows now.
  const cohorts = cohortsInYear(structure, semester?.yearId);
  const offeringBatches = selected
    ? cohorts.filter((c) => c.batch.programId === selected.programId && c.level === selected.level)
    : [];
  const openable = (data?.curriculum?.semesters ?? [])
    .filter((s) => semester && cohorts.some((c) => curriculumSemesterOf(c.level, semester.number) === s.curriculumSemester))
    .flatMap((s) => s.teachingUnits);
  const [openUnitId, setOpenUnitId] = useState("");
  const [openCode, setOpenCode] = useState("");
  const openUnit = openable.find((u) => u.id === openUnitId);
  const offered = new Set(courses.map((c) => c.code));

  // ── Curriculum editor ────────────────────────────────────────────────────
  const semesters = data?.curriculum?.semesters ?? [];
  // Every semester of the programme (S1–S6), including those without a teaching unit yet.
  const semesterNumbers = Array.from({ length: (program?.durationYears ?? 3) * 2 }, (_, i) => String(i + 1));
  const [cs, setCs] = useState("1");
  const curriculumSemester = semesters.find((s) => String(s.curriculumSemester) === cs);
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
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} onDismissNotice={() => setNotice("")}>
      <PeriodPicker />
      {visiblePrograms.length > 1 && (
        <Chips
          items={visiblePrograms.map((p) => p.id)}
          labels={Object.fromEntries(visiblePrograms.map((p) => [p.id, p.code]))}
          value={program?.id ?? ""}
          onChange={setSelectedProgramId}
        />
      )}
      {program && (
        <Card>
          <Heading icon="school-outline">{`${program.code} · ${program.name}`}</Heading>
          {cohorts.map((c) => (
            <Pair key={c.batch.id} label={`${c.batch.label} (admitted ${c.intake})`} value={`L${c.level} · S${curriculumSemesterOf(c.level, semester?.number ?? 1)}`} />
          ))}
          {!cohorts.length && <Body>No cohort of this programme studies in this academic year.</Body>}
          <Button
            label="Open this year's courses from the programme"
            icon="layers-outline"
            disabled={busy || !semester || !cohorts.length}
            onPress={() =>
              run(async () => {
                const result = await academic.openOfferings(program.id, semester!.yearId);
                setNotice(
                  `${result.created} course(s) opened, ${result.enrolled} student record(s) enrolled · ` +
                    result.cohorts.map((c) => `${c.cohort} L${c.level}: ${c.courses} courses`).join(" · "),
                );
              }, "", reload)
            }
          />
          <Link onPress={() => navigation.navigate("Programme", { programId: program.id })}>View the programme as students see it ›</Link>
        </Card>
      )}

      <Card>
        <Heading icon="book-outline">{`Courses offered · ${semester?.name ?? ""}`}</Heading>
        {groupByTeachingUnit(courses).map(({ unit, items }) => (
          <React.Fragment key={unit.id}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: colors.blue, marginTop: 6 }}>{`${unit.code} · ${unit.title} · ${unit.credits} credits`}</Text>
            {items.map((c) => (
              <Pressable key={c.id} onPress={() => setSelectedId(c.id)}>
                <Pair label={`${c.code} · ${c.title} (L${c.level})`} value={`coef. ${c.coefficient} ${c.id === selected?.id ? "✓" : "›"}`} />
              </Pressable>
            ))}
          </React.Fragment>
        ))}
        {!courses.length && <Body>No course is offered in this semester yet.</Body>}
        <Body small>Open one course of the programme for this semester (its class is enrolled automatically)</Body>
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
          disabled={busy || !openUnit || !openCode || !semester}
          onPress={() =>
            run(async () => {
              const created = await academic.createCourse({ code: openCode, teachingUnitId: openUnit!.id, semesterId: semester!.id });
              setNotice(`${created.code} opened (CA 1 30% · CA 2 0% · Normal session 70%); ${created.enrolled} student(s) enrolled.`);
              setSelectedId(created.id);
              setOpenCode("");
            }, "", reload)
          }
        />
      </Card>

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
          <Body small>{`Assessment weights · total ${weightsTotal(weights)}%`}</Body>
          {selected.assessments.map((a) => (
            <Field key={a.id} label={`${a.label} (%)`} value={weights[a.label] ?? ""} onChange={(v) => setWeights({ ...weights, [a.label]: v })} numeric />
          ))}
          <Button
            secondary
            label="Save weights"
            disabled={busy || Math.abs(weightsTotal(weights) - 100) > 0.001}
            onPress={() =>
              run(
                () => academic.setWeights(selected.id, Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, Number(v) || 0]))),
                "Assessment weights saved.",
                reload,
              )
            }
          />
          {confirmDelete === selected.id ? (
            <Card tone="yellow">
              <Body>{`Delete ${selected.code} for ${semester?.name}? Students are unenrolled and its assessments removed. A course that already has marks cannot be deleted.`}</Body>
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

      <Section>Programme curriculum</Section>
      <Chips
        items={semesterNumbers}
        labels={Object.fromEntries(semesterNumbers.map((n) => [n, `S${n} · L${Math.ceil(Number(n) / 2)}`]))}
        value={cs}
        onChange={setCs}
      />
      {curriculumSemester && (
        <Card tone="soft">
          <Pair label={`Semester S${curriculumSemester.curriculumSemester} credits`} value={String(curriculumSemester.credits)} />
          <Pair label="Hours" value={formatHours(curriculumSemester.hours)} />
        </Card>
      )}
      {curriculumSemester?.teachingUnits.map(unitCard)}
      {!curriculumSemester && <Body>{`No teaching unit in S${cs} yet.`}</Body>}
      <Link onPress={() => setUnitForm(!unitForm)}>{unitForm ? "Close" : `＋ Add a teaching unit to S${cs}`}</Link>
      {unitForm && program && (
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
      <Info
        title="Courses are dynamic"
        text="Changes to the programme apply to this year's and future offerings; past semesters keep their official record. A course with marks cannot be deleted."
      />
    </Screen>
  );
}
