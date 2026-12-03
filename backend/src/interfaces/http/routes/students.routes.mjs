// Students: /api/students. "/me/*" takes the student id from the token only
// (NFR4, Figure 7); a request for another student's id is refused (403).
import { Router } from "express";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import { requireThat, forbidden } from "../../../shared/errors.mjs";
import { identifier } from "../../../shared/validation.mjs";
import { writeStatement } from "../../../infrastructure/pdf/statement.mjs";
import * as students from "../../../application/students/students.service.mjs";
import * as attestations from "../../../application/results/attestations.service.mjs";

export function studentRoutes(ctx) {
  const r = Router();
  const auth = authenticate(ctx);
  const student = [auth, authorize("results:own")];
  const rejectOtherStudent = (req, res, next) =>
    req.query.studentId && req.query.studentId !== req.user.studentId ? next(forbidden("You can access only your own results.")) : next();

  r.get("/me/results", ...student, rejectOtherStudent, handle((req) => students.myResults(ctx, req.user, req.query)));
  r.get("/me/status", ...student, handle((req) => students.myStatus(ctx, req.user)));
  r.get("/me/attestations", ...student, handle((req) => attestations.mine(ctx, req.user)));
  r.get("/me/position", ...student, handle((req) => students.myPosition(ctx, req.user, req.query)));
  r.get("/me/statement.pdf", ...student, async (req, res, next) => {
    try {
      const semester = await ctx.repos.semesters.findById(identifier(req.query.semester, "semester"));
      requireThat(semester, 404, "Semester not found.");
      const year = await ctx.repos.years.findById(semester.yearId);
      const results = await students.myResults(ctx, req.user, { semester: semester._id });
      requireThat(results.marks.length > 0, 422, "No published results for this semester.");
      const [status, positions] = await Promise.all([
        students.myStatus(ctx, req.user),
        students.myPosition(ctx, req.user, { semester: semester._id }),
      ]);
      res.type("application/pdf");
      res.set("Content-Disposition", `attachment; filename="Saint-Jean-results-S${semester.number}.pdf"`);
      writeStatement(res, { status, period: { year: year?.label, semester: semester.name }, results, positions });
    } catch (error) {
      next(error);
    }
  });
  r.get("/:id/results", auth, (req, res, next) => next(forbidden("You can access only your own results.")));

  r.get("/", auth, authorize("students:read"), handle((req) => students.listStudents(ctx, req.user, req.query)));
  r.post("/import", auth, authorize("students:manage"), handle((req) => students.importStudents(ctx, req.user, req.body)));
  r.patch("/:id", auth, authorize("students:status"), handle((req) => students.updateStudent(ctx, req.user, req.params.id, req.body)));
  return r;
}
