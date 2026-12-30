// Institutional emails, Course Administrator, dynamic courses, rank attestations,
// programme publication and database health.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, expectStatus, SEED_IDS } from "./helpers.mjs";

const S1 = SEED_IDS.semester1;
const S4 = SEED_IDS.pastSemesters[3]; // 2025–2026 semester 2 (S4 of cohort 2024), complete in the seed
const BATCH = SEED_IDS.batch;

test("student records hold no email; the student proves one when registering", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const base = { matricule: "2526L001", intake: "2025–2026" };
  expectStatus(
    assert,
    await u.admin.post("/students/import", { records: [{ ...base, matricule: "2425L001", name: "Wrong Intake", email: "wrong.intake@saintjeaningenieur.org" }] }),
    422,
  );
  expectStatus(
    assert,
    await u.admin.post("/students/import", { records: [{ ...base, matricule: "ISJ25-LP-0299", name: "Legacy Format", email: "legacy.format@saintjeaningenieur.org" }] }),
    422,
  );
  // The record holds no email: the student proves theirs when registering.
  expectStatus(assert, await u.admin.post("/students/import", { records: [{ ...base, firstName: "Jean Paul", lastName: "Mbarga Ékotto" }] }), 200);
  const created = await f.db.collection("students").findOne({ matricule: "2526L001" });
  assert.equal(created.email, undefined);
  assert.equal(created.name, "Jean Paul Mbarga Ékotto");
  // Joined at admission (the matricule's year), and keeps the courses of every level studied since.
  const intakeYear = await f.db.collection("academicYears").findOne({ label: "2025–2026" });
  assert.equal(created.joinedYearId, intakeYear._id);
  const levelOne = await f.db.collection("courses").distinct("_id", { academicYearId: intakeYear._id, level: 1 });
  assert.ok(levelOne.length > 0 && levelOne.every((id) => created.courseIds.includes(id)), "level 1 courses stay enrolled");
  // Visible to the administration immediately, ready to register.
  const listed = (await u.admin.get("/students")).data.find((s) => s.matricule === "2526L001");
  assert.equal(listed.accountStatus, "NOT_REGISTERED");
  assert.ok(listed.courseIds.length > 0);
  const address = "jean.paul@example.org";
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { batchYear: "2025–2026", section: "ANGLOPHONE", email: address, matricule: "2526L001", name: "Someone Else" } }), 422);
  const ch = expectStatus(
    assert,
    await f.call("POST", "/auth/register", { body: { batchYear: "2025–2026", section: "ANGLOPHONE", email: address, matricule: "2526L001", name: "MBARGA EKOTTO Jean Paul" } }),
    200,
  );
  assert.match(ch.developmentCode, /^\d{6}$/);
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { batchYear: "2025–2026", section: "ANGLOPHONE", email: address, matricule: "2526L999", name: "Jean Paul Mbarga Ékotto" } }), 422);
  // The database refuses a malformed email even if the application were bypassed.
  await assert.rejects(() => f.db.collection("students").updateOne({ _id: "amina" }, { $set: { email: "not-an-email" } }), /validation/i);
  // Staff keep any address of the institution.
  expectStatus(assert, await u.admin.post("/staff/invite", { name: "Exam Office", email: "exams@saintjeaningenieur.org", role: "RESULTS_OFFICER" }), 200);
});

test("profile photos are private to the owner and visible to account administrators", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const photo = "data:image/png;base64,YQ==";
  expectStatus(assert, await u.student.patch("/me/profile-picture", { profilePicture: photo }), 200);
  assert.equal((await u.student.get("/me")).data.user.profilePicture, photo);
  assert.equal((await u.admin.get("/students")).data.find((student) => student.id === "amina").profilePicture, photo);
  expectStatus(assert, await u.teacher.patch("/me/profile-picture", { profilePicture: photo }), 200);
  assert.equal((await u.admin.get("/users?role=TEACHER")).data.find((user) => user.id === "teacher").profilePicture, photo);
  expectStatus(assert, await u.student.patch("/me/profile-picture", { profilePicture: "https://example.com/photo.png" }), 422);
  expectStatus(assert, await u.student.patch("/me/profile-picture", { profilePicture: null }), 200);
  assert.equal((await u.admin.get("/students")).data.find((student) => student.id === "amina").profilePicture, null);
});

test("the Course Administrator manages a dynamic curriculum and course offerings", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const ca = u.courseAdmin;
  const P = SEED_IDS.program;
  // Course Administrator only: not accounts, audit or the academic calendar.
  expectStatus(assert, await ca.get("/users"), 403);
  expectStatus(assert, await ca.post("/years", { label: "2027–2028" }), 403);
  expectStatus(assert, await ca.patch(`/programs/${P}/publication`, { published: true }), 403);
  for (const role of ["teacher", "officer", "student"]) expectStatus(assert, await u[role].post(`/programs/${P}/teaching-units`, { code: "LP316", title: "X", credits: 2, curriculumSemester: 5 }), 403);
  assert.ok((expectStatus(assert, await ca.get("/teachers"), 200)).some((x) => x.id === "teacher"));
  expectStatus(assert, await u.teacher.get("/teachers"), 403);
  // New TU and course in the programme, then opened for the current year (enrols the L3 class).
  expectStatus(assert, await ca.post(`/programs/${P}/teaching-units`, { code: "LP316", title: "Digital Innovation", credits: 2, curriculumSemester: 5 }), 200);
  const TU = `${P}:LP316`;
  expectStatus(assert, await ca.post(`/teaching-units/${TU}/courses`, { code: "INP3296", title: "Mobile Payments", coefficient: 2, hours: { cm: 10, td: 10, tp: 10, ti: 30, total: 60 } }), 200);
  expectStatus(assert, await ca.post(`/teaching-units/${TU}/courses`, { code: "INP3286", title: "Duplicate", coefficient: 1 }), 409);
  const opened = expectStatus(assert, await ca.post("/courses", { code: "INP3296", teachingUnitId: TU, semesterId: S1 }), 200);
  assert.equal(opened.id, "INP3296-2026");
  assert.equal(opened.enrolled, 4);
  assert.deepEqual(opened.batchIds, [BATCH]);
  const openedAssessments = (await ca.get(`/courses?batchId=${BATCH}`)).data.find((course) => course.id === opened.id).assessments;
  assert.deepEqual(openedAssessments.map(({ label, type, weight, method }) => [label, type, weight, method]), [
    ["Medians", "MEDIAN", 0, undefined],
    ["Normal session", "NORMAL_SESSION", 0, undefined],
  ]);
  assert.ok((await f.db.collection("students").findOne({ _id: "amina" })).courseIds.includes("INP3296-2026"));
  assert.ok(!(await f.db.collection("students").findOne({ _id: "brice" })).courseIds.includes("INP3296-2026"));
  expectStatus(assert, await ca.patch("/courses/INP3296-2026", { batchIds: [] }), 200);
  assert.ok(!(await f.db.collection("students").findOne({ _id: "amina" })).courseIds.includes("INP3296-2026"));
  expectStatus(assert, await ca.patch("/courses/INP3296-2026", { batchIds: [BATCH] }), 200);
  assert.ok((await f.db.collection("students").findOne({ _id: "amina" })).courseIds.includes("INP3296-2026"));
  assert.ok((await ca.get(`/courses?batchId=${BATCH}`)).data.some((course) => course.id === "INP3296-2026"));
  expectStatus(assert, await ca.patch(`/teaching-units/${TU}/courses/INP3296`, { coefficient: 3 }), 200);
  assert.equal((await f.db.collection("courses").findOne({ _id: "INP3296-2026" })).coefficient, 3);
  expectStatus(assert, await ca.patch(`/teaching-units/${TU}`, { credits: 3 }), 200);
  assert.equal((await f.db.collection("courses").findOne({ _id: "INP3296-2026" })).teachingUnit.credits, 3);
  // Teachers can be assigned; deletion is refused once a mark exists, allowed before.
  expectStatus(assert, await ca.patch("/courses/INP3296-2026", { teacherIds: ["teacher"] }), 200);
  const rosterWithMarks = await ca.patch("/courses/INP3286-2026", { batchIds: [] });
  assert.equal(rosterWithMarks.status, 409);
  assert.equal(rosterWithMarks.data.error.code, "COURSE_BATCH_HAS_MARKS");
  expectStatus(assert, await ca.del("/courses/INP3286-2026"), 409);
  expectStatus(assert, await u.teacher.del("/courses/INP3296-2026"), 403);
  expectStatus(assert, await ca.del(`/teaching-units/${TU}`), 409);
  const deleted = expectStatus(assert, await ca.del("/courses/INP3296-2026"), 200);
  assert.equal(deleted.unenrolled, 4);
  assert.equal(await f.db.collection("assessments").countDocuments({ courseId: "INP3296-2026" }), 0);
  assert.ok(!(await f.db.collection("students").findOne({ _id: "amina" })).courseIds.includes("INP3296-2026"));
  expectStatus(assert, await ca.del(`/teaching-units/${TU}/courses/INP3296`), 200);
  expectStatus(assert, await ca.del(`/teaching-units/${TU}`), 200);
  assert.ok(await f.db.collection("auditLogs").findOne({ action: "COURSE_DELETED", resourceId: "INP3296-2026" }));
});

test("administrators can be restricted to assigned programmes", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const second = expectStatus(
    assert,
    await u.admin.post("/programs", { code: "LP-SEC", name: "Secure Systems", durationYears: 3, intakes: ["2026–2027"] }),
    200,
  );
  expectStatus(assert, await u.admin.post("/staff/invite", { name: "Scoped Admin", email: "scoped@saintjeaningenieur.org", role: "ADMIN" }), 422);
  expectStatus(
    assert,
    await u.admin.post("/staff/invite", {
      name: "Scoped Admin",
      email: "scoped@saintjeaningenieur.org",
      role: "ADMIN",
      managedProgramIds: [SEED_IDS.program],
    }),
    200,
  );
  const invited = await f.db.collection("users").findOne({ email: "scoped@saintjeaningenieur.org" });
  assert.deepEqual(invited.managedProgramIds, [SEED_IDS.program]);

  const created = expectStatus(
    assert,
    await u.admin.post("/students/import", {
      records: [{
        matricule: "2627L001",
        name: "New Programme Student",
        email: "new.student@saintjeaningenieur.org",
        programme: second.code,
        intake: "2026–2027",
      }],
    }),
    200,
  );
  assert.equal(created.imported, 1);
  const foreign = await f.db.collection("students").findOne({ matricule: "2627L001" });
  await f.db.collection("users").updateOne({ _id: "admin" }, { $set: { managedProgramIds: [SEED_IDS.program] } });

  const scopedAdmin = await f.users();
  const visible = expectStatus(assert, await scopedAdmin.admin.get("/students"), 200);
  assert.ok(visible.every((s) => s.programId === SEED_IDS.program));
  expectStatus(assert, await scopedAdmin.admin.get(`/students?programId=${second.id}`), 403);
  expectStatus(assert, await scopedAdmin.admin.patch(`/students/${foreign._id}`, { name: "Changed" }), 403);
  expectStatus(
    assert,
    await scopedAdmin.admin.post("/students/import", {
      records: [{
        matricule: "2627L002",
        name: "Out of Scope",
        email: "out.scope@saintjeaningenieur.org",
        programme: second.code,
        intake: "2026–2027",
      }],
    }),
    403,
  );
  expectStatus(
    assert,
    await scopedAdmin.admin.post("/staff/invite", {
      name: "Out of Scope Admin",
      email: "outside@saintjeaningenieur.org",
      role: "ADMIN",
      managedProgramIds: [second.id],
    }),
    403,
  );
});

test("programme snapshots are versioned by academic year and preserve prior PDFs", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  expectStatus(assert, await u.admin.patch(`/programs/${SEED_IDS.program}/publication`, { published: true }), 200);
  const first = expectStatus(assert, await u.admin.post(`/programs/${SEED_IDS.program}/versions`, { yearId: SEED_IDS.year }), 200);
  assert.equal(first.revision, 1);
  assert.equal(first.current, true);
  assert.ok(!(await u.admin.get(`/programme-versions/${first.id}`)).data.semesters.some((s) => s.teachingUnits.some((unit) => unit.code === "LP900")));
  const pdf = await u.admin.get(`/programme-versions/${first.id}/programme.pdf`);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.data.subarray(0, 4).toString(), "%PDF");

  expectStatus(
    assert,
    await u.courseAdmin.post(`/programs/${SEED_IDS.program}/teaching-units`, {
      code: "LP900",
      title: "Future Curriculum Unit",
      credits: 2,
      curriculumSemester: 1,
    }),
    200,
  );
  const second = expectStatus(assert, await u.admin.post(`/programs/${SEED_IDS.program}/versions`, { yearId: SEED_IDS.year }), 200);
  assert.equal(second.revision, 2);
  assert.equal(second.current, true);
  assert.equal((await u.admin.get(`/programme-versions/${first.id}`)).data.semesters.some((s) => s.teachingUnits.some((unit) => unit.code === "LP900")), false);
  assert.equal((await u.admin.get(`/programme-versions/${second.id}`)).data.semesters.some((s) => s.teachingUnits.some((unit) => unit.code === "LP900")), true);
  const versions = expectStatus(assert, await u.admin.get(`/programs/${SEED_IDS.program}/versions`), 200);
  assert.equal(versions.length, 2);
  assert.equal(versions.find((version) => version.id === first.id).current, false);
  assert.equal((await u.student.get(`/programs/${SEED_IDS.program}/versions`)).data.length, 2);
  const studentPdf = await u.student.get(`/programme-versions/${second.id}/programme.pdf`);
  assert.equal(studentPdf.status, 200);
  assert.equal(studentPdf.data.subarray(0, 4).toString(), "%PDF");
  expectStatus(assert, await u.admin.patch(`/programs/${SEED_IDS.program}/publication`, { published: false }), 200);
  assert.equal((await u.student.get(`/programs/${SEED_IDS.program}/versions`)).data.length, 2);
  assert.equal((await u.student.get(`/programme-versions/${first.id}/programme.pdf`)).status, 200);
});

test("the administration uploads the official programme PDF of a year; students download that file", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const official = ["%PDF-1.4", "% Official LP-ADDE programme", "%%EOF", ""].join("\n");
  const upload = (as, body, query = `yearId=${SEED_IDS.year}&fileName=LP-ADDE%202025.pdf`) =>
    f.call("POST", `/programs/${SEED_IDS.program}/versions/document?${query}`, { token: as.token, body, headers: { "Content-Type": "application/pdf" } });
  assert.equal((await upload(u.student, official)).status, 403);
  assert.equal((await upload(u.admin, "not a pdf")).status, 422);
  const version = expectStatus(assert, await upload(u.admin, official), 200);
  assert.equal(version.hasDocument, true);
  assert.equal(version.current, true);
  const listed = (await u.student.get(`/programs/${SEED_IDS.program}/versions`)).data.find((v) => v.id === version.id);
  assert.equal(listed.hasDocument, true);
  const file = await u.student.get(`/programme-versions/${version.id}/programme.pdf`);
  assert.equal(file.status, 200);
  assert.equal(file.data.toString(), official);
  assert.match(file.headers.get("content-disposition"), /LP-ADDE 2025\.pdf/);
});

test("rank attestations: issued per class after a complete semester, signed by the Administrator, verifiable", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  // The current semester is not complete: refused.
  const incomplete = await u.officer.post("/attestations/issue", { semesterId: S1, batchId: BATCH });
  assert.equal(incomplete.status, 409);
  assert.equal(incomplete.data.error.code, "SEMESTER_NOT_COMPLETE");
  expectStatus(assert, await u.teacher.post("/attestations/issue", { semesterId: S4, batchId: BATCH }), 403);
  const issued = expectStatus(assert, await u.officer.post("/attestations/issue", { semesterId: S4, batchId: BATCH }), 200);
  assert.equal(issued.issued, 4);
  assert.equal(expectStatus(assert, await u.officer.post("/attestations/issue", { semesterId: S4, batchId: BATCH }), 200).unchanged, 4);
  const list = (await u.officer.get(`/attestations?semesterId=${S4}&batchId=${BATCH}`)).data;
  assert.equal(list.length, 4);
  assert.ok(list.every((a) => a.status === "PENDING_SIGNATURE" && a.upToDate));
  assert.equal((await u.student.get("/students/me/attestations")).data.length, 0);
  // The administrator overview counts what waits for the signature.
  assert.equal(expectStatus(assert, await u.admin.get("/attestations/awaiting-signature"), 200).count, 4);
  expectStatus(assert, await u.officer.get("/attestations/awaiting-signature"), 403);
  // Signing is the administrative body's act.
  expectStatus(assert, await u.officer.patch("/attestations/sign", { ids: list.map((a) => a.id), signatoryTitle: "Director" }), 403);
  expectStatus(assert, await u.admin.patch("/attestations/sign", { ids: list.map((a) => a.id) }), 422);
  expectStatus(assert, await u.admin.patch("/attestations/sign", { ids: list.map((a) => a.id), signatoryTitle: "Director of Academic Affairs" }), 200);
  assert.equal(expectStatus(assert, await u.admin.get("/attestations/awaiting-signature"), 200).count, 0);
  const [mine] = (await u.student.get("/students/me/attestations")).data;
  assert.equal(mine.snapshot.matricule, "ISJ24-LP-0142");
  assert.equal(mine.snapshot.total, 4);
  assert.equal(mine.snapshot.level, 2);
  assert.equal(mine.snapshot.curriculumSemester, 4);
  assert.ok((await u.student.get("/me")).data.notifications.some((n) => n.title === "Your attestation of rank is available"));
  const pdf = await u.student.get(`/attestations/${mine.id}/pdf`);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.data.subarray(0, 4).toString(), "%PDF");
  const other = list.find((a) => a.studentId !== "amina");
  expectStatus(assert, await u.student.get(`/attestations/${other.id}/pdf`), 404);
  const verified = expectStatus(assert, await f.call("GET", `/attestations/verify/${mine.reference}`), 200);
  assert.equal(verified.valid, true);
  assert.equal(verified.signatoryTitle, "Director of Academic Affairs");
  // A forged reference or a tampered document is detected.
  assert.equal((await f.call("GET", "/attestations/verify/SJI-RA-UNKNOWN0000")).data.valid, false);
  await f.db.collection("rankAttestations").updateOne({ _id: mine.id }, { $set: { "snapshot.position": 1 } });
  assert.equal((await f.call("GET", `/attestations/verify/${mine.reference}`)).data.reason, "Signature does not match.");
  await f.db.collection("rankAttestations").updateOne({ _id: mine.id }, { $set: { "snapshot.position": mine.snapshot.position } });
  // A later correction of that semester supersedes the signed attestation.
  const mark = await f.db.collection("marks").findOne({ studentId: "amina", semesterId: S4 });
  expectStatus(assert, await u.officer.patch(`/marks/${mark._id}`, { score: 1, reason: "Verified correction", version: mark.version }), 200);
  assert.equal((await f.call("GET", `/attestations/verify/${mine.reference}`)).data.valid, false);
  assert.equal((await u.student.get("/students/me/attestations")).data.length, 0);
});

test("the database state is reported by the health check", async (t) => {
  const f = await fixture(t);
  const health = expectStatus(assert, await f.call("GET", "/health"), 200);
  assert.equal(health.ok, true);
  assert.equal(health.database.connected, true);
});

test("changing a coefficient, weights or credits makes published results and attestations unofficial", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  expectStatus(assert, await u.officer.post("/attestations/issue", { semesterId: S4, batchId: BATCH }), 200);
  const list = (await u.officer.get(`/attestations?semesterId=${S4}&batchId=${BATCH}`)).data;
  expectStatus(assert, await u.admin.patch("/attestations/sign", { ids: list.map((a) => a.id), signatoryTitle: "Director" }), 200);
  const [mine] = (await u.student.get("/students/me/attestations")).data;
  assert.equal((await f.call("GET", `/attestations/verify/${mine.reference}`)).data.valid, true);
  const final = async () => (await f.db.collection("finalResults").findOne({ studentId: "amina", semesterId: S4 })).status;
  const republish = () => f.db.collection("finalResults").updateMany({ semesterId: S4 }, { $set: { status: "PUBLISHED" } });
  const amina = await f.db.collection("students").findOne({ _id: "amina" });
  const course = await f.db.collection("courses").findOne({ semesterId: S4, _id: { $in: amina.courseIds } });
  // Coefficient of an offering.
  expectStatus(assert, await u.courseAdmin.patch(`/courses/${course._id}`, { coefficient: course.coefficient + 1 }), 200);
  assert.equal(await final(), "DRAFT");
  assert.equal((await f.call("GET", `/attestations/verify/${mine.reference}`)).data.valid, false);
  assert.equal((await u.student.get("/students/me/attestations")).data.length, 0);
  // Saving the same coefficient again, or only assigning teachers, changes nothing.
  await republish();
  expectStatus(assert, await u.courseAdmin.patch(`/courses/${course._id}`, { coefficient: course.coefficient + 1, teacherIds: ["teacher"] }), 200);
  assert.equal(await final(), "PUBLISHED");
  // Teachers propose methods and weights; the Course Administrator approval activates them.
  const assessments = await f.db.collection("assessments").find({ courseId: course._id }).toArray();
  const plan = assessments.map((assessment) => ({
    assessmentId: assessment._id,
    method: assessment.type === "NORMAL_SESSION" ? "Final examination" : "In-class assessment",
    procedure: "Students complete the assessment individually under supervised conditions.",
    weight: assessment.type === "NORMAL_SESSION" ? 60 : assessment.order === 0 ? 40 : 0,
  }));
  expectStatus(assert, await u.teacher.post(`/courses/${course._id}/assessment-proposal`, { assessments: plan }), 200);
  assert.equal(await final(), "PUBLISHED");
  expectStatus(assert, await u.courseAdmin.patch(`/courses/${course._id}/assessment-proposal`, { action: "APPROVE" }), 200);
  assert.equal(await final(), "DRAFT");
  const approved = await f.db.collection("assessments").find({ courseId: course._id }).toArray();
  assert.equal(approved.find((assessment) => assessment.type === "CA").weight, 40);
  assert.equal(approved.find((assessment) => assessment.type === "NORMAL_SESSION").method, "Final examination");
  const approvalAudit = await f.db.collection("auditLogs").findOne({ action: "ASSESSMENT_PLAN_APPROVED", resourceId: course._id });
  assert.ok(approvalAudit);
  assert.ok(approvalAudit.newValue.assessments.every((assessment) => assessment.status === "APPROVED" && assessment.reviewedAt));
});

test("legacy Level 3 CA records and marks are preserved when an assessment plan is approved", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const courseId = "INP3286-2026";
  const course = await f.db.collection("courses").findOne({ _id: courseId });
  assert.equal(course.level, 3);
  const slots = await f.db.collection("assessments").find({ courseId }).toArray();
  const medians = slots.find((assessment) => assessment.type === "MEDIAN");
  const normal = slots.find((assessment) => assessment.type === "NORMAL_SESSION");
  assert.ok(medians && normal);
  const originalMarkIds = (await f.db.collection("marks").distinct("_id", { courseId })).sort();
  await f.db.collection("assessments").updateOne(
    { _id: medians._id },
    { $set: { type: "CA", label: "CA 1", weight: 30 } },
  );
  await f.db.collection("assessments").updateOne({ _id: normal._id }, { $set: { order: 2, weight: 70 } });
  await f.db.collection("assessments").insertOne({
    _id: `${courseId}:legacy-ca2`,
    courseId,
    order: 1,
    label: "CA 2",
    type: "CA",
    weight: 0,
  });
  const legacySlots = await f.db.collection("assessments").find({ courseId }).toArray();
  const proposal = legacySlots.map((assessment) => ({
    assessmentId: assessment._id,
    method: assessment.type === "NORMAL_SESSION" ? "Final examination" : "In-class assessment",
    procedure: "Students complete the assessment individually under supervised conditions.",
    weight: assessment.type === "NORMAL_SESSION" ? 70 : assessment.label === "CA 1" ? 30 : 0,
  }));
  expectStatus(assert, await u.teacher.post(`/courses/${courseId}/assessment-proposal`, { assessments: proposal }), 200);
  expectStatus(assert, await u.courseAdmin.patch(`/courses/${courseId}/assessment-proposal`, { action: "APPROVE" }), 200);
  const approvedSlots = await f.db.collection("assessments").find({ courseId }).toArray();
  assert.deepEqual(
    approvedSlots.filter((assessment) => assessment.type === "CA").map((assessment) => assessment.label).sort(),
    ["CA 1", "CA 2"],
  );
  assert.deepEqual((await f.db.collection("marks").distinct("_id", { courseId })).sort(), originalMarkIds);
});

test("administrators can configure class language and maintain unregistered student identity records", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const P = SEED_IDS.program;

  expectStatus(assert, await u.admin.patch(`/programs/${P}/language`, { language: "ANGLOPHONE" }), 200);
  assert.equal((await u.admin.get("/academic")).data.programs.find((program) => program.id === P).language, "ANGLOPHONE");
  expectStatus(assert, await u.courseAdmin.patch(`/programs/${P}/language`, { language: "FRANCOPHONE" }), 403);
  expectStatus(assert, await u.admin.patch(`/programs/${P}/language`, { language: "UNSUPPORTED" }), 422);

  expectStatus(
    assert,
    await u.admin.post("/students/import", {
      records: [{
        matricule: "2526L001",
        firstName: "New",
        lastName: "Student",
        email: "new.student@saintjeaningenieur.org",
        programme: "LP-ADDE",
        intake: "2025–2026",
      }],
    }),
    200,
  );
  const created = (await u.admin.get("/students")).data.find((student) => student.matricule === "2526L001");
  assert.ok(created);
  expectStatus(
    assert,
    await u.admin.patch(`/students/${created.id}`, {
      matricule: "2526L002",
      email: "updated.student@saintjeaningenieur.org",
    }),
    200,
  );
  const updated = (await u.admin.get("/students")).data.find((student) => student.id === created.id);
  assert.equal(updated.matricule, "2526L002");
  assert.equal(updated.email, "updated.student@saintjeaningenieur.org");
  expectStatus(assert, await u.admin.patch(`/students/${created.id}`, { matricule: "2425L002" }), 422);
  expectStatus(assert, await u.admin.patch(`/students/${created.id}`, { email: "not-an-email" }), 422);
  expectStatus(assert, await u.admin.patch("/students/amina", { email: "changed.student@saintjeaningenieur.org" }), 409);

  // The language stream is the student's own: the administrator corrects it, nobody else can.
  expectStatus(assert, await u.admin.patch(`/students/${created.id}`, { section: "FRANCOPHONE" }), 200);
  assert.equal((await u.admin.get("/students")).data.find((student) => student.id === created.id).section, "FRANCOPHONE");
  expectStatus(assert, await u.admin.patch(`/students/${created.id}`, { section: "BILINGUAL" }), 422);
  expectStatus(assert, await u.officer.patch(`/students/${created.id}`, { section: "ANGLOPHONE" }), 403);
});

test("every request the administrator screens make answers", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  for (const path of ["/academic", "/students", "/users", "/courses", "/modification-authorisations", "/enquiries", "/attestations/awaiting-signature", "/audit-logs?limit=300", `/programs/${SEED_IDS.program}/versions`])
    expectStatus(assert, await u.admin.get(path), 200);
});

test("teaching-unit credits follow current offerings; course codes are unique across programmes", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const current = await f.db.collection("courses").findOne({ semesterId: S1, "teachingUnit.id": { $exists: true } });
  const unit = await f.db.collection("teachingUnits").findOne({ _id: current.teachingUnit.id });
  expectStatus(assert, await u.courseAdmin.patch(`/teaching-units/${unit._id}`, { credits: unit.credits + 1 }), 200);
  assert.equal((await f.db.collection("courses").findOne({ _id: current._id })).teachingUnit.credits, unit.credits + 1);
  // Another programme cannot reuse a course code of the institution.
  const other = expectStatus(assert, await u.admin.post("/programs", { code: "LP-NET", name: "Networks", durationYears: 3, intakes: ["2026–2027"] }), 200);
  expectStatus(assert, await u.courseAdmin.post(`/programs/${other.id}/teaching-units`, { code: "NET101", title: "Basics", credits: 3, curriculumSemester: 1 }), 200);
  const clash = await u.courseAdmin.post(`/teaching-units/${other.id}:NET101/courses`, { code: current.code, title: "Same code", coefficient: 1 });
  assert.equal(clash.status, 409);
});

test("only transient database errors are retried at start-up", async () => {
  const { isTransientStartupError } = await import("../src/infrastructure/database/connection.mjs");
  assert.equal(isTransientStartupError({ name: "MongoServerSelectionError" }), true);
  assert.equal(isTransientStartupError({ name: "MongoServerError", code: 13435 }), true);
  assert.equal(isTransientStartupError({ name: "MongoServerError", code: 18, codeName: "AuthenticationFailed" }), false);
  assert.equal(isTransientStartupError({ name: "MongoServerError", code: 11000 }), false);
});

test("an account holding several staff roles acts as one of them per request, never as a role it lacks", async (t) => {
  const f = await fixture(t);
  const { passwordHash } = await import("../src/infrastructure/security/crypto.mjs");
  await f.db.collection("users").insertOne({
    _id: "multi", email: "multi@example.org", name: "Multi Role", role: "ADMIN", roles: ["TEACHER", "RESULTS_OFFICER", "COURSE_ADMIN"],
    status: "ACTIVE", verified: true, tokenVersion: 0, passwordHash: await passwordHash("Multi2026x"), createdAt: new Date(), updatedAt: new Date(),
  });
  const { accessToken: token } = await f.login(["multi@example.org", "Multi2026x"]);
  const me = (await f.call("GET", "/me", { token })).data.user;
  assert.equal(me.role, "ADMIN");
  assert.deepEqual(me.roles, ["ADMIN", "TEACHER", "RESULTS_OFFICER", "COURSE_ADMIN"]);
  assert.equal((await f.call("GET", "/results", { token })).status, 403);
  const asOfficer = { token, headers: { "X-Acting-Role": "RESULTS_OFFICER" } };
  assert.equal((await f.call("GET", "/me", asOfficer)).data.user.role, "RESULTS_OFFICER");
  // Past the role check (422 = the semester is missing, not 403).
  assert.equal((await f.call("GET", "/results", asOfficer)).status, 422);
  // A role the account does not hold is ignored.
  const asStudent = { token, headers: { "X-Acting-Role": "STUDENT" } };
  assert.equal((await f.call("GET", "/me", asStudent)).data.user.role, "ADMIN");
});

test("student reports are filed to the office in charge, and its answer links back to the report", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const filed = expectStatus(assert, await u.student.post("/enquiries", { category: "RECORD", message: "My birth place is misspelled." }), 200);
  assert.equal(filed.office, "ADMIN");
  expectStatus(assert, await u.student.post("/enquiries", { category: "OTHER", message: "x" }), 422);
  // Only the Administrator sees and answers record reports.
  assert.ok((await u.admin.get("/enquiries")).data.some((e) => e.id === filed.id));
  assert.ok(!(await u.officer.get("/enquiries")).data.some((e) => e.id === filed.id));
  assert.ok(!(await u.courseAdmin.get("/enquiries")).data.some((e) => e.id === filed.id));
  expectStatus(assert, await u.officer.patch(`/enquiries/${filed.id}`, { response: "Not mine" }), 404);
  expectStatus(assert, await u.admin.patch(`/enquiries/${filed.id}`, { response: "Corrected in your record." }), 200);
  const note = (await u.student.get("/me")).data.notifications.find((n) => n.kind === "REPORT");
  assert.match(note.title, /^Your record report \(RPT-\d{4}-[A-Z2-9]{6}\) has a response$/);
  assert.deepEqual(note.link, { screen: "ReportIssue", params: { tab: "MINE" } });
});

test("course reports: several courses, an optional proof, a reference and a report form", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const courses = (await u.student.get("/students/me/courses")).data;
  assert.ok(courses.length >= 2);
  const other = await f.db.collection("courses").findOne({ _id: { $nin: courses.map((c) => c.id) } });
  if (other) expectStatus(assert, await u.student.post("/enquiries", { category: "COURSE", courseIds: [courses[0].id, other._id], message: "x" }), 403);
  const filed = expectStatus(assert, await u.student.post("/enquiries", { category: "COURSE", courseIds: [courses[0].id, courses[1].id], message: "Timetable clash." }), 200);
  assert.match(filed.reference, /^RPT-\d{4}-[A-Z2-9]{6}$/);
  const proof = (as, body, type = "image/png", id = filed.id) =>
    f.call("POST", `/enquiries/${id}/attachment?fileName=clash.png`, { token: as.token, body, headers: { "Content-Type": type } });
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
  assert.equal((await proof(u.student, Buffer.from("not an image"))).status, 422);
  assert.equal((await proof(u.other, png)).status, 404);
  expectStatus(assert, await proof(u.student, png), 200);
  assert.equal((await proof(u.student, png)).status, 409);
  const listed = (await u.courseAdmin.get("/enquiries")).data.find((e) => e.id === filed.id);
  assert.deepEqual(listed.courses.map((c) => c.id), [courses[0].id, courses[1].id]);
  assert.equal(listed.attachment.mimeType, "image/png");
  const file = await u.courseAdmin.get(`/enquiries/${filed.id}/attachment`);
  assert.equal(file.status, 200);
  assert.equal(file.headers.get("content-type"), "image/png");
  assert.equal((await u.officer.get(`/enquiries/${filed.id}/attachment`)).status, 404);
  for (const lang of ["en", "fr"]) {
    const form = await u.student.get(`/enquiries/${filed.id}/report.pdf?lang=${lang}`);
    assert.equal(form.status, 200);
    assert.equal(form.data.subarray(0, 5).toString(), "%PDF-");
  }
});
