// FR6: teachers see only the courses assigned to them.
import React from "react";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Heading, Hero, Info } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic } from "../../../core/api/endpoints";
import { useQuery } from "../../../core/hooks/useApi";
import type { ScreenProps } from "../../../app/navigation/types";

export function AssignedCoursesScreen({ navigation }: ScreenProps<"Tabs">) {
  const me = useMe();
  const { semester, periodLabel } = useAcademic();
  const { data, loading, error, reload } = useQuery(() => academic.courses(semester?.id), [semester?.id]);
  const courses = data ?? [];
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <PeriodPicker />
      <Hero label={`Welcome, ${me.user.name}`} detail={`Teacher / Marker · ${periodLabel}`} value={`${courses.length} courses`} extra="Only your assigned courses are available." />
      {courses.map((c) => (
        <Card key={c.id}>
          <Heading icon="book-outline">{c.title}</Heading>
          <Body small>
            {c.code} · coef. {c.coefficient} · {c.teachingUnit.code} · L{c.level} · S{c.curriculumSemester} · marks out of {c.maxScore}
          </Body>
          <Body small>{c.assessments.map((a) => `${a.label} (${a.weight}%)`).join(" · ")}</Body>
          <Button label="Enter or review marks" icon="create-outline" onPress={() => navigation.navigate("EnterMarks", { courseId: c.id })} />
        </Card>
      ))}
      {!courses.length && !loading && <Info title="No courses assigned" text="Choose another semester or contact the academic office." />}
      <Info title="Choose an assessment" text="CA and Normal Session marks follow the same controlled review process." />
    </Screen>
  );
}
