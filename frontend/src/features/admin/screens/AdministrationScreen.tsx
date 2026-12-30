// Administrator overview.
import React from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Heading, Hero, IconName, Info, Section, colors } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, attestations, authorisations, enquiries, students, users } from "../../../core/api/endpoints";
import { useQuery } from "../../../core/hooks/useApi";
import { tr, useLang } from "../../../core/i18n/i18n";
import type { ScreenProps } from "../../../app/navigation/types";

export function AdministrationScreen({ navigation }: ScreenProps<"Tabs">) {
  useLang();
  const me = useMe();
  const { data, loading, error, reload } = useQuery(async () => {
    const [s, u, c, a, structure, reports, toSign] = await Promise.all([
      students.list(),
      users.list(),
      academic.courses(),
      authorisations.list(),
      academic.overview(),
      // Queue counts are extras: if one cannot load, the overview still opens and that row says so.
      enquiries.list().catch(() => null),
      attestations.awaitingSignature().catch(() => null),
    ]);
    const batchGroups = [...new Set(structure.batches.map((batch) => batch.yearId))]
      .map((yearId) => {
        const batches = structure.batches.filter((batch) => batch.yearId === yearId);
        return {
          yearId,
          label: structure.years.find((year) => year.id === yearId)?.label ?? tr("Admission year", "Année d'admission"),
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
      reports: reports ? reports.filter((x) => x.status === "OPEN").length : null,
      toSign: toSign ? toSign.count : null,
      year: structure.years.find((y) => y.current)?.label,
      semester: structure.semesters.find((x) => x.current)?.number,
      batchGroups,
    };
  });
  // What waits for the administrator, first: the tabs below already reach everything else.
  const queue: [string, number | null, IconName, () => void][] = [
    [tr("Student reports to answer", "Signalements à traiter"), data ? data.reports : 0, "folder-open-outline", () => navigation.navigate("StudentEnquiries")],
    [tr("Attestations to sign", "Attestations à signer"), data ? data.toSign : 0, "document-text-outline", () => navigation.navigate("Attestations")],
    [tr("Correction authorisations", "Autorisations de correction"), data?.pending ?? 0, "shield-checkmark-outline", () => navigation.navigate("CorrectionAuthorisations")],
  ];
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <Hero
        label={data?.year ? tr(`Academic year ${data.year}`, `Année académique ${data.year}`) : tr("No current academic year", "Aucune année académique en cours")}
        detail={data?.semester ? tr(`Semester ${data.semester} in progress`, `Semestre ${data.semester} en cours`) : tr("No semester open", "Aucun semestre ouvert")}
        value={tr(`${data?.students ?? 0} students`, `${data?.students ?? 0} étudiants`)}
        extra={tr(`${data?.teachers ?? 0} teachers · ${data?.courses ?? 0} courses`, `${data?.teachers ?? 0} enseignants · ${data?.courses ?? 0} cours`)}
      />
      <Section>{tr("Needs your action", "En attente de votre action")}</Section>
      <Card>
        {queue.map(([label, count, icon, open]) => (
          <Pressable
            key={label}
            onPress={open}
            accessibilityRole="button"
            accessibilityLabel={`${label}: ${count ?? tr("count unavailable", "nombre indisponible")}`}
            style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name={icon} size={22} color={colors.blue} />
            <Text style={st.label}>{label}</Text>
            <Text style={[st.count, !count && st.none]}>{count === null ? tr("Unavailable", "Indisponible") : count || tr("None", "Aucun")}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.control} />
          </Pressable>
        ))}
      </Card>
      <Section>{tr("Student batches", "Promotions d'étudiants")}</Section>
      {(data?.batchGroups ?? []).length ? (
        data!.batchGroups.map((group) => (
          <Card key={group.yearId}>
            <Heading icon="people-outline">{tr(`${group.label} admission batch`, `Promotion d'admission ${group.label}`)}</Heading>
            <Body>{tr(`${group.classes} programme classes · ${group.students} students`, `${group.classes} classes de programme · ${group.students} étudiants`)}</Body>
            <Button
              secondary
              label={tr("Open batch rosters", "Ouvrir les listes des promotions")}
              icon="arrow-forward"
              onPress={() => navigation.navigate("Tabs", { screen: "Accounts" })}
            />
          </Card>
        ))
      ) : (
        <Info title={tr("No student batches yet", "Aucune promotion d'étudiants pour le moment")} text={tr("Create a batch or import official student records from the Accounts tab. No sample student data is preloaded here.", "Créez une promotion ou importez les dossiers officiels des étudiants depuis l'onglet Comptes. Aucune donnée d'exemple n'est préchargée ici.")} />
      )}
      <Info title={tr("Clear separation of duties", "Séparation claire des fonctions")} text={tr("Account access and result publication are managed separately. Only results officers publish academic marks.", "L'accès aux comptes et la publication des résultats sont gérés séparément. Seuls les responsables des résultats publient les notes académiques.")} />
      {me.emailMode === "development" && (
        <Button secondary label={tr("Development email inbox", "Boîte d'e-mails de développement")} icon="mail-outline" onPress={() => navigation.navigate("DevMailbox")} />
      )}
      <Button secondary label={tr("My account", "Mon compte")} icon="person-outline" onPress={() => navigation.navigate("Profile")} />
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 },
  label: { flex: 1, fontSize: 15, fontWeight: "700", color: colors.ink },
  count: { fontSize: 17, fontWeight: "800", color: colors.blue },
  none: { fontSize: 13, fontWeight: "600", color: colors.textSecondary },
});
