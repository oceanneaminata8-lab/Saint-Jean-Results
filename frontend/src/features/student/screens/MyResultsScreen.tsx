// UC11 Consult CA results (FR8, FR9), arranged like the programme: teaching
// units of the semester, each with its courses and their published CA marks.
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Heading, Info, Pair, Section, colors, ui } from "../../../ui/ui";
import { groupByTeachingUnit } from "../../../domain/curriculum";
import { useStudentSemester } from "../useStudentSemester";
import type { ScreenProps } from "../../../app/navigation/types";

export function MyResultsScreen({ navigation }: ScreenProps<"Tabs">) {
  const { courses, markFor, loading, error, reload } = useStudentSemester();
  const withCa = courses.filter((c) => c.assessments.some((a) => a.type === "CA" && markFor(c.id, a.id)));
  const units = groupByTeachingUnit(courses);
  return (
    <Screen loading={loading && !courses.length} error={error} onRefresh={reload}>
      <PeriodPicker />
      <Section>Continuous assessment</Section>
      <Body small>
        {withCa.length} of {courses.length} courses have published assessments
        {units[0] ? ` · S${units[0].curriculumSemester} · ${units.reduce((a, u) => a + u.unit.credits, 0)} credits` : ""}.
      </Body>
      {units.map(({ unit, items }) => (
        <Card key={unit.id}>
          <Heading icon="layers-outline">{`${unit.code} · ${unit.title}`}</Heading>
          <Text style={{ fontSize: 13, fontWeight: "700", color: colors.blue }}>{unit.credits} credits</Text>
          {items.map((c) => (
            <Pressable key={c.id} onPress={() => navigation.navigate("CourseResults", { courseId: c.id })}>
              <View style={{ gap: 4, paddingTop: 10, borderTopWidth: 1, borderColor: colors.border }}>
                <View style={ui.between}>
                  <Text style={[ui.heading, { flex: 1 }]}>{c.title}</Text>
                  <Text style={ui.value}>›</Text>
                </View>
                <Body small>
                  {c.code} · coef. {c.coefficient}
                </Body>
                {c.assessments
                  .filter((a) => a.type === "CA")
                  .map((a) => {
                    const mark = markFor(c.id, a.id);
                    return <Pair key={a.id} label={a.label} value={mark ? `${mark.score} / ${mark.maxScore}` : "Not published"} />;
                  })}
              </View>
            </Pressable>
          ))}
        </Card>
      ))}
      {!courses.length && !loading && <Info title="No courses in this semester" text="Try another academic period." />}
      <Button secondary label="View normal session" icon="stats-chart-outline" onPress={() => navigation.navigate("NormalSession")} />
      <Button secondary label="My programme" icon="school-outline" onPress={() => navigation.navigate("Programme", {})} />
    </Screen>
  );
}
