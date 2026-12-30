// Academic year + semester selector (FR5, FR9): first the year (one scrollable row, newest
// first, so it stays one line however many years exist), then that year's semesters.
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { semesterName, useAcademic } from "../core/academic/AcademicContext";
import { yearStart } from "../domain/curriculum";
import { useLang, tr } from "../core/i18n/i18n";
import { Chips, colors } from "./ui";

const current = (label: string, isCurrent: boolean) => (isCurrent ? tr(`${label} · current`, `${label} · en cours`) : label);

export function PeriodPicker() {
  useLang();
  const { data, semester, setSemesterId } = useAcademic();
  if (!data?.years.length) return null;
  const years = [...data.years].filter((y) => data.semesters.some((s) => s.yearId === y.id)).sort((a, b) => yearStart(b.label) - yearStart(a.label));
  const yearId = semester?.yearId ?? years[0]?.id ?? "";
  const semestersOf = (id: string) => data.semesters.filter((s) => s.yearId === id).sort((a, b) => a.number - b.number);
  // A new year opens on its current semester, otherwise its first one.
  const pickYear = (id: string) => {
    const list = semestersOf(id);
    const next = list.find((s) => s.current) ?? list[0];
    if (next) setSemesterId(next.id);
  };
  return (
    <View style={styles.box}>
      <Text style={styles.label}>{tr("Academic year", "Année académique")}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Chips items={years.map((y) => y.id)} labels={Object.fromEntries(years.map((y) => [y.id, current(y.label, y.current)]))} value={yearId} onChange={pickYear} />
      </ScrollView>
      <Text style={styles.label}>{tr("Semester", "Semestre")}</Text>
      <Chips
        items={semestersOf(yearId).map((s) => s.id)}
        labels={Object.fromEntries(semestersOf(yearId).map((s) => [s.id, current(semesterName(s.number), s.current)]))}
        value={semester?.id ?? ""}
        onChange={setSemesterId}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  label: { fontSize: 13, fontWeight: "700", color: colors.textSecondary },
});
