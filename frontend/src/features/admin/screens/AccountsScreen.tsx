// FR4 Student and staff account management (disable / re-enable, never delete),
// FR12 enrolment status, official CSV import and staff invitations.
// The Results Officer opens the same screen limited to academic status (Table 5).
import React, { useState } from "react";
import { Platform, View } from "react-native";
import { Screen } from "../../../ui/Screen";
import { Body, Button, Card, Chips, Field, Heading, Info, Link, Pair, Tag, ui } from "../../../ui/ui";
import { useMe } from "../../../core/auth/AuthContext";
import { useAcademic } from "../../../core/academic/AcademicContext";
import { students as studentsApi, users as usersApi } from "../../../core/api/endpoints";
import { ROLE_LABEL, type Role, type StudentRecord } from "../../../domain/types";
import { useAction, useQuery } from "../../../core/hooks/useApi";
import { parseStudentCsv } from "../../../domain/csv";
import { levelInYear } from "../../../domain/curriculum";
import { isStudentEmail, studentEmailFor } from "../../../domain/marks";

type Tab = "STUDENTS" | "STAFF";
const STAFF: Role[] = ["TEACHER", "RESULTS_OFFICER", "COURSE_ADMIN", "ADMIN"];
const STAFF_EMAIL = /^[^\s@]+@saintjeaningenieur\.org$/i;
const ENROLMENT = ["ACTIVE", "SUSPENDED", "WITHDRAWN"] as const;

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
  const [studentProgramFilter, setStudentProgramFilter] = useState("ALL");
  const [studentBatchFilter, setStudentBatchFilter] = useState("ALL");
  const [studentLevelFilter, setStudentLevelFilter] = useState("ALL");
  const [intake, setIntake] = useState("");
  const [editing, setEditing] = useState("");
  const [editName, setEditName] = useState("");
  const [editBatchId, setEditBatchId] = useState("");
  const { busy, notice, setNotice, run } = useAction();

  const allPrograms = academicData?.programs ?? [];
  const allowedProgramIds = me.user.managedProgramIds && !me.user.managedProgramIds.includes("*")
    ? me.user.managedProgramIds
    : allPrograms.map((p) => p.id);
  const programOptions = allPrograms.filter((p) => allowedProgramIds.includes(p.id));
  const program = programOptions.find((p) => p.id === selectedProgramId) ?? programOptions[0];
  const batchOptions = (academicData?.batches ?? []).filter((b) => allowedProgramIds.includes(b.programId));
  // Students: firstname.lastname@saintjeaningenieur.org, derived from the names unless edited.
  const studentEmail = emailEdited ? email : studentEmailFor(firstName, lastName);
  const emailValid = tab === "STUDENTS" ? isStudentEmail(studentEmail) : STAFF_EMAIL.test(email.trim());
  const formReady = tab === "STUDENTS"
    ? !!firstName.trim() && !!lastName.trim() && !!matricule.trim() && emailValid && !!program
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
    return batch ? `${batch.label}${level ? ` · L${level}` : ""}` : "—";
  };
  const startEdit = (s: StudentRecord) => {
    setEditing(editing === s.id ? "" : s.id);
    setEditName(s.name);
    setEditBatchId(s.batchId);
  };
  const filteredStudents = (data?.students ?? []).filter((s) => {
    const level = levelForBatch(s.batchId);
    return match(`${s.name} ${s.matricule} ${s.email ?? ""}`) &&
      (studentProgramFilter === "ALL" || s.programId === studentProgramFilter) &&
      (studentBatchFilter === "ALL" || s.batchId === studentBatchFilter) &&
      (studentLevelFilter === "ALL" || String(level) === studentLevelFilter);
  });
  const availableBatches = batchOptions.filter((b) => studentProgramFilter === "ALL" || b.programId === studentProgramFilter);
  const availableLevels = [...new Set(availableBatches.map((b) => levelForBatch(b.id)).filter((l): l is number => l !== null))].sort();

  return (
    <Screen loading={loading && !data} error={error} onRefresh={reload} notice={notice} onDismissNotice={() => setNotice("")}>
      <Field label="Search matricule, name or email" value={query} onChange={setQuery} />
      {isAdmin && (
        <View style={ui.between}>
          <Chips items={["STUDENTS", "STAFF"] as Tab[]} labels={{ STUDENTS: "Students", STAFF: "Staff" }} value={tab} onChange={setTab} />
          <Link onPress={() => setAddOpen(!addOpen)}>＋ Add</Link>
        </View>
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
              <Field label="Matricule" value={matricule} onChange={setMatricule} placeholder="ISJ25-LP-0001" />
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
                        { firstName: firstName.trim(), lastName: lastName.trim(), matricule: matricule.trim(), email: studentEmail, programme: program?.code, intake: intake || program?.intakes.at(-1) },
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

      {tab === "STUDENTS" &&
        <>
          {programOptions.length > 1 && (
            <Chips
              items={["ALL", ...programOptions.map((p) => p.id)]}
              labels={{ ALL: "All programmes", ...Object.fromEntries(programOptions.map((p) => [p.id, p.code])) }}
              value={studentProgramFilter}
              onChange={(id) => { setStudentProgramFilter(id); setStudentBatchFilter("ALL"); setStudentLevelFilter("ALL"); }}
            />
          )}
          {availableBatches.length > 1 && (
            <Chips
              items={["ALL", ...availableBatches.map((b) => b.id)]}
              labels={{ ALL: "All batches", ...Object.fromEntries(availableBatches.map((b) => [b.id, batchLabel(b.id)])) }}
              value={studentBatchFilter}
              onChange={setStudentBatchFilter}
            />
          )}
          {availableLevels.length > 1 && (
            <Chips items={["ALL", ...availableLevels.map(String)]} labels={{ ALL: "All levels" }} value={studentLevelFilter} onChange={setStudentLevelFilter} />
          )}
          {filteredStudents.map((s) => (
            <Card key={s.id}>
              <Heading icon="person-outline">{s.name}</Heading>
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
                        disabled={busy}
                        onPress={() =>
                          run(
                            // Keep enrolments of other years untouched.
                            () => studentsApi.update(s.id, { name: editName, batchId: editBatchId }),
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
      }

      {tab === "STAFF" &&
        (data?.staff ?? [])
          .filter((u) => match(`${u.name} ${u.email}`))
          .map((u) => (
            <Card key={u.id}>
              <Heading icon="briefcase-outline">{u.name}</Heading>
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
              <Body small>Columns: matricule,firstName,lastName[,email,programme,intake,batch,level,courseIds] (or a single name column). The email must be firstname.lastname@saintjeaningenieur.org and is derived from the names when omitted. programme = code (e.g. LP-ADDE); intake = year of admission (e.g. 2025–2026); without intake, level gives the admission year; separate course codes with semicolons.</Body>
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
