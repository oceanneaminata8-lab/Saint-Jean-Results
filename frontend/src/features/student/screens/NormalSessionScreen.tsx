// FR10 Normal Session results (published only).
import React from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Heading, Hero, Info, Pair, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useStudentSemester } from "../useStudentSemester";
import type { ScreenProps } from "../../../app/navigation/types";

export function NormalSessionScreen({ navigation }: ScreenProps<"NormalSession">) {
  const { semester } = useAcademic();
  const { courses, marks, loading, error, reload } = useStudentSemester();
  const session = marks.filter((m) => m.assessmentType === "NORMAL_SESSION");
  return (
    <Screen loading={loading && !courses.length} error={error} onRefresh={reload}>
      <PeriodPicker />
      <Hero label="Examination results" detail="Officially published marks" value={semester?.name ?? "Select a semester"} />
      {session.map((m) => (
        <Pressable
          key={m.id}
          onPress={() => navigation.navigate("CourseResults", { courseId: m.courseId })}
          style={({ pressed }) => pressed && ui.pressFeedback}
        >
          <Card>
            <Heading icon="book-outline">{m.courseTitle}</Heading>
            <Body small>{m.courseCode}</Body>
            <Pair label={m.assessmentLabel} value={`${m.score} / ${m.maxScore} ›`} />
          </Card>
        </Pressable>
      ))}
      {!session.length && !loading && <Info title="No published examination results" text="Try another semester or wait for publication." />}
      <Button secondary label="View final results" icon="stats-chart-outline" onPress={() => navigation.navigate("FinalResults")} />
    </Screen>
  );
}
