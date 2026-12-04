// FR4 Student and staff account management (disable / re-enable, never delete),
// FR12 enrolment status, official CSV import and staff invitations.
// The Results Officer opens the same screen limited to academic status (Table 5).
import React, { useState } from "react";
import { Platform, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Field, Heading, Info, Link, Pair, Section, Tag, ui } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { academic as academicApi, students as studentsApi, users as usersApi } from "../../../core/api/endpoints";
import { ROLE_LABEL, type Program, type Role, type StudentRecord } from "../../../domain/types";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { parseStudentCsv } from "../../../domain/csv";
import { levelInYear, matriculeExampleForIntake, yearStart } from "../../../domain/curriculum";
import { isStudentEmail, studentEmailFor } from "../../../domain/marks";
import { ProfileAvatar } from "../../../ui/ProfileAvatar";

type Tab = "STUDENTS" | "STAFF";
const STAFF: Role[] = ["TEACHER", "RESULTS_OFFICER", "COURSE_ADMIN", "ADMIN"];
const STAFF_EMAIL = /^[^\s@]+@saintjeaningenieur\.org$/i;
const ENROLMENT = ["ACTIVE", "SUSPENDED", "WITHDRAWN"] as const;
const matriculeMatchesIntake = (value: string, intakeLabel: string) => {
  const example = matriculeExampleForIntake(intakeLabel);
  return !!example && new RegExp(`^${example.slice(0, -3)}\\d{3}$`).test(value.trim().toUpperCase());
};

export function AccountsScreen() {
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
  const [emailEdited, setEmailEdited] = useState(false);
  const [matricule, setMatricule] = useState("");
  const [staffRole, setStaffRole] = useState<Role>("TEACHER");
  const [selectedProgramId, setSelectedProgramId] = useState("");
  const [managedProgramIds, setManagedProgramIds] = useState<string[]>([]);
  const [scopeUserId, setScopeUserId] = useState("");
  const [scopeProgramIds, setScopeProgramIds] = useState<string[]>([]);
  const [selectedAdmissionYearId, setSelectedAdmissionYearId] = useState("");
  const [selectedClassLanguage, setSelectedClassLanguage] = useState("");
  const [selectedStudyYearId, setSelectedStudyYearId] = useState("");
  const [selectedFieldProgramId, setSelectedFieldProgramId] = useState("");
  const [intake, setIntake] = useState("");
  const [editing, setEditing] = useState("");
  const [editName, setEditName] = useState("");
  const [editMatricule, setEditMatricule] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editBatchId, setEditBatchId] = useState("");
  const { busy, notice, noticeTone, setNotice, run } = useAction();

  const allPrograms = academicData?.programs ?? [];
  const allowedProgramIds = me.user.managedProgramIds && !me.user.managedProgramIds.includes("*")
    ? me.user.managedProgramIds
    : allPrograms.map((p) => p.id);
  const programOptions = allPrograms.filter((p) => allowedProgramIds.includes(p.id));
  const program = programOptions.find((p) => p.id === selectedProgramId) ?? programOptions[0];
  const batchProgram = programOptions.find((p) => p.id === batchProgramId) ?? programOptions[0];
  const batchYears = (academicData?.years ?? []).filter((y) => batchProgram?.intakes.includes(y.label));
  const batchOptions = (academicData?.batches ?? []).filter((b) => allowedProgramIds.includes(b.programId));
  // Students: firstname.lastname@saintjeaningenieur.org, derived from the names unless edited.
  const studentEmail = emailEdited ? email : studentEmailFor(firstName, lastName);
  const admissionYear = intake || program?.intakes.at(-1) || "";
  const matriculeExample = matriculeExampleForIntake(admissionYear);
  const matriculeValid = !!matriculeExample && new RegExp(`^${matriculeExample.slice(0, 4)}L\\d{3}$`).test(matricule.trim().toUpperCase());
  const emailValid = tab === "STUDENTS" ? isStudentEmail(studentEmail) : STAFF_EMAIL.test(email.trim());
  const formReady = tab === "STUDENTS"
    ? !!firstName.trim() && !!lastName.trim() && matriculeValid && emailValid && !!program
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
    return batch ? `${batch.label}${level ? ` · L${level}` : ""}` : "Not assigned";
  };
  const intakeLabelForBatch = (id: string) => {
    const batch = academicData?.batches.find((item) => item.id === id);
    return academicData?.years.find((year) => year.id === batch?.yearId)?.label ?? "";
  };
  const admissionGroups = [...new Set(batchOptions.map((batch) => batch.yearId))]
    .map((yearId) => ({
      yearId,
      label: academicData?.years.find((year) => year.id === yearId)?.label ?? "Unknown admission year",
      batches: batchOptions.filter((batch) => batch.yearId === yearId),
      studentCount: (data?.students ?? []).filter((student) => batchOptions.some((batch) => batch.yearId === yearId && batch.id === student.batchId)).length,
    }))
    .sort((a, b) => b.label.localeCompare(a.label));
  const admissionBatches = batchOptions.filter((batch) => batch.yearId === selectedAdmissionYearId);
  const classLanguages = [...new Set(admissionBatches.map((batch) =>
    academicData?.programs.find((p) => p.id === batch.programId)?.language ?? "UNASSIGNED",
  ))];
  const languageBatches = admissionBatches.filter((batch) =>
    (academicData?.programs.find((p) => p.id === batch.programId)?.language ?? "UNASSIGNED") === selectedClassLanguage,
  );
  const availableStudyYears = (academicData?.years ?? []).filter((year) =>
    languageBatches.some((batch) => {
      const program = academicData?.programs.find((p) => p.id === batch.programId);
      const intakeYear = academicData?.years.find((item) => item.id === batch.yearId);
      const level = intakeYear ? levelInYear(intakeYear.label, year.label) : 0;
      return !!program && level >= 1 && level <= program.durationYears;
    }),
  );
  const yearBatches = languageBatches.filter((batch) => {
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
    setEditEmail(s.email ?? "");
    setEditBatchId(s.batchId);
  };
  const filteredStudents = (data?.students ?? []).filter((s) => {
    return match(`${s.name} ${s.matricule} ${s.email ?? ""}`) &&
      (!isAdmin || (
        !!selectedRosterBatch &&
        s.batchId === selectedRosterBatch.id &&
        (!s.joinedYearId || !selectedStudyYearLabel ||
          yearStart(academicData?.years.find((year) => year.id === s.joinedYearId)?.label ?? "") <= yearStart(selectedStudyYearLabel))
      ));
  });

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} noticeTone={noticeTone} onDismissNotice={() => setNotice("")}>
      {isAdmin && (
        <View style={ui.between}>
          <Chips items={["STUDENTS", "STAFF"] as Tab[]} labels={{ STUDENTS: "Students", STAFF: "Staff" }} value={tab} onChange={setTab} />
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Link onPress={() => setBatchOpen(!batchOpen)}>＋ Create batch</Link>
            <Link onPress={() => setAddOpen(!addOpen)}>＋ Add</Link>
          </View>
        </View>
      )}
      {(tab === "STAFF" || !isAdmin) && (
        <Field
          label={tab === "STAFF" ? "Search staff name or email" : "Search matricule, name or email"}
          value={query}
          onChange={setQuery}
        />
      )}
      {isAdmin && batchOpen && (
        <Card tone="soft">
          <Heading icon="people-outline">Create an admission batch</Heading>
          {programOptions.length > 1 && (
            <Chips
              items={programOptions.map((p) => p.id)}
              labels={Object.fromEntries(programOptions.map((p) => [p.id, p.code]))}
              value={batchProgram?.id ?? ""}
              onChange={(id) => { setBatchProgramId(id); setBatchYearId(""); }}
            />
          )}
          <Body small>Admission academic year</Body>
          <Chips
            items={batchYears.map((y) => y.id)}
            labels={Object.fromEntries(batchYears.map((y) => [y.id, y.label]))}
            value={batchYearId || batchYears[0]?.id || ""}
            onChange={setBatchYearId}
          />
          <Field label="Batch name (optional)" value={newBatchLabel} onChange={setNewBatchLabel} placeholder={`${batchProgram?.code ?? "PROGRAMME"}-${new Date().getFullYear()}`} />
          <Button
            label="Create student batch"
            disabled={busy || !batchProgram || !(batchYearId || batchYears[0]?.id)}
            onPress={() =>
              run(
                () => academicApi.createBatch(batchProgram!.id, batchYearId || batchYears[0]!.id, newBatchLabel.trim() || undefined),
                "Admission batch created. Add students to this batch as they arrive.",
                () => { setNewBatchLabel(""); setBatchOpen(false); return reload(); },
              )
            }
          />
        </Card>
      )}
      {isAdmin && addOpen && (
        <Card tone="soft">
          <Heading icon="person-add-outline">{tab === "STAFF" ? "Invite a staff member" : "Add an institutional student record"}</Heading>
          {tab === "STAFF" ? (
            <Field label="Full name" value={name} onChange={setName} />
          ) : (
            <>
              <Field label="First name" value={firstName} onChange={setFirstName} />
              <Field label="Last name" value={lastName} onChange={setLastName} />
              <Field label="Matricule" value={matricule} onChange={setMatricule} placeholder={matriculeExample || "2425L001"} />
              {!!matricule.trim() && !matriculeValid && (
                <Body small>{`Use the matricule format for ${admissionYear}, for example ${matriculeExample || "2425L001"}.`}</Body>
              )}
            </>
          )}
          {tab === "STUDENTS" && programOptions.length > 1 && (
            <>
              <Body small>Programme</Body>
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
              <Body small>{`Year of admission (cohorts following ${program.code})`}</Body>
              <Chips items={program.intakes} value={intake} onChange={setIntake} />
            </>
          )}
          <Field
            label="Institutional email"
            value={tab === "STUDENTS" ? studentEmail : email}
            onChange={(v) => {
              setEmail(v);
              if (tab === "STUDENTS") setEmailEdited(true);
            }}
            email
            placeholder={tab === "STUDENTS" ? "firstname.lastname@saintjeaningenieur.org" : "name@saintjeaningenieur.org"}
          />
          {!!(tab === "STUDENTS" ? studentEmail : email) && !emailValid && (
            <Body small>
              {tab === "STUDENTS"
                ? "Student emails must be exactly firstname.lastname@saintjeaningenieur.org (compound names joined with hyphens)."
                : "Use an @saintjeaningenieur.org address."}
            </Body>
          )}
          {tab === "STUDENTS" && emailEdited && (
            <Link onPress={() => setEmailEdited(false)}>Use the email derived from the names</Link>
          )}
          {tab === "STAFF" && (
            <>
              <Chips items={STAFF} labels={ROLE_LABEL} value={staffRole} onChange={(role) => { setStaffRole(role); setManagedProgramIds([]); }} />
              {staffRole === "ADMIN" && (
                <>
                  <Body small>Programmes this administrator may manage</Body>
                  <Chips
                    items={programOptions.map((p) => p.id)}
                    labels={Object.fromEntries(programOptions.map((p) => [p.id, p.code]))}
                    selected={managedProgramIds}
                    onChange={(id) => setManagedProgramIds(managedProgramIds.includes(id) ? managedProgramIds.filter((p) => p !== id) : [...managedProgramIds, id])}
                  />
                </>
              )}
            </>
          )}
          <Button
            label={tab === "STAFF" ? "Send staff invitation" : "Add student record"}
            disabled={busy || !formReady}
            onPress={() =>
              run(
                () =>
                  tab === "STAFF"
                    ? usersApi.invite(name, email, staffRole, staffRole === "ADMIN" ? managedProgramIds : undefined)
                    : studentsApi.import([
                        { firstName: firstName.trim(), lastName: lastName.trim(), matricule: matricule.trim().toUpperCase(), email: studentEmail, programme: program?.code, intake: admissionYear },
                      ]),
                tab === "STAFF"
                  ? "Invitation queued. The staff member must verify their email and choose a password."
                  : `Student record added for ${studentEmail}. The student can now create their account with this matricule and email.`,
                () => {
                  setName("");
                  setFirstName("");
                  setLastName("");
                  setEmail("");
                  setEmailEdited(false);
                  setMatricule("");
                  setManagedProgramIds([]);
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
              <Section>Students by admission batch</Section>
              <Body small>Choose an admission batch first, then narrow the roster by class stream, study year and field.</Body>
              {admissionGroups.length ? (
                <Chips
                  items={admissionGroups.map((group) => group.yearId)}
                  labels={Object.fromEntries(admissionGroups.map((group) => [group.yearId, `${group.label} · ${group.batches.length} classes · ${group.studentCount} students`]))}
                  value={selectedAdmissionYearId}
                  onChange={(id) => {
                    setSelectedAdmissionYearId(id);
                    setSelectedClassLanguage("");
                    setSelectedStudyYearId("");
                    setSelectedFieldProgramId("");
                  }}
                />
              ) : (
                <Info title="No admission batches yet" text="Create a batch or import the official student records to populate this dashboard." />
              )}
              {!!selectedAdmissionYearId && (
                <>
                  <Body small>Class stream</Body>
                  <Chips
                    items={classLanguages}
                    labels={{ ANGLOPHONE: "Anglophone", FRANCOPHONE: "Francophone", UNASSIGNED: "Language not assigned" }}
                    value={selectedClassLanguage}
                    onChange={(value) => {
                      setSelectedClassLanguage(value);
                      setSelectedStudyYearId("");
                      setSelectedFieldProgramId("");
                    }}
                  />
                </>
              )}
              {!!selectedClassLanguage && (
                <>
                  <Body small>Academic year</Body>
                  <Chips
                    items={availableStudyYears.map((year) => year.id)}
                    labels={Object.fromEntries(availableStudyYears.map((year) => [year.id, year.label]))}
                    value={selectedStudyYearId}
                    onChange={(id) => {
                      setSelectedStudyYearId(id);
                      setSelectedFieldProgramId("");
                    }}
                  />
                </>
              )}
              {!!selectedStudyYearId && fieldPrograms.length > 0 && (
                <>
                  <Body small>Field of study</Body>
                  <Chips
                    items={fieldPrograms.map((p) => p.id)}
                    labels={Object.fromEntries(fieldPrograms.map((p) => [p.id, `${p.field || p.name} · ${p.code}`]))}
                    value={selectedFieldProgramId}
                    onChange={setSelectedFieldProgramId}
                  />
                </>
              )}
              {!!selectedStudyYearId && fieldPrograms.length === 0 && (
                <Info title="No fields in this year" text="There are no active programme fields for this class stream in the selected academic year." />
              )}
              {selectedRosterBatch && (
                <Card tone="blue">
                  <Heading icon="people-outline" white>
                    {`${academicData?.programs.find((p) => p.id === selectedRosterBatch.programId)?.field || academicData?.programs.find((p) => p.id === selectedRosterBatch.programId)?.name || "Student class"} · ${selectedRosterLevel ? `Level ${selectedRosterLevel}` : "Select a level"}`}
                  </Heading>
                  <Body small white>{`${selectedRosterBatch.label} · ${academicData?.years.find((year) => year.id === selectedStudyYearId)?.label ?? ""}`}</Body>
                </Card>
              )}
            </>
          )}
          {(!isAdmin || selectedRosterBatch) && (
            <>
              <Field label="Search matricule, name or email" value={query} onChange={setQuery} />
              <Body small>{`${filteredStudents.length} student${filteredStudents.length === 1 ? "" : "s"} in this roster`}</Body>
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
                {s.matricule} · {batchLabel(s.batchId)}
              </Body>
              {isAdmin && <Pair label="Account" value={s.accountStatus === "NOT_REGISTERED" ? "Not registered" : (s.accountStatus ?? "")} />}
              <Pair label="Enrolment" value={s.enrolmentStatus} />
              <Pair label="Status publication" value={s.statusPublication === "PUBLISHED" ? "Published" : "Not published"} />
              <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
                {isAdmin && s.accountId && (
                  <Link
                    onPress={() =>
                      run(() => usersApi.setEnabled(s.accountId!, s.accountStatus !== "ACTIVE"), "Account access updated.", reload)
                    }
                  >
                    {s.accountStatus === "ACTIVE" ? "Disable account" : "Re-enable account"}
                  </Link>
                )}
                <Link onPress={() => startEdit(s)}>{editing === s.id ? "Close" : isAdmin ? "Edit record" : "Academic status"}</Link>
              </View>
              {editing === s.id && (
                <>
                  {isAdmin && (
                    <>
                      <Field label="Full name" value={editName} onChange={setEditName} />
                      <Field label="Matricule" value={editMatricule} onChange={(value) => setEditMatricule(value.toUpperCase())} />
                      {!!editMatricule && !matriculeMatchesIntake(editMatricule, intakeLabelForBatch(editBatchId)) && (
                        <Body small>{`Use the matricule format for ${intakeLabelForBatch(editBatchId)} (for example ${matriculeExampleForIntake(intakeLabelForBatch(editBatchId))}).`}</Body>
                      )}
                      <Field label="Institutional email" value={editEmail} onChange={setEditEmail} email editable={!s.accountId} />
                      {s.accountId ? (
                        <Body small>A registered account keeps its verified email. Email changes must go through identity verification.</Body>
                      ) : (
                        !!editEmail && !isStudentEmail(editEmail) && <Body small>Use firstname.lastname@saintjeaningenieur.org.</Body>
                      )}
                      <Body small>Batch</Body>
                      <Chips
                        items={batchOptions.filter((b) => b.programId === s.programId).map((b) => b.id)}
                        labels={Object.fromEntries(batchOptions.map((b) => [b.id, batchLabel(b.id)]))}
                        value={editBatchId}
                        onChange={setEditBatchId}
                      />
                      <Button
                        label="Save student record"
                        icon="save-outline"
                        disabled={
                          busy ||
                          !editName.trim() ||
                          (editMatricule !== s.matricule && !matriculeMatchesIntake(editMatricule, intakeLabelForBatch(editBatchId))) ||
                          (editEmail !== (s.email ?? "") && (Boolean(s.accountId) || !isStudentEmail(editEmail)))
                        }
                        onPress={() =>
                          run(
                            () => studentsApi.update(s.id, {
                              name: editName,
                              batchId: editBatchId,
                              ...(editMatricule !== s.matricule ? { matricule: editMatricule.trim().toUpperCase() } : {}),
                              ...(editEmail !== (s.email ?? "") ? { email: editEmail.trim().toLowerCase() } : {}),
                            }),
                            "Student record saved.",
                            reload,
                          )
                        }
                      />
                    </>
                  )}
                  <Body small>Enrolment status (independent of account access)</Body>
                  <Chips
                    items={[...ENROLMENT]}
                    value={s.enrolmentStatus}
                    onChange={(status) => run(() => studentsApi.update(s.id, { enrolmentStatus: status }), "Enrolment updated.", reload)}
                  />
                  <Button
                    secondary
                    label={s.statusPublication === "PUBLISHED" ? "Academic status published" : "Publish academic status"}
                    disabled={busy || s.statusPublication === "PUBLISHED"}
                    onPress={() => run(() => studentsApi.update(s.id, { statusPublished: true }), "Academic status published.", reload)}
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
              <Tag value={u.status} label={u.invitationActive ? "INVITED" : u.status} />
              {u.role === "ADMIN" && (
                <>
                  <Body small>
                    {u.managedProgramIds === null ? "Unrestricted administrator (legacy/bootstrap account)" : `Managed programmes: ${(u.managedProgramIds ?? []).map((id) => allPrograms.find((p) => p.id === id)?.code ?? id).join(", ") || "none"}`}
                  </Body>
                  {scopeUserId === u.id ? (
                    <>
                      <Chips
                        items={programOptions.map((p) => p.id)}
                        labels={Object.fromEntries(programOptions.map((p) => [p.id, p.code]))}
                        selected={scopeProgramIds}
                        onChange={(id) => setScopeProgramIds(scopeProgramIds.includes(id) ? scopeProgramIds.filter((p) => p !== id) : [...scopeProgramIds, id])}
                      />
                      <Button
                        label="Save programme access"
                        disabled={busy || scopeProgramIds.length === 0}
                        onPress={() => run(() => usersApi.setManagedPrograms(u.id, scopeProgramIds), "Administrator access updated.", () => { setScopeUserId(""); return reload(); })}
                      />
                      <Link onPress={() => setScopeUserId("")}>Cancel</Link>
                    </>
                  ) : (
                    <Link onPress={() => { setScopeUserId(u.id); setScopeProgramIds(u.managedProgramIds?.filter((id) => allowedProgramIds.includes(id)) ?? programOptions.map((p) => p.id)); }}>Manage programme access</Link>
                  )}
                </>
              )}
              {u.verified && u.id !== me.user.id && (
                <Link onPress={() => run(() => usersApi.setEnabled(u.id, u.status !== "ACTIVE"), "Staff account access updated.", reload)}>
                  {u.status === "ACTIVE" ? "Disable account" : "Re-enable account"}
                </Link>
              )}
            </Card>
          ))}

      {isAdmin && (
        <>
          <Button secondary label="Import official student CSV" icon="cloud-upload-outline" onPress={() => setImportOpen(!importOpen)} />
          {importOpen && (
            <Card tone="soft">
              <Body small>Columns: matricule,firstName,lastName[,email,programme,intake,batch,level,courseIds] (or a single name column). The email must be firstname.lastname@saintjeaningenieur.org and is derived from the names when omitted. programme = code (e.g. LP-ADDE); intake = year of admission (e.g. 2025-2026); without intake, level gives the admission year; separate course codes with semicolons.</Body>
              {Platform.OS === "web" && (
                <Button
                  secondary
                  label="Choose CSV file"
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
              <Field label="CSV contents" value={csv} onChange={setCsv} multiline placeholder="matricule,name,email,programme,intake" />
              <Button
                label="Validate and import records"
                disabled={busy || !csv.trim()}
                onPress={() =>
                  run(async () => {
                    const { imported } = await studentsApi.import(parseStudentCsv(csv));
                    setNotice(`${imported} student records imported.`);
                    setCsv("");
                  }, "", reload)
                }
              />
            </Card>
          )}
        </>
      )}
      <Info yellow title="Account access is independent" text="Disabling access never deletes student marks, identity records or audit history." />
    </Screen>
  );
}
