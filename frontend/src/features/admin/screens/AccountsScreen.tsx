// FR4 Student and staff account management (disable / re-enable, never delete),
// FR12 enrolment status, official CSV import and staff invitations.
// The Results Officer opens the same screen limited to academic status (Table 5).
import React, { useState } from "react";
import { Platform, ScrollView, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Field, Heading, Info, Link, Pair, Section, Tag } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { academic as academicApi, students as studentsApi, users as usersApi } from "../../../core/api/endpoints";
import { ROLE_LABEL, type Program, type Role, type StudentRecord } from "../../../domain/types";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { parseStudentCsv } from "../../../domain/csv";
import { levelInYear, matriculeExampleForIntake, yearStart } from "../../../domain/curriculum";
import { tr, useLang } from "../../../core/i18n/i18n";
import { AdminScopePicker, NO_LIMITS } from "../AdminScopePicker";
import { StudentTranscripts } from "../StudentTranscripts";
import { ProfileAvatar } from "../../../ui/ProfileAvatar";

type Tab = "STUDENTS" | "STAFF";
type Stream = "ANGLOPHONE" | "FRANCOPHONE";
const STREAMS: Stream[] = ["ANGLOPHONE", "FRANCOPHONE"];
const STAFF: Role[] = ["TEACHER", "RESULTS_OFFICER", "COURSE_ADMIN", "ADMIN"];
const STAFF_EMAIL = /^[^\s@]+@saintjeaningenieur\.org$/i;
const ENROLMENT = ["ACTIVE", "SUSPENDED", "WITHDRAWN"] as const;
const matriculeMatchesIntake = (value: string, intakeLabel: string) => {
  const example = matriculeExampleForIntake(intakeLabel);
  return !!example && new RegExp(`^${example.slice(0, -3)}\\d{3}$`).test(value.trim().toUpperCase());
};

export function AccountsScreen() {
  useLang();
  const enrolmentLabel = (v: string) => ({ ACTIVE: tr("Active", "Actif"), SUSPENDED: tr("Suspended", "Suspendu"), WITHDRAWN: tr("Withdrawn", "Retiré") } as Record<string, string>)[v] ?? v;
  const me = useMe();
  const isAdmin = me.user.role === "ADMIN";
  const { data: academicData } = useAcademic();
  const { data, loading, error, reload } = useQuery(async () => {
    const [list, staff] = await Promise.all([
      studentsApi.list(),
      isAdmin ? usersApi.list() : Promise.resolve([]),
    ]);
    return { students: list, staff: staff.filter((u) => u.role !== "STUDENT") };
  });
  const [tab, setTab] = useState<Tab>("STUDENTS");
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchProgramId, setBatchProgramId] = useState("");
  const [batchYearId, setBatchYearId] = useState("");
  const [newBatchLabel, setNewBatchLabel] = useState("");
  const [csv, setCsv] = useState("");
  const [name, setName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [matricule, setMatricule] = useState("");
  const [staffRole, setStaffRole] = useState<Role>("TEACHER");
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const [managedProgramIds, setManagedProgramIds] = useState<string[]>([]);
  const [inviteLimits, setInviteLimits] = useState(NO_LIMITS);
  const [scopeLimits, setScopeLimits] = useState(NO_LIMITS);
  const [transcriptsOf, setTranscriptsOf] = useState("");
  const [scopeUserId, setScopeUserId] = useState("");
  const [scopeProgramIds, setScopeProgramIds] = useState<string[]>([]);
  const [selectedAdmissionYearId, setSelectedAdmissionYearId] = useState("");
  const [selectedStream, setSelectedStream] = useState("ALL");
  const [selectedStudyYearId, setSelectedStudyYearId] = useState("");
  const [selectedFieldProgramId, setSelectedFieldProgramId] = useState("");
  const [intake, setIntake] = useState("");
  const [editing, setEditing] = useState("");
  const [editName, setEditName] = useState("");
  const [editMatricule, setEditMatricule] = useState("");
  const [editBatchId, setEditBatchId] = useState("");
  const [editSection, setEditSection] = useState<Stream | "">("");
  const { busy, notice, noticeTone, setNotice, run } = useAction();

  const allPrograms = academicData?.programs ?? [];
  // Programme names, never identifiers; programmes this admin cannot see are left out.
  const managedNames = (ids: string[] = []) =>
    allPrograms.filter((p) => ids.includes(p.id)).map((p) => p.name).join(", ");
  const limitNames = (levels: number[] = [], batchIds: string[] = []) =>
    [...levels.map((l) => tr(`Level ${l}`, `Niveau ${l}`)), ...(academicData?.batches ?? []).filter((b) => batchIds.includes(b.id)).map((b) => b.label)].join(", ");
  // Limits kept only for batches of the selected programmes.
  const scopeOf = (ids: string[], limits: typeof NO_LIMITS) => ({
    managedProgramIds: ids,
    managedLevels: limits.levels,
    managedBatchIds: limits.batchIds.filter((id) => academicData?.batches.some((b) => b.id === id && ids.includes(b.programId))),
  });
  const allowedProgramIds = me.user.managedProgramIds && !me.user.managedProgramIds.includes("*")
    ? me.user.managedProgramIds
    : allPrograms.map((p) => p.id);
  const programOptions = allPrograms.filter((p) => allowedProgramIds.includes(p.id));
  const program = programOptions.find((p) => p.id === selectedProgramId) ?? programOptions[0];
  const batchProgram = programOptions.find((p) => p.id === batchProgramId) ?? programOptions[0];
  const batchYears = (academicData?.years ?? []).filter((y) => batchProgram?.intakes.includes(y.label));
  const batchOptions = (academicData?.batches ?? []).filter((b) => allowedProgramIds.includes(b.programId));
  // Students: firstname.lastname@saintjeaningenieur.org, derived from the names unless edited.
  const admissionYear = intake || program?.intakes.at(-1) || "";
  const matriculeExample = matriculeExampleForIntake(admissionYear);
  const matriculeValid = !!matriculeExample && new RegExp(`^${matriculeExample.slice(0, 4)}L\\d{3}$`).test(matricule.trim().toUpperCase());
  const emailValid = STAFF_EMAIL.test(email.trim());
  const formReady = tab === "STUDENTS"
    ? !!firstName.trim() && !!lastName.trim() && matriculeValid && !!program
    : !!name.trim() && emailValid && (staffRole !== "ADMIN" || managedProgramIds.length > 0);
  const match = (text: string) => text.toLowerCase().includes(query.toLowerCase());
  const currentYear = academicData?.years.find((y) => y.id === academicData.current.yearId)?.label;
  const levelForBatch = (id: string) => {
    const batch = academicData?.batches.find((b) => b.id === id);
    const intakeYear = academicData?.years.find((y) => y.id === batch?.yearId)?.label;
    return intakeYear && currentYear ? levelInYear(intakeYear, currentYear) : null;
  };
  // Cohort label and its level in the current academic year (admitted in I → L(Y − I + 1)).
  const batchLabel = (id: string) => {
    const batch = academicData?.batches.find((b) => b.id === id);
    const level = levelForBatch(id);
    return batch ? `${batch.label}${level ? ` · L${level}` : ""}` : tr("Not assigned", "Non attribuée");
  };
  const intakeLabelForBatch = (id: string) => {
    const batch = academicData?.batches.find((item) => item.id === id);
    return academicData?.years.find((year) => year.id === batch?.yearId)?.label ?? "";
  };
  const admissionGroups = [...new Set(batchOptions.map((batch) => batch.yearId))]
    .map((yearId) => ({
      yearId,
      label: academicData?.years.find((year) => year.id === yearId)?.label ?? tr("Unknown admission year", "Année d'admission inconnue"),
      batches: batchOptions.filter((batch) => batch.yearId === yearId),
      studentCount: (data?.students ?? []).filter((student) => batchOptions.some((batch) => batch.yearId === yearId && batch.id === student.batchId)).length,
    }))
    .sort((a, b) => b.label.localeCompare(a.label));
  const admissionBatches = batchOptions.filter((batch) => batch.yearId === selectedAdmissionYearId);
  const availableStudyYears = (academicData?.years ?? []).filter((year) =>
    admissionBatches.some((batch) => {
      const program = academicData?.programs.find((p) => p.id === batch.programId);
      const intakeYear = academicData?.years.find((item) => item.id === batch.yearId);
      const level = intakeYear ? levelInYear(intakeYear.label, year.label) : 0;
      return !!program && level >= 1 && level <= program.durationYears;
    }),
  );
  const yearBatches = admissionBatches.filter((batch) => {
    const program = academicData?.programs.find((p) => p.id === batch.programId);
    const intakeYear = academicData?.years.find((year) => year.id === batch.yearId);
    const studyYear = academicData?.years.find((year) => year.id === selectedStudyYearId);
    const level = intakeYear && studyYear ? levelInYear(intakeYear.label, studyYear.label) : 0;
    return !!program && level >= 1 && level <= program.durationYears;
  });
  const fieldPrograms = [...new Set(yearBatches.map((batch) => batch.programId))]
    .map((id) => academicData?.programs.find((program) => program.id === id))
    .filter((program): program is Program => !!program);
  const selectedRosterBatch = yearBatches.find((batch) => batch.programId === selectedFieldProgramId);
  const selectedRosterLevel = selectedRosterBatch ? (() => {
    const intakeYear = academicData?.years.find((year) => year.id === selectedRosterBatch.yearId);
    const studyYear = academicData?.years.find((year) => year.id === selectedStudyYearId);
    return intakeYear && studyYear ? levelInYear(intakeYear.label, studyYear.label) : null;
  })() : null;
  const selectedStudyYearLabel = academicData?.years.find((year) => year.id === selectedStudyYearId)?.label;
  const startEdit = (s: StudentRecord) => {
    setEditing(editing === s.id ? "" : s.id);
    setEditName(s.name);
    setEditMatricule(s.matricule);
    setEditBatchId(s.batchId);
    setEditSection(s.section ?? "");
  };
  // Each student's own class stream (chosen at registration); the programme language is only the default.
  const streamOf = (s: StudentRecord) => s.section ?? academicData?.programs.find((p) => p.id === s.programId)?.language ?? "UNASSIGNED";
  const streamLabel = (v: string) => ({ ALL: tr("All streams", "Toutes les sections"), ANGLOPHONE: tr("Anglophone", "Anglophone"), FRANCOPHONE: tr("Francophone", "Francophone"), UNASSIGNED: tr("Stream not set", "Section non définie") } as Record<string, string>)[v] ?? v;
  const rosterStudents = (data?.students ?? []).filter((s) =>
    !isAdmin || (
      !!selectedRosterBatch &&
      s.batchId === selectedRosterBatch.id &&
      (!s.joinedYearId || !selectedStudyYearLabel ||
        yearStart(academicData?.years.find((year) => year.id === s.joinedYearId)?.label ?? "") <= yearStart(selectedStudyYearLabel))
    ));
  const streamCounts = rosterStudents.reduce<Record<string, number>>((acc, s) => ({ ...acc, [streamOf(s)]: (acc[streamOf(s)] ?? 0) + 1 }), {});
  const streamItems = ["ALL", ...["ANGLOPHONE", "FRANCOPHONE", "UNASSIGNED"].filter((v) => streamCounts[v])];
  const filteredStudents = rosterStudents.filter((s) =>
    match(`${s.name} ${s.matricule} ${s.email ?? ""}`) && (!isAdmin || selectedStream === "ALL" || streamOf(s) === selectedStream));

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {isAdmin && (
        <>
          <Chips items={["STUDENTS", "STAFF"] as Tab[]} labels={{ STUDENTS: tr("Students", "Étudiants"), STAFF: tr("Staff", "Personnel") }} value={tab} onChange={setTab} />
          {/* Each action names what it adds, and says "close" while its form is open. */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 16 }}>
            <Link onPress={() => setAddOpen(!addOpen)}>
              {addOpen
                ? tr("Close the form", "Fermer le formulaire")
                : tab === "STAFF"
                  ? tr("Invite a staff member ›", "Inviter un membre du personnel ›")
                  : tr("Add a student record ›", "Ajouter un dossier étudiant ›")}
            </Link>
            {tab === "STUDENTS" && (
              <Link onPress={() => setBatchOpen(!batchOpen)}>{batchOpen ? tr("Close the batch form", "Fermer le formulaire de promotion") : tr("Create an admission batch ›", "Créer une promotion d'admission ›")}</Link>
            )}
          </View>
        </>
      )}
      {(tab === "STAFF" || !isAdmin) && (
        <Field
          label={tab === "STAFF" ? tr("Search staff name or email", "Rechercher un membre du personnel par nom ou e-mail") : tr("Search matricule, name or email", "Rechercher par matricule, nom ou e-mail")}
          value={query}
          onChange={setQuery}
        />
      )}
      {isAdmin && batchOpen && (
        <Card tone="soft">
          <Heading icon="people-outline">{tr("Create an admission batch", "Créer une promotion d'admission")}</Heading>
          {programOptions.length > 1 && (
            <Chips
              items={programOptions.map((p) => p.id)}
              labels={Object.fromEntries(programOptions.map((p) => [p.id, p.code]))}
              value={batchProgram?.id ?? ""}
              onChange={(id) => { setBatchProgramId(id); setBatchYearId(""); }}
            />
          )}
          <Body small>{tr("Admission academic year", "Année académique d'admission")}</Body>
          <Chips
            items={batchYears.map((y) => y.id)}
            labels={Object.fromEntries(batchYears.map((y) => [y.id, y.label]))}
            value={batchYearId || batchYears[0]?.id || ""}
            onChange={setBatchYearId}
          />
          <Field label={tr("Batch name (optional)", "Nom de la promotion (facultatif)")} value={newBatchLabel} onChange={setNewBatchLabel} placeholder={`${batchProgram?.code ?? tr("PROGRAMME", "PROGRAMME")}-${new Date().getFullYear()}`} />
          <Button
            label={tr("Create student batch", "Créer la promotion d'étudiants")}
            disabled={busy || !batchProgram || !(batchYearId || batchYears[0]?.id)}
            onPress={() =>
              run(
                () => academicApi.createBatch(batchProgram!.id, batchYearId || batchYears[0]!.id, newBatchLabel.trim() || undefined),
                tr("Admission batch created. Add students to this batch as they arrive.", "Promotion d'admission créée. Ajoutez des étudiants à cette promotion à mesure de leur arrivée."),
                () => { setNewBatchLabel(""); setBatchOpen(false); return reload(); },
              )
            }
          />
        </Card>
      )}
      {isAdmin && addOpen && (
        <Card tone="soft">
          <Heading icon="person-add-outline">{tab === "STAFF" ? tr("Invite a staff member", "Inviter un membre du personnel") : tr("Add an institutional student record", "Ajouter un dossier étudiant institutionnel")}</Heading>
          {tab === "STAFF" ? (
            <Field label={tr("Full name", "Nom complet")} value={name} onChange={setName} />
          ) : (
            <>
              <Field label={tr("First name", "Prénom")} value={firstName} onChange={setFirstName} />
              <Field label={tr("Last name", "Nom")} value={lastName} onChange={setLastName} />
              <Field label={tr("Matricule", "Matricule")} value={matricule} onChange={setMatricule} placeholder={matriculeExample || "2425L001"} />
              {!!matricule.trim() && !matriculeValid && (
                <Body small>{tr(`Use the matricule format for ${admissionYear}, for example ${matriculeExample || "2425L001"}.`, `Utilisez le format de matricule de ${admissionYear}, par exemple ${matriculeExample || "2425L001"}.`)}</Body>
              )}
            </>
          )}
          {tab === "STUDENTS" && programOptions.length > 1 && (
            <>
              <Body small>{tr("Programme", "Programme")}</Body>
              <Chips
                items={programOptions.map((p) => p.id)}
                labels={Object.fromEntries(programOptions.map((p) => [p.id, p.code]))}
                value={program?.id ?? ""}
                onChange={setSelectedProgramId}
              />
            </>
          )}
          {tab === "STUDENTS" && program && (
            <>
              <Body small>{tr(`Year of admission (cohorts following ${program.code})`, `Année d'admission (promotions suivant ${program.code})`)}</Body>
              <Chips items={program.intakes} value={intake} onChange={setIntake} />
            </>
          )}
          {tab === "STUDENTS" && (
            <Body small>{tr("No email is entered: the student gives a working one when creating their account, and confirms it with a code.", "Aucun e-mail n'est saisi : l'étudiant en fournit un valide lors de la création de son compte et le confirme avec un code.")}</Body>
          )}
          {tab === "STAFF" && (
            <>
              <Field label={tr("Institutional email", "Courriel institutionnel")} value={email} onChange={setEmail} email placeholder="name@saintjeaningenieur.org" />
              {!!email && !emailValid && <Body small>{tr("Use an @saintjeaningenieur.org address.", "Utilisez une adresse @saintjeaningenieur.org.")}</Body>}
              <Chips items={STAFF} labels={ROLE_LABEL} value={staffRole} onChange={(role) => { setStaffRole(role); setManagedProgramIds([]); setInviteLimits(NO_LIMITS); }} />
              {staffRole === "ADMIN" && (
                <>
                  <Body small>{tr("Programmes this administrator may manage", "Programmes que cet administrateur peut gérer")}</Body>
                  <Chips
                    items={programOptions.map((p) => p.id)}
                    labels={Object.fromEntries(programOptions.map((p) => [p.id, p.code]))}
                    selected={managedProgramIds}
                    onChange={(id) => setManagedProgramIds(managedProgramIds.includes(id) ? managedProgramIds.filter((p) => p !== id) : [...managedProgramIds, id])}
                  />
                  <AdminScopePicker programIds={managedProgramIds} value={inviteLimits} onChange={setInviteLimits} />
                </>
              )}
            </>
          )}
          <Button
            label={tab === "STAFF" ? tr("Send staff invitation", "Envoyer l'invitation au personnel") : tr("Add student record", "Ajouter le dossier de l'étudiant")}
            disabled={busy || !formReady}
            onPress={() =>
              run(
                () =>
                  tab === "STAFF"
                    ? usersApi.invite(name, email, staffRole, staffRole === "ADMIN" ? scopeOf(managedProgramIds, inviteLimits) : undefined)
                    : studentsApi.import([
                        { firstName: firstName.trim(), lastName: lastName.trim(), matricule: matricule.trim().toUpperCase(), programme: program?.code, intake: admissionYear },
                      ]),
                tab === "STAFF"
                  ? tr("Invitation queued. The staff member must verify their email and choose a password.", "Invitation mise en file d'attente. Le membre du personnel doit vérifier son adresse e-mail et choisir un mot de passe.")
                  : tr(`Student record added. Give ${firstName.trim()} ${lastName.trim()} the matricule ${matricule.trim().toUpperCase()}: they create their account with it, their name and a working email.`, `Dossier étudiant ajouté. Communiquez à ${firstName.trim()} ${lastName.trim()} le matricule ${matricule.trim().toUpperCase()} : l'étudiant crée son compte avec ce matricule, son nom et une adresse e-mail valide.`),
                () => {
                  setName("");
                  setFirstName("");
                  setLastName("");
                  setEmail("");
                  setMatricule("");
                  setManagedProgramIds([]);
                  setInviteLimits(NO_LIMITS);
                  return reload();
                },
              )
            }
          />
        </Card>
      )}

      {tab === "STUDENTS" && (
        <>
          {isAdmin && (
            <>
              <Section>{tr("Students by admission batch", "Étudiants par promotion d'admission")}</Section>
              <Body small>{tr("Choose the admission year, the academic year and the field. The class then lists its students, split by language stream.", "Choisissez l'année d'admission, l'année académique et la filière. La classe affiche alors ses étudiants, répartis par section.")}</Body>
              {admissionGroups.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Chips
                  items={admissionGroups.map((group) => group.yearId)}
                  labels={Object.fromEntries(admissionGroups.map((group) => [group.yearId, tr(`${group.label} · ${group.batches.length} classes · ${group.studentCount} students`, `${group.label} · ${group.batches.length} classes · ${group.studentCount} étudiants`)]))}
                  value={selectedAdmissionYearId}
                  onChange={(id) => {
                    setSelectedAdmissionYearId(id);
                    setSelectedStream("ALL");
                    setSelectedStudyYearId("");
                    setSelectedFieldProgramId("");
                  }}
                />
                </ScrollView>
              ) : (
                <Info title={tr("No admission batches yet", "Aucune promotion d'admission pour le moment")} text={tr("Create a batch or import the official student records to populate this dashboard.", "Créez une promotion ou importez les dossiers officiels des étudiants pour alimenter ce tableau de bord.")} />
              )}
              {!!selectedAdmissionYearId && (
                <>
                  <Body small>{tr("Academic year", "Année académique")}</Body>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    <Chips
                      items={availableStudyYears.map((year) => year.id)}
                      labels={Object.fromEntries(availableStudyYears.map((year) => [year.id, year.label]))}
                      value={selectedStudyYearId}
                      onChange={(id) => {
                        setSelectedStudyYearId(id);
                        setSelectedFieldProgramId("");
                        setSelectedStream("ALL");
                      }}
                    />
                  </ScrollView>
                </>
              )}
              {!!selectedStudyYearId && fieldPrograms.length > 0 && (
                <>
                  <Body small>{tr("Field of study", "Filière")}</Body>
                  <Chips
                    items={fieldPrograms.map((p) => p.id)}
                    labels={Object.fromEntries(fieldPrograms.map((p) => [p.id, `${p.field || p.name} · ${p.code}`]))}
                    value={selectedFieldProgramId}
                    onChange={(id) => { setSelectedFieldProgramId(id); setSelectedStream("ALL"); }}
                  />
                </>
              )}
              {!!selectedStudyYearId && fieldPrograms.length === 0 && (
                <Info title={tr("No fields in this year", "Aucune filière cette année")} text={tr("No programme of this admission year is running in the selected academic year.", "Aucune filière de cette année d'admission n'est en cours dans l'année académique sélectionnée.")} />
              )}
              {selectedRosterBatch && (
                <Card tone="blue">
                  <Heading icon="people-outline" white>
                    {`${academicData?.programs.find((p) => p.id === selectedRosterBatch.programId)?.field || academicData?.programs.find((p) => p.id === selectedRosterBatch.programId)?.name || tr("Student class", "Classe d'étudiants")} · ${selectedRosterLevel ? tr(`Level ${selectedRosterLevel}`, `Niveau ${selectedRosterLevel}`) : tr("Select a level", "Sélectionnez un niveau")}`}
                  </Heading>
                  <Body small white>{`${selectedRosterBatch.label} · ${academicData?.years.find((year) => year.id === selectedStudyYearId)?.label ?? ""}`}</Body>
                </Card>
              )}
              {selectedRosterBatch && rosterStudents.length > 0 && (
                <>
                  <Body small>{tr("Language stream", "Section linguistique")}</Body>
                  <Chips
                    items={streamItems}
                    labels={Object.fromEntries(streamItems.map((v) => [v, `${streamLabel(v)} · ${v === "ALL" ? rosterStudents.length : streamCounts[v]}`]))}
                    value={selectedStream}
                    onChange={setSelectedStream}
                  />
                </>
              )}
            </>
          )}
          {(!isAdmin || selectedRosterBatch) && (
            <>
              <Field label={tr("Search matricule, name or email", "Rechercher par matricule, nom ou e-mail")} value={query} onChange={setQuery} />
              <Body small>{tr(`${filteredStudents.length} student${filteredStudents.length === 1 ? "" : "s"} in this roster`, `${filteredStudents.length} étudiant${filteredStudents.length === 1 ? "" : "s"} dans cette liste`)}</Body>
            </>
          )}
          {(!isAdmin || selectedRosterBatch) && filteredStudents.map((s) => (
            <Card key={s.id}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <ProfileAvatar name={s.name} picture={s.profilePicture} />
                <View style={{ flex: 1 }}>
                  <Heading icon="person-outline">{s.name}</Heading>
                </View>
              </View>
              <Body small>
                {s.matricule} · {batchLabel(s.batchId)} · {streamLabel(streamOf(s))}
              </Body>
              {isAdmin && <Pair label={tr("Account", "Compte")} value={s.accountStatus === "NOT_REGISTERED" ? tr("Not registered", "Non inscrit") : (s.accountStatus ?? "")} />}
              <Pair label={tr("Enrolment", "Inscription")} value={enrolmentLabel(s.enrolmentStatus)} />
              <Pair label={tr("Status publication", "Publication du statut")} value={s.statusPublication === "PUBLISHED" ? tr("Published", "Publié") : tr("Not published", "Non publié")} />
              <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
                {isAdmin && s.accountId && (
                  <Link
                    onPress={() =>
                      run(() => usersApi.setEnabled(s.accountId!, s.accountStatus !== "ACTIVE"), tr("Account access updated.", "Accès au compte mis à jour."), reload)
                    }
                  >
                    {s.accountStatus === "ACTIVE" ? tr("Disable account", "Désactiver le compte") : tr("Re-enable account", "Réactiver le compte")}
                  </Link>
                )}
                {isAdmin && (
                  <Link onPress={() => setTranscriptsOf(transcriptsOf === s.id ? "" : s.id)}>{transcriptsOf === s.id ? tr("Close transcripts", "Fermer les relevés") : tr("Transcripts", "Relevés de notes")}</Link>
                )}
                <Link onPress={() => startEdit(s)}>{editing === s.id ? tr("Close", "Fermer") : isAdmin ? tr("Edit record", "Modifier le dossier") : tr("Academic status", "Statut académique")}</Link>
              </View>
              {isAdmin && transcriptsOf === s.id && <StudentTranscripts student={s} onSaved={reload} />}
              {editing === s.id && (
                <>
                  {isAdmin && (
                    <>
                      <Field label={tr("Full name", "Nom complet")} value={editName} onChange={setEditName} />
                      <Field label={tr("Matricule", "Matricule")} value={editMatricule} onChange={(value) => setEditMatricule(value.toUpperCase())} />
                      {!!editMatricule && !matriculeMatchesIntake(editMatricule, intakeLabelForBatch(editBatchId)) && (
                        <Body small>{tr(`Use the matricule format for ${intakeLabelForBatch(editBatchId)} (for example ${matriculeExampleForIntake(intakeLabelForBatch(editBatchId))}).`, `Utilisez le format de matricule de ${intakeLabelForBatch(editBatchId)} (par exemple ${matriculeExampleForIntake(intakeLabelForBatch(editBatchId))}).`)}</Body>
                      )}
                      {!!s.email && <Body small>{tr(`Verified email: ${s.email}`, `Courriel vérifié : ${s.email}`)}</Body>}
                      <Body small>{tr("Batch", "Promotion")}</Body>
                      <Chips
                        items={batchOptions.filter((b) => b.programId === s.programId).map((b) => b.id)}
                        labels={Object.fromEntries(batchOptions.map((b) => [b.id, batchLabel(b.id)]))}
                        value={editBatchId}
                        onChange={setEditBatchId}
                      />
                      <Body small>{tr("Language stream (sets the language of the student's documents and emails)", "Section linguistique (fixe la langue des documents et e-mails de l'étudiant)")}</Body>
                      <Chips items={STREAMS} labels={{ ANGLOPHONE: streamLabel("ANGLOPHONE"), FRANCOPHONE: streamLabel("FRANCOPHONE") }} value={editSection} onChange={setEditSection} />
                      <Button
                        label={tr("Save student record", "Enregistrer le dossier de l'étudiant")}
                        icon="save-outline"
                        disabled={
                          busy ||
                          !editName.trim() ||
                          (editMatricule !== s.matricule && !matriculeMatchesIntake(editMatricule, intakeLabelForBatch(editBatchId)))
                        }
                        onPress={() =>
                          run(
                            () => studentsApi.update(s.id, {
                              name: editName,
                              batchId: editBatchId,
                              ...(editSection && editSection !== s.section ? { section: editSection } : {}),
                              ...(editMatricule !== s.matricule ? { matricule: editMatricule.trim().toUpperCase() } : {}),
                            }),
                            tr("Student record saved.", "Dossier de l'étudiant enregistré."),
                            reload,
                          )
                        }
                      />
                    </>
                  )}
                  <Body small>{tr("Enrolment status (independent of account access)", "Statut d'inscription (indépendant de l'accès au compte)")}</Body>
                  <Chips
                    items={[...ENROLMENT]}
                    labels={{ ACTIVE: enrolmentLabel("ACTIVE"), SUSPENDED: enrolmentLabel("SUSPENDED"), WITHDRAWN: enrolmentLabel("WITHDRAWN") }}
                    value={s.enrolmentStatus}
                    onChange={(status) => run(() => studentsApi.update(s.id, { enrolmentStatus: status }), tr("Enrolment updated.", "Inscription mise à jour."), reload)}
                  />
                  <Button
                    secondary
                    label={s.statusPublication === "PUBLISHED" ? tr("Academic status published", "Statut académique publié") : tr("Publish academic status", "Publier le statut académique")}
                    disabled={busy || s.statusPublication === "PUBLISHED"}
                    onPress={() => run(() => studentsApi.update(s.id, { statusPublished: true }), tr("Academic status published.", "Statut académique publié."), reload)}
                  />
                </>
              )}
            </Card>
          ))}
        </>
      )}

      {tab === "STAFF" &&
        (data?.staff ?? [])
          .filter((u) => match(`${u.name} ${u.email}`))
          .map((u) => (
            <Card key={u.id}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <ProfileAvatar name={u.name} picture={u.profilePicture} />
                <View style={{ flex: 1 }}>
                  <Heading icon="briefcase-outline">{u.name}</Heading>
                </View>
              </View>
              <Body small>
                {u.email} · {ROLE_LABEL[u.role]}
              </Body>
              <Tag value={u.invitationActive ? "PENDING" : u.status} label={u.invitationActive ? tr("INVITED", "INVITÉ") : undefined} />
              {u.role === "ADMIN" && (
                <>
                  <Body small>
                    {u.managedProgramIds === null
                      ? tr("Manages every programme (first administrator account)", "Gère tous les programmes (premier compte administrateur)")
                      : tr(`Manages: ${managedNames(u.managedProgramIds) || "no programme yet"}`, `Gère : ${managedNames(u.managedProgramIds) || "aucun programme pour le moment"}`)}
                  </Body>
                  {!!limitNames(u.managedLevels, u.managedBatchIds) && (
                    <Body small>{tr(`Limited to: ${limitNames(u.managedLevels, u.managedBatchIds)}`, `Limité à : ${limitNames(u.managedLevels, u.managedBatchIds)}`)}</Body>
                  )}
                  {scopeUserId === u.id ? (
                    <>
                      <Chips
                        items={programOptions.map((p) => p.id)}
                        labels={Object.fromEntries(programOptions.map((p) => [p.id, p.code]))}
                        selected={scopeProgramIds}
                        onChange={(id) => setScopeProgramIds(scopeProgramIds.includes(id) ? scopeProgramIds.filter((p) => p !== id) : [...scopeProgramIds, id])}
                      />
                      <AdminScopePicker programIds={scopeProgramIds} value={scopeLimits} onChange={setScopeLimits} />
                      <Button
                        label={tr("Save access", "Enregistrer l'accès")}
                        disabled={busy || scopeProgramIds.length === 0}
                        onPress={() => run(() => usersApi.setManagedPrograms(u.id, scopeOf(scopeProgramIds, scopeLimits)), tr("Administrator access updated.", "Accès de l'administrateur mis à jour."), () => { setScopeUserId(""); return reload(); })}
                      />
                      <Link onPress={() => setScopeUserId("")}>{tr("Cancel", "Annuler")}</Link>
                    </>
                  ) : (
                    <Link onPress={() => { setScopeUserId(u.id); setScopeLimits({ levels: u.managedLevels ?? [], batchIds: u.managedBatchIds ?? [] }); setScopeProgramIds(u.managedProgramIds?.filter((id) => allowedProgramIds.includes(id)) ?? programOptions.map((p) => p.id)); }}>{tr("Manage programmes, levels and batches", "Gérer les programmes, niveaux et promotions")}</Link>
                  )}
                </>
              )}
              {u.verified && u.id !== me.user.id && (
                <Link onPress={() => run(() => usersApi.setEnabled(u.id, u.status !== "ACTIVE"), tr("Staff account access updated.", "Accès au compte du personnel mis à jour."), reload)}>
                  {u.status === "ACTIVE" ? tr("Disable account", "Désactiver le compte") : tr("Re-enable account", "Réactiver le compte")}
                </Link>
              )}
            </Card>
          ))}

      {isAdmin && (
        <>
          <Button secondary label={tr("Import official student CSV", "Importer le CSV officiel des étudiants")} icon="cloud-upload-outline" onPress={() => setImportOpen(!importOpen)} />
          {importOpen && (
            <Card tone="soft">
              <Body small>{tr("Columns: matricule,firstName,lastName[,email,programme,intake,batch,level,courseIds] (or a single name column). The email must be firstname.lastname@saintjeaningenieur.org and is derived from the names when omitted. programme = code (e.g. LP-ADDE); intake = year of admission (e.g. 2025-2026); without intake, level gives the admission year; separate course codes with semicolons.", "Colonnes : matricule,firstName,lastName[,email,programme,intake,batch,level,courseIds] (ou une seule colonne name). L'adresse e-mail doit être prenom.nom@saintjeaningenieur.org et il est déduit des noms s'il est omis. programme = code (p. ex. LP-ADDE) ; intake = année d'admission (p. ex. 2025-2026) ; sans intake, le niveau détermine l'année d'admission ; séparez les codes de cours par des points-virgules.")}</Body>
              {Platform.OS === "web" && (
                <Button
                  secondary
                  label={tr("Choose CSV file", "Choisir un fichier CSV")}
                  onPress={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = ".csv,text/csv";
                    input.onchange = async () => {
                      const file = input.files?.[0];
                      if (file) setCsv(await file.text());
                    };
                    input.click();
                  }}
                />
              )}
              <Field label={tr("CSV contents", "Contenu du CSV")} value={csv} onChange={setCsv} multiline placeholder="matricule,name,programme,intake" />
              <Button
                label={tr("Validate and import records", "Valider et importer les enregistrements")}
                disabled={busy || !csv.trim()}
                onPress={() =>
                  run(async () => {
                    const { imported } = await studentsApi.import(parseStudentCsv(csv));
                    setNotice(tr(`${imported} student records imported.`, `${imported} dossiers d'étudiants importés.`));
                    setCsv("");
                  }, "", reload)
                }
              />
            </Card>
          )}
        </>
      )}
      <Info yellow title={tr("Account access is independent", "L'accès au compte est indépendant")} text={tr("Disabling access never deletes student marks, identity records or audit history.", "La désactivation d'un accès ne supprime jamais les notes, les dossiers d'identité ni le journal d'audit.")} />
    </Screen>
  );
}
