// FR12 Enrolment / academic status and FR13 final batch position.
import React from "react";
import { Text, StyleSheet } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Heading, Hero, Info, Link, Pair, colors } from "../../../ui/ui";
import { StudentPeriodPicker, useStudentPeriod } from "../StudentPeriodPicker";
import { student } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { attestations } from "../../../core/api/endpoints";

export function AcademicStatusScreen() {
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
  const status = data?.status;
  const level = status?.level ? `Level ${status.level}` : status?.programmeCompleted ? "Programme completed" : "Not in the programme this year";
  const rank = data?.semesterId === period?.semesterId ? data?.positions[0] : undefined;
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label="Enrolment status"
        detail={status ? `${status.program} · ${level}${period ? ` · ${period.label}` : ""}` : "Student enrolment and academic record"}
        value={status?.enrolmentStatus === "ACTIVE" ? "Active student" : status?.enrolmentStatus ?? "Status not published"}
      />
      <StudentPeriodPicker value={period} onChange={setPeriod} />
      {!status?.enrolmentStatus && <Info title="Status not published" text="Contact the academic office for your enrolment status." />}
      <Card>
        <Heading icon="ribbon-outline">Your batch position</Heading>
        <Text style={styles.rank}>{rank ? `${rank.position} / ${rank.total}` : "Awaiting publication"}</Text>
        <Body small>
          {status?.batch} · {period?.label ?? "Select a level and semester"}
        </Body>
        <Body small>
          {rank
            ? `Final average ${rank.finalAverage.toFixed(2)} / 20 · Tied averages share a position`
            : "Your position stays hidden until official publication."}
        </Body>
      </Card>
      <Info title="Your position is private" text="You can see only your own position, never the results or names of other students in your batch." />
      <Card>
        <Heading icon="document-text-outline">Attestations of rank</Heading>
        {(data?.signed ?? []).map((a) => (
          <React.Fragment key={a.id}>
            <Pair label={`${a.snapshot.semesterName} · ${a.snapshot.yearLabel}`} value={`${a.snapshot.position} / ${a.snapshot.total}`} />
            <Body small>{`Ref. ${a.reference} · signed by ${a.signedByName}, ${a.signatoryTitle}`}</Body>
            <Link onPress={() => run(() => attestations.downloadPdf(a), "")}>Download the signed attestation (PDF) ›</Link>
          </React.Fragment>
        ))}
        {!data?.signed.length && <Body small>Your attestation of rank becomes available here once a complete semester is signed by the administration.</Body>}
      </Card>
      <Card>
        <Heading icon="clipboard-outline">Academic record</Heading>
        <Pair label="Matricule" value={status?.matricule ?? "Not available"} />
        <Pair label="Programme" value={status?.programCode ? `${status.programCode} · ${status.program}` : "Not assigned"} />
        <Pair label="Admission batch" value={status?.batch ?? "Not assigned"} />
        <Pair label="Admitted in" value={status?.intake ?? "Not recorded"} />
        <Pair
          label="This year"
          value={status?.level ? `L${status.level}${status.currentCurriculumSemester ? ` · current semester S${status.currentCurriculumSemester}` : ""}` : level}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({ rank: { fontSize: 30, fontWeight: "700", color: colors.blue, lineHeight: 40 } });
