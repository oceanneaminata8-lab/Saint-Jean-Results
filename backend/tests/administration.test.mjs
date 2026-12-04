// Institutional emails, Course Administrator, dynamic courses, rank attestations,
// programme publication and database health.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fixture, expectStatus, SEED_IDS } from "./helpers.mjs";

const S1 = SEED_IDS.semester1;
const S4 = SEED_IDS.pastSemesters[3]; // 2025–2026 semester 2 (S4 of cohort 2024), complete in the seed
const BATCH = SEED_IDS.batch;

test("student emails must be firstname.lastname@saintjeaningenieur.org", async (t) => {
  const f = await fixture(t);
  const u = await f.users();
  const base = { matricule: "2526L001", intake: "2025–2026" };
  for (const email of ["new.student@institutsaintjean.org", "newstudent@saintjeaningenieur.org", "new.student2@saintjeaningenieur.org", "n.s.x@saintjeaningenieur.org"])
    expectStatus(assert, await u.admin.post("/students/import", { records: [{ ...base, name: "New Student", email }] }), 422);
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
  // Derived from the names (accents and spaces handled) when the email is omitted.
  expectStatus(assert, await u.admin.post("/students/import", { records: [{ ...base, firstName: "Jean Paul", lastName: "Mbarga Ékotto" }] }), 200);
  const created = await f.db.collection("students").findOne({ matricule: "2526L001" });
  assert.equal(created.email, "jean-paul.mbarga-ekotto@saintjeaningenieur.org");
  assert.equal(created.name, "Jean Paul Mbarga Ékotto");
  assert.equal(created.joinedYearId, SEED_IDS.year);
  // Visible to the administration immediately, ready to register.
  const listed = (await u.admin.get("/students")).data.find((s) => s.matricule === "2526L001");
  assert.equal(listed.accountStatus, "NOT_REGISTERED");
  assert.ok(listed.courseIds.length > 0);
  expectStatus(
    assert,
    await f.call("POST", "/auth/register", { body: { email: created.email, matricule: "2526L001", batchYear: "2024-2025" } }),
    422,
  );
  const ch = expectStatus(
    assert,
    await f.call("POST", "/auth/register", { body: { email: created.email, matricule: "2526L001", batchYear: "2025-2026" } }),
    200,
  );
  assert.match(ch.developmentCode, /^\d{6}$/);
  expectStatus(assert, await f.call("POST", "/auth/register", { body: { email: "JeanPaul@saintjeaningenieur.org", matricule: "2526L001", batchYear: "2025-2026" } }), 422);
  // The database refuses a malformed student email even if the application were bypassed.
  await assert.rejects(() => f.db.collection("students").updateOne({ _id: "amina" }, { $set: { email: "amina@gmail.com" } }), /validation/i);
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
  // Signing is the administrative body's act.
  expectStatus(assert, await u.officer.patch("/attestations/sign", { ids: list.map((a) => a.id), signatoryTitle: "Director" }), 403);
  expectStatus(assert, await u.admin.patch("/attestations/sign", { ids: list.map((a) => a.id) }), 422);
  expectStatus(assert, await u.admin.patch("/attestations/sign", { ids: list.map((a) => a.id), signatoryTitle: "Director of Academic Affairs" }), 200);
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
