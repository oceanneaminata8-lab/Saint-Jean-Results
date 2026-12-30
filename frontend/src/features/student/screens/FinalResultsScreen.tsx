// FR11 Final marks (after validation and publication) and the PDF statement.
import React from "react";
import { useLang, tr } from "../../../core/i18n/i18n";
import { Screen } from "../../../ui/Screen";
import { Button, Card, Heading, Hero, Info, Pair, Section, Tag } from "../../../ui/ui";
import { TranscriptSheet } from "../../../ui/TranscriptSheet";
import { student } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { useStudentSemester } from "../useStudentSemester";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import { DocLangPicker, useDocLang } from "../../../ui/DocLangPicker";

export function FinalResultsScreen() {
  useLang();
  const [period, setPeriod] = useStudentPeriod();
  const { finals, marks, penalties, loading, error, reload } = useStudentSemester(period?.semesterId ?? null);
  const final = period ? finals.find((item) => item.semesterId === period.semesterId) : undefined;
  const semesterMarks = period ? marks.filter((mark) => mark.semesterId === period.semesterId) : [];
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const [docLang, setDocLang] = useDocLang();
  const { data: status } = useQuery(student.status);
  return (
    <Screen loading={loading && !!period} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label={tr("Published semester average", "Moyenne semestrielle publiée")}
        detail={period?.label ?? tr("Select your level, then a semester", "Sélectionnez votre niveau, puis un semestre")}
        value={final ? `${final.finalAverage.toFixed(2)} / 20` : tr("Choose your level", "Choisissez votre niveau")}
        extra={final ? tr(`Credits earned: ${final.creditsEarned} / ${final.creditsTotal}`, `Crédits obtenus : ${final.creditsEarned} / ${final.creditsTotal}`) : undefined}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {final ? (
        <>
          {(final.teachingUnits ?? []).map((unit) => (
            <Card key={unit.id}>
              <Heading icon="layers-outline">{`${unit.code} · ${unit.title}`}</Heading>
              <Tag value={unit.validated ? "PUBLISHED" : "DENIED"} label={unit.validated ? tr(`VALIDATED · ${unit.credits} CREDITS`, `CAPITALISÉE · ${unit.credits} CRÉDITS`) : tr("NOT VALIDATED", "NON CAPITALISÉE")} />
              <Pair label={tr("TU average", "Moyenne de l'UE")} value={`${unit.average.toFixed(2)} / 20`} />
              {unit.courses.map((c) => (
                <Pair key={c.courseId} label={tr(`${c.code} ${c.title} · coef. ${c.coefficient}`, `${c.code} ${c.title} · coef. ${c.coefficient}`)} value={`${c.score.toFixed(2)}`} />
              ))}
            </Card>
          ))}
          <Info
            title={tr("How final marks are calculated", "Calcul des notes finales")}
            text={tr("Each course mark combines its approved assessment components (CA or Medians) with Normal Session marks. A teaching unit's average weights its courses by coefficient; the semester average weights teaching units by credits. A teaching unit is validated at 10/20.", "La note de chaque cours combine ses composantes d'évaluation approuvées (contrôle continu ou partiels) et les notes de la session normale. La moyenne d'une unité d'enseignement pondère ses cours par leur coefficient ; la moyenne semestrielle pondère les unités d'enseignement par leurs crédits. Une unité d'enseignement est capitalisée à partir de 10/20.")}
          />
        </>
      ) : period && !loading ? (
        <Info
          title={tr("Final results are not published", "Les résultats finaux ne sont pas publiés")}
          text={tr("Your official semester average appears here after calculation, validation and publication.", "Votre moyenne semestrielle officielle s'affichera ici après calcul, validation et publication.")}
        />
      ) : null}
      {!!semesterMarks.length && <DocLangPicker value={docLang} onChange={setDocLang} />}
      <Button
        label={tr("Download my result statement", "Télécharger mon relevé de notes")}
        icon="download-outline"
        disabled={busy || !semesterMarks.length}
        onPress={() => run(() => student.downloadStatement(period!.semesterId, `S${period!.semesterNumber}`, docLang), tr("Result statement ready.", "Relevé de notes prêt."))}
      />
      {final && status && period && (
        <>
          <Section>{tr("Academic transcript", "Relevé de notes")}</Section>
          <TranscriptSheet final={final} status={status} penalty={penalties.find((p) => p.semesterId === period.semesterId)?.points} year={period.yearLabel} level={period.level} semester={period.curriculumSemester} />
        </>
      )}
    </Screen>
  );
}
