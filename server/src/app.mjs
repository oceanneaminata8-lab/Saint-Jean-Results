import express from "express";
import PDFDocument from "pdfkit";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { ResultsService } from "./service.mjs";
import { HttpError, requireThat, scope } from "./security.mjs";

export function createApp(store, config = {}) {
  const app = express();
  app.disable("x-powered-by");
  if (config.trustProxy) app.set("trust proxy", Number(config.trustProxy));
  const service = new ResultsService(store, config);
  const origins = new Set(
    config.origins || [
      "http://localhost:8082",
      "http://127.0.0.1:8082",
      "http://localhost:8081",
    ],
  );
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set({
      "X-Request-Id": req.requestId,
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store",
    });
    if (config.production && req.path !== "/api/health" && !req.secure)
      return next(new HttpError(400, "HTTPS is required."));
    const origin = req.headers.origin;
    if (origin && !origins.has(origin))
      return next(
        new HttpError(403, "This application origin is not allowed."),
      );
    if (origin) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Access-Control-Allow-Credentials", "true");
      res.vary("Origin");
    }
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.set("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    if (
      !["GET", "HEAD"].includes(req.method) &&
      req.headers.cookie &&
      !origin &&
      !req.headers.authorization
    )
      return next(new HttpError(403, "An application origin is required."));
    const cookies = Object.fromEntries(
      String(req.headers.cookie || "")
        .split(";")
        .map((c) => c.trim().split("="))
        .filter((c) => c.length === 2),
    );
    req.sessionToken = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7)
      : cookies.sj_session || "";
    next();
  });
  app.use(express.json({ limit: "1mb", strict: true }));
  app.use((req, res, next) => {
    if (
      ["POST", "PATCH"].includes(req.method) &&
      (!req.is("application/json") || !req.body || Array.isArray(req.body))
    )
      return next(new HttpError(415, "Send a JSON object with this request."));
    next();
  });
  const endpoint = (fn) => async (req, res, next) => {
    try {
      res.json(await fn(req));
    } catch (error) {
      next(error);
    }
  };
  const cookieOptions = {
    httpOnly: true,
    secure: !!config.production,
    sameSite: "strict",
    path: "/api",
    maxAge: (config.sessionHours || 12) * 3600000,
  };
  app.get("/api/health", (req, res) =>
    res.json({
      ok: true,
      service: "Saint Jean Results",
      database: config.database || "sqlite",
      emailMode: config.emailMode || "development",
    }),
  );
  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const result = await service.login(req.body, req.ip);
      res.cookie("sj_session", result.token, cookieOptions);
      res.json({
        user: result.user,
        ...(req.body.client === "native" ? { token: result.token } : {}),
      });
    } catch (error) {
      next(error);
    }
  });
  app.post("/api/auth/logout", async (req, res, next) => {
    try {
      await service.logout(req.sessionToken);
      res.clearCookie("sj_session", { ...cookieOptions, maxAge: undefined });
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  });
  app.post(
    "/api/auth/register",
    endpoint((req) => service.challenge(req.body, "register", req.ip)),
  );
  app.post(
    "/api/auth/forgot-password",
    endpoint((req) => service.challenge(req.body, "reset", req.ip)),
  );
  app.post(
    "/api/auth/invitation",
    endpoint((req) => service.challenge(req.body, "invite", req.ip)),
  );
  app.post(
    "/api/auth/verify",
    endpoint((req) => service.verify(req.body, req.ip)),
  );
  app.post(
    "/api/auth/activate",
    endpoint((req) => service.activate(req.body)),
  );
  app.post(
    "/api/auth/change-password",
    endpoint((req) => service.changePassword(req.sessionToken, req.body)),
  );
  app.get(
    "/api/bootstrap",
    endpoint((req) => service.snapshot(req.sessionToken)),
  );
  app.get(
    "/api/students/me/results",
    endpoint(async (req) => {
      const data = await service.snapshot(req.sessionToken);
      requireThat(
        data.user.role === "Student",
        403,
        "Student access required.",
      );
      requireThat(
        !req.query.studentId || req.query.studentId === data.user.studentId,
        403,
        "You can access only your own results.",
      );
      const year =
        typeof req.query.year === "string" ? req.query.year : undefined;
      const semester = Number(req.query.semester) || undefined;
      return {
        marks: data.marks.filter(
          (m) =>
            (!year || m.year === year) &&
            (!semester || m.semester === semester),
        ),
        finals: data.finals.filter(
          (f) =>
            (!year || f.year === year) &&
            (!semester || f.semester === semester),
        ),
        rankings: data.rankings.filter(
          (r) =>
            (!year || r.year === year) &&
            (!semester || r.semester === semester),
        ),
      };
    }),
  );
  app.get(
    "/api/students/:id/results",
    endpoint(async (req) => {
      const data = await service.snapshot(req.sessionToken);
      requireThat(
        data.user.role === "Student" && req.params.id === data.user.studentId,
        403,
        "You can access only your own results.",
      );
      return { marks: data.marks };
    }),
  );
  app.post(
    "/api/marks",
    endpoint((req) => service.saveMarks(req.sessionToken, req.body)),
  );
  app.post(
    "/api/marks/submit",
    endpoint((req) => service.submit(req.sessionToken, req.body)),
  );
  app.post(
    "/api/marks/transition",
    endpoint((req) => service.transition(req.sessionToken, req.body)),
  );
  app.patch(
    "/api/marks/:id",
    endpoint((req) =>
      service.correct(req.sessionToken, req.params.id, req.body),
    ),
  );
  app.post(
    "/api/marks/:id/modification-requests",
    endpoint((req) =>
      service.requestPermit(req.sessionToken, req.params.id, req.body),
    ),
  );
  app.patch(
    "/api/modification-authorisations/:id",
    endpoint((req) =>
      service.decidePermit(req.sessionToken, req.params.id, req.body),
    ),
  );
  app.patch(
    "/api/users/:id/disable",
    endpoint((req) =>
      service.accountStatus(req.sessionToken, req.params.id, false),
    ),
  );
  app.patch(
    "/api/users/:id/enable",
    endpoint((req) =>
      service.accountStatus(req.sessionToken, req.params.id, true),
    ),
  );
  app.patch(
    "/api/students/:id",
    endpoint((req) =>
      service.saveStudent(req.sessionToken, req.params.id, req.body),
    ),
  );
  app.post(
    "/api/students/import",
    endpoint((req) => service.importStudents(req.sessionToken, req.body)),
  );
  app.post(
    "/api/staff/invite",
    endpoint((req) => service.inviteStaff(req.sessionToken, req.body)),
  );
  app.patch(
    "/api/academic",
    endpoint((req) => service.saveAcademic(req.sessionToken, req.body)),
  );
  app.post(
    "/api/courses",
    endpoint((req) => service.addCourse(req.sessionToken, req.body)),
  );
  app.post(
    "/api/finals/compute",
    endpoint((req) => service.computeFinals(req.sessionToken, req.body)),
  );
  app.post(
    "/api/finals/validate",
    endpoint((req) =>
      service.finalTransition(req.sessionToken, req.body, "VALIDATED"),
    ),
  );
  app.post(
    "/api/finals/publish",
    endpoint((req) =>
      service.finalTransition(req.sessionToken, req.body, "PUBLISHED"),
    ),
  );
  app.post(
    "/api/rankings/compute",
    endpoint((req) => service.computeRanking(req.sessionToken, req.body)),
  );
  app.post(
    "/api/rankings/publish",
    endpoint((req) => service.publishRanking(req.sessionToken, req.body)),
  );
  app.post(
    "/api/issues",
    endpoint((req) => service.issue(req.sessionToken, req.body)),
  );
  app.patch(
    "/api/issues/:id",
    endpoint((req) =>
      service.resolveIssue(req.sessionToken, req.params.id, req.body),
    ),
  );
  app.patch(
    "/api/notifications/:id/read",
    endpoint((req) =>
      service.readNotification(req.sessionToken, req.params.id),
    ),
  );
  app.get(
    "/api/dev/mailbox",
    endpoint(async (req) => {
      requireThat(
        !config.production && config.emailMode === "development",
        404,
        "Not found.",
      );
      const data = await service.snapshot(req.sessionToken);
      requireThat(
        data.user.role === "Administrator",
        403,
        "Administrator access required.",
      );
      return {
        messages: (await store.read()).mail.map(
          ({ id, to, subject, body, status, createdAt }) => ({
            id,
            to,
            subject,
            body,
            status,
            createdAt,
          }),
        ),
      };
    }),
  );
  app.get("/api/students/me/statement.pdf", async (req, res, next) => {
    try {
      const data = await service.snapshot(req.sessionToken);
      requireThat(
        data.user.role === "Student",
        403,
        "Student access required.",
      );
      const selected = scope(req.query);
      const student = data.students[0];
      const marks = data.marks.filter(
        (m) => m.year === selected.year && m.semester === selected.semester,
      );
      requireThat(
        marks.length > 0,
        422,
        "No published results for this semester.",
      );
      res.type("application/pdf");
      res.set(
        "Content-Disposition",
        `attachment; filename="Saint-Jean-results-S${selected.semester}.pdf"`,
      );
      const pdf = new PDFDocument({
        size: "A4",
        margin: 48,
        info: {
          Title: "Saint Jean student result statement",
          Author: "Saint Jean Results",
        },
      });
      pdf.on("error", (error) => res.destroy(error));
      pdf.pipe(res);
      const logo = fileURLToPath(
        new URL("../public/saint-jean-logo.png", import.meta.url),
      );
      pdf.image(logo, 48, 38, { width: 128 });
      pdf.y = 116;
      pdf.fillColor("#13356B").fontSize(21).text("Student result statement");
      pdf
        .moveDown(0.5)
        .fontSize(11)
        .fillColor("#42546C")
        .text(student.name)
        .text(student.matricule)
        .text(`${student.programme} | Level ${student.level}`)
        .text(`${selected.year} | Semester ${selected.semester}`);
      pdf.moveDown();
      for (const course of data.courses) {
        const rows = marks.filter((m) => m.course === course.id);
        if (!rows.length) continue;
        if (pdf.y > 680) pdf.addPage();
        pdf
          .fontSize(12)
          .fillColor("#13356B")
          .text(`${course.id} - ${course.name}`);
        for (const mark of rows)
          pdf
            .fontSize(10)
            .fillColor("#42546C")
            .text(`${mark.assessment}: ${mark.score} / 20`, { indent: 12 });
        pdf.moveDown(0.6);
      }
      const final = data.finals.find(
        (f) => f.year === selected.year && f.semester === selected.semester,
      );
      if (final)
        pdf
          .fontSize(12)
          .fillColor("#13356B")
          .text(`Published final average: ${final.average.toFixed(2)} / 20`);
      const ranking = data.rankings.find(
        (r) => r.year === selected.year && r.semester === selected.semester,
      );
      if (ranking)
        pdf.text(
          `Published batch position: ${ranking.position} / ${ranking.total}`,
        );
      pdf
        .moveDown()
        .fontSize(9)
        .fillColor("#7C8DA8")
        .text(
          "This statement contains only published results. Generated by the results portal; it is not a signed institutional transcript.",
        )
        .text(`Generated ${new Date().toISOString()}`);
      pdf.end();
    } catch (error) {
      next(error);
    }
  });
  app.use((req, res) =>
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "Endpoint not found." },
      requestId: req.requestId,
    }),
  );
  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status =
      error.status || (error.type === "entity.parse.failed" ? 400 : 500);
    if (status >= 500)
      console.error(`[${req.requestId}] ${error.name}: ${error.message}`);
    res.status(status).json({
      error: {
        code: error.code || "REQUEST_FAILED",
        message:
          status >= 500
            ? "The request could not be completed. Please retry."
            : error.message,
      },
      requestId: req.requestId,
    });
  });
  return { app, service };
}
