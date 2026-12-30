// Academic: /api/academic, /api/years, /api/semesters, /api/programs,
// /api/batches, /api/courses (FR5, FR6). Changes: Administrator. No DELETE.
import express, { Router } from "express";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import * as academic from "../../../application/academic/academic.service.mjs";
import * as courses from "../../../application/academic/courses.service.mjs";
import * as curriculum from "../../../application/academic/curriculum.service.mjs";
import * as courseAdmin from "../../../application/academic/course-admin.service.mjs";
import { documentLang, requestLang } from "../../../shared/i18n.mjs";
import { programmeContent } from "../../../infrastructure/database/curriculum/lp-adde-2019.content.mjs";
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
  // With the narrative part of the official document (presentation, course descriptions) in the client's language.
  const withContent = (req, data) => ({ ...data, content: programmeContent(data.program.code, requestLang(req)) });
  r.get("/programs/:id/curriculum", auth, handle(async (req) => withContent(req, await curriculum.getCurriculum(ctx, req.user, req.params.id))));
  r.get("/programs/:id/versions", auth, handle((req) => curriculum.listProgrammeVersions(ctx, req.user, req.params.id)));
  r.post("/programs/:id/versions", ...admin, handle((req) => curriculum.createProgrammeVersion(ctx, req.user, req.params.id, req.body)));
  // Official PDF upload: the raw PDF is the body, the year and file name travel in the query string.
  r.post(
    "/programs/:id/versions/document",
    ...admin,
    express.raw({ type: "application/pdf", limit: curriculum.MAX_PROGRAMME_PDF }),
    handle((req) =>
      curriculum.createProgrammeVersion(ctx, req.user, req.params.id, { yearId: req.query.yearId, fileName: req.query.fileName }, Buffer.isBuffer(req.body) ? req.body : null),
    ),
  );
  r.get("/programme-versions/:id", auth, handle(async (req) => withContent(req, await curriculum.getProgrammeVersion(ctx, req.user, req.params.id))));
  r.get("/programme-versions/:id/programme.pdf", auth, async (req, res, next) => {
    try {
      const version = await curriculum.getProgrammeVersion(ctx, req.user, req.params.id);
      res.type("application/pdf");
      if (version.document) {
        const file = await ctx.repos.programmeDocuments.findById(version.id);
        if (file) {
          res.set("Content-Disposition", `attachment; filename="${file.fileName.replace(/[^\w.() -]/g, "_")}"`);
          return res.send(Buffer.from(file.data.buffer ?? file.data));
        }
      }
      const filename = `${version.program.code}-${version.academicYearLabel}-programme-r${version.revision}.pdf`.replace(/[^\w.-]/g, "_");
      res.set("Content-Disposition", `attachment; filename="${filename}"`);
      writeProgramme(res, {
        program: version.program,
        semesters: version.semesters,
        academicYearLabel: version.academicYearLabel,
        revision: version.revision,
        lang: documentLang(req),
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
      writeProgramme(res, { ...data, lang: documentLang(req) });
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
