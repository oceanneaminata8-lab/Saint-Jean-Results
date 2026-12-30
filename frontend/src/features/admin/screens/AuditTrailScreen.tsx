// FR16 Audit trail (read-only, Administrator only). Actions are shown in plain words, never as
// internal codes or record identifiers.
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Card, Chips, Field, Heading, IconName, Info, Link, Section, colors } from "../../../ui/ui";
import { audit } from "../../../core/api/endpoints";
import { useQuery } from "../../../core/hooks/useApi";
import { locale, tr, useLang } from "../../../core/i18n/i18n";
import { matches } from "../../../domain/search";
import { ROLE_LABEL, type AuditLog, type Role } from "../../../domain/types";

type Group = "ALL" | "ACCOUNTS" | "ACADEMIC" | "MARKS" | "RESULTS" | "REPORTS";
const GROUPS: Group[] = ["ALL", "ACCOUNTS", "ACADEMIC", "MARKS", "RESULTS", "REPORTS"];
const GROUP_LABEL: Record<Group, () => string> = {
  ALL: () => tr("All", "Tout"),
  ACCOUNTS: () => tr("Accounts", "Comptes"),
  ACADEMIC: () => tr("Academic", "Académique"),
  MARKS: () => tr("Marks", "Notes"),
  RESULTS: () => tr("Results", "Résultats"),
  REPORTS: () => tr("Reports", "Signalements"),
};
const GROUP_ICON: Record<Exclude<Group, "ALL">, IconName> = {
  ACCOUNTS: "people-outline",
  ACADEMIC: "calendar-outline",
  MARKS: "create-outline",
  RESULTS: "ribbon-outline",
  REPORTS: "folder-open-outline",
};

// Each recorded action in plain words. Unknown actions fall back to a readable sentence.
const ACTIONS: Record<string, [string, string]> = {
  SIGNED_IN: ["Signed in", "Connexion"],
  PASSWORD_CHANGED: ["Changed their password", "A changé son mot de passe"],
  PROFILE_PICTURE_UPDATED: ["Updated their profile picture", "A mis à jour sa photo de profil"],
  ADMINISTRATOR_BOOTSTRAPPED: ["First administrator account created", "Premier compte administrateur créé"],
  ACCOUNT_ACTIVATED: ["Activated an account", "A activé un compte"],
  ACCOUNT_DISABLED: ["Disabled an account", "A désactivé un compte"],
  ACCOUNT_ENABLED: ["Re-enabled an account", "A réactivé un compte"],
  STAFF_INVITED: ["Invited a staff member", "A invité un membre du personnel"],
  STUDENTS_IMPORTED: ["Imported student records", "A importé des dossiers d'étudiants"],
  STUDENT_RECORD_UPDATED: ["Updated a student record", "A modifié un dossier d'étudiant"],
  ADMIN_PROGRAM_SCOPE_UPDATED: ["Changed the programmes an administrator manages", "A modifié les programmes gérés par un administrateur"],
  ACADEMIC_YEAR_CREATED: ["Created an academic year", "A créé une année académique"],
  CURRENT_SEMESTER_SET: ["Set the current semester", "A défini le semestre en cours"],
  BATCH_CREATED: ["Created a batch", "A créé une promotion"],
  PROGRAM_CREATED: ["Created a programme", "A créé un programme"],
  PROGRAM_LANGUAGE_UPDATED: ["Changed a programme's language", "A modifié la langue d'un programme"],
  PROGRAMME_PUBLISHED: ["Made the programme available to students", "A mis le programme à disposition des étudiants"],
  PROGRAMME_VERSION_PUBLISHED: ["Published a programme document", "A publié un document de programme"],
  OFFICIAL_CURRICULUM_SYNCHRONIZED: ["Updated the official curriculum", "A mis à jour le programme officiel"],
  CURRICULUM_COURSE_ADDED: ["Added a course to the curriculum", "A ajouté un cours au programme"],
  CURRICULUM_COURSE_UPDATED: ["Edited a curriculum course", "A modifié un cours du programme"],
  CURRICULUM_COURSE_REMOVED: ["Removed a course from the curriculum", "A retiré un cours du programme"],
  TEACHING_UNIT_CREATED: ["Created a teaching unit", "A créé une unité d'enseignement"],
  TEACHING_UNIT_UPDATED: ["Edited a teaching unit", "A modifié une unité d'enseignement"],
  TEACHING_UNIT_DELETED: ["Deleted a teaching unit", "A supprimé une unité d'enseignement"],
  COURSE_CREATED: ["Created a course", "A créé un cours"],
  COURSE_UPDATED: ["Edited a course", "A modifié un cours"],
  COURSE_DELETED: ["Deleted a course", "A supprimé un cours"],
  COURSE_OFFERINGS_OPENED: ["Opened courses for a semester", "A ouvert des cours pour un semestre"],
  ASSESSMENT_PLAN_PROPOSED: ["Proposed an assessment plan", "A proposé un plan d'évaluation"],
  MARK_CREATED: ["Entered a mark", "A saisi une note"],
  MARK_DRAFT_SAVED: ["Saved draft marks", "A enregistré des notes en brouillon"],
  MARK_SUBMITTED: ["Submitted marks for approval", "A soumis des notes pour approbation"],
  MARK_VALIDATED: ["Validated marks", "A validé des notes"],
  MARK_RETURNED: ["Returned marks to the teacher", "A renvoyé des notes à l'enseignant"],
  MARK_PUBLISHED: ["Published marks", "A publié des notes"],
  MARK_CORRECTED: ["Corrected a published mark", "A corrigé une note publiée"],
  APPROVE: ["Approved marks", "A approuvé des notes"],
  CORRECTION_REQUESTED: ["Requested a mark correction", "A demandé une correction de note"],
  CORRECTION_GRANTED: ["Decided on a correction request", "A statué sur une demande de correction"],
  AUTHORISATION_USED: ["Used a correction authorisation", "A utilisé une autorisation de correction"],
  FINAL_COMPUTED: ["Computed final marks", "A calculé les notes finales"],
  RANKING_COMPUTED: ["Computed the batch ranking", "A calculé le classement de la promotion"],
  POSITION_PUBLISHED: ["Published batch positions", "A publié les rangs de la promotion"],
  RANK_ATTESTATIONS_ISSUED: ["Issued attestations of rank", "A émis des attestations de rang"],
  RANK_ATTESTATION_SIGNED: ["Signed attestations of rank", "A signé des attestations de rang"],
  STUDENT_REPORT_FILED: ["Filed a report", "A déposé un signalement"],
  STUDENT_REPORT_PROOF_ATTACHED: ["Attached a proof to a report", "A joint une pièce à un signalement"],
  STUDENT_REPORT_RESOLVED: ["Answered a student report", "A répondu à un signalement"],
};

const groupOf = (action: string): Exclude<Group, "ALL"> =>
  /REPORT/.test(action)
    ? "REPORTS"
    : /^(MARK|APPROVE|CORRECTION|AUTHORISATION|ASSESSMENT)/.test(action)
      ? "MARKS"
      : /^(FINAL|RANK|POSITION)/.test(action)
        ? "RESULTS"
        : /^(ACCOUNT|STAFF|STUDENT|SIGNED|PASSWORD|PROFILE|ADMIN)/.test(action)
          ? "ACCOUNTS"
          : "ACADEMIC";

const sentence = (code: string) => code.charAt(0) + code.slice(1).toLowerCase().replaceAll("_", " ");
const actionLabel = (action: string) => {
  const known = ACTIONS[action];
  return known ? tr(known[0], known[1]) : sentence(action);
};

// What changed, as readable lines. Identifiers and internal fields are left out.
const HIDDEN = /(^_?id$|Id$|Ids$|^_|hash|token|signature|password)/i;
const readable = (value: unknown): string =>
  value === null || value === undefined || value === ""
    ? tr("empty", "vide")
    : Array.isArray(value)
      ? value.map(readable).join(", ")
      : typeof value === "object"
        ? tr("details", "détails")
        : typeof value === "boolean"
          ? value ? tr("yes", "oui") : tr("no", "non")
          : String(value);
const fieldName = (key: string) => sentence(key.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase());
function changes(before: unknown, after: unknown) {
  const b = before && typeof before === "object" ? (before as Record<string, unknown>) : {};
  const a = after && typeof after === "object" ? (after as Record<string, unknown>) : {};
  return [...new Set([...Object.keys(b), ...Object.keys(a)])]
    .filter((k) => !HIDDEN.test(k) && JSON.stringify(b[k]) !== JSON.stringify(a[k]))
    .map((k) => ({ field: fieldName(k), before: k in b ? readable(b[k]) : null, after: k in a ? readable(a[k]) : null }));
}

export function AuditTrailScreen() {
  useLang();
  const { data, loading, error, reload } = useQuery(() => audit.list(300));
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<Group>("ALL");
  const [open, setOpen] = useState("");
  const role = (a: AuditLog) => ROLE_LABEL[a.role as Role] ?? tr("System", "Système");
  const rows = (data ?? []).filter((a) => (group === "ALL" || groupOf(a.action) === group) && matches(query, `${a.userName} ${role(a)} ${actionLabel(a.action)}`));
  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload}>
      <Info yellow title={tr("Protected history", "Historique protégé")} text={tr("Records can only be added, never edited or deleted. Each one keeps who acted, when, and what changed.", "Les enregistrements peuvent seulement être ajoutés, jamais modifiés ni supprimés. Chacun conserve l'auteur, la date et ce qui a changé.")} />
      <Field label={tr("Search by person or action", "Rechercher par personne ou action")} value={query} onChange={setQuery} placeholder={tr("e.g. corrected a mark", "ex. corrigé une note")} />
      <Chips<Group> items={GROUPS} labels={Object.fromEntries(GROUPS.map((g) => [g, GROUP_LABEL[g]()]))} value={group} onChange={setGroup} />
      <Section>{tr(`${rows.length} recorded actions`, `${rows.length} actions enregistrées`)}</Section>
      {rows.map((a) => {
        const diff = changes(a.oldValue, a.newValue);
        const expanded = open === a.id;
        return (
          <Card key={a.id}>
            <Heading icon={GROUP_ICON[groupOf(a.action)]}>{actionLabel(a.action)}</Heading>
            <Text style={st.who}>
              {a.userName} · {role(a)}
            </Text>
            <Body small>{new Date(a.timestamp).toLocaleString(locale(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</Body>
            {diff.length > 0 && (
              <>
                <Link onPress={() => setOpen(expanded ? "" : a.id)}>
                  {expanded ? tr("Hide what changed", "Masquer les changements") : tr(`Show what changed (${diff.length})`, `Voir les changements (${diff.length})`)}
                </Link>
                {expanded && (
                  <View style={st.changes}>
                    {diff.map((c) => (
                      <View key={c.field} style={st.change} accessible accessibilityLabel={`${c.field}: ${c.before ?? tr("none", "aucun")} → ${c.after ?? tr("removed", "retiré")}`}>
                        <Text style={st.field}>{c.field}</Text>
                        <Text style={st.value}>
                          {c.before === null ? "" : `${c.before} → `}
                          {c.after ?? tr("removed", "retiré")}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </Card>
        );
      })}
      {!rows.length && !loading && <Body>{query || group !== "ALL" ? tr("No action matches this search.", "Aucune action ne correspond à cette recherche.") : tr("No action recorded yet.", "Aucune action enregistrée pour le moment.")}</Body>}
    </Screen>
  );
}

const st = StyleSheet.create({
  who: { fontSize: 14, fontWeight: "700", color: colors.ink },
  changes: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: colors.soft },
  change: { gap: 2 },
  field: { fontSize: 12, fontWeight: "800", color: colors.textSecondary },
  value: { fontSize: 14, color: colors.ink },
});
