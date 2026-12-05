import { PROGRAM, TEACHING_UNITS } from "../../infrastructure/database/curriculum/lp-adde-2019.mjs";
import { yearStart } from "../../domain/academic/curriculum.mjs";
import { invalidateOfferingResults, audit, SYSTEM_ACTOR } from "../shared.mjs";

// Administrators own these after the first run (intakes grow with each new admission year).
const ADMIN_OWNED = ["_id", "status", "publishedAt", "publishedBy", "language", "intakes"];
const PROGRAM_FIELDS = Object.fromEntries(Object.entries(PROGRAM).filter(([key]) => !ADMIN_OWNED.includes(key)));
const CANONICAL_CODES = new Set(TEACHING_UNITS.flatMap((unit) => unit.courses.map((course) => course.code)));

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function changedFields(current, next) {
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => !same(current?.[key], value)));
}

async function editableAcademicYearIds(ctx, session) {
  const years = await ctx.repos.years.find({}, { session });
  if (!years.length) return [];
  const currentSemester = await ctx.repos.semesters.findCurrent({ session });
  const currentYear = currentSemester && years.find((year) => year._id === currentSemester.yearId);
  const firstYear = currentYear ? yearStart(currentYear.label) : Math.max(...years.map((year) => yearStart(year.label)));
  return years.filter((year) => yearStart(year.label) >= firstYear).map((year) => year._id);
}

export async function synchronizeOfficialCurriculum(ctx) {
  return ctx.tx(async (session) => {
    const { programs, teachingUnits, courses } = ctx.repos;
    const codeOwner = await programs.findOne({ code: PROGRAM.code }, { session });
    if (codeOwner && codeOwner._id !== PROGRAM._id)
      throw Error(`${PROGRAM.code} is already assigned to programme ${codeOwner._id}; refusing to create a duplicate.`);

    const existingProgram = await programs.findById(PROGRAM._id, { session });
    const programChanges = changedFields(existingProgram, PROGRAM_FIELDS);
    if (!existingProgram || Object.keys(programChanges).length) {
      const initialStatus = existingProgram ? {} : { status: PROGRAM.status, publishedAt: null, publishedBy: null, intakes: PROGRAM.intakes };
      await programs.updateOne(
        { _id: PROGRAM._id },
        { $set: { ...PROGRAM_FIELDS, ...initialStatus } },
        { session, upsert: true },
      );
    }

    let teachingUnitsCreated = 0;
    let teachingUnitsUpdated = 0;
    for (const source of TEACHING_UNITS) {
      const id = `${PROGRAM._id}:${source.code}`;
      const existing = await teachingUnits.findById(id, { session });
      const customCourses = (existing?.courses ?? []).filter((course) => !CANONICAL_CODES.has(course.code));
      const next = {
        programId: PROGRAM._id,
        ...source,
        courses: [...source.courses, ...customCourses],
      };
      const changes = changedFields(existing, next);
      if (!existing) {
        await teachingUnits.updateOne({ _id: id }, { $set: next }, { session, upsert: true });
        teachingUnitsCreated++;
      } else if (Object.keys(changes).length) {
        await teachingUnits.updateById(id, changes, { session });
        teachingUnitsUpdated++;
      }
    }

    const templates = new Map(
      TEACHING_UNITS.flatMap((unit) =>
        unit.courses.map((course) => [
          course.code,
          {
            ...course,
            teachingUnit: {
              id: `${PROGRAM._id}:${unit.code}`,
              code: unit.code,
              title: unit.title,
              credits: unit.credits,
            },
            level: unit.level,
            curriculumSemester: unit.curriculumSemester,
          },
        ]),
      ),
    );
    const yearIds = await editableAcademicYearIds(ctx, session);
    const offerings = yearIds.length
      ? await courses.find({ programId: PROGRAM._id, academicYearId: { $in: yearIds } }, { session })
      : [];
    const changedOfferings = [];
    const needsReview = [];
    let offeringsUpdated = 0;
    for (const offering of offerings) {
      const template = templates.get(offering.code);
      if (!template) continue;
      // Moving an offering to another level, semester or unit would leave its semester slot,
      // batches and enrolments behind: an administrator must reopen it instead.
      if (
        offering.level !== template.level ||
        offering.curriculumSemester !== template.curriculumSemester ||
        offering.teachingUnit?.id !== template.teachingUnit.id
      ) {
        needsReview.push(offering._id);
        continue;
      }
      const changes = changedFields(offering, {
        title: template.title,
        coefficient: template.coefficient,
        hours: template.hours,
        teachingUnit: template.teachingUnit,
      });
      if (!Object.keys(changes).length) continue;
      await courses.updateById(offering._id, changes, { session });
      offeringsUpdated++;
      if (changes.coefficient !== undefined || template.teachingUnit.credits !== offering.teachingUnit.credits)
        changedOfferings.push(offering);
    }

    if (changedOfferings.length) await invalidateOfferingResults(ctx, session, changedOfferings);
    const report = {
      programCreated: !existingProgram,
      teachingUnitsCreated,
      teachingUnitsUpdated,
      offeringsUpdated,
      resultsInvalidated: changedOfferings.length,
      needsReview,
    };

    if (report.programCreated || teachingUnitsCreated || teachingUnitsUpdated || report.offeringsUpdated)
      await audit(ctx, session, SYSTEM_ACTOR, "OFFICIAL_CURRICULUM_SYNCHRONIZED", PROGRAM._id, null, {
        code: PROGRAM.code,
        version: PROGRAM.version,
        ...report,
      });
    return report;
  });
}
