// UC11 Consult CA results (FR8, FR9), arranged like the programme: teaching
// units of the semester, each with its courses and their published CA marks.
import React from "react";
import { useLang, tr } from "../../../core/i18n/i18n";
import { Screen } from "../../../ui/Screen";
import { Button, Hero, Info } from "../../../ui/ui";
import { CourseCover } from "../../../ui/CourseBanner";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { useStudentSemester } from "../useStudentSemester";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import type { ScreenProps } from "../../../app/navigation/types";

export function MyResultsScreen({ navigation }: ScreenProps<"Tabs">) {
  useLang();
  const me = useMe();
  const { data: academicData } = useAcademic();
  const [period, setPeriod] = useStudentPeriod();
  const { courses, markFor, loading, error, reload } = useStudentSemester(period?.semesterId ?? null);
  const batch = academicData?.batches.find((item) => item.id === me.student?.batchId);
  const intake = academicData?.years.find((year) => year.id === batch?.yearId);
  return (
    <Screen loading={loading && !!period} error={error} onRefresh={reload}>
      <Hero
        label={tr("Your published results", "Vos résultats publiés")}
        detail={`${batch?.label ?? tr("Admission batch", "Promotion")}${intake ? ` · ${intake.label}` : ""} · ${period?.label ?? tr("Choose a level and semester", "Choisissez un niveau et un semestre")}`}
        value={period ? tr(`${courses.length} courses`, `${courses.length} cours`) : tr("Choose your level", "Choisissez votre niveau")}
        extra={`Matricule : ${me.student?.matricule ?? tr("Not available", "Non disponible")}`}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {period && courses.map((course) => (
        <CourseCover
          key={course.id}
          course={course}
          published={course.assessments.filter((a) => markFor(course.id, a.id)).length}
          total={course.assessments.length}
          onPress={() => navigation.navigate("CourseResults", { courseId: course.id })}
        />
      ))}
      {period && !courses.length && !loading && <Info title={tr("No courses in this semester", "Aucun cours ce semestre")} text={tr("No courses have been enrolled for this level and semester.", "Aucun cours n'a été attribué pour ce niveau et ce semestre.")} />}
      <Button secondary label={tr("View normal session", "Voir la session normale")} icon="stats-chart-outline" onPress={() => navigation.navigate("NormalSession")} />
      <Button secondary label={tr("My programme", "Mon programme")} icon="school-outline" onPress={() => navigation.navigate("Programme", {})} />
    </Screen>
  );
}
