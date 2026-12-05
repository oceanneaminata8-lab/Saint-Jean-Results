// FR5 Academic years and semesters, and the administrative publication of the
// programme to students. Courses are managed on the Courses screen.
import React, { useState } from "react";
import { View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Chips, Field, Heading, Hero, Info, Link, Pair, Tag } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, programme } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { cohortsInYear, curriculumSemesterOf } from "../../../domain/curriculum";
import type { ScreenProps } from "../../../app/navigation/types";

export function AcademicSetupScreen({ navigation }: ScreenProps<"Tabs">) {
  const me = useMe();
  const { data: structure, semester, periodLabel, reload } = useAcademic();
  const [yearOpen, setYearOpen] = useState(false);
  const [yearLabel, setYearLabel] = useState("");
  const [languageByProgram, setLanguageByProgram] = useState<Record<string, "ANGLOPHONE" | "FRANCOPHONE" | "UNASSIGNED">>({});
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const isCurrent = semester?.id === structure?.current.semesterId;
  const cohorts = cohortsInYear(structure, semester?.yearId);
  const permittedPrograms = me.user.managedProgramIds && !me.user.managedProgramIds.includes("*")
    ? new Set(me.user.managedProgramIds)
    : null;
  const visiblePrograms = (structure?.programs ?? []).filter((p) => !permittedPrograms || permittedPrograms.has(p.id));
  const programKey = visiblePrograms.map((p) => p.id).join(",");
  const { data: versions, reload: reloadVersions } = useQuery(
    async () => (await Promise.all(visiblePrograms.map((p) => academic.programmeVersions(p.id)))).flat(),
    [programKey],
  );

  return (
    <Screen loading={!structure} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label="Academic setup"
        detail="Manage academic years and semesters"
        value={periodLabel}
        extra="Select the active period below."
      />
      <PeriodPicker />
      <Card>
        <Heading icon="calendar-outline">Academic calendar</Heading>
        <Pair label="Selected period" value={periodLabel} />
        <Pair label="Current period" value={isCurrent ? "Yes" : "No"} />
        {!isCurrent && semester && (
          <Button secondary label="Make this the current semester" disabled={busy} onPress={() => run(() => academic.setCurrentSemester(semester.id), "Current semester updated.", reload)} />
        )}
        <Link onPress={() => setYearOpen(!yearOpen)}>＋ Add academic year</Link>
        {yearOpen && (
          <>
            <Field label="Academic year" value={yearLabel} onChange={setYearLabel} placeholder="2027-2028" />
            <Button label="Create year with two semesters" disabled={busy || !yearLabel} onPress={() => run(() => academic.createYear(yearLabel), "Academic year created.", reload)} />
          </>
        )}
      </Card>

      {visiblePrograms.map((program) => {
        const published = program.status === "PUBLISHED";
        const language = languageByProgram[program.id] ?? program.language ?? "UNASSIGNED";
        const programVersions = (versions ?? []).filter((version) => version.programId === program.id);
        return (
          <Card key={program.id}>
            <Heading icon="school-outline">{`${program.code} · ${program.name}`}</Heading>
            <Body small>{`Programme version: ${program.version ?? "Not recorded"}. Cohorts admitted in ${program.intakes.join(" and ")}.`}</Body>
            <Body small>Language class used when grouping batch rosters</Body>
            <Chips
              items={["ANGLOPHONE", "FRANCOPHONE", "UNASSIGNED"] as ("ANGLOPHONE" | "FRANCOPHONE" | "UNASSIGNED")[]}
              labels={{ ANGLOPHONE: "Anglophone", FRANCOPHONE: "Francophone", UNASSIGNED: "Not assigned" }}
              value={language}
              onChange={(value) => setLanguageByProgram((current) => ({ ...current, [program.id]: value }))}
            />
            {language !== (program.language ?? "UNASSIGNED") && (
              <Button
                secondary
                label="Save language class"
                icon="save-outline"
                disabled={busy}
                onPress={() =>
                  run(
                    () => academic.setProgramLanguage(program.id, language),
                    "Programme language class updated.",
                    reload,
                  )
                }
              />
            )}
            <Tag value={published ? "PUBLISHED" : "DRAFT"} label={published ? "AVAILABLE TO STUDENTS" : "NOT YET AVAILABLE TO STUDENTS"} />
            {published && program.publishedAt && <Pair label="Made available on" value={new Date(program.publishedAt).toLocaleDateString()} />}
            {cohorts
              .filter((c) => c.batch.programId === program.id)
              .map((c) => (
                <Pair key={c.batch.id} label={`${c.batch.label} (admitted ${c.intake})`} value={`Level ${c.level}, semesters ${curriculumSemesterOf(c.level, 1)} to ${curriculumSemesterOf(c.level, 2)}`} />
              ))}
            <Button
              label={published ? "Withdraw the programme from students" : "Make the programme available to students"}
              icon={published ? "eye-off-outline" : "megaphone-outline"}
              secondary={published}
              disabled={busy}
              onPress={() =>
                run(
                  () => programme.setPublished(program.id, !published),
                  published ? "The programme is no longer visible to students." : "The programme is now available to its students; they have been notified.",
                  reload,
                )
              }
            />
            <Button secondary label="Download the programme (PDF)" icon="download-outline" disabled={busy} onPress={() => run(() => programme.downloadPdf(program.id, program.code), "")} />
            {semester && (
              <Button
                secondary
                label={`Publish a ${periodLabel} programme snapshot`}
                icon="archive-outline"
                disabled={busy}
                onPress={() =>
                  run(
                    () => academic.createProgrammeVersion(program.id, semester.yearId),
                    `Programme snapshot published for ${structure?.years.find((year) => year.id === semester.yearId)?.label}.`,
                    async () => { await reload(); await reloadVersions(); },
                  )
                }
              />
            )}
            {programVersions.map((version) => (
              <View key={version.id}>
                <Pair label={`${version.yearLabel} · revision ${version.revision}${version.current ? " · current" : ""}`} value={new Date(version.publishedAt).toLocaleDateString()} />
                <Button
                  secondary
                  label="Download this year's programme PDF"
                  icon="download-outline"
                  disabled={busy}
                  onPress={() => run(() => programme.downloadVersionPdf(version, program.code), "")}
                />
              </View>
            ))}
            <Link onPress={() => navigation.navigate("Programme", { programId: program.id })}>View the full programme (S1 to S6) ›</Link>
          </Card>
        );
      })}
      <Info
        title="Courses follow the official programme"
        text="Each year, a cohort takes the two curriculum semesters of its level. The Course Administrator opens, edits and deletes courses on the Courses screen."
      />
    </Screen>
  );
}
