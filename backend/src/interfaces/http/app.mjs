// Express application (application tier, Figure 10): security headers, CORS
// for the web preview, request validation, routers per bounded context.
import express from "express";
import { randomUUID } from "node:crypto";
import { HttpError } from "../../shared/errors.mjs";
import { requestLang } from "../../shared/i18n.mjs";
import { localizeOfficial } from "../../infrastructure/database/curriculum/catalogue.mjs";
import { databaseStatus } from "../../infrastructure/database/connection.mjs";
import { kickDelivery } from "../../infrastructure/mail/mailer.mjs";
import { validateRequest } from "./middleware/validate.mjs";
import { errorHandler, notFound } from "./middleware/errors.mjs";
import { authRoutes, userRoutes } from "./routes/identity.routes.mjs";
import { academicRoutes } from "./routes/academic.routes.mjs";
import { studentRoutes } from "./routes/students.routes.mjs";
import { markRoutes } from "./routes/marks.routes.mjs";
import { attestationRoutes, resultRoutes } from "./routes/results.routes.mjs";
import { auditRoutes, devMailboxRoutes, enquiryRoutes } from "./routes/communication.routes.mjs";

// deliverMail: the server process sends queued email after each change (tests leave it off).
export function createApp(ctx, { deliverMail = false } = {}) {
  const { config } = ctx;
  const app = express();
  app.disable("x-powered-by");
  app.set("query parser", "simple");
  if (config.trustProxy) app.set("trust proxy", Number(config.trustProxy));
  const origins = new Set(config.origins);

  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set({
      "X-Request-Id": req.requestId,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    });
    // NFR3/NFR10: HTTPS only in production (TLS terminates at the reverse proxy, Fig. 11).
    if (config.production && req.path !== "/api/health" && !req.secure) return next(new HttpError(400, "HTTPS is required."));
    // The Android app sends no Origin header; browsers (web preview) must be allowed.
    const origin = req.headers.origin;
    if (origin && !origins.has(origin)) return next(new HttpError(403, "This application origin is not allowed."));
    if (origin) {
      res.set("Access-Control-Allow-Origin", origin);
      res.vary("Origin");
    }
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: "1mb", strict: true }));
  // Any successful change may have queued email (codes, invitations, published
  // results): deliver it straight away instead of waiting for the next retry.
  if (deliverMail)
    app.use((req, res, next) => {
      if (req.method !== "GET")
        res.on("finish", () => {
          if (res.statusCode < 400) kickDelivery(ctx);
        });
      next();
    });
  app.use(validateRequest);
  // French clients get the official programme, TU and course wording in French.
  app.use((req, res, next) => {
    if (requestLang(req) === "fr") {
      const json = res.json.bind(res);
      res.json = (body) => json(localizeOfficial(body, "fr"));
    }
    next();
  });

  // Liveness + database state (used by the dev supervisor and monitoring).
  app.get("/api/health", async (req, res) => {
    let db = databaseStatus();
    if (!db.uri) {
      // Client not created by connect() (tests): check with a ping.
      const connected = await ctx.db.command({ ping: 1 }).then(() => true, () => false);
      db = { ...db, connected };
    }
    res.status(db.connected ? 200 : 503).json({ ok: db.connected, service: "Saint Jean Results", database: { engine: "mongodb", ...db }, emailMode: config.emailMode });
  });
  app.use("/api/auth", authRoutes(ctx));
  app.use("/api", userRoutes(ctx));
  app.use("/api", academicRoutes(ctx));
  app.use("/api/students", studentRoutes(ctx));
  app.use("/api", markRoutes(ctx));
  app.use("/api", resultRoutes(ctx));
  app.use("/api/attestations", attestationRoutes(ctx));
  app.use("/api/enquiries", enquiryRoutes(ctx));
  app.use("/api/audit-logs", auditRoutes(ctx));
  app.use("/api/dev/mailbox", devMailboxRoutes(ctx));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
