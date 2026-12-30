// Fictional development data (never in production). Seeds an empty database:
// the official programme (version 02/07/2019) and its curriculum, three academic
// years, the two cohorts that follow it (admitted 2024–2025 and 2025–2026), the
// course offerings of every year opened from the curriculum, published history
// for past semesters (marks, finals, positions) and the current semester.
// Accounts and passwords are listed in the README.
import { passwordHash } from "../../infrastructure/security/crypto.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { cohortLabel } from "../../domain/academic/curriculum.mjs";
import { PROGRAM, TEACHING_UNITS } from "../../infrastructure/database/curriculum/lp-adde-2019.mjs";
import { openOfferingsInSession } from "../../application/academic/curriculum.service.mjs";
import * as results from "../../application/results/results.service.mjs";
import * as ranking from "../../application/results/ranking.service.mjs";

const SYSTEM = { _id: "system", name: "Local setup", role: "SYSTEM" };
const YEARS = ["2024–2025", "2025–2026", "2026–2027"];
const yearId = (label) => `year-${label.slice(0, 4)}`;
const semesterId = (label, n) => `sem-${label.slice(0, 4)}-${n}`;
const batchId = (intake) => `batch-${PROGRAM.code.toLowerCase()}-${intake.slice(0, 4)}`;

export const SEED_IDS = {
  program: PROGRAM._id,
  year: yearId("2026–2027"),
  semester1: semesterId("2026–2027", 1),
  semester2: semesterId("2026–2027", 2),
  batch: batchId("2024–2025"), // cohort 2024: L3 in 2026–2027
  batch2025: batchId("2025–2026"), // cohort 2025: L2 in 2026–2027
  pastSemesters: [semesterId("2024–2025", 1), semesterId("2024–2025", 2), semesterId("2025–2026", 1), semesterId("2025–2026", 2)],
};

// [id, name, matricule, intake]
const STUDENTS = [
  ["amina", "Amina Ndi", "ISJ24-LP-0142", "2024–2025"],
  ["daniel", "Daniel Foba", "ISJ24-LP-0143", "2024–2025"],
  ["sarah", "Sarah Etame", "ISJ24-LP-0144", "2024–2025"],
  ["kevin", "Kevin Abena", "ISJ24-LP-0145", "2024–2025"],
  ["brice", "Brice Nkoulou", "ISJ25-LP-0201", "2025–2026"],
  ["grace", "Grace Mballa", "ISJ25-LP-0202", "2025–2026"],
  ["yvan", "Yvan Tchoua", "ISJ25-LP-0203", "2025–2026"],
];
const ACCOUNTS = [
  ["amina", "Amina Ndi", "amina.ndi@saintjeaningenieur.org", ROLES.STUDENT, "Student123!"],
  ["daniel", "Daniel Foba", "daniel.foba@saintjeaningenieur.org", ROLES.STUDENT, "Student123!"],
  ["brice", "Brice Nkoulou", "brice.nkoulou@saintjeaningenieur.org", ROLES.STUDENT, "Student123!"],
  ["teacher", "Dr. Paul Meka", "paul.meka@saintjeaningenieur.org", ROLES.TEACHER, "Teacher123!"],
  ["officer", "Results Office", "results@saintjeaningenieur.org", ROLES.RESULTS_OFFICER, "Officer123!"],
  ["courses", "Course Administration", "courses@saintjeaningenieur.org", ROLES.COURSE_ADMIN, "Course123!"],
  ["admin", "Academic Administrator", "admin@saintjeaningenieur.org", ROLES.ADMIN, "Admin123!"],
];
// Current-year courses assigned to the teacher (L3: INP3286, INP3205 — L2: INP2133).
const TEACHER_COURSES = ["INP3286-2026", "INP3205-2026", "INP2133-2026"];

const fictionalScore = (ci, si, label) => Math.min(20, 9 + ((ci * 3 + si * 5 + (label === "CA 1" ? 4 : 2)) % 11));

export async function seed(ctx) {
  const r = ctx.repos;
  if (await r.users.count()) return { seeded: false };
  const hashes = await Promise.all(ACCOUNTS.map((a) => passwordHash(a[4])));
  await ctx.tx(async (session) => {
    const o = { session };
    // Academic calendar: three years, two semesters each; current = 2026–2027 S1.
    for (const label of YEARS) {
      const start = Number(label.slice(0, 4));
      const current = label === "2026–2027";
      await r.years.insert(
        { _id: yearId(label), label, startDate: new Date(Date.UTC(start, 8, 1)), endDate: new Date(Date.UTC(start + 1, 6, 31)), current },
        o,
      );
      await r.semesters.insertMany(
        [1, 2].map((n) => ({ _id: semesterId(label, n), yearId: yearId(label), number: n, name: `Semester ${n}`, current: current && n === 1 })),
        o,
      );
    }
    // The programme and its curriculum (25 teaching units, 56 courses).
    await r.programs.insert(PROGRAM, o);
    await r.teachingUnits.insertMany(TEACHING_UNITS.map((t) => ({ _id: `${PROGRAM._id}:${t.code}`, programId: PROGRAM._id, ...t })), o);
    // The cohorts that follow it.
    for (const intake of PROGRAM.intakes)
      await r.batches.insert({ _id: batchId(intake), label: cohortLabel(PROGRAM, intake), programId: PROGRAM._id, yearId: yearId(intake) }, o);
    await r.students.insertMany(
      STUDENTS.map(([_id, name, matricule, intake]) => ({
        _id,
        matricule,
        name,
        email: `${name.toLowerCase().replace(" ", ".")}@saintjeaningenieur.org`,
        programId: PROGRAM._id,
        batchId: batchId(intake),
        level: 2026 - Number(intake.slice(0, 4)) + 1,
        firstName: name.split(" ")[0],
        lastName: name.split(" ").slice(1).join(" "),
        joinedYearId: yearId(intake),
        enrolmentStatus: "ACTIVE",
        statusPublication: "PUBLISHED",
        courseIds: [],
      })),
      o,
    );
    await r.users.insertMany(
      ACCOUNTS.map(([_id, name, email, role], i) => ({
        _id,
        name,
        email,
        role,
        passwordHash: hashes[i],
        status: "ACTIVE",
        verified: true,
        studentId: role === ROLES.STUDENT ? _id : null,
        tokenVersion: 0,
        invitationActive: false,
      })),
      o,
    );
    // Course offerings of every year, opened from the curriculum (and students enrolled).
    for (const label of YEARS) await openOfferingsInSession(ctx, session, SYSTEM, PROGRAM, await r.years.findById(yearId(label), o));
    await r.courses.updateMany({ _id: { $in: TEACHER_COURSES } }, { $set: { teacherIds: ["teacher"] } }, o);
    // The development dataset represents sample courses with plans that have
    // already passed the teacher-proposal and administrator-approval flow.
    const seededAt = ctx.now();
    const seededCourses = await r.courses.find({}, o);
    for (const course of seededCourses) {
      const slots = await r.assessments.findForCourses([course._id], o);
      for (const assessment of slots) {
        const method = assessment.type === "NORMAL_SESSION"
          ? "Final examination"
          : assessment.type === "MEDIAN"
            ? "Course medians"
            : "In-class assessment";
        const procedure = "Fictional development plan: supervised assessment, scored against the published course criteria.";
        const weight = assessment.type === "NORMAL_SESSION"
          ? 70
          : course.level === 3 || assessment.label === "CA 1"
            ? 30
            : 0;
        await r.assessments.updateById(
          assessment._id,
          {
            method,
            procedure,
            weight,
            proposal: {
              method,
              procedure,
              weight,
              proposedBy: "teacher",
              proposedAt: seededAt,
              status: "APPROVED",
              reviewedBy: "admin",
              reviewedAt: seededAt,
              reviewReason: null,
            },
          },
          o,
        );
      }
    }

    // Published continuous-assessment / Medians and Normal Session marks for
    // past semesters and the current semester; zero-weight CA 2 slots are left open.
    const publishedSemesters = [...SEED_IDS.pastSemesters, SEED_IDS.semester1];
    const courses = await r.courses.find({ semesterId: { $in: publishedSemesters } }, { ...o, sort: { _id: 1 } });
    const assessments = await r.assessments.findForCourses(courses.map((c) => c._id), o);
    const students = await r.students.find({}, { ...o, sort: { _id: 1 } });
    const now = ctx.now();
    const marks = [];
    for (const [ci, course] of courses.entries())
      for (const [si, student] of students.entries()) {
        if (!student.courseIds.includes(course._id)) continue;
        for (const a of assessments.filter((x) => x.courseId === course._id && x.label !== "CA 2"))
          marks.push({
            _id: ctx.id(),
            studentId: student._id,
            courseId: course._id,
            assessmentId: a._id,
            academicYearId: course.academicYearId,
            semesterId: course.semesterId,
            score: fictionalScore(ci, si, a.label),
            status: "PUBLISHED",
            everSubmitted: true,
            version: 1,
            enteredBy: "teacher",
            enteredAt: now,
          });
      }
    await r.marks.insertMany(marks, o);
    await r.audit.record(
      {
        id: ctx.id(),
        actor: SYSTEM,
        action: "FICTIONAL_DATA_SEEDED",
        resourceId: "development",
        newValue: { program: PROGRAM.code, students: students.length, courses: await r.courses.count({}, o), marks: marks.length },
      },
      o,
    );
  });
  // History: official finals and positions of the past semesters, through the real use cases.
  for (const semesterId of SEED_IDS.pastSemesters) {
    await results.compute(ctx, SYSTEM, { semesterId });
    await results.transition(ctx, SYSTEM, { semesterId }, "VALIDATED");
    await results.transition(ctx, SYSTEM, { semesterId }, "PUBLISHED");
    for (const batch of [SEED_IDS.batch, SEED_IDS.batch2025]) {
      if (!(await r.finalResults.count({ semesterId, batchId: batch }))) continue;
      await ranking.compute(ctx, SYSTEM, { semesterId, batchId: batch });
      await ranking.publish(ctx, SYSTEM, { semesterId, batchId: batch });
    }
  }
  return { seeded: true };
}
