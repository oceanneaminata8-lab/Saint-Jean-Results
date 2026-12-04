// Academic: /api/academic, /api/years, /api/semesters, /api/programs,
// /api/batches, /api/courses (FR5, FR6). Changes: Administrator. No DELETE.
import { Router } from "express";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import * as academic from "../../../application/academic/academic.service.mjs";
import * as courses from "../../../application/academic/courses.service.mjs";
import * as curriculum from "../../../application/academic/curriculum.service.mjs";
import * as courseAdmin from "../../../application/academic/course-admin.service.mjs";
import { writeProgramme } from "../../../infrastructure/pdf/documents.mjs";

export function academicRoutes(ctx) {
  const r = Router();
  const auth = authenticate(ctx);
  const admin = [auth, authorize("academic:manage")];
  const courseAdmins = [auth, authorize("courses:manage")];
  r.get("/academic", auth, handle((req) => academic.overview(ctx, req.user)));
  r.get("/years", auth, handle((req) => academic.list(ctx, "years", req.user)));
  r.post("/years", ...admin, handle((req) => academic.createYear(ctx, req.user, req.body)));
  r.get("/semesters", auth, handle((req) => academic.list(ctx, "semesters", req.user)));
  r.patch("/semesters/:id/current", ...admin, handle((req) => academic.setCurrentSemester(ctx, req.user, req.params.id)));
  r.get("/programs", auth, handle((req) => academic.list(ctx, "programs", req.user)));
  r.post("/programs", ...admin, handle((req) => academic.createProgram(ctx, req.user, req.body)));
  r.patch("/programs/:id/language", ...admin, handle((req) => academic.setProgramLanguage(ctx, req.user, req.params.id, req.body)));
  // The official curriculum: semesters S1–S6 → teaching units → courses (coefficient, hours).
  r.get("/programs/:id/curriculum", auth, handle((req) => curriculum.getCurriculum(ctx, req.user, req.params.id)));
  r.get("/programs/:id/versions", auth, handle((req) => curriculum.listProgrammeVersions(ctx, req.user, req.params.id)));
  r.post("/programs/:id/versions", ...admin, handle((req) => curriculum.createProgrammeVersion(ctx, req.user, req.params.id, req.body)));
  r.get("/programme-versions/:id", auth, handle((req) => curriculum.getProgrammeVersion(ctx, req.user, req.params.id)));
  r.get("/programme-versions/:id/programme.pdf", auth, async (req, res, next) => {
    try {
      const version = await curriculum.getProgrammeVersion(ctx, req.user, req.params.id);
      res.type("application/pdf");
      const filename = `${version.program.code}-${version.academicYearLabel}-programme-r${version.revision}.pdf`.replace(/[^\w.-]/g, "_");
      res.set("Content-Disposition", `attachment; filename="${filename}"`);
      writeProgramme(res, {
        program: version.program,
        semesters: version.semesters,
        academicYearLabel: version.academicYearLabel,
        revision: version.revision,
      });
    } catch (error) {
      next(error);
    }
  });
  // The administration makes the programme available to its students.
  r.patch("/programs/:id/publication", auth, authorize("programme:publish"), handle((req) => curriculum.setPublication(ctx, req.user, req.params.id, req.body)));
  r.get("/programs/:id/programme.pdf", auth, async (req, res, next) => {
    try {
      const data = await curriculum.getCurriculum(ctx, req.user, req.params.id);
      res.type("application/pdf");
      res.set("Content-Disposition", `attachment; filename="${data.program.code}-programme.pdf"`);
      writeProgramme(res, data);
    } catch (error) {
      next(error);
    }
  });
  // Opens a year's courses for every cohort following the programme and enrols its students.
  r.post("/programs/:id/offerings", ...courseAdmins, handle((req) => curriculum.openOfferings(ctx, req.user, req.params.id, req.body)));
  // Dynamic curriculum (Course Administrator).
  r.post("/programs/:id/teaching-units", ...courseAdmins, handle((req) => courseAdmin.addTeachingUnit(ctx, req.user, req.params.id, req.body)));
  r.patch("/teaching-units/:id", ...courseAdmins, handle((req) => courseAdmin.updateTeachingUnit(ctx, req.user, req.params.id, req.body)));
  r.delete("/teaching-units/:id", ...courseAdmins, handle((req) => courseAdmin.deleteTeachingUnit(ctx, req.user, req.params.id)));
  r.post("/teaching-units/:id/courses", ...courseAdmins, handle((req) => courseAdmin.addCurriculumCourse(ctx, req.user, req.params.id, req.body)));
  r.patch("/teaching-units/:id/courses/:code", ...courseAdmins, handle((req) => courseAdmin.updateCurriculumCourse(ctx, req.user, req.params.id, req.params.code, req.body)));
  r.delete("/teaching-units/:id/courses/:code", ...courseAdmins, handle((req) => courseAdmin.removeCurriculumCourse(ctx, req.user, req.params.id, req.params.code)));
  r.get("/batches", auth, handle((req) => academic.list(ctx, "batches", req.user)));
  r.post("/batches", ...admin, handle((req) => academic.createBatch(ctx, req.user, req.body)));

  r.get("/courses", auth, handle((req) => courses.listCourses(ctx, req.user, req.query)));
  r.post("/courses", ...courseAdmins, handle((req) => courses.createCourse(ctx, req.user, req.body)));
  r.patch("/courses/:id", ...courseAdmins, handle((req) => courses.updateCourse(ctx, req.user, req.params.id, req.body)));
  r.delete("/courses/:id", ...courseAdmins, handle((req) => courseAdmin.deleteCourse(ctx, req.user, req.params.id)));
  r.get("/courses/:id/assessments", auth, authorize("marks:read"), handle((req) => courses.listAssessments(ctx, req.user, req.params.id)));
  r.post("/courses/:id/assessment-proposal", auth, authorize("marks:enter"), handle((req) => courses.proposeAssessmentPlan(ctx, req.user, req.params.id, req.body)));
  r.patch("/courses/:id/assessment-proposal", ...courseAdmins, handle((req) => courses.reviewAssessmentPlan(ctx, req.user, req.params.id, req.body)));
  return r;
}
