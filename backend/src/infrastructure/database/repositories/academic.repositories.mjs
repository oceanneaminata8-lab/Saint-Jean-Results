// Academic context repositories.
import { Repository } from "./base.repository.mjs";

export class AcademicYearRepository extends Repository {
  constructor(db, clock) {
    super(db, "academicYears", clock);
  }
}

export class SemesterRepository extends Repository {
  constructor(db, clock) {
    super(db, "semesters", clock);
  }
  findCurrent(options) {
    return this.findOne({ current: true }, options);
  }
  // Exactly one current semester (and year).
  async makeCurrent(semester, years, options) {
    await this.updateMany({}, { $set: { current: false } }, options);
    await years.updateMany({}, { $set: { current: false } }, options);
    await this.updateById(semester._id, { current: true }, options);
    await years.updateById(semester.yearId, { current: true }, options);
  }
}

const exactly = (value) => new RegExp(`^${String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

export class ProgramRepository extends Repository {
  constructor(db, clock) {
    super(db, "programs", clock);
  }
  // Case-insensitive match on the programme code or name (CSV import).
  findByCodeOrName(value, options) {
    return this.findOne({ $or: [{ code: exactly(value) }, { name: exactly(value) }] }, options);
  }
}

export class ProgrammeVersionRepository extends Repository {
  constructor(db, clock) {
    super(db, "programmeVersions", clock);
  }
}

export class ProgrammeDocumentRepository extends Repository {
  constructor(db, clock) {
    super(db, "programmeDocuments", clock);
  }
}

// Curriculum: teaching units (with their courses) per curriculum semester.
export class TeachingUnitRepository extends Repository {
  constructor(db, clock) {
    super(db, "teachingUnits", clock);
  }
  findForProgram(programId, options) {
    return this.find({ programId }, { sort: { curriculumSemester: 1, code: 1 }, ...options });
  }
  findForSemesters(programId, curriculumSemesters, options) {
    return this.find({ programId, curriculumSemester: { $in: curriculumSemesters } }, { sort: { code: 1 }, ...options });
  }
  // The curriculum is dynamic: the Course Administrator may remove a teaching unit
  // that no course offering references.
  deleteById(id, { session } = {}) {
    return this.collection.deleteOne({ _id: id }, { session });
  }
}

// Batches are cohorts (promotions): one per programme and year of admission.
export class BatchRepository extends Repository {
  constructor(db, clock) {
    super(db, "batches", clock);
  }
  findByLabel(label, options) {
    return this.findOne({ label }, options);
  }
  findCohort(programId, intakeYearId, options) {
    return this.findOne({ programId, yearId: intakeYearId }, options);
  }
}

export class CourseRepository extends Repository {
  constructor(db, clock) {
    super(db, "courses", clock);
  }
  findForSemester(semesterId, options) {
    return this.find({ semesterId }, { sort: { code: 1 }, ...options });
  }
  idsAssignedTo(teacherId, options) {
    return this.distinct("_id", { teacherIds: teacherId }, options);
  }
  findByCodes(codes, semesterId, options) {
    return this.find({ code: { $in: codes }, semesterId }, options);
  }
  // Only offerings without any mark may be deleted (checked by the use case).
  deleteById(id, { session } = {}) {
    return this.collection.deleteOne({ _id: id }, { session });
  }
}

export class AssessmentRepository extends Repository {
  constructor(db, clock) {
    super(db, "assessments", clock);
  }
  // The assessment plan of the courses; the resit is not part of it (findResits).
  findForCourses(courseIds, options) {
    return this.find({ courseId: { $in: courseIds }, type: { $ne: "RESIT" } }, { sort: { order: 1 }, ...options });
  }
  findResits(courseIds, options) {
    return this.find({ courseId: { $in: courseIds }, type: "RESIT" }, options);
  }
  findInCourse(id, courseId, options) {
    return this.findOne({ _id: id, courseId }, options);
  }
  deleteForCourse(courseId, { session } = {}) {
    return this.collection.deleteMany({ courseId }, { session });
  }
}
