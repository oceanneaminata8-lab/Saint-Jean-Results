// FR12 Enrolment / academic status and FR13 final batch position.
import React from "react";
import { Text, StyleSheet } from "react-native";
import { useLang, tr } from "../../../core/i18n/i18n";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Heading, Hero, Info, Link, Pair, colors } from "../../../ui/ui";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import { student } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { attestations } from "../../../core/api/endpoints";
import { DocLangPicker, useDocLang } from "../../../ui/DocLangPicker";

export function AcademicStatusScreen() {
  useLang();
  const [period, setPeriod] = useStudentPeriod();
  const { data, loading, error, reload } = useQuery(
    async () => {
      const [status, positions, signed] = await Promise.all([
        student.status(),
        period ? student.position(period.semesterId) : Promise.resolve([]),
        student.attestations(),
      ]);
      return { status, positions, signed, semesterId: period?.semesterId ?? null };
    },
    [period?.semesterId],
  );
  const { notice, noticeTone, setNotice, run } = useAction();
  const [docLang, setDocLang] = useDocLang();
  const status = data?.status;
  const level = status?.level ? tr(`Level ${status.level}`, `Niveau ${status.level}`) : status?.programmeCompleted ? tr("Programme completed", "Programme terminé") : tr("Not in the programme this year", "Hors programme cette année");
  const rank = data?.semesterId === period?.semesterId ? data?.positions[0] : undefined;
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label={tr("Enrolment status", "Statut d'inscription")}
        detail={status ? `${status.program} · ${level}${period ? ` · ${period.label}` : ""}` : tr("Student enrolment and academic record", "Inscription et dossier académique de l'étudiant")}
        value={status?.enrolmentStatus === "ACTIVE" ? tr("Active student", "Étudiant actif") : status?.enrolmentStatus ?? tr("Status not published", "Statut non publié")}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {!status?.enrolmentStatus && <Info title={tr("Status not published", "Statut non publié")} text={tr("Contact the academic office for your enrolment status.", "Contactez le service de la scolarité pour connaître votre statut d'inscription.")} />}
      <Card>
        <Heading icon="ribbon-outline">{tr("Your batch position", "Votre rang dans la promotion")}</Heading>
        <Text style={styles.rank}>{rank ? `${rank.position} / ${rank.total}` : tr("Awaiting publication", "En attente de publication")}</Text>
        <Body small>
          {status?.batch} · {period?.label ?? tr("Select a level and semester", "Sélectionnez un niveau et un semestre")}
        </Body>
        <Body small>
          {rank
            ? tr(`Final average ${rank.finalAverage.toFixed(2)} / 20 · Tied averages share a position`, `Moyenne finale ${rank.finalAverage.toFixed(2)} / 20 · Les moyennes égales partagent le même rang`)
            : tr("Your position stays hidden until official publication.", "Votre rang reste masqué jusqu'à la publication officielle.")}
        </Body>
      </Card>
      <Info title={tr("Your position is private", "Votre rang est confidentiel")} text={tr("You can see only your own position, never the results or names of other students in your batch.", "Vous ne voyez que votre propre rang, jamais les résultats ni les noms des autres étudiants de votre promotion.")} />
      <Card>
        <Heading icon="document-text-outline">{tr("Attestations of rank", "Attestations de rang")}</Heading>
        {!!data?.signed.length && <DocLangPicker value={docLang} onChange={setDocLang} />}
        {(data?.signed ?? []).map((a) => (
          <React.Fragment key={a.id}>
            <Pair label={`${a.snapshot.semesterName} · ${a.snapshot.yearLabel}`} value={`${a.snapshot.position} / ${a.snapshot.total}`} />
            <Body small>{tr(`Ref. ${a.reference} · signed by ${a.signedByName}, ${a.signatoryTitle}`, `Réf. ${a.reference} · signée par ${a.signedByName}, ${a.signatoryTitle}`)}</Body>
            <Link onPress={() => run(() => attestations.downloadPdf(a, docLang), "")}>{tr("Download the signed attestation (PDF) ›", "Télécharger l'attestation signée (PDF) ›")}</Link>
          </React.Fragment>
        ))}
        {!data?.signed.length && <Body small>{tr("Your attestation of rank becomes available here once a complete semester is signed by the administration.", "Votre attestation de rang sera disponible ici dès qu'un semestre complet aura été signé par l'administration.")}</Body>}
      </Card>
      <Card>
        <Heading icon="clipboard-outline">{tr("Academic record", "Dossier académique")}</Heading>
        <Pair label="Matricule" value={status?.matricule ?? tr("Not available", "Non disponible")} />
        <Pair label={tr("Programme", "Filière")} value={status?.programCode ? `${status.programCode} · ${status.program}` : tr("Not assigned", "Non attribuée")} />
        <Pair label={tr("Admission batch", "Promotion")} value={status?.batch ?? tr("Not assigned", "Non attribuée")} />
        <Pair label={tr("Admitted in", "Admis en")} value={status?.intake ?? tr("Not recorded", "Non renseigné")} />
        <Pair
          label={tr("This year", "Cette année")}
          value={status?.level ? `L${status.level}${status.currentCurriculumSemester ? tr(` · current semester S${status.currentCurriculumSemester}`, ` · semestre en cours S${status.currentCurriculumSemester}`) : ""}` : level}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ rank: { fontSize: 30, fontWeight: "700", color: colors.blue, lineHeight: 40 } });
