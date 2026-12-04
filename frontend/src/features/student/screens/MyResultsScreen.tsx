// UC11 Consult CA results (FR8, FR9), arranged like the programme: teaching
// units of the semester, each with its courses and their published CA marks.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Pair, colors, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { useStudentHistory } from "../useStudentSemester";
import type { ScreenProps } from "../../../app/navigation/types";

export function MyResultsScreen({ navigation }: ScreenProps<"Tabs">) {
  const me = useMe();
  const { data: academicData } = useAcademic();
  const { courses, markFor, loading, error, reload } = useStudentHistory();
  const batch = academicData?.batches.find((item) => item.id === me.student?.batchId);
  const intake = academicData?.years.find((year) => year.id === batch?.yearId);
  const levels = [...new Set(courses.map((course) => course.level))].sort((a, b) => a - b);
  return (
    <Screen loading={loading && !courses.length} error={error} onRefresh={reload}>
      <Hero
        label="Your published results"
        detail={`${batch?.label ?? "Admission batch"}${intake ? ` · ${intake.label}` : ""}`}
        value={`${courses.length} courses`}
        extra={`Matricule: ${me.student?.matricule ?? "Not available"}`}
      />
      {levels.map((level) => {
        const levelCourses = courses
          .filter((course) => course.level === level)
          .sort((a, b) => a.curriculumSemester - b.curriculumSemester || a.code.localeCompare(b.code));
        const semesterNumber = (curriculumSemester: number) => curriculumSemester - (level - 1) * 2;
        const semesters = [...new Set(levelCourses.map((course) => semesterNumber(course.curriculumSemester)))].sort((a, b) => a - b);
        return (
          <Card key={level}>
            <Heading icon="layers-outline">{`Level ${level}`}</Heading>
            <Body small>{`${levelCourses.length} enrolled course${levelCourses.length === 1 ? "" : "s"}. Marks appear when published.`}</Body>
            {semesters.map((semester) => {
              const semesterCourses = levelCourses.filter((course) => semesterNumber(course.curriculumSemester) === semester);
              return (
                <View key={semester} style={{ gap: 8, paddingTop: 12 }}>
                  <Text style={{ fontSize: 14, fontWeight: "800", color: colors.blue }}>{`Semester ${semester}`}</Text>
                  {semesterCourses.map((course) => (
                    <Pressable
                      key={course.id}
                      onPress={() => navigation.navigate("CourseResults", { courseId: course.id })}
                      style={({ pressed }) => pressed && ui.pressFeedback}
                    >
                      <View style={{ gap: 4, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }}>
                        <View style={ui.between}>
                          <Text style={[ui.heading, { flex: 1 }]}>{course.title}</Text>
                          <Text style={ui.value}>›</Text>
                        </View>
                        <Body small>{`${course.code} · ${course.teachingUnit.code} · ${academicData?.years.find((year) => year.id === course.academicYearId)?.label ?? "Academic year"}`}</Body>
                        {course.assessments.map((assessment) => {
                          const mark = markFor(course.id, assessment.id);
                          return <Pair key={assessment.id} label={assessment.label} value={mark ? `${mark.score} / ${mark.maxScore}` : "Not published"} />;
                        })}
                      </View>
                    </Pressable>
                  ))}
                </View>
              );
            })}
          </Card>
        );
      })}
      {!courses.length && !loading && <Info title="No courses in your batch yet" text="Your course history will appear here when course offerings are opened for your admission batch." />}
      <Button secondary label="View normal session" icon="stats-chart-outline" onPress={() => navigation.navigate("NormalSession")} />
      <Button secondary label="My programme" icon="school-outline" onPress={() => navigation.navigate("Programme", {})} />
    </Screen>
  );
}
