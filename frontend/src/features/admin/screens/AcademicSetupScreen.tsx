// FR5 Academic years and semesters, and the administrative publication of the
// programme to students. Courses are managed on the Courses screen.
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Screen } from "../../../ui/Screen";
import { PeriodPicker } from "../../../ui/PeriodPicker";
import { Body, Button, Card, Chips, Field, Heading, Hero, Info, Link, Pair, Section, Tag, colors, ui } from "../../../ui/ui";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { useMe } from "../../../core/auth/AuthContext";
import { academic, programme } from "../../../core/api/endpoints";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { cohortsInYear, curriculumSemesterOf, isAcademicYearLabel, yearStart } from "../../../domain/curriculum";
import { locale, tr, useLang } from "../../../core/i18n/i18n";
import type { ScreenProps } from "../../../app/navigation/types";
import { DocLangPicker, useDocLang } from "../../../ui/DocLangPicker";

export function AcademicSetupScreen({ navigation }: ScreenProps<"Tabs">) {
  useLang();
  const me = useMe();
  const { data: structure, semester, periodLabel, reload, error } = useAcademic();
  const [yearOpen, setYearOpen] = useState(false);
  const [yearLabel, setYearLabel] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [languageByProgram, setLanguageByProgram] = useState<Record<string, "ANGLOPHONE" | "FRANCOPHONE" | "UNASSIGNED">>({});
  const { busy, notice, noticeTone, setNotice, run } = useAction();
  const [docLang, setDocLang] = useDocLang();
  const isCurrent = !!semester && semester.id === structure?.current.semesterId;
  // Same rule as the server: two consecutive years, e.g. 2027-2028.
  const yearValid = isAcademicYearLabel(yearLabel);
  const yearExists = yearValid && (structure?.years ?? []).some((y) => yearStart(y.label) === yearStart(yearLabel.trim()));
  const cohorts = cohortsInYear(structure, semester?.yearId);
  const permittedPrograms = me.user.managedProgramIds && !me.user.managedProgramIds.includes("*")
    ? new Set(me.user.managedProgramIds)
    : null;
  const visiblePrograms = (structure?.programs ?? []).filter((p) => !permittedPrograms || permittedPrograms.has(p.id));
  const programKey = visiblePrograms.map((p) => p.id).join(",");
  const needle = search.trim().toLowerCase();
  const shownPrograms = visiblePrograms.filter((p) => !needle || `${p.code} ${p.name} ${p.field ?? ""}`.toLowerCase().includes(needle));
  // One programme open at a time; the first one by default.
  const openProgramId = openId ?? visiblePrograms[0]?.id;
  // Documents belong to the academic year chosen in the period picker at the top.
  const docYearId = semester?.yearId;
  const docYear = structure?.years.find((year) => year.id === docYearId)?.label ?? "";
  const streamLabel = (v: string) => ({ ANGLOPHONE: tr("Anglophone", "Anglophone"), FRANCOPHONE: tr("Francophone", "Francophone"), UNASSIGNED: tr("No default stream", "Aucune section par défaut") } as Record<string, string>)[v] ?? v;
  const { data: versions, reload: reloadVersions } = useQuery(
    async () => (await Promise.all(visiblePrograms.map((p) => academic.programmeVersions(p.id)))).flat(),
    [programKey],
  );

  return (
    <Screen loading={!structure && !error} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      <Hero
        label={tr("Academic setup", "Configuration académique")}
        detail={tr("Manage academic years and semesters", "Gérer les années académiques et les semestres")}
        value={periodLabel}
        extra={tr("Choose below the period you want to view.", "Choisissez ci-dessous la période à afficher.")}
      />
      <PeriodPicker />
      <Card>
        <Heading icon="calendar-outline">{tr("Academic calendar", "Calendrier académique")}</Heading>
        <Pair label={tr("Selected period", "Période sélectionnée")} value={periodLabel} />
        <Pair label={tr("Is it the current period?", "Est-ce la période en cours ?")} value={!semester ? tr("No period yet", "Aucune période") : isCurrent ? tr("Yes", "Oui") : tr("No", "Non")} />
        {!isCurrent && semester && (
          <Button secondary label={tr("Make this the current semester", "Définir comme semestre en cours")} disabled={busy} onPress={() => run(() => academic.setCurrentSemester(semester.id), tr("Current semester updated.", "Semestre en cours mis à jour."), reload)} />
        )}
        <Link onPress={() => setYearOpen(!yearOpen)}>{yearOpen ? tr("Close the form", "Fermer le formulaire") : tr("Add an academic year ›", "Ajouter une année académique ›")}</Link>
        {yearOpen && (
          <>
            <Field label={tr("Academic year", "Année académique")} value={yearLabel} onChange={setYearLabel} placeholder="2027-2028" />
            {!!yearLabel.trim() && (!yearValid || yearExists) && (
              <Body small>
                {yearExists
                  ? tr("This academic year already exists.", "Cette année académique existe déjà.")
                  : tr("Write two consecutive years, e.g. 2027-2028.", "Écrivez deux années consécutives, ex. 2027-2028.")}
              </Body>
            )}
            <Button
              label={tr("Create the year with its two semesters", "Créer l'année avec ses deux semestres")}
              disabled={busy || !yearValid || yearExists}
              onPress={() =>
                run(() => academic.createYear(yearLabel.trim()), tr("Academic year created with semesters 1 and 2.", "Année académique créée avec les semestres 1 et 2."), async () => {
                  setYearLabel("");
                  setYearOpen(false);
                  await reload();
                })
              }
            />
          </>
        )}
      </Card>

      <Section>{tr("Programmes", "Programmes")}</Section>
      {visiblePrograms.length > 3 && (
        <Field label={tr("Search a programme by code, name or field", "Rechercher un programme par code, nom ou filière")} value={search} onChange={setSearch} />
      )}
      {!shownPrograms.length && (
        <Info title={tr("No programme found", "Aucun programme trouvé")} text={visiblePrograms.length ? tr("Check the spelling of the code or the name.", "Vérifiez l'orthographe du code ou du nom.") : tr("No programme is assigned to you yet.", "Aucun programme ne vous est encore attribué.")} />
      )}
      {shownPrograms.map((program) => {
        const published = program.status === "PUBLISHED";
        const language = languageByProgram[program.id] ?? program.language ?? "UNASSIGNED";
        const yearVersions = (versions ?? []).filter((version) => version.programId === program.id && version.academicYearId === docYearId);
        const open = program.id === openProgramId;
        const row = (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            accessibilityLabel={tr(`${program.code} ${program.name}, ${open ? "open" : "closed"}`, `${program.code} ${program.name}, ${open ? "ouvert" : "fermé"}`)}
            onPress={() => setOpenId(open ? "" : program.id)}
            style={({ pressed }) => [st.row, pressed && ui.pressFeedback]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={st.rowTitle}>{`${program.code} · ${program.name}`}</Text>
              <Text style={st.rowMeta}>{`${published ? tr("Available to students", "Disponible pour les étudiants") : tr("Not yet available", "Pas encore disponible")} · ${streamLabel(program.language ?? "UNASSIGNED")}`}</Text>
            </View>
            <Ionicons name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.control} />
          </Pressable>
        );
        if (!open) return <Card key={program.id}>{row}</Card>;
        return (
          <Card key={program.id}>
            {row}
            <Body small>{tr(`Programme version: ${program.version ?? "Not recorded"}. Cohorts admitted in ${program.intakes.join(" and ")}.`, `Version du programme : ${program.version ?? "Non enregistrée"}. Promotions admises en ${program.intakes.join(" et ")}.`)}</Body>

            <Text style={st.part} accessibilityRole="header">{tr("Availability to students", "Disponibilité pour les étudiants")}</Text>
            <Tag value={published ? "PUBLISHED" : "DRAFT"} label={published ? tr("AVAILABLE TO STUDENTS", "DISPONIBLE POUR LES ÉTUDIANTS") : tr("NOT YET AVAILABLE TO STUDENTS", "PAS ENCORE DISPONIBLE POUR LES ÉTUDIANTS")} />
            {published && program.publishedAt && <Pair label={tr("Made available on", "Rendu disponible le")} value={new Date(program.publishedAt).toLocaleDateString(locale())} />}
            {cohorts
              .filter((c) => c.batch.programId === program.id)
              .map((c) => (
                <Pair key={c.batch.id} label={tr(`${c.batch.label} (admitted ${c.intake})`, `${c.batch.label} (admis en ${c.intake})`)} value={tr(`Level ${c.level}, semesters ${curriculumSemesterOf(c.level, 1)} to ${curriculumSemesterOf(c.level, 2)}`, `Niveau ${c.level}, semestres ${curriculumSemesterOf(c.level, 1)} à ${curriculumSemesterOf(c.level, 2)}`)} />
              ))}
            <Button
              label={published ? tr("Withdraw the programme from students", "Retirer le programme aux étudiants") : tr("Make the programme available to students", "Rendre le programme disponible aux étudiants")}
              icon={published ? "eye-off-outline" : "megaphone-outline"}
              secondary={published}
              disabled={busy}
              onPress={() =>
                run(
                  () => programme.setPublished(program.id, !published),
                  published ? tr("The programme is no longer visible to students.", "Le programme n'est plus visible par les étudiants.") : tr("The programme is now available to its students; they have been notified.", "Le programme est désormais disponible pour ses étudiants ; ils en ont été informés."),
                  reload,
                )
              }
            />
            <Link onPress={() => navigation.navigate("Programme", { programId: program.id })}>{tr("View the full programme (S1 to S6) ›", "Voir le programme complet (S1 à S6) ›")}</Link>

            <Text style={st.part} accessibilityRole="header">{tr("Default language stream", "Section linguistique par défaut")}</Text>
            <Body small>{tr("Each student keeps the stream chosen at registration; change it on the Accounts screen. This default applies only to students without one.", "Chaque étudiant garde la section choisie à l'inscription ; modifiez-la sur l'écran Comptes. Ce choix par défaut ne s'applique qu'aux étudiants sans section.")}</Body>
            <Chips
              items={["ANGLOPHONE", "FRANCOPHONE", "UNASSIGNED"] as ("ANGLOPHONE" | "FRANCOPHONE" | "UNASSIGNED")[]}
              labels={{ ANGLOPHONE: streamLabel("ANGLOPHONE"), FRANCOPHONE: streamLabel("FRANCOPHONE"), UNASSIGNED: streamLabel("UNASSIGNED") }}
              value={language}
              onChange={(value) => setLanguageByProgram((current) => ({ ...current, [program.id]: value }))}
            />
            {language !== (program.language ?? "UNASSIGNED") && (
              <Button
                secondary
                label={tr("Save the default stream", "Enregistrer la section par défaut")}
                icon="save-outline"
                disabled={busy}
                onPress={() =>
                  run(
                    () => academic.setProgramLanguage(program.id, language),
                    tr("Default language stream saved.", "Section par défaut enregistrée."),
                    reload,
                  )
                }
              />
            )}

            <Text style={st.part} accessibilityRole="header">{tr(`Programme documents · ${docYear || "no year"}`, `Documents du programme · ${docYear || "aucune année"}`)}</Text>
            {!docYearId ? (
              <Body small>{tr("Create an academic year above to attach documents to it.", "Créez une année académique ci-dessus pour y joindre des documents.")}</Body>
            ) : (
              <>
                <Body small>{tr(`The official PDF you upload is published to students at once and replaces the current ${docYear} version. To work on another year, choose it at the top of the screen.`, `Le PDF officiel téléversé est publié immédiatement pour les étudiants et remplace la version ${docYear} actuelle. Pour une autre année, choisissez-la en haut de l'écran.`)}</Body>
                <Button
                  label={tr("Upload the official PDF", "Téléverser le PDF officiel")}
                  icon="cloud-upload-outline"
                  disabled={busy}
                  onPress={() =>
                    run(
                      async () => {
                        const version = await academic.uploadProgrammePdf(program.id, docYearId);
                        if (!version) return;
                        setNotice(tr(`${version.yearLabel} programme PDF published to students (revision ${version.revision}).`, `PDF du programme ${version.yearLabel} publié pour les étudiants (révision ${version.revision}).`), "success");
                        await reloadVersions();
                      },
                      "",
                    )
                  }
                />
                {yearVersions.length ? (
                  <>
                    <DocLangPicker value={docLang} onChange={setDocLang} />
                    {yearVersions.map((version) => (
                      <View key={version.id} style={st.version}>
                        <Pair
                          label={tr(`Revision ${version.revision}${version.current ? " · current" : ""}${version.hasDocument ? " · official PDF" : " · snapshot"}`, `Révision ${version.revision}${version.current ? " · actuelle" : ""}${version.hasDocument ? " · PDF officiel" : " · version enregistrée"}`)}
                          value={new Date(version.publishedAt).toLocaleDateString(locale())}
                        />
                        <Link onPress={() => run(() => programme.downloadVersionPdf(version, program.code, docLang), "")}>{tr(`Download revision ${version.revision} ›`, `Télécharger la révision ${version.revision} ›`)}</Link>
                      </View>
                    ))}
                  </>
                ) : (
                  <Body small>{tr(`No document published for ${docYear} yet.`, `Aucun document publié pour ${docYear} pour l'instant.`)}</Body>
                )}
                <Link onPress={() => run(() => programme.downloadPdf(program.id, program.code, docLang), "")}>{tr("Download the programme as generated by the app ›", "Télécharger le programme généré par l'application ›")}</Link>
                <Link
                  onPress={() =>
                    run(
                      () => academic.createProgrammeVersion(program.id, docYearId),
                      tr(`Programme snapshot saved for ${docYear}.`, `Version du programme enregistrée pour ${docYear}.`),
                      async () => { await reload(); await reloadVersions(); },
                    )
                  }
                >
                  {tr(`Save a snapshot of the current programme for ${docYear} ›`, `Enregistrer une version du programme actuel pour ${docYear} ›`)}
                </Link>
              </>
            )}
          </Card>
        );
      })}
      <Info
        title={tr("Courses follow the official programme", "Les cours suivent le programme officiel")}
        text={tr("Each year, a cohort takes the two curriculum semesters of its level. The Course Administrator opens, edits and deletes courses on the Courses screen.", "Chaque année, une promotion suit les deux semestres du programme correspondant à son niveau. L'Administrateur des cours ouvre, modifie et supprime les cours depuis l'écran Cours.")}
      />
    </Screen>
  );
}

const st = StyleSheet.create({
  // A titled part inside a programme card: more space above than below.
  part: { fontSize: 14, fontWeight: "800", color: colors.ink, marginTop: 10, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  version: { gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 },
  rowTitle: { fontSize: 15, fontWeight: "800", color: colors.ink },
  rowMeta: { fontSize: 13, color: colors.textSecondary },
});
