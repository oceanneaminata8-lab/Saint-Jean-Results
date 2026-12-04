// Administrator overview.
import React from "react";
import { Pressable, Text } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, IconName, Info, Section, ui } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, authorisations, students, users } from "../../../core/api/endpoints";
import { useQuery } from "../../../core/hooks/useApi";
import type { ScreenProps } from "../../../app/navigation/types";

export function AdministrationScreen({ navigation }: ScreenProps<"Tabs">) {
  const me = useMe();
  const { data, loading, error, reload } = useQuery(async () => {
    const [s, u, c, a, structure] = await Promise.all([
      students.list(),
      users.list(),
      academic.courses(),
      authorisations.list(),
      academic.overview(),
    ]);
    const batchGroups = [...new Set(structure.batches.map((batch) => batch.yearId))]
      .map((yearId) => {
        const batches = structure.batches.filter((batch) => batch.yearId === yearId);
        return {
          yearId,
          label: structure.years.find((year) => year.id === yearId)?.label ?? "Admission year",
          classes: batches.length,
          students: s.filter((student) => batches.some((batch) => batch.id === student.batchId)).length,
        };
      })
      .sort((left, right) => right.label.localeCompare(left.label));
    return {
      students: s.length,
      teachers: u.filter((x) => x.role === "TEACHER").length,
      courses: c.length,
      pending: a.filter((x) => x.decision === "PENDING").length,
      batchGroups,
    };
  });
  const tiles: [string, string, string, IconName][] = [
    ["Student & staff accounts", "Activate access, import student records and invite staff.", "Accounts", "people-outline"],
    ["Academic calendar and programme", "Years, semesters and making the programme available to students.", "Academic", "calendar-outline"],
    ["Course management", "Create, edit and delete courses, assign teachers and weights.", "Courses", "book-outline"],
    ["Audit trail", "Read the protected history of changes and publications.", "Audit", "time-outline"],
  ];
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <Hero
        label="A connected academic office"
        detail="Manage access. Keep records."
        value={`${data?.students ?? 0} students`}
        extra={`${data?.teachers ?? 0} teachers · ${data?.courses ?? 0} courses`}
      />
      <Section>Manage your institution</Section>
      {tiles.map(([title, description, tab, icon]) => (
        <Pressable
          key={tab}
          onPress={() => navigation.navigate("Tabs", { screen: tab })}
          style={({ pressed }) => pressed && ui.pressFeedback}
        >
          <Card>
            <Heading icon={icon}>{title}</Heading>
            <Body>{description}</Body>
            <Text style={ui.link}>Open ›</Text>
          </Card>
        </Pressable>
      ))}
      <Section>Student batches</Section>
      {(data?.batchGroups ?? []).length ? (
        data!.batchGroups.map((group) => (
          <Card key={group.yearId}>
            <Heading icon="people-outline">{`${group.label} admission batch`}</Heading>
            <Body>{`${group.classes} programme classes · ${group.students} students`}</Body>
            <Button
              secondary
              label="Open batch rosters"
              icon="arrow-forward"
              onPress={() => navigation.navigate("Tabs", { screen: "Accounts" })}
            />
          </Card>
        ))
      ) : (
        <Info title="No student batches yet" text="Create a batch or import official student records from Student & staff accounts. No sample student data is preloaded here." />
      )}
      <Info title="Clear separation of duties" text="Account access and result publication are managed separately. Only results officers publish academic marks." />
      <Button secondary label="Attestations of rank · sign per class" icon="document-text-outline" onPress={() => navigation.navigate("Attestations")} />
      <Button
        secondary
        label={`Correction authorisations · ${data?.pending ?? 0} pending`}
        icon="shield-checkmark-outline"
        onPress={() => navigation.navigate("CorrectionAuthorisations")}
      />
      {me.emailMode === "development" && (
        <Button secondary label="Development email inbox" icon="mail-outline" onPress={() => navigation.navigate("DevMailbox")} />
      )}
      <Button secondary label="My account" icon="person-outline" onPress={() => navigation.navigate("Profile")} />
    </Screen>
  );
}
