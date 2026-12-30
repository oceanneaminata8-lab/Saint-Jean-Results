// Result breakdown of one course: every assessment, published or pending.
import React, { useLayoutEffect } from "react";
import { useLang, tr } from "../../../core/i18n/i18n";
import { Screen } from "../../../ui/Screen";
import { StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, Heading, Info, colors } from "../../../ui/ui";
import { markLabel } from "../../../domain/marks";
import { GlassIcon } from "../../../ui/GlassIcon";
import { CourseBanner } from "../../../ui/CourseBanner";
import { useStudentHistory } from "../useStudentSemester";
import type { ScreenProps } from "../../../app/navigation/types";

export function CourseResultsScreen({ navigation, route }: ScreenProps<"CourseResults">) {
  useLang();
  const { courses, markFor, loading, error, reload } = useStudentHistory();
  const course = courses.find((c) => c.id === route.params.courseId);
  useLayoutEffect(() => {
    if (course) navigation.setOptions({ title: course.title });
  }, [navigation, course]);
  const slots = course ? [...course.assessments, ...(course.resit ? [{ id: course.resit.id, label: tr("Resit session", "Session de rattrapage") }] : [])] : [];
  const marks = slots.map((a) => ({ a, mark: markFor(course!.id, a.id) }));
  const firstPublished = marks.find((m) => m.mark);
  return (
    <Screen loading={loading && !course} error={error} onRefresh={reload}>
      {course ? (
        <>
          <CourseBanner
            course={course}
            value={firstPublished?.mark ? markLabel(firstPublished.mark, course.maxScore) : tr("Not published", "Non publiée")}
            extra={firstPublished?.a.label}
          />
          <Card>
            <Heading icon="clipboard-outline">{tr("Assessment breakdown", "Détail des évaluations")}</Heading>
            <View style={{ gap: 10 }}>
              {marks.map(({ a, mark }) => (
                <View key={a.id} style={st.row}>
                  <GlassIcon name={iconFor(a.label)} size={40} tone={mark ? "blue" : "slate"} solid={!!mark} />
                  <Text style={st.label} numberOfLines={2}>{a.label}</Text>
                  <View style={[st.pill, mark ? st.pillOn : st.pillOff]}>
                    <Text style={[st.pillText, { color: mark ? "#FFFFFF" : "#5A6B8C" }]}>
                      {mark ? markLabel(mark, course.maxScore) : tr("Not published", "Non publiée")}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Card>
          <Info yellow title={tr("Results arrive progressively", "Les résultats arrivent progressivement")} text={tr("An assessment remains hidden until it has been approved and published.", "Une évaluation reste masquée tant qu'elle n'a pas été approuvée et publiée.")} />
          <Button
            secondary
            label={tr("Report a suspected mark error", "Signaler une erreur de note présumée")}
            icon="chatbubble-ellipses-outline"
            disabled={!marks.some((m) => m.mark)}
            onPress={() => navigation.navigate("ReportIssue", { markId: marks.find((m) => m.mark)?.mark?.id })}
          />
        </>
      ) : (
        <Info title={tr("Course not found", "Cours introuvable")} text={tr("This course is not part of your enrolment for the selected period.", "Ce cours ne fait pas partie de votre inscription pour la période sélectionnée.")} />
      )}
    </Screen>
  );
}

// A small icon that matches the kind of assessment.
const iconFor = (label: string) =>
  /exam|session|final|normal|resit|rattrapage/i.test(label) ? "ribbon-outline" : /tp|practical|lab/i.test(label) ? "flask-outline" : /cc|continuous|test|quiz|median/i.test(label) ? "document-text-outline" : "clipboard-outline";

const st = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 10, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.75)", borderWidth: 1, borderColor: "rgba(160,185,235,0.4)" },
  label: { flex: 1, fontSize: 15, fontWeight: "700", color: colors.ink },
  pill: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14 },
  pillOn: { backgroundColor: colors.blue },
  pillOff: { backgroundColor: "rgba(120,140,180,0.16)" },
  pillText: { fontSize: 12, fontWeight: "800" },
});
