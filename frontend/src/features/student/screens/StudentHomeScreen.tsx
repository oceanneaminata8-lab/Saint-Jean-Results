// Student home: semester at a glance and recently published results.
import React from "react";
import { Pressable } from "react-native";
import { useLang, tr } from "../../../core/i18n/i18n";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Pair, Section, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useAuth, useMe } from "../../../core/auth/AuthContext";
import { markLabel } from "../../../domain/marks";
import { useStudentSemester } from "../useStudentSemester";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import type { ScreenProps } from "../../../app/navigation/types";

export function StudentHomeScreen({ navigation }: ScreenProps<"Tabs">) {
  useLang();
  const me = useMe();
  const { reload: reloadMe } = useAuth();
  const { data: academicData } = useAcademic();
  const [period, setPeriod] = useStudentPeriod();
  const { courses, marks, loading, error, reload } = useStudentSemester(period?.semesterId ?? null);
  const batch = academicData?.batches.find((item) => item.id === me.student?.batchId);
  const intake = academicData?.years.find((year) => year.id === batch?.yearId);
  const published = new Set(marks.map((m) => m.courseId));
  const recent = [...marks].reverse().slice(0, 3);
  return (
    <Screen loading={loading && !!period} error={error} onRefresh={() => Promise.all([reload(), reloadMe()])}>
      <Section>{tr(`Good day, ${me.user.name.split(" ")[0]}`, `Bonjour, ${me.user.name.split(" ")[0]}`)}</Section>
      <Hero
        label={tr("Your semester at a glance", "Votre semestre en un coup d'œil")}
        detail={period?.label ?? `${batch?.label ?? tr("Admission batch", "Promotion")}${intake ? ` · ${intake.label}` : ""}`}
        value={period ? tr(`${published.size} of ${courses.length}`, `${published.size} sur ${courses.length}`) : tr("Choose your level", "Choisissez votre niveau")}
        extra={period ? tr("Courses with published results", "Cours avec résultats publiés") : tr("Choose a semester to view your marks", "Choisissez un semestre pour voir vos notes")}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {me.notifications.some((n) => !n.read) && (
        <Pressable
          onPress={() => navigation.navigate("Notifications")}
          style={({ pressed }) => pressed && ui.pressFeedback}
        >
          <Info yellow title={tr("New updates are ready", "De nouvelles mises à jour sont disponibles")} text={tr("Open your notifications to see recently published results and responses.", "Ouvrez vos notifications pour voir les résultats récemment publiés et les réponses.")} />
        </Pressable>
      )}
      {period && <Section>{tr("Recently published", "Publiés récemment")}</Section>}
      {period && recent.map((m) => (
        <Pressable
          key={m.id}
          onPress={() => navigation.navigate("CourseResults", { courseId: m.courseId })}
          style={({ pressed }) => pressed && ui.pressFeedback}
        >
          <Card>
            <Heading icon="book-outline">{m.courseTitle}</Heading>
            <Body small>{m.courseCode}</Body>
            <Pair label={m.assessmentLabel} value={`${markLabel(m, m.maxScore)} ›`} />
          </Card>
        </Pressable>
      ))}
      {period && !marks.length && !loading && (
        <Info title={tr("No results published yet", "Aucun résultat publié pour le moment")} text={tr("Your marks will appear here when the academic office publishes them.", "Vos notes s'afficheront ici dès que la scolarité les aura publiées.")} />
      )}
      <Button label={tr("View all my results", "Voir tous mes résultats")} onPress={() => navigation.navigate("Tabs", { screen: "Results" })} />
      <Body small>{tr("Only your own officially published marks appear here.", "Seules vos propres notes officiellement publiées apparaissent ici.")}</Body>
    </Screen>
  );
}
