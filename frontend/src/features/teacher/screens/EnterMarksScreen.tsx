// UC7 Enter CA / Normal Session marks: partial drafts, resume later, submit a
// complete list (FR7, FR10). Submitted marks open the correction screen.
import React, { useEffect, useLayoutEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Field, Heading, Info, Link, Pair, Tag, colors, ui } from "../../../ui/ui";
import { academic, marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { markLabel, teacherCanEdit, validScore } from "../../../domain/marks";
import { tr, useLang } from "../../../core/i18n/i18n";
import type { ScreenProps } from "../../../app/navigation/types";

// Typed in place of a score for a student who did not sit the resit.
const ABSENT = "ABS";

export function EnterMarksScreen({ navigation, route }: ScreenProps<"EnterMarks">) {
  useLang();
  const { courseId } = route.params;
  const course = useQuery(async () => (await academic.courses()).find((c) => c.id === courseId) ?? null, [courseId]);
  const [assessmentId, setAssessmentId] = useState(route.params.assessmentId ?? "");
  useEffect(() => {
    if (!assessmentId && course.data?.assessments.length)
      setAssessmentId(course.data.assessments.find((a) => a.weight > 0 && a.type === "CA")?.id ?? course.data.assessments[0].id);
  }, [course.data, assessmentId]);
  useLayoutEffect(() => {
    if (course.data) navigation.setOptions({ title: course.data.title });
  }, [navigation, course.data]);

  const sheet = useQuery(async () => (assessmentId ? marksApi.sheet(courseId, assessmentId) : null), [courseId, assessmentId]);
  const rows = sheet.data?.rows ?? [];
  const max = sheet.data?.course.maxScore ?? 20;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const versionKey = rows.map((r) => `${r.mark?.id}:${r.mark?.version}`).join("|");
  useEffect(() => {
    setDrafts(Object.fromEntries(rows.map((r) => [r.student.id, r.mark?.absent ? ABSENT : r.mark?.score == null ? "" : String(r.mark.score)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionKey]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();

  const isResit = !!assessmentId && assessmentId === course.data?.resit?.id;
  const changes = () =>
    rows.flatMap((r): { studentId: string; score: number | null; absent?: boolean; version: number }[] => {
      const value = (drafts[r.student.id] ?? "").trim();
      if (!teacherCanEdit(r)) return [];
      if (!value && r.mark?.absent) throw Error(`${r.student.name}: ${tr("enter a mark or choose Absent.", "saisissez une note ou choisissez Absent(e).")}`);
      if (!value) return [];
      if (isResit && value.toUpperCase() === ABSENT)
        return r.mark?.absent ? [] : [{ studentId: r.student.id, score: null, absent: true, version: r.mark?.version ?? 0 }];
      const score = (() => {
        try {
          return validScore(value, max);
        } catch (e) {
          throw Error(`${r.student.name}: ${(e as Error).message}`);
        }
      })();
      if (r.mark && r.mark.score === score) return [];
      return [{ studentId: r.student.id, score, version: r.mark?.version ?? 0 }];
    });
  const save = async () => {
    const list = changes();
    if (list.length) await marksApi.saveDrafts(courseId, assessmentId, list);
    return list.length;
  };
  const entered = rows.filter((r) => r.mark?.score != null || r.mark?.absent).length;
  const filtered = rows.filter((r) => `${r.student.name} ${r.student.matricule}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <Screen
      loading={(course.loading && !course.data) || (sheet.loading && !sheet.data)}
      error={course.error || sheet.error}
      onRefresh={sheet.reload}
      notice={notice}
      noticeTone={noticeTone}
      onDismissNotice={() => setNotice("")}
    >
      {course.data && (
        <>
          <Body small>{tr("Assessment", "Évaluation")}</Body>
          <Chips
            items={[...course.data.assessments.map((a) => a.id), ...(course.data.resit ? [course.data.resit.id] : [])]}
            labels={{
              ...Object.fromEntries(course.data.assessments.map((a) => [a.id, `${a.label} · ${a.weight}%`])),
              ...(course.data.resit ? { [course.data.resit.id]: tr("Resit session", "Session de rattrapage") } : {}),
            }}
            value={assessmentId}
            onChange={setAssessmentId}
          />
        </>
      )}
      {isResit && (
        <Info title={tr("Resit session", "Session de rattrapage")} text={tr("Only the students admitted to the resit are listed. The resit mark always replaces the Normal Session mark, even when it is lower. Mark a student who did not come as absent: their Normal Session mark is kept.", "Seuls les étudiants admis au rattrapage sont listés. La note de rattrapage remplace toujours celle de la session normale, même si elle est inférieure. Indiquez absent pour un étudiant qui ne s'est pas présenté : sa note de session normale est conservée.")} />
      )}
      <Pair label={tr(`${entered} of ${rows.length} entered`, `${entered} sur ${rows.length} saisie(s)`)} value={`Max : ${max}`} />
      <Field label={tr("Search student", "Rechercher un étudiant")} value={query} onChange={setQuery} placeholder={tr("Search name or matricule", "Rechercher par nom ou matricule")} />
      <Card>
        <Heading icon="clipboard-outline">{tr("Student marks", "Notes des étudiants")}</Heading>
        {filtered.map((r) => (
          <View key={r.student.id} style={styles.row}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={ui.heading}>{r.student.name}</Text>
              <Body small>{r.student.matricule}</Body>
              {r.mark ? <Tag value={r.mark.status} /> : <Body small>{tr("Not entered", "Non saisie")}</Body>}
              {!!r.mark?.returnReason && r.mark.status === "DRAFT" && <Body small>{tr("Returned:", "Renvoyée :")} {r.mark.returnReason}</Body>}
            </View>
            {teacherCanEdit(r) ? (
              <View style={{ alignItems: "center", gap: 4 }}>
              <TextInput
                accessibilityLabel={tr(`Mark for ${r.student.name}`, `Note de ${r.student.name}`)}
                keyboardType="decimal-pad"
                value={drafts[r.student.id] ?? ""}
                onChangeText={(v) => setDrafts({ ...drafts, [r.student.id]: v })}
                style={styles.input}
              />
              {isResit && (
                <Link onPress={() => setDrafts({ ...drafts, [r.student.id]: drafts[r.student.id] === ABSENT ? "" : ABSENT })}>
                  {drafts[r.student.id] === ABSENT ? tr("Present", "Présent(e)") : tr("Absent", "Absent(e)")}
                </Link>
              )}
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr(`Correct mark of ${r.student.name}`, `Corriger la note de ${r.student.name}`)}
                onPress={() => navigation.navigate("CorrectMark", { courseId, assessmentId, markId: r.mark!.id })}
                style={({ pressed }) => pressed && ui.pressFeedback}
              >
                <Text style={ui.value}>
                  {markLabel(r.mark!, max)} ✎
                </Text>
              </Pressable>
            )}
          </View>
        ))}
        {!rows.length && <Body>{tr("No students are actively enrolled in this course.", "Aucun étudiant n'est actuellement inscrit à ce cours.")}</Body>}
      </Card>
      <Info yellow title={tr("Save before submitting", "Enregistrer avant de soumettre")} text={tr("Drafts are private. Every enrolled student needs a mark before the list can be submitted for review.", "Les brouillons sont privés. Chaque étudiant inscrit doit avoir une note avant que la liste puisse être soumise pour examen.")} />
      <Button
        label={tr("Save draft", "Enregistrer le brouillon")}
        icon="save-outline"
        disabled={busy || !rows.length}
        onPress={() =>
          run(async () => {
            if (!(await save())) throw Error(tr("There are no changed draft marks to save.", "Aucune note de brouillon modifiée à enregistrer."));
          }, tr("Draft marks saved.", "Notes de brouillon enregistrées."), sheet.reload)
        }
      />
      <Button
        secondary
        label={tr("Save and submit for review", "Enregistrer et soumettre pour examen")}
        icon="paper-plane-outline"
        disabled={busy || !rows.length}
        onPress={() =>
          run(async () => {
            if (rows.some((r) => r.mark?.score == null && !(drafts[r.student.id] ?? "").trim()))
              throw Error(tr("Enter a mark for every enrolled student before submitting.", "Saisissez une note pour chaque étudiant inscrit avant de soumettre."));
            await save();
            await marksApi.submit(courseId, assessmentId);
          }, tr("Assessment list submitted for review.", "Liste d'évaluation soumise pour examen."), sheet.reload)
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderColor: "#EDF2FA" },
  input: {
    width: 76,
    borderWidth: 1,
    borderColor: "#DDE7F5",
    borderRadius: 8,
    padding: 10,
    fontSize: 16,
    color: colors.ink,
    textAlign: "center",
    backgroundColor: "white",
  },
});
