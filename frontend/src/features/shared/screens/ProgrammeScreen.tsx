// The official programme, structured like the institute's document: presentation table and
// sections (objectives, skills, admission, careers), then the teaching grid per semester
// (S1–S6 → teaching unit → courses) with each course's description.
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Heading, Hero, Icon, Info, Pair, Tag, colors, ui, type IconName } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, programme, student } from "../../../core/api/endpoints";
import { ApiError } from "../../../core/api/client";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { formatHours } from "../../../domain/curriculum";
import { tr, useLang } from "../../../core/i18n/i18n";
import { DocLangPicker, useDocLang } from "../../../ui/DocLangPicker";
import type { CourseDescription, Program, ProgrammeSection } from "../../../domain/types";
import type { ScreenProps } from "../../../app/navigation/types";

type View_ = "PRESENTATION" | "GRID";

function Bullets({ items }: { items: string[] }) {
  return (
    <>
      {items.map((item, i) => {
        const sub = item.startsWith("– ");
        return (
          <View key={i} style={[styles.item, sub && styles.subItem]}>
            <Text style={styles.marker}>{sub ? "–" : "•"}</Text>
            <Text style={[styles.itemText, sub && styles.subItemText]}>{sub ? item.slice(2) : item}</Text>
          </View>
        );
      })}
    </>
  );
}

const SECTION_ICON: Record<string, IconName> = {
  admission: "enter-outline",
  objectives: "flag-outline",
  skills: "construct-outline",
  conditions: "checkmark-done-outline",
  careers: "briefcase-outline",
};

function Section({ section }: { section: ProgrammeSection }) {
  return (
    <Card>
      <Heading icon={SECTION_ICON[section.id] ?? "document-text-outline"}>{section.heading}</Heading>
      {section.paragraphs?.map((p, i) => <Body key={i}>{p}</Body>)}
      {!!section.items?.length && <Bullets items={section.items} />}
    </Card>
  );
}

// The presentation table of the official document.
function ProgrammeTable({ program }: { program: Program }) {
  const rows: [string, string | undefined][] = [
    [tr("Degree", "Diplôme"), program.degree],
    [tr("Purpose / Track", "Finalité"), program.track],
    [tr("Field", "Domaine"), program.field],
    [tr("Major (Mention)", "Mention"), program.major],
    [tr("Specialization (Parcours)", "Parcours"), program.specialization],
    [tr("Option", "Option"), program.option],
    [tr("Version", "Version"), program.version],
    [tr("Duration", "Durée"), tr(`${program.durationYears} years · ${program.durationYears * 2} semesters`, `${program.durationYears} ans · ${program.durationYears * 2} semestres`)],
    [tr("Followed by cohorts admitted in", "Suivi par les promotions admises en"), program.intakes.join(", ")],
  ];
  return (
    <Card>
      <Heading icon="school-outline">{tr("Programme", "Programme")}</Heading>
      {rows.filter(([, v]) => v).map(([k, v]) => <Pair key={k} label={k} value={v!} />)}
      {!!program.supervision && <Body small>{program.supervision}</Body>}
      {!!program.scientificResponsibility && (
        <Body small>
          {tr("Scientific and technical responsibility: ", "Responsabilité scientifique et technique : ")}
          {program.scientificResponsibility}
        </Body>
      )}
    </Card>
  );
}

function Description({ d }: { d: CourseDescription }) {
  const block = (label: string, list: string[]) =>
    list.length ? (
      <View style={styles.block}>
        <Text style={styles.label}>{label}</Text>
        {list.length === 1 && !list[0].startsWith("– ") ? <Body small>{list[0]}</Body> : <Bullets items={list} />}
      </View>
    ) : null;
  return (
    <View style={styles.description}>
      {block(tr("Objectives", "Objectifs"), d.objectives)}
      {block(tr("Prerequisites", "Prérequis"), d.prerequisites)}
      {block(tr("Content", "Contenu"), d.content)}
      {block(tr("Teaching methods", "Méthodes pédagogiques"), d.methods)}
      {!!d.keywords && (
        <View style={styles.block}>
          <Text style={styles.label}>{tr("Keywords", "Mots-clés")}</Text>
          <Body small>{d.keywords}</Body>
        </View>
      )}
      {block(tr("Reference works", "Ouvrages de référence"), d.references)}
    </View>
  );
}

export function ProgrammeScreen({ route }: Partial<ScreenProps<"Programme">>) {
  useLang();
  const me = useMe();
  const { data: structure } = useAcademic();
  const isStudent = me.user.role === "STUDENT";
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const { data, loading, error, reload } = useQuery(async () => {
    const status = isStudent ? await student.status() : null;
    const programId = route?.params?.programId ?? status?.programId ?? structure?.programs[0]?.id;
    try {
      const versions = programId ? await academic.programmeVersions(programId) : [];
      const version =
        versions.find((candidate) => candidate.id === selectedVersionId) ??
        versions.find((candidate) => candidate.current) ??
        versions[0];
      const curriculum = version
        ? await academic.programmeVersion(version.id)
        : programId
          ? await academic.curriculum(programId)
          : null;
      return { status, versions, version, curriculum, unpublished: false };
    } catch (e) {
      // Students see the programme only once the administration makes it available.
      if (e instanceof ApiError && e.code === "PROGRAMME_NOT_PUBLISHED")
        return { status, versions: [], version: undefined, curriculum: null, unpublished: true };
      throw e;
    }
  }, [structure?.programs[0]?.id, route?.params?.programId, selectedVersionId]);
  const curriculum = data?.curriculum;
  const versions = data?.versions ?? [];
  const version = data?.version;
  const own = data?.status?.currentCurriculumSemester ?? 1;
  const [semester, setSemester] = useState(own);
  useEffect(() => setSemester(own), [own]);
  const selected = curriculum?.semesters.find((s) => s.curriculumSemester === semester);
  const program = curriculum?.program;
  const content = curriculum?.content;
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const [docLang, setDocLang] = useDocLang();
  const [view, setView] = useState<View_>("GRID");
  const [openCourse, setOpenCourse] = useState("");

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {program ? (
        <>
          <Hero
            label={program.degree}
            detail={[program.major, program.specialization].filter(Boolean).join(" · ")}
            value={program.option ?? program.name}
            extra={version ? tr(`Academic year ${version.yearLabel} · revision ${version.revision}`, `Année académique ${version.yearLabel} · révision ${version.revision}`) : tr(`Programme version of ${program.version}`, `Version du programme de ${program.version}`)}
          />
          {!isStudent && program.status !== "PUBLISHED" && (
            <Info yellow title={tr("Not yet available to students", "Pas encore disponible pour les étudiants")} text={tr("The Administrator makes the programme available to its students from Academic setup.", "L'Administrateur rend le programme disponible à ses étudiants depuis la configuration académique.")} />
          )}
          {data?.status?.level != null && (
            <Info
              title={tr(`Your cohort: ${data.status.batch}`, `Votre promotion : ${data.status.batch}`)}
              text={tr(`Admitted in ${data.status.intake}. You are in L${data.status.level} this year, following semesters S${(data.status.level - 1) * 2 + 1} and S${data.status.level * 2}.`, `Admis en ${data.status.intake}. Vous êtes en L${data.status.level} cette année et suivez les semestres S${(data.status.level - 1) * 2 + 1} et S${data.status.level * 2}.`)}
            />
          )}
          <Card>
            <Heading icon="document-attach-outline">{tr("Programme document", "Document du programme")}</Heading>
            {versions.length > 0 && (
              <>
                <Body small>{tr("Programme version by academic year", "Version du programme par année académique")}</Body>
                <Chips
                  items={versions.map((item) => item.id)}
                  labels={Object.fromEntries(versions.map((item) => [item.id, `${item.yearLabel} · r${item.revision}`]))}
                  value={version?.id ?? ""}
                  onChange={setSelectedVersionId}
                />
              </>
            )}
            {!version?.hasDocument && <DocLangPicker value={docLang} onChange={setDocLang} />}
            <Button
              secondary
              label={tr("Download the programme (PDF)", "Télécharger le programme (PDF)")}
              icon="download-outline"
              disabled={busy}
              onPress={() => run(
                () => version
                ? programme.downloadVersionPdf(version, program.code, docLang)
                  : programme.downloadPdf(program.id, program.code, docLang),
                "",
              )}
            />
          </Card>
          <Chips<View_>
            items={["PRESENTATION", "GRID"]}
            labels={{ PRESENTATION: tr("Presentation", "Présentation"), GRID: tr("Teaching grid & courses", "Grille et descriptifs") }}
            value={view}
            onChange={setView}
          />
          {view === "PRESENTATION" ? (
            <>
              <ProgrammeTable program={program} />
              {content?.presentation.map((section) => <Section key={section.id} section={section} />)}
            </>
          ) : (
            <>
              <Chips
                items={curriculum.semesters.map((s) => String(s.curriculumSemester))}
                labels={Object.fromEntries(curriculum.semesters.map((s) => [String(s.curriculumSemester), `S${s.curriculumSemester} · L${s.level}`]))}
                value={String(semester)}
                onChange={(v) => setSemester(Number(v))}
              />
              {selected && (
                <>
                  <Card tone="soft">
                    <Heading icon="calendar-outline">{tr(`Year ${selected.level}, Semester ${selected.curriculumSemester}`, `Année ${selected.level}, Semestre ${selected.curriculumSemester}`)}</Heading>
                    <Pair label={tr("Credits", "Crédits")} value={String(selected.credits)} />
                    <Pair label={tr("Hours", "Volume horaire")} value={formatHours(selected.hours)} />
                    {isStudent && semester === own && <Tag value="PUBLISHED" label={tr("YOUR CURRENT SEMESTER", "VOTRE SEMESTRE ACTUEL")} />}
                  </Card>
                  {selected.teachingUnits.map((unit) => (
                    <Card key={unit.id}>
                      <Heading icon="layers-outline">{`${unit.code} · ${unit.title}`}</Heading>
                      <Text style={styles.credits}>{unit.credits} {tr("credits", "crédits")}</Text>
                      {unit.courses.map((course) => {
                        const description = content?.descriptions[course.code];
                        const expanded = openCourse === course.code;
                        return (
                          <View key={course.code} style={styles.course}>
                            <Pressable
                              disabled={!description}
                              onPress={() => setOpenCourse(expanded ? "" : course.code)}
                              accessibilityRole="button"
                              accessibilityState={{ expanded }}
                              accessibilityLabel={`${course.title}. ${expanded ? tr("Hide the description", "Masquer le descriptif") : tr("Show the description", "Afficher le descriptif")}`}
                              style={({ pressed }) => pressed && ui.pressFeedback}
                            >
                              <View style={ui.between}>
                                <Text style={[ui.heading, { flex: 1 }]}>{course.title}</Text>
                                <Text style={ui.value}>{tr("coef.", "coef.")} {course.coefficient}</Text>
                              </View>
                              <Body small>
                                {course.code} · {formatHours(course.hours)}
                              </Body>
                              {!!description && (
                                <View style={styles.toggle}>
                                  <Text style={styles.toggleText}>{expanded ? tr("Hide the description", "Masquer le descriptif") : tr("Course description", "Descriptif du cours")}</Text>
                                  <Icon name={expanded ? "chevron-up" : "chevron-down"} size={16} />
                                </View>
                              )}
                            </Pressable>
                            {expanded && description ? <Description d={description} /> : !description && !!course.keywords?.length && <Body small>{course.keywords.join(" · ")}</Body>}
                          </View>
                        );
                      })}
                    </Card>
                  ))}
                </>
              )}
            </>
          )}
        </>
      ) : (
        !loading &&
        (data?.unpublished ? (
          <Info title={tr("Programme not yet available", "Programme pas encore disponible")} text={tr("The administration has not yet made your programme available. You will be notified as soon as it is published.", "L'administration n'a pas encore rendu votre programme disponible. Vous serez notifié dès sa publication.")} />
        ) : (
          <Info title={tr("No programme", "Aucun programme")} text={tr("No programme has been recorded yet.", "Aucun programme n'a encore été enregistré.")} />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  credits: { fontSize: 13, fontWeight: "700", color: colors.blue },
  course: { gap: 3, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border },
  toggle: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 6 },
  toggleText: { fontSize: 13, fontWeight: "700", color: colors.blue },
  description: { gap: 8, paddingTop: 4, paddingBottom: 6 },
  block: { gap: 2 },
  label: { fontSize: 13, fontWeight: "700", color: colors.ink },
  item: { flexDirection: "row", gap: 8, paddingLeft: 2 },
  subItem: { paddingLeft: 20 },
  marker: { width: 10, fontSize: 14, lineHeight: 21, color: colors.blue, fontWeight: "700" },
  itemText: { flex: 1, fontSize: 14, lineHeight: 21, color: colors.ink },
  subItemText: { fontSize: 13, lineHeight: 19 },
});
