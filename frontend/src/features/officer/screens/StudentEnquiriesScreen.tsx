// Each office answers the student reports filed to it (the server returns only those),
// classified by status and searchable by reference, student, matricule or course.
import React, { useRef, useState } from "react";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Chips, Field, Info, Link } from "../../../ui/ui";
import { DocLangPicker, useDocLang } from "../../../ui/DocLangPicker";
import { enquiries } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { tr, useLang } from "../../../core/i18n/i18n";
import { matches } from "../../../domain/search";
import type { Enquiry } from "../../../domain/types";
import { ReportCard } from "../../student/screens/ReportIssueScreen";

type Filter = "OPEN" | "RESOLVED";

const searchText = (e: Enquiry) =>
  [e.reference, e.student?.name, e.student?.matricule, e.message, ...e.courses.map((c) => `${c.code} ${c.title}`), ...e.marks.map((m) => `${m.course?.code} ${m.course?.title}`)].join(" ");

export function StudentEnquiriesScreen() {
  useLang();
  const { data, loading, error, reload } = useQuery(enquiries.list);
  const [filter, setFilter] = useState<Filter>("OPEN");
  const [query, setQuery] = useState("");
  const [docLang, setDocLang] = useDocLang();
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  // Reply drafts outlive their card (a tab switch or a search hides it); a ref, so typing redraws nothing here.
  const drafts = useRef<Record<string, string>>({});
  const rows = data ?? [];
  const open = rows.filter((e) => e.status === "OPEN").length;
  // A search looks in both lists, so a reference is found whatever its status.
  const shown = rows.filter((e) => (query ? true : e.status === filter) && matches(query, searchText(e)));
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Chips<Filter> items={["OPEN", "RESOLVED"]} labels={{ OPEN: tr(`To answer · ${open}`, `À traiter · ${open}`), RESOLVED: tr(`Answered · ${rows.length - open}`, `Traités · ${rows.length - open}`) }} value={filter} onChange={setFilter} />
      {rows.length > 0 && (
        <>
          <Field label={tr("Search", "Rechercher")} value={query} onChange={setQuery} placeholder={tr("Reference, student, matricule or course", "Référence, étudiant, matricule ou cours")} />
          <DocLangPicker value={docLang} onChange={setDocLang} />
        </>
      )}
      {shown.map((e) => (
        <ReportCard key={e.id} report={e} showStudent>
          <Link onPress={() => run(() => enquiries.downloadReport(e, docLang), "")}>{tr("Download the report form (PDF) ›", "Télécharger la fiche de signalement (PDF) ›")}</Link>
          {!!e.attachment && <Link onPress={() => run(() => enquiries.downloadProof(e), "")}>{tr(`Open the proof (${e.attachment.fileName}) ›`, `Ouvrir la pièce (${e.attachment.fileName}) ›`)}</Link>}
          {e.status === "OPEN" && (
            <Reply
              draft={drafts.current[e.id] ?? ""}
              onDraft={(text) => (drafts.current[e.id] = text)}
              busy={busy}
              onSend={async (text) => {
                if (await run(() => enquiries.resolve(e.id, text), tr("Reply sent. The student was notified.", "Réponse envoyée. L'étudiant a été notifié."), reload)) delete drafts.current[e.id];
              }}
            />
          )}
        </ReportCard>
      ))}
      {!shown.length && !loading && (
        query ? (
          <Body small>{tr("No report matches this search.", "Aucun signalement ne correspond à cette recherche.")}</Body>
        ) : (
          <Info
            title={filter === "OPEN" ? tr("No report to answer", "Aucun signalement à traiter") : tr("No answered report yet", "Aucun signalement traité pour le moment")}
            text={tr("Reports students file to your office appear here.", "Les signalements adressés par les étudiants à votre bureau apparaissent ici.")}
          />
        )
      )}
    </Screen>
  );
}

// Each open report keeps its own draft, so typing re-renders this box only, not every card.
// Closing cannot be undone, so the reply is shown once more before it is sent.
function Reply({ draft, onDraft, onSend, busy }: { draft: string; onDraft: (text: string) => void; onSend: (text: string) => void; busy: boolean }) {
  const [text, setText] = useState(draft);
  const edit = (value: string) => {
    setText(value);
    onDraft(value);
  };
  const [checking, setChecking] = useState(false);
  if (checking)
    return (
      <>
        <Body small>{tr("The student receives this reply and the report is closed for good:", "L'étudiant reçoit cette réponse et le signalement est définitivement clôturé :")}</Body>
        <Body>{text.trim()}</Body>
        <Button label={tr("Confirm: send and close", "Confirmer : envoyer et clôturer")} disabled={busy} onPress={() => onSend(text)} />
        <Button secondary icon="create-outline" label={tr("Edit the reply", "Modifier la réponse")} onPress={() => setChecking(false)} />
      </>
    );
  return (
    <>
      <Field label={tr("Reply to the student", "Répondre à l'étudiant")} value={text} onChange={edit} multiline />
      <Button label={tr("Send reply and close", "Envoyer la réponse et clôturer")} disabled={busy || !text.trim()} onPress={() => setChecking(true)} />
    </>
  );
}
