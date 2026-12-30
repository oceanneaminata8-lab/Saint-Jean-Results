// FR10 Normal Session results (published only).
import React from "react";
import { Pressable } from "react-native";
import { useLang, tr } from "../../../core/i18n/i18n";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Pair, ui } from "../../../ui/ui";
import { markLabel } from "../../../domain/marks";
import { useStudentSemester } from "../useStudentSemester";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import type { ScreenProps } from "../../../app/navigation/types";

export function NormalSessionScreen({ navigation }: ScreenProps<"NormalSession">) {
  useLang();
  const [period, setPeriod] = useStudentPeriod();
  const { courses, marks, loading, error, reload } = useStudentSemester(period?.semesterId ?? null);
  const session = period ? marks.filter((mark) => mark.assessmentType === "NORMAL_SESSION" || mark.assessmentType === "RESIT") : [];
  const resits = period ? courses.filter((course) => course.resit && !marks.some((mark) => mark.assessmentId === course.resit!.id)) : [];
  return (
    <Screen loading={loading && !!period} error={error} onRefresh={reload}>
      <Hero
        label={tr("Examination results", "Résultats d'examen")}
        detail={period?.label ?? tr("Select your level, then a semester", "Sélectionnez votre niveau, puis un semestre")}
        value={period ? tr(`${session.length} results`, `${session.length} résultats`) : tr("Choose your level", "Choisissez votre niveau")}
        extra={tr("Officially published marks", "Notes officiellement publiées")}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {resits.length > 0 && (
        <Info
          yellow
          title={tr("Courses to resit", "Cours à rattraper")}
          text={resits.map((course) => `${course.code} · ${course.title}`).join("\n")}
        />
      )}
      {session.map((m) => (
        <Pressable
          key={m.id}
          onPress={() => navigation.navigate("CourseResults", { courseId: m.courseId })}
          style={({ pressed }) => pressed && ui.pressFeedback}
        >
          <Card>
            <Heading icon="book-outline">{m.courseTitle}</Heading>
            <Body small>{m.courseCode}</Body>
            <Pair label={m.assessmentType === "RESIT" ? tr("Resit session", "Session de rattrapage") : m.assessmentLabel} value={`${markLabel(m, m.maxScore)} ›`} />
          </Card>
        </Pressable>
      ))}
      {period && !session.length && !loading && <Info title={tr("No published examination results", "Aucun résultat d'examen publié")} text={tr("Try another semester or wait for publication.", "Essayez un autre semestre ou attendez la publication.")} />}
      <Button secondary label={tr("View final results", "Voir les résultats finaux")} icon="stats-chart-outline" onPress={() => navigation.navigate("FinalResults")} />
    </Screen>
  );
}
