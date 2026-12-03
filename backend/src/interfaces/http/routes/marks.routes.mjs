// Marks: /api/marks and /api/modification-authorisations (Table 15).
import { Router } from "express";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import * as marks from "../../../application/marks/marks.service.mjs";
import * as authorisations from "../../../application/marks/authorisations.service.mjs";

export function markRoutes(ctx) {
  const r = Router();
  const auth = authenticate(ctx);
  const officer = [auth, authorize("marks:review")];
  r.get("/marks", auth, authorize("marks:read"), handle((req) => marks.listMarks(ctx, req.user, req.query)));
  r.get("/marks/sheet", auth, authorize("marks:read"), handle((req) => marks.sheet(ctx, req.user, req.query)));
  r.post("/marks", auth, authorize("marks:enter"), handle((req) => marks.saveDrafts(ctx, req.user, req.body)));
  r.post("/marks/submit", auth, authorize("marks:enter"), handle((req) => marks.submit(ctx, req.user, req.body)));
  r.patch("/marks/validate", ...officer, handle((req) => marks.review(ctx, req.user, req.body, "VALIDATED")));
  r.patch("/marks/return", ...officer, handle((req) => marks.review(ctx, req.user, req.body, "DRAFT")));
  r.patch("/marks/publish", ...officer, handle((req) => marks.review(ctx, req.user, req.body, "PUBLISHED")));
  r.patch("/marks/:id", auth, authorize("marks:correct"), handle((req) => marks.correct(ctx, req.user, req.params.id, req.body)));
  r.post(
    "/marks/:id/modification-requests",
    auth,
    authorize("authorisations:request"),
    handle((req) => authorisations.requestModification(ctx, req.user, req.params.id, req.body)),
  );
  r.get("/modification-authorisations", auth, authorize("authorisations:read"), handle((req) => authorisations.listAuthorisations(ctx, req.user)));
  r.patch(
    "/modification-authorisations/:id",
    auth,
    authorize("authorisations:decide"),
    handle((req) => authorisations.decide(ctx, req.user, req.params.id, req.body)),
  );
  return r;
}
