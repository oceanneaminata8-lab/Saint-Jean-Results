// FR11 Final marks (after validation and publication) and the PDF statement.
import React from "react";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Button, Card, Heading, Hero, Info, Pair, Tag } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { student } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { useStudentSemester } from "../useStudentSemester";

export function FinalResultsScreen() {
  const { semester, periodLabel } = useAcademic();
  const { finals, marks, loading, error, reload } = useStudentSemester();
  const final = finals[0];
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  return (
    <Screen loading={loading && !final} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <PeriodPicker />
      {final ? (
        <>
          <Hero
            label="Published semester average"
            detail={periodLabel}
            value={`${final.finalAverage.toFixed(2)} / 20`}
            extra={`Credits earned: ${final.creditsEarned} / ${final.creditsTotal}`}
          />
          {(final.teachingUnits ?? []).map((unit) => (
            <Card key={unit.id}>
              <Heading icon="layers-outline">{`${unit.code} · ${unit.title}`}</Heading>
              <Tag value={unit.validated ? "PUBLISHED" : "DENIED"} label={unit.validated ? `VALIDATED · ${unit.credits} CREDITS` : "NOT VALIDATED"} />
              <Pair label="TU average" value={`${unit.average.toFixed(2)} / 20`} />
              {unit.courses.map((c) => (
                <Pair key={c.courseId} label={`${c.code} ${c.title} · coef. ${c.coefficient}`} value={`${c.score.toFixed(2)}`} />
              ))}
            </Card>
          ))}
          <Info
            title="How final marks are calculated"
            text="Each course mark combines its approved assessment components (CA or Medians) with Normal Session marks. A teaching unit's average weights its courses by coefficient; the semester average weights teaching units by credits. A teaching unit is validated at 10/20."
          />
        </>
      ) : (
        <Info
          title="Final results are not published"
          text="Your official semester average appears here after calculation, validation and publication."
        />
      )}
      <Button
        label="Download my result statement"
        icon="download-outline"
        disabled={busy || !marks.length || !semester}
        onPress={() => run(() => student.downloadStatement(semester!.id, `S${semester!.number}`), "Result statement ready.")}
      />
    </Screen>
  );
}
