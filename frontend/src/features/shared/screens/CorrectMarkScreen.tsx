// FR14 Correct a mark. Results Officer: directly. Teacher: only with an
// Administrator authorisation for this mark (FR17); otherwise request one.
import React, { useEffect, useState } from "react";
import { Screen } from "../../../ui/Screen";
import { Button, Field, Hero, Info, Pair } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { marks as marksApi } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { needsAuthorisation, scoreLabel, STAGE_LABEL, validScore } from "../../../domain/marks";
import type { ScreenProps } from "../../../app/navigation/types";

export function CorrectMarkScreen({ navigation, route }: ScreenProps<"CorrectMark">) {
  const { courseId, assessmentId, markId } = route.params;
  const me = useMe();
  const sheet = useQuery(() => marksApi.sheet(courseId, assessmentId), [courseId, assessmentId]);
  const row = sheet.data?.rows.find((r) => r.mark?.id === markId);
  const mark = row?.mark;
  const max = sheet.data?.course.maxScore ?? 20;
  const [score, setScore] = useState("");
  const [reason, setReason] = useState("");
  useEffect(() => {
    setScore(mark?.score == null ? "" : String(mark.score));
  }, [mark?.id, mark?.version]);
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const mustRequest = mark ? needsAuthorisation(mark, me.user.role, row!.authorised) : false;

  return (
    <Screen loading={sheet.loading && !sheet.data} error={sheet.error} onRefresh={sheet.reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {mark && row ? (
        <>
          <Hero
            label={row.student.name}
            detail={`${row.student.matricule} · ${sheet.data!.course.title}`}
            value={`${sheet.data!.assessment.label}`}
            extra={STAGE_LABEL[mark.status]}
          />
          <Pair label="Current saved score" value={scoreLabel(mark.score, max)} />
          {!mustRequest && <Field label={`Corrected score · out of ${max}`} value={score} onChange={setScore} numeric />}
          <Field label={mustRequest ? "Justification for the administrator" : "Reason for correction"} value={reason} onChange={setReason} multiline />
          <Info
            title="A traceable correction"
            text="The previous score, your reason, identity and date are preserved in the audit trail. Changed results require approval and publication again."
          />
          {mustRequest ? (
            <Button
              label="Request correction authorisation"
              icon="shield-checkmark-outline"
              disabled={busy || !reason.trim()}
              onPress={() =>
                run(() => marksApi.requestModification(mark.id, reason), "Correction request sent to the administrator.", () => setReason(""))
              }
            />
          ) : (
            <Button
              label="Save correction"
              icon="save-outline"
              disabled={busy || !reason.trim()}
              onPress={() =>
                run(async () => {
                  await marksApi.correct(mark.id, validScore(score, max), reason, mark.version);
                  navigation.goBack();
                }, "Correction saved.")
              }
            />
          )}
          <Button secondary label="Cancel" onPress={() => navigation.goBack()} />
        </>
      ) : (
        <Info title="Mark not found" text="The mark may have changed. Go back and open it again." />
      )}
    </Screen>
  );
}
