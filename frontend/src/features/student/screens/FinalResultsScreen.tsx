// FR11 Final marks (after validation and publication) and the PDF statement.
import React from "react";
import { Screen } from "../../../ui/Screen";
import { Button, Card, Heading, Hero, Info, Pair, Tag } from "../../../ui/ui";
import { student } from "../../../core/api/endpoints";
import { useAction } from "../../../core/hooks/useApi";
import { useStudentSemester } from "../useStudentSemester";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";

export function FinalResultsScreen() {
  const [period, setPeriod] = useStudentPeriod();
  const { finals, marks, loading, error, reload } = useStudentSemester(period?.semesterId ?? null);
  const final = period ? finals.find((item) => item.semesterId === period.semesterId) : undefined;
  const semesterMarks = period ? marks.filter((mark) => mark.semesterId === period.semesterId) : [];
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  return (
    <Screen loading={loading && !!period} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label="Published semester average"
        detail={period?.label ?? "Select your level, then a semester"}
        value={final ? `${final.finalAverage.toFixed(2)} / 20` : "Choose your level"}
        extra={final ? `Credits earned: ${final.creditsEarned} / ${final.creditsTotal}` : undefined}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {final ? (
        <>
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
      ) : period && !loading ? (
        <Info
          title="Final results are not published"
          text="Your official semester average appears here after calculation, validation and publication."
        />
      ) : null}
      <Button
        label="Download my result statement"
        icon="download-outline"
        disabled={busy || !semesterMarks.length}
        onPress={() => run(() => student.downloadStatement(period!.semesterId, `S${period!.semesterNumber}`), "Result statement ready.")}
      />
    </Screen>
  );
}
