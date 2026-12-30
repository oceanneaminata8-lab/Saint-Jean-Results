// A student files a report; each type of report goes to the office in charge of it.
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLang, tr, locale } from "../../../core/i18n/i18n";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Field, Heading, Info, Link, Tag, colors } from "../../../ui/ui";
import { DocLangPicker, useDocLang } from "../../../ui/DocLangPicker";
import { matches } from "../../../domain/search";
import { enquiries, student, type PickedFile } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { ROLE_LABEL, type Enquiry, type ReportCategory, type Role } from "../../../domain/types";
import type { ScreenProps } from "../../../app/navigation/types";

// Mirrors the backend routing (enquiries.service OFFICE).
export const REPORT_TYPES: Record<ReportCategory, { icon: React.ComponentProps<typeof Ionicons>["name"]; title: string; text: string; office: Role }> = {
  MARK: { icon: "calculator-outline", get title() { return tr("Mark error", "Erreur de note"); }, get text() { return tr("A published mark looks wrong.", "Une note publiée semble incorrecte."); }, office: "RESULTS_OFFICER" },
  RECORD: { icon: "id-card-outline", get title() { return tr("Personal record", "Dossier personnel"); }, get text() { return tr("Name, birth details, batch or section.", "Nom, informations de naissance, promotion ou section."); }, office: "ADMIN" },
  COURSE: { icon: "book-outline", get title() { return tr("Course or programme", "Cours ou programme"); }, get text() { return tr("A course, teacher or programme question.", "Une question sur un cours, un enseignant ou le programme."); }, office: "COURSE_ADMIN" },
};
const CATEGORIES: ReportCategory[] = ["MARK", "RECORD", "COURSE"];

type Pick = { id: string; label: string; detail?: string };
type Filter = "ALL" | "OPEN" | "RESOLVED";
type Tab = "NEW" | "MINE";

const FEW = 6;

// Searchable multi-selection: type part of a course name or code, tick one or more lines.
// Shows a few lines until the student searches or asks for all, so the form stays short.
function Picker({ title, items, selected, onChange, empty }: { title: string; items: Pick[]; selected: string[]; onChange: (ids: string[]) => void; empty: string }) {
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const found = items.filter((i) => matches(query, `${i.label} ${i.detail ?? ""}`));
  const shown = query || all ? found : found.slice(0, FEW);
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  const chosen = items.filter((i) => selected.includes(i.id));
  return (
    <View style={st.picker}>
      <Field label={title} value={query} onChange={setQuery} placeholder={tr("Type the course name or code", "Saisissez le nom ou le code du cours")} />
      {chosen.length > 0 && (
        <View style={st.chosen}>
          <Text style={st.chosenTitle}>{tr(`Selected (${chosen.length})`, `Sélection (${chosen.length})`)}</Text>
          {chosen.map((i) => (
            <Pressable key={i.id} onPress={() => toggle(i.id)} accessibilityRole="button" accessibilityLabel={tr(`Remove ${i.label}`, `Retirer ${i.label}`)} style={st.chip}>
              <Text style={st.chipText} numberOfLines={1}>{i.label}</Text>
              <Ionicons name="close-circle" size={16} color={colors.blue} />
            </Pressable>
          ))}
        </View>
      )}
      {shown.map((i) => {
        const on = selected.includes(i.id);
        return (
          <Pressable
            key={i.id}
            onPress={() => toggle(i.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${i.label}${i.detail ? `, ${i.detail}` : ""}`}
            style={({ pressed }) => [st.option, on && st.optionOn, pressed && { opacity: 0.7 }]}
          >
            <Ionicons name={on ? "checkbox" : "square-outline"} size={20} color={on ? colors.blue : colors.control} />
            <View style={{ flex: 1 }}>
              <Text style={st.optionText}>{i.label}</Text>
              {!!i.detail && <Text style={st.typeText}>{i.detail}</Text>}
            </View>
          </Pressable>
        );
      })}
      {!query && found.length > FEW && (
        <Link onPress={() => setAll(!all)}>{all ? tr("Show fewer ›", "Afficher moins ›") : tr(`Show all (${found.length}) ›`, `Tout afficher (${found.length}) ›`)}</Link>
      )}
      {!items.length && <Body small>{empty}</Body>}
      {!!items.length && !shown.length && <Body small>{tr("No course matches this search.", "Aucun cours ne correspond à cette recherche.")}</Body>}
    </View>
  );
}

export function ReportIssueScreen({ route }: ScreenProps<"ReportIssue">) {
  useLang();
  const { data, loading, error, reload } = useQuery(async () => {
    const [results, courses, reports] = await Promise.all([student.results(), student.courses(), enquiries.list()]);
    return { marks: results.marks, courses, reports };
  });
  // Filing and following reports are two separate tasks; a reply notification opens "My reports".
  const [tab, setTab] = useState<Tab>(route.params?.tab ?? "NEW");
  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params?.tab]);
  const [category, setCategory] = useState<ReportCategory>("MARK");
  const [markIds, setMarkIds] = useState<string[]>(route.params?.markId ? [route.params.markId] : []);
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [proof, setProof] = useState<PickedFile | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [docLang, setDocLang] = useDocLang();
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const type = REPORT_TYPES[category];
  const markItems: Pick[] = (data?.marks ?? []).map((m) => ({
    id: m.id,
    label: `${m.courseCode} · ${m.courseTitle}`,
    detail: `${m.assessmentLabel ?? ""}${m.score === null || m.score === undefined ? "" : ` · ${m.score} / ${m.maxScore ?? 20}`}`,
  }));
  const courseItems: Pick[] = (data?.courses ?? []).map((c) => ({ id: c.id, label: `${c.code} · ${c.title}`, detail: c.curriculumSemester ? `S${c.curriculumSemester}` : undefined }));
  const ready = message.trim() && (category !== "MARK" || markIds.length);
  const reports = (data?.reports ?? []).filter((e) => filter === "ALL" || e.status === filter);
  const open = (data?.reports ?? []).filter((e) => e.status === "OPEN").length;
  const send = () =>
    run(
      async () => {
        const filed = await student.reportIssue({
          category,
          message,
          ...(category === "MARK" ? { markIds } : {}),
          ...(category === "COURSE" ? { courseIds } : {}),
        });
        setMessage("");
        setMarkIds([]);
        setCourseIds([]);
        let failed = "";
        if (proof) {
          try {
            await enquiries.attachProof(filed.id, proof);
          } catch (e) {
            failed = tr(` The proof was not attached (${(e as Error).message}): attach it again below.`, ` La pièce n'a pas été jointe (${(e as Error).message}) : joignez-la de nouveau ci-dessous.`);
          }
        }
        const done = tr(`Report ${filed.reference} filed to the ${ROLE_LABEL[filed.office]}.`, `Signalement ${filed.reference} transmis à : ${ROLE_LABEL[filed.office]}.`);
        const attached = proof && !failed ? tr(" The proof is attached.", " La pièce justificative est jointe.") : "";
        setProof(null);
        setFilter("ALL");
        setTab("MINE");
        setNotice(done + attached + failed, failed ? "error" : "success");
      },
      "",
      reload,
    );
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Chips<Tab>
        items={["NEW", "MINE"]}
        labels={{ NEW: tr("New report", "Nouveau signalement"), MINE: open ? tr(`My reports · ${open} under review`, `Mes signalements · ${open} en cours`) : tr("My reports", "Mes signalements") }}
        value={tab}
        onChange={setTab}
      />
      {tab === "NEW" && (
        <>
          <Heading icon="create-outline">{tr("What do you want to report?", "Que souhaitez-vous signaler ?")}</Heading>
          <View style={st.types}>
            {CATEGORIES.map((c) => {
              const t = REPORT_TYPES[c];
              const on = c === category;
              return (
                <Pressable
                  key={c}
                  onPress={() => setCategory(c)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={tr(`${t.title}. Filed to the ${ROLE_LABEL[t.office]}`, `${t.title}. Transmis à : ${ROLE_LABEL[t.office]}`)}
                  style={({ pressed }) => [st.type, on && st.typeOn, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name={t.icon} size={22} color={colors.blue} />
                  <View style={{ flex: 1 }}>
                    <Text style={st.typeTitle}>{t.title}</Text>
                    <Text style={st.typeText}>{t.text}</Text>
                  </View>
                  <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={20} color={on ? colors.blue : colors.control} />
                </Pressable>
              );
            })}
          </View>
          <Card>
            <OfficeBadge category={category} />
            {category === "MARK" && (
              <Picker
                title={tr("Marks concerned (search and select one or more)", "Notes concernées (recherchez et sélectionnez-en une ou plusieurs)")}
                items={markItems}
                selected={markIds}
                onChange={setMarkIds}
                empty={tr("No published mark yet.", "Aucune note publiée pour le moment.")}
              />
            )}
            {category === "COURSE" && (
              <Picker
                title={tr("Courses concerned (optional, one or more)", "Cours concernés (facultatif, un ou plusieurs)")}
                items={courseItems}
                selected={courseIds}
                onChange={setCourseIds}
                empty={tr("No course recorded for you yet.", "Aucun cours n'est encore enregistré pour vous.")}
              />
            )}
            <Field label={tr("Describe the issue", "Décrivez le problème")} value={message} onChange={setMessage} multiline />
            {/* The file is chosen and checked now; it is sent right after the report is filed. */}
            <Pressable
              onPress={() => (proof ? setProof(null) : run(async () => setProof(await enquiries.pickProof()), ""))}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={proof ? tr(`Remove the proof ${proof.asset.name}`, `Retirer la pièce ${proof.asset.name}`) : tr("Attach a proof (optional)", "Joindre une pièce justificative (facultatif)")}
              style={({ pressed }) => [st.option, !!proof && st.optionOn, pressed && { opacity: 0.7 }]}
            >
              <Ionicons name={proof ? "document-attach" : "attach-outline"} size={20} color={proof ? colors.blue : colors.control} />
              <View style={{ flex: 1 }}>
                <Text style={st.optionText} numberOfLines={1}>{proof ? proof.asset.name : tr("Attach a proof (optional)", "Joindre une pièce justificative (facultatif)")}</Text>
                <Text style={st.typeText}>{proof ? tr("Sent with the report. Tap to remove.", "Envoyée avec le signalement. Touchez pour la retirer.") : tr("PDF, JPEG or PNG, up to 5 MB.", "PDF, JPEG ou PNG, 5 Mo maximum.")}</Text>
              </View>
              {!!proof && <Ionicons name="close-circle" size={20} color={colors.blue} />}
            </Pressable>
            <Body small>{tr("Filing a report changes nothing by itself. The office reviews it and replies here and in your notifications.", "Un signalement ne modifie rien à lui seul. Le service concerné l'examine et vous répond ici et dans vos notifications.")}</Body>
            <Button label={tr(`File to the ${ROLE_LABEL[type.office]}`, `Transmettre à : ${ROLE_LABEL[type.office]}`)} icon="send-outline" disabled={busy || !ready} onPress={send} />
          </Card>
        </>
      )}
      {tab === "MINE" && !!data && !data.reports.length && (
        <Info
          title={tr("No report yet", "Aucun signalement pour le moment")}
          text={tr("Reports you file appear here with the office's reply.", "Vos signalements apparaissent ici avec la réponse du service.")}
        />
      )}
      {tab === "MINE" && !!data?.reports.length && (
        <>
          <Chips<Filter>
            items={["ALL", "OPEN", "RESOLVED"]}
            labels={{ ALL: tr("All", "Tous"), OPEN: tr("Under review", "En cours d'examen"), RESOLVED: tr("Answered", "Traités") }}
            value={filter}
            onChange={setFilter}
          />
          <DocLangPicker value={docLang} onChange={setDocLang} />
        </>
      )}
      {tab === "MINE" && reports.map((e) => (
        <ReportCard key={e.id} report={e}>
          <Link onPress={() => run(() => enquiries.downloadReport(e, docLang), "")}>{tr("Download the report form (PDF) ›", "Télécharger la fiche de signalement (PDF) ›")}</Link>
          {e.status === "OPEN" && !e.attachment && (
            <Link onPress={() => run(async () => { if (await enquiries.attachProof(e.id)) setNotice(tr("The proof is attached.", "La pièce justificative est jointe."), "success"); }, "", reload)}>
              {tr("Attach a proof ›", "Joindre une pièce justificative ›")}
            </Link>
          )}
          {!!e.attachment && <Link onPress={() => run(() => enquiries.downloadProof(e), "")}>{tr(`Open the proof (${e.attachment.fileName}) ›`, `Ouvrir la pièce (${e.attachment.fileName}) ›`)}</Link>}
        </ReportCard>
      ))}
    </Screen>
  );
}

// A filed report, classified: reference, type and office, status, what it concerns, text, reply.
export function ReportCard({ report: e, showStudent = false, children }: { report: Enquiry; showStudent?: boolean; children?: React.ReactNode }) {
  useLang();
  return (
    <Card>
      <View style={st.refRow}>
        <Text style={st.ref}>{e.reference ?? tr("No reference", "Sans référence")}</Text>
        <Tag value={e.status} label={e.status === "OPEN" ? tr("Under review", "En cours d'examen") : tr("Answered", "Traité")} />
      </View>
      <OfficeBadge category={e.category} />
      {showStudent && !!e.student && <Text style={st.subject}>{e.student.name} · {e.student.matricule}</Text>}
      {e.marks.map((m) => (
        <Body small key={m.markId}>
          {`• ${m.course ? `${m.course.code} ${m.course.title}` : tr("Mark", "Note")}${m.assessment ? ` · ${m.assessment}` : ""}${m.score === null ? "" : ` · ${m.score} / ${m.maxScore}`}`}
        </Body>
      ))}
      {e.courses.map((c) => <Body small key={c.id}>{`• ${c.code} ${c.title}`}</Body>)}
      <Body>{e.message}</Body>
      <Body small>
        {tr("Filed", "Déposé le")} {new Date(e.createdAt).toLocaleString(locale())}
        {e.attachment ? tr(" · proof attached", " · pièce jointe") : ""}
      </Body>
      {!!e.response && (
        <View style={st.reply}>
          <Text style={st.replyLabel}>{tr(`Reply from the ${ROLE_LABEL[e.office]}`, `Réponse de : ${ROLE_LABEL[e.office]}`)}</Text>
          <Body>{e.response}</Body>
        </View>
      )}
      {children}
    </Card>
  );
}

// Coloured stamp: report type and the office it is filed to.
export function OfficeBadge({ category }: { category: ReportCategory }) {
  useLang();
  const t = REPORT_TYPES[category];
  return (
    <View style={st.badge}>
      <Ionicons name={t.icon} size={14} color={colors.blue} />
      <Text style={st.badgeText}>
        {t.title} · {tr("filed to", "transmis à")} {ROLE_LABEL[t.office]}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  types: { gap: 10 },
  type: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, minHeight: 64, borderRadius: 16, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.white },
  typeTitle: { fontSize: 15, fontWeight: "800", color: colors.ink },
  typeText: { fontSize: 13, color: colors.textSecondary },
  badge: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 10, backgroundColor: colors.soft },
  badgeText: { fontSize: 12, fontWeight: "800", color: colors.blue },
  typeOn: { borderColor: colors.blue, backgroundColor: colors.soft },
  subject: { fontSize: 15, fontWeight: "800", color: colors.ink },
  reply: { gap: 4, padding: 12, borderRadius: 12, backgroundColor: colors.soft },
  picker: { gap: 8 },
  chosen: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  chosenTitle: { fontSize: 12, fontWeight: "800", color: colors.blue, width: "100%" },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, maxWidth: "100%", paddingVertical: 5, paddingHorizontal: 10, borderRadius: 14, backgroundColor: colors.soft },
  chipText: { fontSize: 12, fontWeight: "700", color: colors.blue, flexShrink: 1 },
  option: { flexDirection: "row", alignItems: "center", gap: 10, padding: 10, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  optionOn: { borderColor: colors.blue, backgroundColor: colors.soft },
  optionText: { fontSize: 14, fontWeight: "700", color: colors.ink },
  refRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  ref: { fontSize: 13, fontWeight: "800", color: colors.blue, letterSpacing: 0.5 },
  replyLabel: { fontSize: 12, fontWeight: "800", color: colors.blue },
});
