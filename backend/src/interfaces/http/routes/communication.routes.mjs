// Communication and audit: /api/enquiries, /api/audit-logs, /api/dev/mailbox.
import { Router } from "express";
import { handle } from "../middleware/errors.mjs";
import { authenticate } from "../middleware/authenticate.mjs";
import { authorize } from "../middleware/authorize.mjs";
import { HttpError, forbidden } from "../../../shared/errors.mjs";
import { integer, text } from "../../../shared/validation.mjs";
import { can } from "../../../domain/identity/roles.mjs";
import { toApi } from "../../../container.mjs";
import * as enquiries from "../../../application/communication/enquiries.service.mjs";

export function enquiryRoutes(ctx) {
  const r = Router();
  const auth = authenticate(ctx);
  const studentOrOfficer = (req, res, next) =>
    can(req.user.role, "enquiries:create") || can(req.user.role, "enquiries:resolve") ? next() : next(forbidden());
  r.get("/", auth, studentOrOfficer, handle((req) => enquiries.list(ctx, req.user)));
  r.post("/", auth, authorize("enquiries:create"), handle((req) => enquiries.create(ctx, req.user, req.body)));
  r.patch("/:id", auth, authorize("enquiries:resolve"), handle((req) => enquiries.resolve(ctx, req.user, req.params.id, req.body)));
  return r;
}

// FR16 / NFR9: read-only, Administrator only.
export function auditRoutes(ctx) {
  const r = Router();
  r.get(
    "/",
    authenticate(ctx),
    authorize("audit:read"),
    handle(async (req) => {
      const before = req.query.before ? new Date(req.query.before) : undefined;
      const rows = await ctx.repos.audit.latest({
        action: req.query.action ? text(req.query.action, "action", 60).toUpperCase() : undefined,
        resourceId: req.query.resourceId ? text(req.query.resourceId, "resource", 200) : undefined,
        before: before && !Number.isNaN(before.getTime()) ? before : undefined,
        limit: req.query.limit ? integer(req.query.limit, "Limit", 1, 500) : 200,
      });
      return rows.map(toApi);
    }),
  );
  return r;
}

// Development email inbox: local mode and Administrator only.
export function devMailboxRoutes(ctx) {
  const r = Router();
  r.get(
    "/",
    (req, res, next) =>
      !ctx.config.production && ctx.config.emailMode === "development" ? next() : next(new HttpError(404, "Not found.")),
    authenticate(ctx),
    authorize("accounts:manage"),
    handle(async () => {
      const rows = await ctx.repos.mailOutbox.find({}, { sort: { createdAt: -1 }, limit: 200 });
      return { messages: rows.map(({ attempts, ...m }) => toApi(m)) };
    }),
  );
  return r;
}
