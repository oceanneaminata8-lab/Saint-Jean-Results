// Course Administrator (and Administrator): manage offerings through the
// admission batch, programme, level and semester hierarchy.
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Busy, Card, Chips, Field, Heading, Hero, Info, Link, Pair, Section, colors, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, programme, users } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { cohortsInYear, curriculumSemesterOf, formatHours, groupByTeachingUnit, yearStart } from "../../../domain/curriculum";
import { tr, useLang } from "../../../core/i18n/i18n";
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
  useLang();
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
  const programLanguage = program?.language === "ANGLOPHONE" ? "Anglophone" : program?.language === "FRANCOPHONE" ? "Francophone" : tr("Not assigned", "Non attribuée");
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
      <Text style={{ fontSize: 13, fontWeight: "700", color: colors.blue }}>{tr(`${unit.credits} credits`, `${unit.credits} crédits`)}</Text>
      {unit.courses.map((c) => {
        const key = `${unit.id}/${c.code}`;
        return (
          <View key={c.code} style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderColor: colors.border }}>
            <Pair label={`${c.code} · ${c.title}`} value={tr(`coef. ${c.coefficient}`, `coef. ${c.coefficient}`)} />
            <Body small>{formatHours(c.hours)}</Body>
            {confirmRemove === key ? (
              <View style={{ flexDirection: "row", gap: 16 }}>
                <Link onPress={() => run(() => programme.removeCourse(unit.id, c.code), tr(`${c.code} removed from the programme.`, `${c.code} retiré du programme.`), () => { setConfirmRemove(""); return reload(); })}>
                  {tr("Confirm removal", "Confirmer le retrait")}
                </Link>
                <Link onPress={() => setConfirmRemove("")}>{tr("Cancel", "Annuler")}</Link>
              </View>
            ) : (
              <Link onPress={() => setConfirmRemove(key)}>{tr("Remove from the programme", "Retirer du programme")}</Link>
            )}
          </View>
        );
      })}
      {!unit.courses.length && (
        <Link onPress={() => run(() => programme.deleteTeachingUnit(unit.id), tr(`${unit.code} deleted.`, `${unit.code} supprimée.`), reload)}>{tr("Delete this empty teaching unit", "Supprimer cette unité d'enseignement vide")}</Link>
      )}
      <Link onPress={() => { setCourseFor(courseFor === unit.id ? "" : unit.id); resetCourseForm(); }}>
        {courseFor === unit.id ? tr("Close", "Fermer") : tr("Add a course to this unit ›", "Ajouter un cours à cette unité ›")}
      </Link>
      {courseFor === unit.id && (
        <>
          <Field label={tr("Course code", "Code du cours")} value={courseCode} onChange={setCourseCode} placeholder="INP3296" />
          <Field label={tr("Course title", "Intitulé du cours")} value={courseTitle} onChange={setCourseTitle} />
          <Field label={tr("Coefficient", "Coefficient")} value={courseCoef} onChange={setCourseCoef} numeric />
          <View style={{ flexDirection: "row", gap: 8 }}>
            {HOUR_KEYS.map((k) => (
              <View key={k} style={{ flex: 1 }}>
                <Field label={k.toUpperCase()} value={hours[k]} onChange={(v) => setHours({ ...hours, [k]: v })} numeric />
              </View>
            ))}
          </View>
          <Button
            label={tr("Add course to the programme", "Ajouter le cours au programme")}
            icon="add-circle-outline"
            disabled={busy || !courseCode.trim() || !courseTitle.trim() || !(Number(courseCoef) > 0)}
            onPress={() =>
              run(
                () => programme.addCourse(unit.id, { code: courseCode.trim(), title: courseTitle.trim(), coefficient: Number(courseCoef), hours: toHours(hours) }),
                tr(`${courseCode.toUpperCase()} added to ${unit.code}. Open it below to enrol the class.`, `${courseCode.toUpperCase()} ajouté à ${unit.code}. Ouvrez-le ci-dessous pour inscrire la classe.`),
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
        label={tr("Manage courses by class", "Gérer les cours par classe")}
        detail={tr("Choose an admission batch, then open its level and semester.", "Choisissez une promotion d'admission, puis ouvrez son niveau et son semestre.")}
        value={courses.length ? tr(`${courses.length} courses`, `${courses.length} cours`) : tr("Class-first access", "Accès par classe")}
        extra={tr("Batch → programme → level → semester", "Promotion → programme → niveau → semestre")}
      />
      <Button secondary label={tr("Student reports · courses and programme", "Signalements des étudiants · cours et programme")} icon="folder-open-outline" onPress={() => navigation.navigate("StudentEnquiries")} />
      <Section>{tr("1 · Admission batch", "1 · Promotion d'admission")}</Section>
      {!structure ? (
        <Busy text={tr("Loading admission batches…", "Chargement des promotions d'admission…")} />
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
        <Info title={tr("No admission batches yet", "Aucune promotion d'admission pour le moment")} text={tr("Create an admission batch in the Accounts tab before managing its course offerings.", "Créez une promotion d'admission dans l'onglet Comptes avant de gérer ses cours ouverts.")} />
      )}
      {selectedIntakeYear && (
        <Card>
          <Heading icon="school-outline">{tr(`2 · Programme / class · ${selectedIntakeYear.label}`, `2 · Programme / classe · ${selectedIntakeYear.label}`)}</Heading>
          <Body small>{tr("Select the field and language class belonging to this admission batch.", "Sélectionnez la filière et la section linguistique de cette promotion d'admission.")}</Body>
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
            <Body>{tr("No accessible programme has a batch in this admission year.", "Aucun programme accessible n'a de promotion pour cette année d'admission.")}</Body>
          )}
          {program && <Body small>{`${program.field ?? program.name} · ${programLanguage}`}</Body>}
        </Card>
      )}
      {program && selectedBatch && (
        <Card>
          <Heading icon="people-outline">{tr(`3 · Study level · ${selectedBatch.label}`, `3 · Niveau d'étude · ${selectedBatch.label}`)}</Heading>
          <Pair label={tr("Admission year", "Année d'admission")} value={selectedIntakeYear?.label ?? tr("Not available", "Non disponible")} />
          <Pair label={tr("Programme", "Programme")} value={`${program.code} · ${program.field ?? program.name}`} />
          <Pair label={tr("Language class", "Section linguistique")} value={programLanguage} />
          <Chips
            items={levelOptions}
            labels={Object.fromEntries(levelOptions.map((item) => [item, tr(`Level ${item}`, `Niveau ${item}`)]))}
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
          <Heading icon="calendar-outline">{tr(`4 · Semester · Level ${level}`, `4 · Semestre · Niveau ${level}`)}</Heading>
          <Pair label={tr("Academic year", "Année académique")} value={targetAcademicYear?.label ?? tr("Not configured", "Non configurée")} />
          <Chips
            items={["1", "2"]}
            labels={{ "1": tr("Semester 1", "Semestre 1"), "2": tr("Semester 2", "Semestre 2") }}
            value={selectedSemesterNumber}
            onChange={(value) => {
              setSelectedSemesterNumber(value);
              setSelectedId("");
            }}
          />
          {!targetAcademicYear && (
            <Info
              title={tr("Academic year not configured", "Année académique non configurée")}
              text={tr(`Create the academic year for Level ${level} in Academic setup before opening its course offerings.`, `Créez l'année académique du niveau ${level} dans Configuration académique avant d'ouvrir ses cours.`)}
            />
          )}
          {targetAcademicYear && !targetSemester && (
            <Info
              title={tr("Semester not configured", "Semestre non configuré")}
              text={tr(`Create Semester ${semesterNumber} for ${targetAcademicYear.label} in Academic setup before managing course offerings.`, `Créez le semestre ${semesterNumber} de ${targetAcademicYear.label} dans Configuration académique avant de gérer les cours ouverts.`)}
            />
          )}
        </Card>
      )}

      {selectedIntakeYear && selectedBatch && program && level && semesterNumber && (
        <Card tone="soft">
          <Heading icon="checkmark-circle-outline">{tr("Selected class", "Classe sélectionnée")}</Heading>
          <Pair label={tr("Admission batch", "Promotion d'admission")} value={`${selectedIntakeYear.label} · ${selectedBatch.label}`} />
          <Pair label={tr("Programme / field", "Programme / filière")} value={`${program.code} · ${program.field ?? program.name}`} />
          <Pair label={tr("Language class", "Section linguistique")} value={programLanguage} />
          <Pair label={tr("Level and curriculum semester", "Niveau et semestre du programme")} value={tr(`Level ${level} · S${targetCurriculumSemester}`, `Niveau ${level} · S${targetCurriculumSemester}`)} />
          <Pair label={tr("Academic year / semester", "Année académique / semestre")} value={targetSemester ? tr(`${targetAcademicYear?.label} · Semester ${targetSemester.number}`, `${targetAcademicYear?.label} · Semestre ${targetSemester.number}`) : tr("Semester not configured", "Semestre non configuré")} />
          <Link onPress={() => navigation.navigate("Programme", { programId: program.id })}>{tr("View the programme as students see it ›", "Voir le programme tel que les étudiants le voient ›")}</Link>
        </Card>
      )}
      {targetAcademicYear && program && selectedBatch && level && semesterNumber && (
        <>
          <Info
            yellow
            title={tr("Initialize the whole academic year", "Initialiser toute l'année académique")}
            text={tr(`This creates offerings for every level, semester and batch in ${program.code} for ${targetAcademicYear.label}; it is broader than the selected class.`, `Cette action ouvre les cours de chaque niveau, semestre et promotion de ${program.code} pour ${targetAcademicYear.label} ; elle dépasse la classe sélectionnée.`)}
          />
          <Button
            secondary
            label={tr(`Initialize all ${program.code} classes · ${targetAcademicYear.label}`, `Initialiser toutes les classes ${program.code} · ${targetAcademicYear.label}`)}
            icon="layers-outline"
            disabled={busy}
            onPress={() =>
              run(async () => {
                const result = await academic.openOfferings(program.id, targetAcademicYear.id);
                setNotice(
                  tr(`${result.created} course(s) opened, ${result.enrolled} student record(s) enrolled · `, `${result.created} cours ouvert(s), ${result.enrolled} dossier(s) d'étudiant inscrit(s) · `) +
                    result.cohorts.map((c) => tr(`${c.cohort} L${c.level}: ${c.courses} courses`, `${c.cohort} L${c.level} : ${c.courses} cours`)).join(" · "),
                );
              }, "", reload)
            }
          />
        </>
      )}

      {targetSemester && selectedBatch && program && level && loading && <Busy text={tr(`Loading ${selectedBatch.label} courses…`, `Chargement des cours de ${selectedBatch.label}…`)} />}
      {targetSemester && selectedBatch && program && level && !loading && data && (
      <Card>
        <Heading icon="book-outline">{tr(`Courses offered · Semester ${targetSemester.number}`, `Cours ouverts · Semestre ${targetSemester.number}`)}</Heading>
        {groupByTeachingUnit(courses).map(({ unit, items }) => (
          <React.Fragment key={unit.id}>
            <Text style={st.unit} accessibilityRole="header">{tr(`${unit.code} · ${unit.title} · ${unit.credits} credits`, `${unit.code} · ${unit.title} · ${unit.credits} crédits`)}</Text>
            {items.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityState={{ selected: c.id === selected?.id }}
                accessibilityLabel={tr(`${c.code} ${c.title}, level ${c.level}, coefficient ${c.coefficient}`, `${c.code} ${c.title}, niveau ${c.level}, coefficient ${c.coefficient}`)}
                onPress={() => setSelectedId(c.id)}
                style={({ pressed }) => [st.course, c.id === selected?.id && ui.rowSelected, pressed && ui.pressFeedback]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={st.courseTitle}>{`${c.code} · ${c.title}`}</Text>
                  <Text style={st.courseMeta}>{tr(`Level ${c.level} · coefficient ${c.coefficient}`, `Niveau ${c.level} · coefficient ${c.coefficient}`)}</Text>
                </View>
                <Ionicons name={c.id === selected?.id ? "checkmark-circle" : "chevron-forward"} size={20} color={c.id === selected?.id ? colors.blue : colors.control} />
              </Pressable>
            ))}
          </React.Fragment>
        ))}
        {!courses.length && <Body>{tr("No course is offered in this semester yet. Select a curriculum course below to open its offering for this class.", "Aucun cours n'est encore ouvert pour ce semestre. Sélectionnez ci-dessous un cours du programme pour l'ouvrir à cette classe.")}</Body>}
        <Body small>{tr(`Choose a curriculum course to open it for ${selectedBatch.label}; enrolled students are added automatically.`, `Choisissez un cours du programme à ouvrir pour ${selectedBatch.label} ; les étudiants inscrits sont ajoutés automatiquement.`)}</Body>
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
        {openUnit && !openUnit.courses.some((c) => !offered.has(c.code)) && <Body small>{tr("Every course of this unit is already offered.", "Tous les cours de cette unité sont déjà ouverts.")}</Body>}
        <Button
          secondary
          label={tr("Create course offering", "Ouvrir le cours")}
          icon="add-circle-outline"
          disabled={busy || !openUnit || !openCode}
          onPress={() =>
            run(async () => {
              const created = await academic.createCourse({ code: openCode, teachingUnitId: openUnit!.id, semesterId: targetSemester.id });
              const planNotice = created.level === 3
                ? tr(" No preset weights are used for Level 3; a teacher must propose the Medians and Normal Session plan for administrator approval.", " Aucune pondération prédéfinie n'est utilisée pour le niveau 3 ; un enseignant doit proposer le plan des évaluations médianes et de la session normale pour approbation par l'administrateur.")
                : tr(" A teacher must propose methods, procedures and weights for administrator approval.", " Un enseignant doit proposer les méthodes, les modalités et les pondérations pour approbation par l'administrateur.");
              setNotice(
                tr(`${created.code} opened (${created.assessments.map((assessment) => `${assessment.label} ${assessment.weight}%`).join(" · ")}); ${created.enrolled} student(s) enrolled.`, `${created.code} ouvert (${created.assessments.map((assessment) => `${assessment.label} ${assessment.weight} %`).join(" · ")}) ; ${created.enrolled} étudiant(s) inscrit(s).`) +
                  `${planNotice} ` + tr("Final calculation is available after approval.", "Le calcul final est disponible après approbation."),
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
          <Pair label={tr("Teaching unit", "Unité d'enseignement")} value={tr(`${selected.teachingUnit.code} · ${selected.teachingUnit.credits} credits`, `${selected.teachingUnit.code} · ${selected.teachingUnit.credits} crédits`)} />
          <Pair label={tr("Curriculum", "Programme")} value={`L${selected.level} · S${selected.curriculumSemester}`} />
          <Pair label={tr("Hours", "Heures")} value={formatHours(selected.hours)} />
          <Field label={tr("Coefficient", "Coefficient")} value={coefficient} onChange={setCoefficient} numeric />
          <Body small>{tr("Assigned teachers", "Enseignants affectés")}</Body>
          <Chips
            items={(data?.teachers ?? []).map((t) => t.id)}
            labels={Object.fromEntries((data?.teachers ?? []).map((t) => [t.id, t.name]))}
            selected={teacherIds}
            onChange={(id) => setTeacherIds(teacherIds.includes(id) ? teacherIds.filter((t) => t !== id) : [...teacherIds, id])}
          />
          <Body small>{tr("Student batches enrolled in this course", "Promotions d'étudiants inscrites à ce cours")}</Body>
          <Chips
            items={offeringBatches.map((c) => c.batch.id)}
            labels={Object.fromEntries(offeringBatches.map((c) => [c.batch.id, `${c.batch.label} · L${c.level}`]))}
            selected={batchIds}
            onChange={(id) => setBatchIds(batchIds.includes(id) ? batchIds.filter((b) => b !== id) : [...batchIds, id])}
          />
          <Button
            label={tr("Save course", "Enregistrer le cours")}
            icon="save-outline"
            disabled={busy || !(Number(coefficient) > 0)}
            onPress={() => run(() => academic.updateCourse(selected.id, { coefficient: Number(coefficient), teacherIds, batchIds }), tr("Course and class roster saved.", "Cours et liste de la classe enregistrés."), reload)}
          />
          <Section>{tr("Approved evaluation plan", "Plan d'évaluation approuvé")}</Section>
          {selected.assessments.map((assessment) => (
            <View key={assessment.id} style={{ gap: 3 }}>
              <Pair label={`${assessment.label} · ${assessment.weight}%`} value={assessment.method ?? tr("Method not yet specified", "Méthode non encore précisée")} />
              {assessment.procedure && <Body small>{assessment.procedure}</Body>}
            </View>
          ))}
          {!selectedPlanConfigured && (
            <Info
              yellow
              title={hasLegacyLevelThreeAssessments ? tr("Legacy Level 3 assessment plan needs approval", "Le plan d'évaluation hérité du niveau 3 doit être approuvé") : selected.level === 3 ? tr("Level 3 assessment plan needs approval", "Le plan d'évaluation du niveau 3 doit être approuvé") : tr("Assessment plan needs approval", "Le plan d'évaluation doit être approuvé")}
              text={
                hasLegacyLevelThreeAssessments
                  ? tr("This existing offering keeps its original CA records and marks. A teacher must submit methods, procedures and weights for administrator approval before final calculation.", "Ce cours déjà ouvert conserve ses enregistrements et notes de contrôle continu d'origine. Un enseignant doit soumettre les méthodes, les modalités et les pondérations pour approbation par l'administrateur avant le calcul final.")
                  : selected.level === 3
                    ? tr("There are no preset Medians or Normal Session weights. A teacher must submit both methods and procedures for administrator approval before final calculation.", "Aucune pondération prédéfinie n'existe pour les évaluations médianes ou la session normale. Un enseignant doit soumettre les méthodes et les modalités pour approbation par l'administrateur avant le calcul final.")
                  : tr("A teacher must submit the methods, procedures and weights for every assessment. Administrator approval is required before final calculation.", "Un enseignant doit soumettre les méthodes, les modalités et les pondérations de chaque évaluation. L'approbation de l'administrateur est requise avant le calcul final.")
              }
            />
          )}
          {hasLegacyLevelThreeAssessments && (
            <Info
              title={tr("Legacy assessment history preserved", "Historique d'évaluation hérité conservé")}
              text={tr("This existing offering retains its CA 1 and CA 2 labels and marks. Newly opened Level 3 offerings use one combined Medians assessment.", "Ce cours déjà ouvert conserve ses libellés et notes CC 1 et CC 2. Les cours du niveau 3 nouvellement ouverts utilisent une seule évaluation médiane combinée.")}
            />
          )}
          {selected.assessments.some((assessment) => assessment.proposal?.status === "PENDING") && (
            <Card tone="soft">
              <Heading icon="clipboard-outline">{tr("Teacher proposal · awaiting your decision", "Proposition de l'enseignant · en attente de votre décision")}</Heading>
              {selected.assessments.map((assessment) => {
                const proposal = assessment.proposal;
                if (!proposal) return null;
                return (
                  <View key={assessment.id} style={{ gap: 3, paddingTop: 8 }}>
                    <Pair label={tr(`${assessment.label} · proposed ${proposal.weight}%`, `${assessment.label} · ${proposal.weight} % proposés`)} value={proposal.method} />
                    <Body small>{proposal.procedure}</Body>
                  </View>
                );
              })}
              <Field label={tr("Reason for requesting changes", "Motif de la demande de modification")} value={proposalReason} onChange={setProposalReason} multiline placeholder={tr("Explain what the teacher should revise.", "Expliquez ce que l'enseignant doit revoir.")} />
              <Button
                label={tr("Approve evaluation plan", "Approuver le plan d'évaluation")}
                icon="checkmark-circle-outline"
                disabled={busy}
                onPress={() => run(() => academic.reviewAssessmentPlan(selected.id, "APPROVE"), tr("Evaluation plan approved.", "Plan d'évaluation approuvé."), reload)}
              />
              <Button
                secondary
                label={tr("Request changes", "Demander des modifications")}
                icon="return-down-back-outline"
                disabled={busy || !proposalReason.trim()}
                onPress={() =>
                  run(
                    () => academic.reviewAssessmentPlan(selected.id, "REQUEST_CHANGES", proposalReason.trim()),
                    tr("Changes requested. The teacher can revise and resubmit the plan.", "Modifications demandées. L'enseignant peut réviser et soumettre à nouveau le plan."),
                    () => { setProposalReason(""); return reload(); },
                  )
                }
              />
            </Card>
          )}
          {confirmDelete === selected.id ? (
            <Card tone="yellow">
              <Body>{tr(`Delete ${selected.code} for semester ${targetSemester?.number}? Students are unenrolled and its assessments removed. A course that already has marks cannot be deleted.`, `Supprimer ${selected.code} pour le semestre ${targetSemester?.number} ? Les étudiants sont désinscrits et ses évaluations supprimées. Un cours qui a déjà des notes ne peut pas être supprimé.`)}</Body>
              <Button
                label={tr("Delete course offering", "Supprimer le cours ouvert")}
                icon="trash-outline"
                disabled={busy}
                onPress={() =>
                  run(async () => {
                    const { unenrolled } = await academic.deleteCourse(selected.id);
                    setNotice(tr(`${selected.code} deleted; ${unenrolled} student(s) unenrolled.`, `${selected.code} supprimé ; ${unenrolled} étudiant(s) désinscrit(s).`));
                    setSelectedId("");
                  }, "", reload)
                }
              />
              <Link onPress={() => setConfirmDelete("")}>{tr("Cancel", "Annuler")}</Link>
            </Card>
          ) : (
            <Link onPress={() => setConfirmDelete(selected.id)}>{tr("Delete this course offering", "Supprimer ce cours ouvert")}</Link>
          )}
        </Card>
      )}

      {program && targetCurriculumSemester && (
        <>
          <Section>{tr(`Programme curriculum · S${targetCurriculumSemester}`, `Programme d'études · S${targetCurriculumSemester}`)}</Section>
          {curriculumSemester ? (
            <Card tone="soft">
              <Pair label={tr(`Semester S${curriculumSemester.curriculumSemester} credits`, `Crédits du semestre S${curriculumSemester.curriculumSemester}`)} value={String(curriculumSemester.credits)} />
              <Pair label={tr("Hours", "Heures")} value={formatHours(curriculumSemester.hours)} />
            </Card>
          ) : (
            <Body>{tr(`No teaching unit in S${targetCurriculumSemester} yet.`, `Aucune unité d'enseignement en S${targetCurriculumSemester} pour le moment.`)}</Body>
          )}
          {curriculumSemester?.teachingUnits.map(unitCard)}
          <Link onPress={() => setUnitForm(!unitForm)}>{unitForm ? tr("Close", "Fermer") : tr(`Add a teaching unit to semester ${cs} ›`, `Ajouter une unité d'enseignement au semestre ${cs} ›`)}</Link>
          {unitForm && (
            <Card tone="soft">
              <Field label={tr("Teaching unit code", "Code de l'unité d'enseignement")} value={unitCode} onChange={setUnitCode} placeholder="LP316" />
              <Field label={tr("Title", "Intitulé")} value={unitTitle} onChange={setUnitTitle} />
              <Field label={tr("Credits", "Crédits")} value={unitCredits} onChange={setUnitCredits} numeric />
              <Button
                label={tr("Add teaching unit", "Ajouter l'unité d'enseignement")}
                disabled={busy || !unitCode.trim() || !unitTitle.trim() || !(Number(unitCredits) > 0)}
                onPress={() =>
                  run(
                    () => programme.addTeachingUnit(program.id, { code: unitCode.trim(), title: unitTitle.trim(), credits: Number(unitCredits), curriculumSemester: Number(cs) }),
                    tr(`${unitCode.toUpperCase()} added to S${cs}.`, `${unitCode.toUpperCase()} ajoutée à S${cs}.`),
                    () => { setUnitCode(""); setUnitTitle(""); setUnitCredits(""); setUnitForm(false); return reload(); },
                  )
                }
              />
            </Card>
          )}
        </>
      )}
      <Info
        title={tr("Courses are dynamic", "Les cours sont dynamiques")}
        text={tr("Changes to the programme apply to this year's and future offerings; past semesters keep their official record. A course with marks cannot be deleted.", "Les modifications du programme s'appliquent aux cours ouverts de cette année et des années suivantes ; les semestres passés conservent leur dossier officiel. Un cours comportant des notes ne peut pas être supprimé.")}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  unit: { fontSize: 13, fontWeight: "800", color: colors.blue, marginTop: 8 },
  course: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 8, paddingVertical: 6 },
  courseTitle: { fontSize: 14, fontWeight: "700", color: colors.ink },
  courseMeta: { fontSize: 12, color: colors.textSecondary },
});
