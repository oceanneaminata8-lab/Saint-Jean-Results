// Students: /api/students. "/me/*" takes the student id from the token only
// (NFR4, Figure 7); a request for another student's id is refused (403).
import { Router } from "express";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import { forbidden } from "../../../shared/errors.mjs";
import { documentLang } from "../../../shared/i18n.mjs";
import { writeStatement } from "../../../infrastructure/pdf/statement.mjs";
import * as students from "../../../application/students/students.service.mjs";
import * as attestations from "../../../application/results/attestations.service.mjs";

function sendStatement(req, res, data) {
  res.type("application/pdf");
  res.set("Content-Disposition", `attachment; filename="Transcript-${data.status.matricule}-S${data.period.semester}.pdf"`);
  writeStatement(res, { ...data, lang: documentLang(req) });
}

export function studentRoutes(ctx) {
  const r = Router();
  const auth = authenticate(ctx);
  const student = [auth, authorize("results:own")];
  const rejectOtherStudent = (req, res, next) =>
    req.query.studentId && req.query.studentId !== req.user.studentId ? next(forbidden("You can access only your own results.")) : next();

  r.get("/me/results", ...student, rejectOtherStudent, handle((req) => students.myResults(ctx, req.user, req.query)));
  r.get("/me/status", ...student, handle((req) => students.myStatus(ctx, req.user)));
  r.get("/me/courses", ...student, handle((req) => students.myCourses(ctx, req.user)));
  r.get("/me/attestations", ...student, handle((req) => attestations.mine(ctx, req.user)));
  r.get("/me/position", ...student, handle((req) => students.myPosition(ctx, req.user, req.query)));
  r.get("/me/statement.pdf", ...student, async (req, res, next) => {
    try {
      sendStatement(req, res, await students.statementData(ctx, req.user, req.query.semester));
    } catch (error) {
      next(error);
    }
  });
  r.get("/:id/transcripts", auth, authorize("transcripts:read"), handle((req) => students.listTranscripts(ctx, req.user, req.params.id)));
  r.get("/:id/transcript.pdf", auth, authorize("transcripts:read"), async (req, res, next) => {
    try {
      sendStatement(req, res, await students.transcriptData(ctx, req.user, req.params.id, req.query.semester));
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
