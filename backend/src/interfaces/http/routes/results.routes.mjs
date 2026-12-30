// Results: /api/results (FR11) and /api/rankings (FR13) — Results Officer only.
import { Router } from "express";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import * as results from "../../../application/results/results.service.mjs";
import * as ranking from "../../../application/results/ranking.service.mjs";
import * as resits from "../../../application/results/resits.service.mjs";
import * as attestations from "../../../application/results/attestations.service.mjs";
import { writeAttestation } from "../../../infrastructure/pdf/documents.mjs";
import { can } from "../../../domain/identity/roles.mjs";
import { forbidden } from "../../../shared/errors.mjs";
import { documentLang } from "../../../shared/i18n.mjs";

export function resultRoutes(ctx) {
  const r = Router();
  const officer = [authenticate(ctx), authorize("finals:manage")];
  r.get("/results", ...officer, handle((req) => results.listFinals(ctx, req.query)));
  r.post("/results/compute", ...officer, handle((req) => results.compute(ctx, req.user, req.body)));
  r.post("/results/validate", ...officer, handle((req) => results.transition(ctx, req.user, req.body, "VALIDATED")));
  r.post("/results/publish", ...officer, handle((req) => results.transition(ctx, req.user, req.body, "PUBLISHED")));
  r.post("/results/resits", ...officer, handle((req) => resits.open(ctx, req.user, req.body)));
  r.post("/rankings/compute", ...officer, handle((req) => ranking.compute(ctx, req.user, req.body)));
  r.post("/rankings/publish", ...officer, handle((req) => ranking.publish(ctx, req.user, req.body)));
  return r;
}

// Attestations of rank: issued per class after a complete semester (Results
// Officer or Administrator), signed by the Administrator, verifiable publicly.
export function attestationRoutes(ctx) {
  const r = Router();
  const auth = authenticate(ctx);
  r.get("/verify/:reference", handle((req) => attestations.verify(ctx, req.params.reference, req.ip)));
  r.get("/", auth, authorize("attestations:read"), handle((req) => attestations.listForClass(ctx, req.user, req.query)));
  r.get("/awaiting-signature", auth, authorize("attestations:sign"), handle((req) => attestations.awaitingSignature(ctx, req.user)));
  r.post("/issue", auth, authorize("attestations:issue"), handle((req) => attestations.issueForClass(ctx, req.user, req.body)));
  r.patch("/sign", auth, authorize("attestations:sign"), handle((req) => attestations.sign(ctx, req.user, req.body)));
  r.get("/:id/pdf", auth, async (req, res, next) => {
    try {
      if (req.user.role !== "STUDENT" && !can(req.user.role, "attestations:read")) throw forbidden();
      const attestation = await attestations.forDocument(ctx, req.user, req.params.id);
      res.type("application/pdf");
      res.set("Content-Disposition", `attachment; filename="Attestation-of-rank-${attestation.reference}.pdf"`);
      writeAttestation(res, attestation, documentLang(req));
    } catch (error) {
      next(error);
    }
  });
  return r;
}
