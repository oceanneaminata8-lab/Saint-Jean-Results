// FR10 Normal Session results (published only).
import React from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, Info, Pair, ui } from "../../../ui/ui";
import { useStudentSemester } from "../useStudentSemester";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import type { ScreenProps } from "../../../app/navigation/types";

export function NormalSessionScreen({ navigation }: ScreenProps<"NormalSession">) {
  const [period, setPeriod] = useStudentPeriod();
  const { marks, loading, error, reload } = useStudentSemester(period?.semesterId ?? null);
  const session = period ? marks.filter((mark) => mark.assessmentType === "NORMAL_SESSION") : [];
  return (
    <Screen loading={loading && !!period} error={error} onRefresh={reload}>
      <Hero
        label="Examination results"
        detail={period?.label ?? "Select your level, then a semester"}
        value={period ? `${session.length} results` : "Choose your level"}
        extra="Officially published marks"
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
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
      {period && !session.length && !loading && <Info title="No published examination results" text="Try another semester or wait for publication." />}
      <Button secondary label="View final results" icon="stats-chart-outline" onPress={() => navigation.navigate("FinalResults")} />
    </Screen>
  );
}
