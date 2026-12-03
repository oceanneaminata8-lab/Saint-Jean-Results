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
    const [s, u, c, a] = await Promise.all([students.list(), users.list(), academic.courses(), authorisations.list()]);
    return {
      students: s.length,
      teachers: u.filter((x) => x.role === "TEACHER").length,
      courses: c.length,
      pending: a.filter((x) => x.decision === "PENDING").length,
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
        <Pressable key={tab} onPress={() => navigation.navigate("Tabs", { screen: tab })}>
          <Card>
            <Heading icon={icon}>{title}</Heading>
            <Body>{description}</Body>
            <Text style={ui.link}>Open ›</Text>
          </Card>
        </Pressable>
      ))}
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
