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
import { tr, useLang } from "../../../core/i18n/i18n";
import { DocLangPicker, useDocLang } from "../../../ui/DocLangPicker";

const statusLabel = (s: Attestation["status"]) =>
  ({ PENDING_SIGNATURE: tr("AWAITING SIGNATURE", "EN ATTENTE DE SIGNATURE"), SIGNED: tr("SIGNED", "SIGNÉE"), SUPERSEDED: tr("SUPERSEDED", "REMPLACÉE") })[s];
const STATUS_TONE: Record<Attestation["status"], string> = { PENDING_SIGNATURE: "PENDING", SIGNED: "PUBLISHED", SUPERSEDED: "DISABLED" };

export function AttestationsScreen() {
  useLang();
  const me = useMe();
  const canSign = me.user.role === "ADMIN";
  const { semester, periodLabel, data: academicData } = useAcademic();
  const [batchId, setBatchId] = useState("");
  const { data, loading, error, reload } = useQuery(
    async () => (semester && batchId ? attestations.list(semester.id, batchId) : []),
    [semester?.id, batchId],
  );
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const [docLang, setDocLang] = useDocLang();
  const [title, setTitle] = useState("");
  const rows = [...(data ?? [])].sort((a, b) => a.snapshot.position - b.snapshot.position || a.snapshot.name.localeCompare(b.snapshot.name));
  const pending = rows.filter((a) => a.status === "PENDING_SIGNATURE" && a.upToDate);
  const signed = rows.filter((a) => a.status === "SIGNED" && a.upToDate);
  const outdated = rows.filter((a) => !a.upToDate);
  const batch = academicData?.batches.find((b) => b.id === batchId);

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label={tr("Attestations of rank", "Attestations de rang")}
        detail={`${batch?.label ?? tr("Class", "Classe")} · ${periodLabel}`}
        value={tr(`${signed.length} / ${rows.length} signed`, `${signed.length} / ${rows.length} signée(s)`)}
        extra={tr(`${pending.length} awaiting signature${outdated.length ? ` · ${outdated.length} to reissue` : ""}`, `${pending.length} en attente de signature${outdated.length ? ` · ${outdated.length} à rééditer` : ""}`)}
      />
      <PeriodPicker />
      <BatchPicker value={batchId} onChange={setBatchId} />
      <Button
        label={rows.length ? tr("Reissue for this class (after corrections)", "Rééditer pour cette classe (après corrections)") : tr("Issue attestations for this class", "Éditer les attestations de cette classe")}
        icon="ribbon-outline"
        secondary={!!rows.length && !outdated.length}
        disabled={busy || !semester || !batchId}
        onPress={() =>
          run(async () => {
            const r = await attestations.issue(semester!.id, batchId);
            setNotice(
              tr(
                `${r.issued} attestation(s) issued, ${r.unchanged} unchanged.${canSign ? "" : " The Administrator can now sign them."}`,
                `${r.issued} attestation(s) éditée(s), ${r.unchanged} inchangée(s).${canSign ? "" : " L'Administrateur peut maintenant les signer."}`,
              ),
            );
          }, "", reload)
        }
      />
      {canSign && pending.length > 0 && (
        <Card tone="soft">
          <Heading icon="create-outline">{tr("Sign as the administrative body", "Signer au nom de l'autorité administrative")}</Heading>
          <Field label={tr("Signatory title", "Titre du signataire")} value={title} onChange={setTitle} placeholder={tr("Director of Academic Affairs", "Directeur des affaires académiques")} />
          <Button
            label={tr(`Sign ${pending.length} attestation(s)`, `Signer ${pending.length} attestation(s)`)}
            icon="shield-checkmark-outline"
            disabled={busy || !title.trim()}
            onPress={() =>
              run(
                () => attestations.sign(pending.map((a) => a.id), title.trim()),
                tr("Attestations signed. Each student can now download theirs.", "Attestations signées. Chaque étudiant peut maintenant télécharger la sienne."),
                reload,
              )
            }
          />
        </Card>
      )}
      {!!rows.length && <DocLangPicker value={docLang} onChange={setDocLang} />}
      {rows.map((a) => (
        <Card key={a.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <Heading icon="person-outline">{a.snapshot.name}</Heading>
            <Tag value={a.upToDate ? STATUS_TONE[a.status] : "DISABLED"} label={a.upToDate ? statusLabel(a.status) : tr("OUT OF DATE", "OBSOLÈTE")} />
          </View>
          <Body small>{`${a.snapshot.matricule} · ${a.reference}`}</Body>
          <Pair label={tr("Rank", "Rang")} value={`${a.snapshot.position} / ${a.snapshot.total}`} />
          <Pair label={tr("Semester average", "Moyenne du semestre")} value={`${a.snapshot.finalAverage.toFixed(2)} / 20`} />
          <Pair label={tr("Credits earned", "Crédits obtenus")} value={`${a.snapshot.creditsEarned} / ${a.snapshot.creditsTotal}`} />
          {a.signedByName && <Pair label={tr("Signed by", "Signée par")} value={`${a.signedByName}, ${a.signatoryTitle}`} />}
          <Link onPress={() => run(() => attestations.downloadPdf(a, docLang), "")}>{tr("Download PDF ›", "Télécharger le PDF ›")}</Link>
        </Card>
      ))}
      {!rows.length && !loading && (
        <Body>{tr("No attestation for this class and semester yet. They can be issued once every student's final result is published.", "Aucune attestation pour cette classe et ce semestre pour le moment. Elles peuvent être éditées une fois que le résultat final de chaque étudiant est publié.")}</Body>
      )}
      <Info
        title={tr("Authentic and verifiable", "Authentique et vérifiable")}
        text={tr("Each attestation carries a reference and a digital seal. A later correction of the semester marks it out of date until it is reissued and signed again.", "Chaque attestation porte une référence et un sceau numérique. Une correction ultérieure des notes du semestre la rend obsolète jusqu'à ce qu'elle soit rééditée et signée à nouveau.")}
      />
    </Screen>
  );
}
