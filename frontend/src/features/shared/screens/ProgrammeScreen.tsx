// The official programme, arranged like its teaching grid: semester S1–S6 →
// teaching unit (credits) → courses (coefficient, hours CM/TD/TP/TI, keywords).
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Heading, Hero, Info, Pair, Tag, colors, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, programme, student } from "../../../core/api/endpoints";
import { ApiError } from "../../../core/api/client";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { formatHours } from "../../../domain/curriculum";
import type { ScreenProps } from "../../../app/navigation/types";

export function ProgrammeScreen({ route }: Partial<ScreenProps<"Programme">>) {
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
  const { busy, notice, noticeTone, setNotice, run } = useAction();

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {program ? (
        <>
          <Hero
            label={program.degree}
            detail={`${program.major ?? ""} · ${program.specialization ?? ""}`}
            value={program.option ?? program.name}
            extra={version ? `Academic year ${version.yearLabel} · revision ${version.revision}` : `Programme version of ${program.version}`}
          />
          {!isStudent && program.status !== "PUBLISHED" && (
            <Info yellow title="Not yet available to students" text="The Administrator makes the programme available to its students from Academic setup." />
          )}
          {data?.status?.level != null && (
            <Info
              title={`Your cohort: ${data.status.batch}`}
              text={`Admitted in ${data.status.intake}. You are in L${data.status.level} this year, following semesters S${(data.status.level - 1) * 2 + 1} and S${data.status.level * 2}.`}
            />
          )}
          <Card>
            <Heading icon="school-outline">Programme</Heading>
            <Pair label="Track" value={program.track ?? "Not specified"} />
            <Pair label="Field" value={program.field ?? "Not specified"} />
            <Pair label="Major" value={program.major ?? "Not specified"} />
            <Pair label="Duration" value={`${program.durationYears} years · ${program.durationYears * 2} semesters`} />
            <Pair label="Followed by cohorts admitted in" value={program.intakes.join(", ")} />
            {!!program.supervision && <Body small>{program.supervision}</Body>}
            {versions.length > 0 && (
              <>
                <Body small>Programme version by academic year</Body>
                <Chips
                  items={versions.map((item) => item.id)}
                  labels={Object.fromEntries(versions.map((item) => [item.id, `${item.yearLabel} · r${item.revision}`]))}
                  value={version?.id ?? ""}
                  onChange={setSelectedVersionId}
                />
              </>
            )}
            <Button
              secondary
              label="Download the programme (PDF)"
              icon="download-outline"
              disabled={busy}
              onPress={() => run(
                () => version
                ? programme.downloadVersionPdf(version, program.code)
                  : programme.downloadPdf(program.id, program.code),
                "",
              )}
            />
          </Card>
          <Chips
            items={curriculum.semesters.map((s) => String(s.curriculumSemester))}
            labels={Object.fromEntries(curriculum.semesters.map((s) => [String(s.curriculumSemester), `S${s.curriculumSemester} · L${s.level}`]))}
            value={String(semester)}
            onChange={(v) => setSemester(Number(v))}
          />
          {selected && (
            <>
              <Card tone="soft">
                <Heading icon="calendar-outline">{`Year ${selected.level}, Semester ${selected.curriculumSemester}`}</Heading>
                <Pair label="Credits" value={String(selected.credits)} />
                <Pair label="Hours" value={formatHours(selected.hours)} />
                {isStudent && semester === own && <Tag value="PUBLISHED" label="YOUR CURRENT SEMESTER" />}
              </Card>
              {selected.teachingUnits.map((unit) => (
                <Card key={unit.id}>
                  <View style={ui.between}>
                    <Heading icon="layers-outline">{`${unit.code} · ${unit.title}`}</Heading>
                  </View>
                  <Text style={styles.credits}>{unit.credits} credits</Text>
                  {unit.courses.map((course) => (
                    <View key={course.code} style={styles.course}>
                      <View style={ui.between}>
                        <Text style={[ui.heading, { flex: 1 }]}>{course.title}</Text>
                        <Text style={ui.value}>coef. {course.coefficient}</Text>
                      </View>
                      <Body small>
                        {course.code} · {formatHours(course.hours)}
                      </Body>
                      {!!course.keywords?.length && <Body small>{course.keywords.join(" · ")}</Body>}
                    </View>
                  ))}
                </Card>
              ))}
            </>
          )}
        </>
      ) : (
        !loading &&
        (data?.unpublished ? (
          <Info title="Programme not yet available" text="The administration has not yet made your programme available. You will be notified as soon as it is published." />
        ) : (
          <Info title="No programme" text="No programme has been recorded yet." />
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  credits: { fontSize: 13, fontWeight: "700", color: colors.blue },
  course: { gap: 3, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border },
});
