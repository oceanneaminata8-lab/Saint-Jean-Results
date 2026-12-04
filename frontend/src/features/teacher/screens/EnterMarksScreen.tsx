// UC7 Enter CA / Normal Session marks: partial drafts, resume later, submit a
// complete list (FR7, FR10). Submitted marks open the correction screen.
import React, { useEffect, useLayoutEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Field, Heading, Info, Pair, Tag, colors, ui } from "../../../ui/ui";
import { academic, marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { teacherCanEdit, validScore } from "../../../domain/marks";
import type { ScreenProps } from "../../../app/navigation/types";

export function EnterMarksScreen({ navigation, route }: ScreenProps<"EnterMarks">) {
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
    setDrafts(Object.fromEntries(rows.map((r) => [r.student.id, r.mark?.score == null ? "" : String(r.mark.score)])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionKey]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();

  const changes = () =>
    rows.flatMap((r) => {
      const value = (drafts[r.student.id] ?? "").trim();
      if (!teacherCanEdit(r) || !value) return [];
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
  const entered = rows.filter((r) => r.mark?.score != null).length;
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
          <Body small>Assessment</Body>
          <Chips
            items={course.data.assessments.map((a) => a.id)}
            labels={Object.fromEntries(course.data.assessments.map((a) => [a.id, `${a.label} · ${a.weight}%`]))}
            value={assessmentId}
            onChange={setAssessmentId}
          />
        </>
      )}
      <Pair label={`${entered} of ${rows.length} entered`} value={`Max: ${max}`} />
      <Field label="Search student" value={query} onChange={setQuery} placeholder="Search name or matricule" />
      <Card>
        <Heading icon="clipboard-outline">Student marks</Heading>
        {filtered.map((r) => (
          <View key={r.student.id} style={styles.row}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={ui.heading}>{r.student.name}</Text>
              <Body small>{r.student.matricule}</Body>
              {r.mark ? <Tag value={r.mark.status} /> : <Body small>Not entered</Body>}
              {!!r.mark?.returnReason && r.mark.status === "DRAFT" && <Body small>Returned: {r.mark.returnReason}</Body>}
            </View>
            {teacherCanEdit(r) ? (
              <TextInput
                accessibilityLabel={`Mark for ${r.student.name}`}
                keyboardType="decimal-pad"
                value={drafts[r.student.id] ?? ""}
                onChangeText={(v) => setDrafts({ ...drafts, [r.student.id]: v })}
                style={styles.input}
              />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Correct mark of ${r.student.name}`}
                onPress={() => navigation.navigate("CorrectMark", { courseId, assessmentId, markId: r.mark!.id })}
                style={({ pressed }) => pressed && ui.pressFeedback}
              >
                <Text style={ui.value}>
                  {r.mark?.score} / {max} ✎
                </Text>
              </Pressable>
            )}
          </View>
        ))}
        {!rows.length && <Body>No students are actively enrolled in this course.</Body>}
      </Card>
      <Info yellow title="Save before submitting" text="Drafts are private. Every enrolled student needs a mark before the list can be submitted for review." />
      <Button
        label="Save draft"
        icon="save-outline"
        disabled={busy || !rows.length}
        onPress={() =>
          run(async () => {
            if (!(await save())) throw Error("There are no changed draft marks to save.");
          }, "Draft marks saved.", sheet.reload)
        }
      />
      <Button
        secondary
        label="Save and submit for review"
        icon="paper-plane-outline"
        disabled={busy || !rows.length}
        onPress={() =>
          run(async () => {
            if (rows.some((r) => r.mark?.score == null && !(drafts[r.student.id] ?? "").trim()))
              throw Error("Enter a mark for every enrolled student before submitting.");
            await save();
            await marksApi.submit(courseId, assessmentId);
          }, "Assessment list submitted for review.", sheet.reload)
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
