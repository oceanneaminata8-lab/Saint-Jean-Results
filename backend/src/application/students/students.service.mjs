// Use cases: student records and academic status (FR4, FR12), official CSV
// import, and the student's own published results (FR8–FR13, NFR4).
import { requireThat, forbidden } from "../../shared/errors.mjs";
import { boolean, identifier, integer, oneOf, optionalText, studentEmail, studentEmailFor, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { ENROLMENT_STATUSES, PUBLICATION, enrolmentChanges, isMatriculeForIntake, newStudentRecord, visibleEnrolmentStatus } from "../../domain/students/student.mjs";
import { assertIntake, cohortLabel, curriculumSemesterOf, isStudyLevel, levelInYear, yearStart } from "../../domain/academic/curriculum.mjs";
import { parseYearLabel } from "../../domain/academic/academicYear.mjs";
import { toApi } from "../../container.mjs";
import { audit } from "../shared.mjs";

export async function listStudents(ctx, user, query = {}) {
  const { students, courses, users } = ctx.repos;
  const filter = {};
  if (query.batchId) filter.batchId = identifier(query.batchId, "batch");
  if (query.courseId) filter.courseIds = identifier(query.courseId, "course");
  if (query.programId) filter.programId = identifier(query.programId, "programme");
  if (user.role === ROLES.ADMIN && Array.isArray(user.managedProgramIds) && !user.managedProgramIds.includes("*")) {
    const allowed = user.managedProgramIds;
    if (filter.programId) requireThat(allowed.includes(filter.programId), 403, "This programme is outside your administrator scope.");
    else filter.programId = { $in: allowed };
    if (filter.batchId) {
      const batch = await ctx.repos.batches.findById(filter.batchId);
      requireThat(batch && allowed.includes(batch.programId), 403, "This batch is outside your administrator scope.");
    }
  }
  if (user.role === ROLES.TEACHER) {
    const assigned = await courses.idsAssignedTo(user._id);
    if (filter.courseIds) {
      if (!assigned.includes(filter.courseIds)) throw forbidden("This course is not assigned to you.");
    } else filter.courseIds = { $in: assigned };
  }
  // Least privilege (NFR4): teachers receive only what mark entry needs.
  const projection = user.role === ROLES.TEACHER ? { matricule: 1, name: 1, courseIds: 1, enrolmentStatus: 1, batchId: 1 } : undefined;
  const rows = await students.find(filter, { projection, sort: { matricule: 1 } });
  if (user.role !== ROLES.ADMIN) return rows.map(toApi);
  const accounts = await users.find({ studentId: { $in: rows.map((s) => s._id) } }, { projection: { studentId: 1, status: 1, profilePicture: 1 } });
  return rows.map((s) => {
    const account = accounts.find((a) => a.studentId === s._id);
    return {
      ...toApi(s),
      accountId: account?._id ?? null,
      accountStatus: account?.status ?? "NOT_REGISTERED",
      profilePicture: account?.profilePicture ?? null,
    };
  });
}

// Level of a student's cohort in a given academic year (null outside the programme's years).
export async function cohortLevel(ctx, student, yearId, session) {
  const batch = await ctx.repos.batches.findById(student.batchId, { session });
  const [intake, year, program] = await Promise.all([
    batch ? ctx.repos.years.findById(batch.yearId, { session }) : null,
    yearId ? ctx.repos.years.findById(yearId, { session }) : null,
    ctx.repos.programs.findById(student.programId, { session }),
  ]);
  if (!intake || !year) return { level: null, intake: intake?.label ?? null, batch };
  const level = levelInYear(intake.label, year.label);
  return { level: program && isStudyLevel(program, level) ? level : null, intake: intake.label, batch };
}

// Semesters of the current academic year.
async function currentYearSemesterIds(ctx, session) {
  const current = await ctx.repos.semesters.findCurrent({ session });
  return current ? ctx.repos.semesters.distinct("_id", { yearId: current.yearId }, { session }) : [];
}

export async function ownRecord(ctx, user) {
  const student = await ctx.repos.students.findById(user.studentId);
  requireThat(student, 404, "Student record not found.");
  return student;
}

// Results Officer: academic status only (Table 5). Administrator: full record.
export async function updateStudent(ctx, actor, studentId, body) {
  return ctx.tx(async (session) => {
    const { students, batches, courses, users, finalResults } = ctx.repos;
    const student = await students.findById(identifier(studentId, "student"), { session });
    requireThat(student, 404, "Student not found.");
    if (actor.role === ROLES.ADMIN && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*"))
      requireThat(actor.managedProgramIds.includes(student.programId), 403, "This student is outside your administrator scope.");
    if (actor.role !== ROLES.ADMIN && ["name", "courseIds", "batchId", "matricule", "email"].some((f) => body[f] !== undefined))
      throw forbidden("Results Officers can update the academic status only.");
    let changes = {};
    if (body.name !== undefined) changes.name = text(body.name, "name");
    if (body.matricule !== undefined) {
      const targetBatchId = body.batchId === undefined ? student.batchId : identifier(body.batchId, "batch");
      const targetBatch = await batches.findById(targetBatchId, { session });
      const intake = targetBatch && await ctx.repos.years.findById(targetBatch.yearId, { session });
      const matricule = text(body.matricule, "matricule", 50).toUpperCase();
      requireThat(targetBatch && intake && isMatriculeForIntake(matricule, intake.label), 422, `The matricule must match the admission year of the selected batch.`, "INVALID_MATRICULE");
      const existingMatricule = await students.findByMatricule(matricule, { session });
      requireThat(!existingMatricule || existingMatricule._id === student._id, 409, "This matricule already belongs to another student.");
      changes.matricule = matricule;
    }
    if (body.email !== undefined) {
      const address = studentEmail(body.email);
      if (address !== student.email) {
        const account = await users.findOne({ studentId: student._id }, { session });
        requireThat(!account, 409, "A registered student email can only be changed through a verified identity update.");
        const existingStudent = await students.findByEmail(address, { session });
        const existingUser = await users.findByEmail(address, { session });
        requireThat(!existingStudent || existingStudent._id === student._id, 409, "This email already belongs to another student.");
        requireThat(!existingUser, 409, "This email already belongs to another account.");
        changes.email = address;
      }
    }
    if (body.enrolmentStatus !== undefined)
      changes = { ...changes, ...enrolmentChanges(student, oneOf(body.enrolmentStatus, ENROLMENT_STATUSES, "enrolment status")) };
    if (body.statusPublished !== undefined)
      changes.statusPublication = boolean(body.statusPublished, "publication state") ? PUBLICATION.PUBLISHED : PUBLICATION.DRAFT;
    if (body.batchId !== undefined) {
      const batch = await batches.findById(identifier(body.batchId, "batch"), { session });
      requireThat(batch, 422, "Select a valid batch.");
      if (actor.role === ROLES.ADMIN && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*"))
        requireThat(actor.managedProgramIds.includes(batch.programId), 403, "This batch is outside your administrator scope.");
      // A cohort belongs to one programme: the student moves to that programme.
      changes.batchId = batch._id;
      changes.programId = batch.programId;
      if (batch._id !== student.batchId) {
        const current = await ctx.repos.semesters.findCurrent({ session });
        if (current) {
          const currentYearCourses = await courses.find({ academicYearId: current.yearId }, { session });
          const nextBatchCourseIds = new Set(
            (await courses.find({ academicYearId: current.yearId, batchIds: batch._id }, { session })).map((course) => course._id),
          );
          const leavingCourseIds = student.courseIds.filter(
            (courseId) => currentYearCourses.some((course) => course._id === courseId) && !nextBatchCourseIds.has(courseId),
          );
          if (leavingCourseIds.length) {
            const enteredMarks = await ctx.repos.marks.count({ studentId: student._id, courseId: { $in: leavingCourseIds } }, { session });
            requireThat(!enteredMarks, 409, "This student has marks in current-year courses from the existing batch and cannot be moved yet.", "STUDENT_HAS_BATCH_MARKS");
          }
          changes.courseIds = [
            ...student.courseIds.filter((courseId) => !leavingCourseIds.includes(courseId)),
            ...(student.enrolmentStatus === "ACTIVE" ? [...nextBatchCourseIds].filter((courseId) => !student.courseIds.includes(courseId)) : []),
          ];
        }
      }
    }
    if (body.courseIds !== undefined) {
      requireThat(Array.isArray(body.courseIds) && body.courseIds.length <= 150, 422, "Select valid enrolment courses.");
      const ids = [...new Set(body.courseIds.map((c) => identifier(c, "course")))];
      requireThat((await courses.count({ _id: { $in: ids } }, { session })) === ids.length, 422, "Select valid enrolment courses.");
      changes.courseIds = ids;
    }
    const enrolmentChanged =
      (changes.courseIds && JSON.stringify(changes.courseIds) !== JSON.stringify(student.courseIds)) ||
      (changes.enrolmentStatus && changes.enrolmentStatus !== student.enrolmentStatus) ||
      (changes.batchId && changes.batchId !== student.batchId);
    await students.updateById(student._id, changes, { session });
    if (changes.name) await users.updateOne({ studentId: student._id }, { $set: { name: changes.name } }, { session });
    // A changed enrolment changes the ranking population (FR13) — for the current
    // academic year only: published results of past years are never rewritten.
    if (enrolmentChanged) {
      const semesters = await currentYearSemesterIds(ctx, session);
      await finalResults.invalidateStudent(student._id, semesters, { session });
      await finalResults.invalidateRanking(student.batchId, semesters, { session });
      if (changes.batchId) await finalResults.invalidateRanking(changes.batchId, semesters, { session });
    }
    await audit(ctx, session, actor, "STUDENT_RECORD_UPDATED", student._id, student, { ...student, ...changes });
    return { ok: true };
  });
}

// Official CSV import; one failed record rolls back the whole import.
export async function importStudents(ctx, actor, body) {
  requireThat(Array.isArray(body.records) && body.records.length > 0 && body.records.length <= 500, 422, "Import 1–500 student records.");
  return ctx.tx(async (session) => {
    const { students, semesters, programs, batches, courses, finalResults, years } = ctx.repos;
    const current = await semesters.findCurrent({ session });
    requireThat(current, 422, "Set the current semester before importing students.");
    const currentYear = await years.findById(current.yearId, { session });
    const allPrograms = await programs.find({}, { session });
    const touchedBatches = new Set();
    let count = 0;
    for (const row of body.records) {
      const matricule = text(row.matricule, "matricule", 50).toUpperCase();
      // Name: "name", or "firstName" + "lastName". Email: firstname.lastname@saintjeaningenieur.org
      // (derived from the names when the column is empty).
      const firstName = optionalText(row.firstName, "first name", 80);
      const lastName = optionalText(row.lastName, "last name", 80);
      const name = row.name ? text(row.name, "student name") : text([firstName, lastName].filter(Boolean).join(" "), "student name");
      const address = studentEmail(row.email || (firstName && lastName ? studentEmailFor(firstName, lastName) : ""));
      const existing = await students.findByMatricule(matricule, { session });
      if (existing) {
        if (actor.role === ROLES.ADMIN && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*"))
          requireThat(actor.managedProgramIds.includes(existing.programId), 403, "This student is outside your administrator scope.");
        requireThat(body.update === true, 409, `Duplicate institutional record: ${matricule}`);
        requireThat(existing.email === address, 422, "Institutional email changes require a separate identity verification process.");
        await students.updateById(existing._id, { name, firstName, lastName }, { session });
        // The signed-in account shows the same name as the institutional record.
        await ctx.repos.users.updateOne({ studentId: existing._id }, { $set: { name } }, { session });
        count++;
        continue;
      }
      requireThat(!(await students.findByEmail(address, { session })), 409, "Email already belongs to another student.");
      requireThat(!(await ctx.repos.users.findByEmail(address, { session })), 409, `${address} already belongs to a staff account.`);
      // Programme: code or name; optional when only one programme exists.
      const programValue = optionalText(row.programme, "programme");
      const program = programValue
        ? await programs.findByCodeOrName(programValue, { session })
        : allPrograms.length === 1
          ? allPrograms[0]
          : null;
      requireThat(program, 422, `Unknown programme for ${matricule}: ${programValue ?? "(none given)"}.`);
      if (actor.role === ROLES.ADMIN && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*"))
        requireThat(actor.managedProgramIds.includes(program._id), 403, `${matricule}: this programme is outside your administrator scope.`);
      // Cohort: explicit batch label, else year of admission, else level in the current year.
      let batch = row.batch ? await batches.findByLabel(text(row.batch, "cohort", 40).toUpperCase(), { session }) : null;
      if (row.batch) requireThat(batch && batch.programId === program._id, 422, `Unknown cohort for ${matricule}: ${row.batch}.`);
      let intake = batch ? await years.findById(batch.yearId, { session }) : null;
      if (!intake) {
        const intakeLabel = row.intake
          ? parseYearLabel(row.intake).label
          : (() => {
              const start = yearStart(currentYear.label) - integer(row.level === undefined || row.level === null || row.level === "" ? 1 : row.level, "Level", 1, program.durationYears) + 1;
              return `${start}–${start + 1}`;
            })();
        intake = await years.findOne({ label: intakeLabel }, { session });
        requireThat(intake, 422, `The academic year ${intakeLabel} (admission of ${matricule}) does not exist.`);
      }
      assertIntake(program, intake.label);
      requireThat(
        isMatriculeForIntake(matricule, intake.label),
        422,
        `${matricule} must match the admission year ${intake.label} (e.g. 2425L001).`,
        "INVALID_MATRICULE",
      );
      if (!batch) batch = await batches.findCohort(program._id, intake._id, { session });
      if (!batch)
        batch = await batches.insert({ _id: ctx.id(), label: cohortLabel(program, intake.label), programId: program._id, yearId: intake._id }, { session });
      const level = levelInYear(intake.label, currentYear.label);
      requireThat(isStudyLevel(program, level), 422, `${matricule}: admission ${intake.label} is not studying in ${currentYear.label}.`);
      let courseIds;
      if (Array.isArray(row.courseIds) && row.courseIds.length) {
        const codes = row.courseIds.map((c) => text(c, "course code", 30).toUpperCase());
        const found = await courses.findByCodes(codes, current._id, { session });
        requireThat(found.length === new Set(codes).size, 422, `Unknown enrolment course for ${matricule}.`);
        courseIds = found.map((c) => c._id);
      } else
        // Default enrolment: every course of the student's level this year (both semesters).
        courseIds = await courses.distinct("_id", { programId: program._id, academicYearId: currentYear._id, level }, { session });
      await students.insert(
        newStudentRecord({ id: ctx.id(), matricule, email: address, name, firstName, lastName, programId: program._id, batchId: batch._id, level, courseIds, joinedYearId: currentYear._id }),
        { session },
      );
      touchedBatches.add(batch._id);
      count++;
    }
    // A new member of a batch changes every position of that batch (FR13).
    const yearSemesters = await currentYearSemesterIds(ctx, session);
    for (const batchId of touchedBatches) await finalResults.invalidateRanking(batchId, yearSemesters, { session });
    await audit(ctx, session, actor, "STUDENTS_IMPORTED", "students", null, { count });
    return { imported: count };
  });
}

// ---- The student's own views. The student id always comes from the token (Fig. 7).

export const publicFinal = (f) => ({
  id: f._id,
  yearId: f.yearId,
  semesterId: f.semesterId,
  batchId: f.batchId,
  finalAverage: f.finalAverage,
  creditsEarned: f.creditsEarned,
  creditsTotal: f.creditsTotal,
  teachingUnits: f.teachingUnits,
  courses: f.courses,
  status: f.status,
  computedAt: f.computedAt,
});

export async function myResults(ctx, user, query = {}) {
  const student = await ownRecord(ctx, user);
  const period = {};
  if (query.year) period.academicYearId = identifier(query.year, "academic year");
  if (query.semester) period.semesterId = identifier(query.semester, "semester");
  const markFilter = { ...period };
  if (query.courseId) markFilter.courseId = identifier(query.courseId, "course");
  const { marks, courses, assessments, finalResults } = ctx.repos;
  const [rows, ownCourses] = await Promise.all([marks.findPublishedOf(student._id, markFilter), courses.findByIds(student.courseIds)]);
  const ownAssessments = await assessments.findForCourses(ownCourses.map((c) => c._id));
  const finalFilter = {};
  if (period.semesterId) finalFilter.semesterId = period.semesterId;
  if (period.academicYearId) finalFilter.yearId = period.academicYearId;
  const finals = await finalResults.findPublishedOf(student._id, finalFilter);
  return {
    marks: rows.map((m) => {
      const course = ownCourses.find((c) => c._id === m.courseId);
      const assessment = ownAssessments.find((a) => a._id === m.assessmentId);
      return {
        id: m._id,
        courseId: m.courseId,
        courseCode: course?.code,
        courseTitle: course?.title,
        coefficient: course?.coefficient,
        teachingUnit: course?.teachingUnit,
        curriculumSemester: course?.curriculumSemester,
        assessmentId: m.assessmentId,
        assessmentLabel: assessment?.label,
        assessmentType: assessment?.type,
        academicYearId: m.academicYearId,
        semesterId: m.semesterId,
        score: m.score,
        maxScore: course?.maxScore ?? 20,
        status: m.status,
        version: m.version,
        updatedAt: m.updatedAt,
      };
    }),
    finals: finals.map(publicFinal),
  };
}

export async function myStatus(ctx, user) {
  const student = await ownRecord(ctx, user);
  const { programs, batches, years, semesters } = ctx.repos;
  const [program, batch, current] = await Promise.all([
    programs.findById(student.programId),
    batches.findById(student.batchId),
    semesters.findCurrent(),
  ]);
  const [intake, currentYear] = await Promise.all([
    batch ? years.findById(batch.yearId) : null,
    current ? years.findById(current.yearId) : null,
  ]);
  // The level follows the cohort: admitted in I, in year Y the student is at level Y − I + 1
  // (null when the cohort has not started yet or has completed the programme).
  const rawLevel = intake && currentYear ? levelInYear(intake.label, currentYear.label) : null;
  const level = program && rawLevel && isStudyLevel(program, rawLevel) ? rawLevel : null;
  return {
    matricule: student.matricule,
    name: student.name,
    email: student.email,
    programId: program?._id ?? null,
    programCode: program?.code,
    program: program?.name,
    degree: program?.degree,
    level,
    intake: intake?.label ?? null,
    batch: batch?.label,
    currentCurriculumSemester: current && level ? curriculumSemesterOf(level, current.number) : null,
    programmeCompleted: !!(program && rawLevel && rawLevel > program.durationYears),
    statusPublication: student.statusPublication,
    enrolmentStatus: visibleEnrolmentStatus(student),
  };
}

// FR13: DISPLAY position ONLY IF ranking.status = 'PUBLISHED'.
export async function myPosition(ctx, user, query = {}) {
  const student = await ownRecord(ctx, user);
  const filter = { rankingStatus: "PUBLISHED" };
  if (query.semester) filter.semesterId = identifier(query.semester, "semester");
  const rows = await ctx.repos.finalResults.findPublishedOf(student._id, filter);
  return rows.map((r) => ({
    semesterId: r.semesterId,
    yearId: r.yearId,
    batchId: r.batchId,
    position: r.position,
    total: r.total,
    finalAverage: r.finalAverage,
    tieRule: "competition",
  }));
}
