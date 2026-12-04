// Attestations of rank: issued per class once a semester is complete (Results
// Officer or Administrator), then signed by the administrative body (Administrator).
import React, { useState } from "react";
import { View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Field, Heading, Hero, Info, Link, Pair, Tag } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { attestations } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import type { Attestation } from "../../../domain/types";
import { BatchPicker } from "../BatchPicker";

const STATUS_LABEL: Record<Attestation["status"], string> = {
  PENDING_SIGNATURE: "AWAITING SIGNATURE",
  SIGNED: "SIGNED",
  SUPERSEDED: "SUPERSEDED",
};
const STATUS_TONE: Record<Attestation["status"], string> = { PENDING_SIGNATURE: "PENDING", SIGNED: "PUBLISHED", SUPERSEDED: "DISABLED" };

export function AttestationsScreen() {
  const me = useMe();
  const canSign = me.user.role === "ADMIN";
  const { semester, periodLabel, data: academicData } = useAcademic();
  const [batchId, setBatchId] = useState("");
  const { data, loading, error, reload } = useQuery(
    async () => (semester && batchId ? attestations.list(semester.id, batchId) : []),
    [semester?.id, batchId],
  );
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const [title, setTitle] = useState("");
  const rows = [...(data ?? [])].sort((a, b) => a.snapshot.position - b.snapshot.position || a.snapshot.name.localeCompare(b.snapshot.name));
  const pending = rows.filter((a) => a.status === "PENDING_SIGNATURE" && a.upToDate);
  const signed = rows.filter((a) => a.status === "SIGNED" && a.upToDate);
  const outdated = rows.filter((a) => !a.upToDate);
  const batch = academicData?.batches.find((b) => b.id === batchId);

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <PeriodPicker />
      <BatchPicker value={batchId} onChange={setBatchId} />
      <Hero
        label="Attestations of rank"
        detail={`${batch?.label ?? "Class"} · ${periodLabel}`}
        value={`${signed.length} / ${rows.length} signed`}
        extra={`${pending.length} awaiting signature${outdated.length ? ` · ${outdated.length} to reissue` : ""}`}
      />
      <Button
        label={rows.length ? "Reissue for this class (after corrections)" : "Issue attestations for this class"}
        icon="ribbon-outline"
        secondary={!!rows.length && !outdated.length}
        disabled={busy || !semester || !batchId}
        onPress={() =>
          run(async () => {
            const r = await attestations.issue(semester!.id, batchId);
            setNotice(`${r.issued} attestation(s) issued, ${r.unchanged} unchanged.${canSign ? "" : " The Administrator can now sign them."}`);
          }, "", reload)
        }
      />
      {canSign && pending.length > 0 && (
        <Card tone="soft">
          <Heading icon="create-outline">Sign as the administrative body</Heading>
          <Field label="Signatory title" value={title} onChange={setTitle} placeholder="Director of Academic Affairs" />
          <Button
            label={`Sign ${pending.length} attestation(s)`}
            icon="shield-checkmark-outline"
            disabled={busy || !title.trim()}
            onPress={() =>
              run(
                () => attestations.sign(pending.map((a) => a.id), title.trim()),
                "Attestations signed. Each student can now download theirs.",
                reload,
              )
            }
          />
        </Card>
      )}
      {rows.map((a) => (
        <Card key={a.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <Heading icon="person-outline">{a.snapshot.name}</Heading>
            <Tag value={a.upToDate ? STATUS_TONE[a.status] : "DISABLED"} label={a.upToDate ? STATUS_LABEL[a.status] : "OUT OF DATE"} />
          </View>
          <Body small>{`${a.snapshot.matricule} · ${a.reference}`}</Body>
          <Pair label="Rank" value={`${a.snapshot.position} / ${a.snapshot.total}`} />
          <Pair label="Semester average" value={`${a.snapshot.finalAverage.toFixed(2)} / 20`} />
          <Pair label="Credits earned" value={`${a.snapshot.creditsEarned} / ${a.snapshot.creditsTotal}`} />
          {a.signedByName && <Pair label="Signed by" value={`${a.signedByName}, ${a.signatoryTitle}`} />}
          <Link onPress={() => run(() => attestations.downloadPdf(a), "")}>Download PDF ›</Link>
        </Card>
      ))}
      {!rows.length && !loading && (
        <Body>No attestation for this class and semester yet. They can be issued once every student's final result is published.</Body>
      )}
      <Info
        title="Authentic and verifiable"
        text="Each attestation carries a reference and a digital seal. A later correction of the semester marks it out of date until it is reissued and signed again."
      />
    </Screen>
  );
}
