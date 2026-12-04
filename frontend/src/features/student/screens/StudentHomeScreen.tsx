// Student home: semester at a glance and recently published results.
import React from "react";
import { Pressable } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Heading, Hero, Info, Pair, Section } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useAuth, useMe } from "../../../core/auth/AuthContext";
import { useStudentSemester } from "../useStudentSemester";
import type { ScreenProps } from "../../../app/navigation/types";

export function StudentHomeScreen({ navigation }: ScreenProps<"Tabs">) {
  const me = useMe();
  const { reload: reloadMe } = useAuth();
  const { periodLabel } = useAcademic();
  const { courses, marks, loading, error, reload } = useStudentSemester();
  const published = new Set(marks.map((m) => m.courseId));
  const recent = [...marks].reverse().slice(0, 3);
  return (
    <Screen loading={loading && !courses.length} error={error} onRefresh={() => Promise.all([reload(), reloadMe()])}>
      <Section>Good day, {me.user.name.split(" ")[0]}</Section>
      <PeriodPicker />
      <Hero
        label="Your semester at a glance"
        detail={periodLabel}
        value={`${published.size} of ${courses.length}`}
        extra="Courses with published results"
      />
      {me.notifications.some((n) => !n.read) && (
        <Pressable onPress={() => navigation.navigate("Notifications")}>
          <Info yellow title="New updates are ready" text="Open your notifications to see recently published results and responses." />
        </Pressable>
      )}
      <Section>Recently published</Section>
      {recent.map((m) => (
        <Pressable key={m.id} onPress={() => navigation.navigate("CourseResults", { courseId: m.courseId })}>
          <Card>
            <Heading icon="book-outline">{m.courseTitle}</Heading>
            <Body small>{m.courseCode}</Body>
            <Pair label={m.assessmentLabel} value={`${m.score} / ${m.maxScore} ›`} />
          </Card>
        </Pressable>
      ))}
      {!marks.length && !loading && (
        <Info title="No results published yet" text="Your marks will appear here when the academic office publishes them." />
      )}
      <Button label="View all my results" onPress={() => navigation.navigate("Tabs", { screen: "Results" })} />
      <Body small>Only your own officially published marks appear here.</Body>
    </Screen>
  );
}
