// UC11 Consult CA results (FR8, FR9), arranged like the programme: teaching
// units of the semester, each with its courses and their published CA marks.
import React from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Pair, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { useStudentSemester } from "../useStudentSemester";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import type { ScreenProps } from "../../../app/navigation/types";

export function MyResultsScreen({ navigation }: ScreenProps<"Tabs">) {
  const me = useMe();
  const { data: academicData } = useAcademic();
  const [period, setPeriod] = useStudentPeriod();
  const { courses, markFor, loading, error, reload } = useStudentSemester(period?.semesterId ?? null);
  const batch = academicData?.batches.find((item) => item.id === me.student?.batchId);
  const intake = academicData?.years.find((year) => year.id === batch?.yearId);
  return (
    <Screen loading={loading && !!period} error={error} onRefresh={reload}>
      <Hero
        label="Your published results"
        detail={`${batch?.label ?? "Admission batch"}${intake ? ` · ${intake.label}` : ""} · ${period?.label ?? "Choose a level and semester"}`}
        value={period ? `${courses.length} courses` : "Choose your level"}
        extra={`Matricule: ${me.student?.matricule ?? "Not available"}`}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {period && courses.map((course) => (
        <Pressable
          key={course.id}
          onPress={() => navigation.navigate("CourseResults", { courseId: course.id })}
          style={({ pressed }) => pressed && ui.pressFeedback}
        >
          <Card>
            <Heading icon="book-outline">{`${course.code} · ${course.title}`}</Heading>
            <Body small>{`${course.teachingUnit.code} · ${course.teachingUnit.title} · coef. ${course.coefficient}`}</Body>
            {course.assessments.map((assessment) => {
              const mark = markFor(course.id, assessment.id);
              return <Pair key={assessment.id} label={assessment.label} value={mark ? `${mark.score} / ${mark.maxScore}` : "Not published"} />;
            })}
          </Card>
        </Pressable>
      ))}
      {period && !courses.length && !loading && <Info title="No courses in this semester" text="No courses have been enrolled for this level and semester." />}
      <Button secondary label="View normal session" icon="stats-chart-outline" onPress={() => navigation.navigate("NormalSession")} />
      <Button secondary label="My programme" icon="school-outline" onPress={() => navigation.navigate("Programme", {})} />
    </Screen>
  );
}
