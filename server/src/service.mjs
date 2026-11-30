import { randomInt } from "node:crypto";
import {
  id,
  token,
  digest,
  otpDigest,
  HttpError,
  requireThat,
  text,
  email,
  passwordHash,
  passwordMatches,
  publicUser,
  score,
  scope,
} from "./security.mjs";
const fail = (status, message, code) => ({
  failure: { status, message, code },
});
const cleanRole = (user, roles) =>
  requireThat(
    roles.includes(user.role),
    403,
    "Your role cannot perform this action.",
    "FORBIDDEN",
  );
export class ResultsService {
  constructor(store, config = {}) {
    this.store = store;
    this.config = {
      secret: "development-test-secret-change-before-deployment",
      production: false,
      emailMode: "development",
      sessionHours: 12,
      rateLimit: 10,
      ...config,
    };
    this.clock = config.clock || Date.now;
  }
  now() {
    return new Date(this.clock()).toISOString();
  }
  actor(state, raw) {
    const session = state.sessions.find(
      (s) => s.tokenHash === digest(raw || "") && s.expiresAt > this.clock(),
    );
    const user = session && state.users.find((u) => u.id === session.userId);
    requireThat(
      user?.status === "ACTIVE" && user.verified,
      401,
      "Please sign in again.",
      "UNAUTHENTICATED",
    );
    return user;
  }
  audit(state, user, action, resource, before = null, after = null) {
    state.audit.push({
      id: id(),
      actorId: user.id,
      actorName: user.name,
      role: user.role,
      action,
      resource,
      before: structuredClone(before),
      after: structuredClone(after),
      createdAt: this.now(),
    });
  }
  notify(state, studentId, title, body) {
    state.notifications.push({
      id: id(),
      studentId,
      title,
      body,
      read: false,
      createdAt: this.now(),
    });
  }
  queueMail(state, to, subject, body) {
    state.mail.push({
      id: id(),
      to,
      subject,
      body,
      status: "PENDING",
      attempts: 0,
      createdAt: this.now(),
    });
  }
  rate(state, key, max = this.config.rateLimit) {
    state.limits = state.limits.filter((x) => x.resetAt > this.clock());
    const hashed = digest(key);
    let row = state.limits.find((x) => x.id === hashed);
    if (!row) {
      row = { id: hashed, count: 0, resetAt: this.clock() + 900000 };
      state.limits.push(row);
    }
    row.count++;
    return row.count <= max;
  }
  async attempt(fn) {
    const result = await this.store.transaction(fn);
    if (result?.failure)
      throw new HttpError(
        result.failure.status,
        result.failure.message,
        result.failure.code,
      );
    return result;
  }
  async login(body, ip) {
    const address = email(body.email);
    return this.attempt(async (state) => {
      if (
        !this.rate(state, `login:${ip}:${address}`) ||
        !this.rate(state, `login-ip:${ip}`, this.config.rateLimit * 5)
      )
        return fail(429, "Too many attempts. Try again in 15 minutes.");
      const user = state.users.find((u) => u.email === address);
      const match = await passwordMatches(body.password, user?.passwordHash);
      if (!match || user?.status !== "ACTIVE" || !user.verified)
        return fail(
          401,
          "Email or password is incorrect, or the account is unavailable.",
        );
      const raw = token();
      state.sessions = state.sessions.filter((s) => s.expiresAt > this.clock());
      state.sessions.push({
        id: id(),
        userId: user.id,
        tokenHash: digest(raw),
        expiresAt: this.clock() + this.config.sessionHours * 3600000,
        createdAt: this.now(),
      });
      this.audit(state, user, "SIGNED_IN", user.id);
      return { token: raw, user: publicUser(user) };
    });
  }
  async logout(raw) {
    return this.store.transaction((state) => {
      state.sessions = state.sessions.filter(
        (s) => s.tokenHash !== digest(raw || ""),
      );
      return { ok: true };
    });
  }
  async challenge(body, purpose, ip) {
    const address = email(body.email);
    return this.attempt((state) => {
      if (!this.rate(state, `challenge:${ip}:${address}`, 5))
        return fail(429, "Too many verification requests. Try again later.");
      const student = state.students.find(
        (s) =>
          s.email === address &&
          typeof body.matricule === "string" &&
          s.matricule.toUpperCase() === body.matricule.trim().toUpperCase() &&
          s.enrolmentStatus === "ACTIVE",
      );
      const user = state.users.find((u) => u.email === address);
      if (purpose === "register" && (!student || user))
        return fail(
          422,
          "The active institutional record does not match, or an account already exists.",
        );
      if (
        purpose === "reset" &&
        (!user || user.status !== "ACTIVE" || !user.verified)
      )
        return {
          challengeId: id(),
          message: "If this account is eligible, a reset code has been queued.",
        };
      if (
        purpose === "invite" &&
        (!user ||
          user.role === "Student" ||
          user.status !== "DISABLED" ||
          user.verified ||
          !user.invitationActive)
      )
        return {
          challengeId: id(),
          message:
            "If a staff invitation is available, an activation code has been queued.",
        };
      const prior = state.challenges.find(
        (c) =>
          c.email === address &&
          c.purpose === purpose &&
          c.createdAtMs > this.clock() - 60000 &&
          !c.consumed,
      );
      if (prior)
        return fail(429, "Wait one minute before requesting another code.");
      for (const row of state.challenges.filter(
        (c) => c.email === address && c.purpose === purpose,
      ))
        row.consumed = true;
      const challengeId = id();
      const code = String(randomInt(100000, 1000000));
      state.challenges.push({
        id: challengeId,
        email: address,
        purpose,
        studentId: student?.id,
        userId: user?.id,
        codeHash: otpDigest(this.config.secret, challengeId, code),
        expiresAt: this.clock() + 600000,
        createdAtMs: this.clock(),
        attempts: 0,
        verified: false,
        consumed: false,
      });
      this.queueMail(
        state,
        address,
        purpose === "register"
          ? "Verify your Saint Jean account"
          : purpose === "invite"
            ? "Activate your Saint Jean staff account"
            : "Reset your Saint Jean password",
        `Your verification code is ${code}. It expires in 10 minutes. Do not share this code.`,
      );
      return {
        challengeId,
        message:
          purpose === "reset"
            ? "If this account is eligible, a reset code has been queued."
            : purpose === "invite"
              ? "If a staff invitation is available, an activation code has been queued."
              : "Verification code queued.",
        ...(!this.config.production && this.config.emailMode === "development"
          ? { developmentCode: code }
          : {}),
      };
    });
  }
  async verify(body, ip) {
    return this.attempt((state) => {
      if (!this.rate(state, `verify:${ip}`, 30))
        return fail(429, "Too many verification attempts.");
      const row = state.challenges.find(
        (c) => c.id === body.challengeId && !c.consumed,
      );
      if (
        !row ||
        row.expiresAt <= this.clock() ||
        row.attempts >= 5 ||
        row.verified
      )
        return fail(422, "This code has expired or is no longer valid.");
      row.attempts++;
      if (
        typeof body.code !== "string" ||
        row.codeHash !== otpDigest(this.config.secret, row.id, body.code)
      )
        return fail(422, "The verification code is incorrect.");
      const activationToken = token();
      row.verified = true;
      row.activationHash = digest(activationToken);
      row.activationExpiresAt = this.clock() + 600000;
      row.codeHash = null;
      return { activationToken, purpose: row.purpose };
    });
  }
  async activate(body) {
    const hashed = await passwordHash(body.password);
    return this.store.transaction((state) => {
      const row = state.challenges.find(
        (c) =>
          c.id === body.challengeId &&
          c.verified &&
          !c.consumed &&
          c.activationHash === digest(body.activationToken || "") &&
          c.activationExpiresAt > this.clock(),
      );
      requireThat(
        row,
        422,
        "Verify your email again before setting a password.",
      );
      let user;
      if (row.purpose === "register") {
        const student = state.students.find(
          (s) =>
            s.id === row.studentId &&
            s.enrolmentStatus === "ACTIVE" &&
            s.email === row.email,
        );
        requireThat(
          student &&
            !state.users.some(
              (u) => u.email === row.email || u.studentId === student.id,
            ),
          409,
          "The institutional record is no longer eligible.",
        );
        user = {
          id: id(),
          name: student.name,
          email: student.email,
          role: "Student",
          studentId: student.id,
          status: "ACTIVE",
          verified: true,
          passwordHash: hashed,
          createdAt: this.now(),
        };
        state.users.push(user);
      } else if (row.purpose === "invite") {
        user = state.users.find(
          (u) =>
            u.id === row.userId &&
            u.status === "DISABLED" &&
            !u.verified &&
            u.role !== "Student" &&
            u.invitationActive,
        );
        requireThat(user, 422, "This invitation is unavailable.");
        user.passwordHash = hashed;
        user.status = "ACTIVE";
        user.verified = true;
        user.invitationActive = false;
      } else {
        user = state.users.find(
          (u) => u.id === row.userId && u.status === "ACTIVE",
        );
        requireThat(user, 422, "This account is unavailable.");
        user.passwordHash = hashed;
        state.sessions = state.sessions.filter((s) => s.userId !== user.id);
      }
      row.consumed = true;
      row.activationHash = null;
      this.audit(
        state,
        user,
        row.purpose === "reset" ? "PASSWORD_RESET" : "ACCOUNT_ACTIVATED",
        user.id,
      );
      return { ok: true };
    });
  }
  async changePassword(raw, body) {
    const hashed = await passwordHash(body.newPassword);
    return this.store.transaction(async (state) => {
      const user = this.actor(state, raw);
      requireThat(
        await passwordMatches(body.currentPassword, user.passwordHash),
        422,
        "Current password is incorrect.",
      );
      user.passwordHash = hashed;
      state.sessions = state.sessions.filter((s) => s.userId !== user.id);
      this.audit(state, user, "PASSWORD_CHANGED", user.id);
      return { ok: true };
    });
  }
  courseFor(state, user, courseId) {
    const course = state.courses.find((c) => c.id === courseId);
    requireThat(course, 404, "Course not found.");
    if (user.role === "Teacher")
      requireThat(
        course.teacherIds.includes(user.id),
        403,
        "This course is not assigned to you.",
      );
    return course;
  }
  invalidate(state, mark) {
    for (const result of state.finals.filter(
      (f) =>
        f.studentId === mark.studentId &&
        f.year === mark.year &&
        f.semester === mark.semester,
    ))
      result.stage = "DRAFT";
    const batch = state.students.find((s) => s.id === mark.studentId)?.batch;
    for (const rank of state.rankings.filter(
      (r) =>
        r.batch === batch &&
        r.year === mark.year &&
        r.semester === mark.semester,
    ))
      rank.stage = "DRAFT";
  }
  permitFor(state, user, mark) {
    return state.permits.find(
      (p) =>
        p.markId === mark.id &&
        p.requestedBy === user.id &&
        p.decision === "GRANTED" &&
        !p.used &&
        p.expiresAt > this.clock(),
    );
  }
  async saveMarks(raw, body) {
    return this.store.transaction((state) => {
      const user = this.actor(state, raw);
      cleanRole(user, ["Teacher"]);
      const course = this.courseFor(state, user, body.course);
      const selected = scope(body);
      requireThat(
        course.year === selected.year && course.semester === selected.semester,
        422,
        "This course is not in the selected semester.",
      );
      requireThat(
        ["CA 1", "CA 2", "Normal session"].includes(body.assessment),
        422,
        "Unknown assessment.",
      );
      requireThat(
        Array.isArray(body.scores) &&
          body.scores.length > 0 &&
          body.scores.length <= 500,
        422,
        "Provide 1–500 student marks.",
      );
      const seen = new Set();
      for (const row of body.scores) {
        requireThat(
          !seen.has(row.studentId),
          422,
          "A student is repeated in this list.",
        );
        seen.add(row.studentId);
        const student = state.students.find(
          (s) =>
            s.id === row.studentId &&
            s.courseIds.includes(course.id) &&
            s.enrolmentStatus === "ACTIVE",
        );
        requireThat(
          student,
          422,
          "A student is not actively enrolled in this course.",
        );
        const value = score(row.score);
        let mark = state.marks.find(
          (m) =>
            m.course === course.id &&
            m.studentId === student.id &&
            m.assessment === body.assessment &&
            m.year === selected.year &&
            m.semester === selected.semester,
        );
        if (mark) {
          requireThat(
            mark.stage === "DRAFT" && !mark.everSubmitted,
            403,
            "Use an authorised correction to change a previously submitted mark.",
          );
          requireThat(
            row.version === mark.version,
            409,
            "This mark has changed. Refresh before saving.",
          );
          const before = structuredClone(mark);
          mark.score = value;
          mark.version++;
          mark.updatedAt = this.now();
          this.audit(state, user, "MARK_DRAFT_SAVED", mark.id, before, mark);
        } else {
          requireThat(
            row.version === undefined || row.version === 0,
            409,
            "The mark no longer exists. Refresh before saving.",
          );
          mark = {
            id: id(),
            course: course.id,
            studentId: student.id,
            student: student.matricule,
            assessment: body.assessment,
            ...selected,
            score: value,
            stage: "DRAFT",
            everSubmitted: false,
            version: 1,
            enteredBy: user.id,
            updatedAt: this.now(),
          };
          state.marks.push(mark);
          this.audit(state, user, "MARK_DRAFT_CREATED", mark.id, null, mark);
        }
      }
      return { saved: body.scores.length };
    });
  }
  async submit(raw, body) {
    return this.store.transaction((state) => {
      const user = this.actor(state, raw);
      cleanRole(user, ["Teacher"]);
      const course = this.courseFor(state, user, body.course);
      const selected = scope(body);
      const students = state.students.filter(
        (s) =>
          s.enrolmentStatus === "ACTIVE" && s.courseIds.includes(course.id),
      );
      requireThat(
        students.length,
        422,
        "No students are enrolled in this course.",
      );
      const marks = students.map((s) =>
        state.marks.find(
          (m) =>
            m.studentId === s.id &&
            m.course === course.id &&
            m.assessment === body.assessment &&
            m.year === selected.year &&
            m.semester === selected.semester,
        ),
      );
      requireThat(
        marks.every((m) => m && m.score !== null),
        422,
        "Enter every enrolled student’s mark before submitting the list.",
      );
      const drafts = marks.filter((m) => m.stage === "DRAFT");
      requireThat(
        drafts.length > 0,
        409,
        "There are no draft marks to submit.",
      );
      for (const mark of drafts) {
        const before = structuredClone(mark);
        mark.stage = "SUBMITTED";
        mark.everSubmitted = true;
        mark.version++;
        mark.updatedAt = this.now();
        this.audit(state, user, "MARK_SUBMITTED", mark.id, before, mark);
      }
      return { submitted: drafts.length };
    });
  }
  async transition(raw, body) {
    return this.store.transaction((state) => {
      const user = this.actor(state, raw);
      cleanRole(user, ["Results Officer"]);
      requireThat(
        Array.isArray(body.ids) &&
          body.ids.length > 0 &&
          body.ids.length <= 500,
        422,
        "Select marks to review.",
      );
      requireThat(
        ["VALIDATED", "PUBLISHED", "DRAFT"].includes(body.to),
        422,
        "Unknown transition.",
      );
      const unique = [...new Set(body.ids)];
      for (const markId of unique) {
        const mark = state.marks.find((m) => m.id === markId);
        requireThat(mark, 404, "Mark not found.");
        requireThat(
          (body.to === "VALIDATED" && mark.stage === "SUBMITTED") ||
            (body.to === "PUBLISHED" && mark.stage === "VALIDATED") ||
            (body.to === "DRAFT" && mark.stage === "SUBMITTED"),
          409,
          "Marks must follow submission, validation and publication in order.",
        );
        requireThat(
          mark.score !== null,
          422,
          "An empty mark cannot be approved.",
        );
        if (body.to === "DRAFT") text(body.reason, "return reason", 1000);
        const before = structuredClone(mark);
        mark.stage = body.to;
        mark.version++;
        mark.updatedAt = this.now();
        this.audit(state, user, `MARK_${body.to}`, mark.id, before, mark);
        if (body.to === "PUBLISHED") {
          this.notify(
            state,
            mark.studentId,
            "New result published",
            `${state.courses.find((c) => c.id === mark.course)?.name} · ${mark.assessment}`,
          );
          const student = state.students.find((s) => s.id === mark.studentId);
          this.queueMail(
            state,
            student.email,
            "A new result is available",
            "An academic result has been published. Sign in to Saint Jean Results to view your private result.",
          );
        }
      }
      return { updated: unique.length };
    });
  }
  async correct(raw, markId, body) {
    return this.store.transaction((state) => {
      const user = this.actor(state, raw);
      cleanRole(user, ["Teacher", "Results Officer"]);
      const mark = state.marks.find((m) => m.id === markId);
      requireThat(mark, 404, "Mark not found.");
      this.courseFor(state, user, mark.course);
      requireThat(
        body.version === mark.version,
        409,
        "This mark has changed. Refresh before saving.",
      );
      const value = score(body.score);
      const reason = text(body.reason, "correction reason", 1000);
      let permit;
      if (
        user.role === "Teacher" &&
        (mark.everSubmitted || mark.stage !== "DRAFT")
      ) {
        permit = this.permitFor(state, user, mark);
        requireThat(
          permit,
          403,
          "An active administrator authorisation for this mark is required.",
        );
      }
      const before = structuredClone(mark);
      mark.score = value;
      mark.stage =
        user.role === "Results Officer" && mark.stage === "PUBLISHED"
          ? "VALIDATED"
          : "DRAFT";
      mark.version++;
      mark.updatedAt = this.now();
      mark.correctionReason = reason;
      if (permit) {
        permit.used = true;
        permit.usedAt = this.now();
      }
      this.invalidate(state, mark);
      this.audit(
        state,
        user,
        "MARK_CORRECTED",
        mark.id,
        { ...before },
        { ...mark, authorisationId: permit?.id || null },
      );
      return { ok: true };
    });
  }
  async requestPermit(raw, markId, body) {
    return this.store.transaction((state) => {
      const user = this.actor(state, raw);
      cleanRole(user, ["Teacher"]);
      const mark = state.marks.find((m) => m.id === markId);
      requireThat(mark, 404, "Mark not found.");
      this.courseFor(state, user, mark.course);
      requireThat(
        mark.everSubmitted,
        422,
        "Draft marks do not need correction permission.",
      );
      const reason = text(body.reason, "justification", 1000);
      requireThat(
        !state.permits.some(
          (p) =>
            p.markId === mark.id &&
            p.requestedBy === user.id &&
            (p.decision === "PENDING" ||
              (p.decision === "GRANTED" &&
                !p.used &&
                p.expiresAt > this.clock())),
        ),
        409,
        "An active request already exists.",
      );
      const row = {
        id: id(),
        markId,
        requestedBy: user.id,
        requestedName: user.name,
        reason,
        decision: "PENDING",
        used: false,
        expiresAt: 0,
        createdAt: this.now(),
      };
      state.permits.push(row);
      this.audit(state, user, "CORRECTION_REQUESTED", row.id, null, row);
      return { ok: true };
    });
  }
  async decidePermit(raw, permitId, body) {
    return this.store.transaction((state) => {
      const user = this.actor(state, raw);
      cleanRole(user, ["Administrator"]);
      const permit = state.permits.find(
        (p) => p.id === permitId && p.decision === "PENDING",
      );
      requireThat(permit, 409, "This request is no longer pending.");
      requireThat(
        ["GRANTED", "DENIED"].includes(body.decision),
        422,
        "Grant or deny the request.",
      );
      const before = structuredClone(permit);
      permit.decision = body.decision;
      permit.grantedBy = user.id;
      permit.expiresAt =
        body.decision === "GRANTED" ? this.clock() + 86400000 : 0;
      permit.decidedAt = this.now();
      this.audit(
        state,
        user,
        "CORRECTION_" + body.decision,
        permit.id,
        before,
        permit,
      );
      return { ok: true };
    });
  }
  async accountStatus(raw, userId, enabled) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Administrator"]);
      const user = state.users.find((u) => u.id === userId);
      requireThat(user, 404, "Account not found.");
      requireThat(
        user.id !== actor.id || enabled,
        422,
        "You cannot disable your own administrator account.",
      );
      if (!enabled && user.role === "Administrator")
        requireThat(
          state.users.filter(
            (u) => u.role === "Administrator" && u.status === "ACTIVE",
          ).length > 1,
          422,
          "Keep at least one active administrator.",
        );
      if (enabled)
        requireThat(
          user.verified,
          422,
          "The account owner must verify their invitation before activation.",
        );
      if (!enabled) {
        user.invitationActive = false;
        for (const challenge of state.challenges.filter(
          (c) => c.userId === user.id,
        ))
          challenge.consumed = true;
      }
      const before = publicUser(user);
      user.status = enabled ? "ACTIVE" : "DISABLED";
      if (!enabled)
        state.sessions = state.sessions.filter((s) => s.userId !== user.id);
      this.audit(
        state,
        actor,
        enabled ? "ACCOUNT_ENABLED" : "ACCOUNT_DISABLED",
        user.id,
        before,
        publicUser(user),
      );
      return { ok: true };
    });
  }
  async inviteStaff(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Administrator"]);
      const address = email(body.email);
      requireThat(
        address.endsWith("@institutsaintjean.org"),
        422,
        "Use an institutional staff email.",
      );
      requireThat(
        ["Teacher", "Results Officer", "Administrator"].includes(body.role),
        422,
        "Select a valid staff role.",
      );
      requireThat(
        !state.users.some((u) => u.email === address) &&
          !state.students.some((s) => s.email === address),
        409,
        "This email already has an institutional record.",
      );
      const user = {
        id: id(),
        name: text(body.name, "staff name"),
        email: address,
        role: body.role,
        status: "DISABLED",
        verified: false,
        invitationActive: true,
        passwordHash: null,
        studentId: null,
        createdAt: this.now(),
      };
      state.users.push(user);
      this.queueMail(
        state,
        address,
        "Your Saint Jean staff invitation",
        "You have been invited to Saint Jean Results. Open the app, select Activate staff invitation, and verify this institutional email to choose your own password.",
      );
      this.audit(
        state,
        actor,
        "STAFF_INVITED",
        user.id,
        null,
        publicUser(user),
      );
      return { ok: true };
    });
  }
  async saveStudent(raw, studentId, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Administrator"]);
      const student = state.students.find((s) => s.id === studentId);
      requireThat(student, 404, "Student not found.");
      const before = structuredClone(student);
      if (body.name !== undefined) student.name = text(body.name, "name");
      if (body.programme !== undefined)
        student.programme = text(body.programme, "programme");
      if (body.enrolmentStatus !== undefined) {
        requireThat(
          ["ACTIVE", "SUSPENDED", "WITHDRAWN"].includes(body.enrolmentStatus),
          422,
          "Unknown enrolment status.",
        );
        if (student.enrolmentStatus !== body.enrolmentStatus)
          student.statusPublished = false;
        student.enrolmentStatus = body.enrolmentStatus;
      }
      if (body.statusPublished !== undefined) {
        requireThat(
          typeof body.statusPublished === "boolean",
          422,
          "Select a valid publication state.",
        );
        student.statusPublished = body.statusPublished;
      }
      if (body.courseIds !== undefined) {
        requireThat(
          Array.isArray(body.courseIds) &&
            body.courseIds.length <= 30 &&
            body.courseIds.every(
              (cid) =>
                typeof cid === "string" &&
                state.courses.some((c) => c.id === cid),
            ),
          422,
          "Select valid enrolment courses.",
        );
        student.courseIds = [...new Set(body.courseIds)];
      }
      if (
        JSON.stringify(student.courseIds) !== JSON.stringify(before.courseIds)
      ) {
        for (const result of state.finals.filter(
          (f) => f.studentId === student.id,
        ))
          result.stage = "DRAFT";
      }
      if (
        student.enrolmentStatus !== before.enrolmentStatus ||
        JSON.stringify(student.courseIds) !== JSON.stringify(before.courseIds)
      ) {
        for (const ranking of state.rankings.filter(
          (r) => r.batch === student.batch,
        ))
          ranking.stage = "DRAFT";
      }
      for (const user of state.users.filter((u) => u.studentId === student.id))
        user.name = student.name;
      this.audit(
        state,
        actor,
        "STUDENT_RECORD_UPDATED",
        studentId,
        before,
        student,
      );
      return { ok: true };
    });
  }
  async importStudents(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Administrator"]);
      requireThat(
        Array.isArray(body.records) &&
          body.records.length > 0 &&
          body.records.length <= 500,
        422,
        "Import 1–500 student records.",
      );
      let count = 0;
      for (const row of body.records) {
        const matricule = text(row.matricule, "matricule", 50).toUpperCase();
        const address = email(row.email);
        requireThat(
          address.endsWith("@institutsaintjean.org"),
          422,
          "Use institutional email addresses.",
        );
        requireThat(
          !state.students.some(
            (s) => s.matricule === matricule || s.email === address,
          ) || body.update === true,
          409,
          `Duplicate institutional record: ${matricule}`,
        );
        const existing = state.students.find((s) => s.matricule === matricule);
        if (existing) {
          requireThat(
            existing.email === address,
            422,
            "Institutional email changes require a separate identity verification process.",
          );
          existing.name = text(row.name, "student name");
          existing.programme = text(
            row.programme || existing.programme,
            "programme",
          );
        } else {
          requireThat(
            !state.students.some((s) => s.email === address),
            409,
            "Email already belongs to another student.",
          );
          const level = Number(row.level || 3);
          requireThat(
            Number.isInteger(level) && level >= 1 && level <= 6,
            422,
            "Select level 1–6.",
          );
          const programme = text(
            row.programme || "Software engineering",
            "programme",
          );
          const courseIds = Array.isArray(row.courseIds)
            ? row.courseIds
            : state.courses
                .filter((c) => c.programme === programme && c.level === level)
                .map((c) => c.id);
          requireThat(
            courseIds.every((cid) => state.courses.some((c) => c.id === cid)),
            422,
            "Unknown enrolment course.",
          );
          state.students.push({
            id: id(),
            matricule,
            email: address,
            name: text(row.name, "name"),
            programme,
            level,
            batch: text(row.batch || `SE-L${level}`, "batch"),
            enrolmentStatus: "ACTIVE",
            statusPublished: true,
            courseIds,
          });
        }
        count++;
      }
      for (const rank of state.rankings) rank.stage = "DRAFT";
      this.audit(state, actor, "STUDENTS_IMPORTED", "students", null, {
        count,
      });
      return { imported: count };
    });
  }
  async saveAcademic(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Administrator"]);
      const selected = scope(body);
      const settings = state.settings[0];
      const before = structuredClone(settings);
      settings.currentYear = selected.year;
      settings.currentSemester = selected.semester;
      if (!settings.years.includes(selected.year))
        settings.years.push(selected.year);
      if (body.course) {
        const course = state.courses.find((c) => c.id === body.course);
        requireThat(course, 404, "Course not found.");
        if (body.teacherId !== undefined) {
          const teacher = state.users.find(
            (u) =>
              u.id === body.teacherId &&
              u.role === "Teacher" &&
              u.status === "ACTIVE",
          );
          requireThat(teacher, 422, "Select an active teacher.");
          course.teacherIds = [teacher.id];
        }
        if (body.credits !== undefined) {
          requireThat(
            Number.isInteger(body.credits) &&
              body.credits >= 1 &&
              body.credits <= 30,
            422,
            "Credits must be between 1 and 30.",
          );
          course.credits = body.credits;
        }
      }
      this.audit(
        state,
        actor,
        "ACADEMIC_SETTINGS_SAVED",
        body.course || "academic",
        before,
        {
          ...settings,
          course: body.course,
          teacherId: body.teacherId,
          credits: body.credits,
        },
      );
      return { ok: true };
    });
  }
  async addCourse(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Administrator"]);
      const selected = scope(body);
      const cid = text(body.id, "course code", 30).toUpperCase();
      requireThat(
        !state.courses.some((c) => c.id === cid),
        409,
        "This course code already exists.",
      );
      const credits = Number(body.credits || 3);
      requireThat(
        Number.isInteger(credits) && credits >= 1 && credits <= 30,
        422,
        "Select credits between 1 and 30.",
      );
      const course = {
        id: cid,
        name: text(body.name, "course title"),
        credits,
        ...selected,
        programme: text(body.programme || "Software engineering", "programme"),
        level: Number(body.level || 3),
        teacherIds: [],
        maxScore: 20,
      };
      state.courses.push(course);
      this.audit(state, actor, "COURSE_CREATED", cid, null, course);
      return { ok: true };
    });
  }
  async computeFinals(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Results Officer"]);
      const selected = scope(body);
      const weights = body.weights || state.settings[0].weights;
      requireThat(
        Object.keys(weights).every((k) =>
          ["CA 1", "CA 2", "Normal session"].includes(k),
        ) &&
          Object.values(weights).every(
            (w) =>
              typeof w === "number" && Number.isFinite(w) && w >= 0 && w <= 100,
          ) &&
          Math.abs(Object.values(weights).reduce((a, b) => a + b, 0) - 100) <
            0.001,
        422,
        "Assessment weights must total 100%.",
      );
      const students = state.students.filter(
        (s) =>
          s.enrolmentStatus === "ACTIVE" &&
          (!body.batch || s.batch === body.batch),
      );
      requireThat(students.length > 0, 422, "No students in this batch.");
      const results = [];
      for (const student of students) {
        const courses = state.courses.filter(
          (c) =>
            student.courseIds.includes(c.id) &&
            c.year === selected.year &&
            c.semester === selected.semester,
        );
        requireThat(courses.length > 0, 422, "No courses in this semester.");
        const inputs = [];
        const summaries = courses.map((course) => {
          let sum = 0;
          for (const [assessment, weight] of Object.entries(weights)) {
            if (weight === 0) continue;
            const mark = state.marks.find(
              (m) =>
                m.course === course.id &&
                m.studentId === student.id &&
                m.assessment === assessment &&
                m.year === selected.year &&
                m.semester === selected.semester,
            );
            requireThat(
              mark?.stage === "PUBLISHED" && mark.score !== null,
              422,
              `A required mark is not published: ${student.matricule}, ${course.id}, ${assessment}.`,
            );
            sum += (mark.score * weight) / 100;
            inputs.push({ id: mark.id, version: mark.version });
          }
          return {
            course: course.id,
            name: course.name,
            credits: course.credits,
            score: Number(sum.toFixed(4)),
          };
        });
        const average =
          summaries.reduce((a, c) => a + c.score * c.credits, 0) /
          summaries.reduce((a, c) => a + c.credits, 0);
        const result = {
          id: `final:${student.id}:${selected.year}:${selected.semester}`,
          studentId: student.id,
          batch: student.batch,
          ...selected,
          courses: summaries,
          average: Number(average.toFixed(4)),
          weights: structuredClone(weights),
          inputs,
          stage: "DRAFT",
          computedAt: this.now(),
        };
        const old = state.finals.find((f) => f.id === result.id);
        this.audit(
          state,
          actor,
          "FINAL_COMPUTED",
          result.id,
          old || null,
          result,
        );
        state.finals = state.finals.filter((f) => f.id !== result.id);
        state.finals.push(result);
        results.push(result);
      }
      state.settings[0].weights = structuredClone(weights);
      for (const rank of state.rankings.filter(
        (r) => r.year === selected.year && r.semester === selected.semester,
      ))
        rank.stage = "DRAFT";
      return { computed: results.length };
    });
  }
  async finalTransition(raw, body, to) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Results Officer"]);
      const selected = scope(body);
      const results = state.finals.filter(
        (f) =>
          f.year === selected.year &&
          f.semester === selected.semester &&
          (!body.batch || f.batch === body.batch),
      );
      requireThat(results.length > 0, 422, "Calculate final marks first.");
      for (const result of results) {
        requireThat(
          result.stage === (to === "VALIDATED" ? "DRAFT" : "VALIDATED"),
          409,
          "Validate final results before publishing.",
        );
        requireThat(
          result.inputs.every((i) =>
            state.marks.some(
              (m) =>
                m.id === i.id &&
                m.version === i.version &&
                m.stage === "PUBLISHED",
            ),
          ),
          409,
          "Assessment marks changed. Recalculate the final results.",
        );
        const before = structuredClone(result);
        result.stage = to;
        result.updatedAt = this.now();
        this.audit(state, actor, "FINAL_" + to, result.id, before, result);
        if (to === "PUBLISHED")
          this.notify(
            state,
            result.studentId,
            "Final results published",
            `${result.year} · Semester ${result.semester}`,
          );
      }
      return { updated: results.length };
    });
  }
  async computeRanking(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Results Officer"]);
      const selected = scope(body);
      const batch = text(body.batch, "batch");
      const students = state.students.filter(
        (s) => s.batch === batch && s.enrolmentStatus === "ACTIVE",
      );
      requireThat(students.length > 0, 422, "No students in this batch.");
      const finals = students.map((s) =>
        state.finals.find(
          (f) =>
            f.studentId === s.id &&
            f.year === selected.year &&
            f.semester === selected.semester &&
            f.stage === "PUBLISHED",
        ),
      );
      requireThat(
        finals.every(Boolean),
        422,
        "Publish final results for the entire batch before calculating positions.",
      );
      finals.sort(
        (a, b) =>
          b.average - a.average || a.studentId.localeCompare(b.studentId),
      );
      let position = 1;
      for (const [i, result] of finals.entries()) {
        if (i === 0 || result.average !== finals[i - 1].average)
          position = i + 1;
        const row = {
          id: `rank:${result.studentId}:${selected.year}:${selected.semester}`,
          studentId: result.studentId,
          batch,
          ...selected,
          position,
          total: finals.length,
          average: result.average,
          finalComputedAt: result.computedAt,
          stage: "VALIDATED",
          tieRule: "competition",
          computedAt: this.now(),
        };
        state.rankings = state.rankings.filter((r) => r.id !== row.id);
        state.rankings.push(row);
      }
      this.audit(
        state,
        actor,
        "RANKING_COMPUTED",
        `${batch}:${selected.year}:${selected.semester}`,
        null,
        { students: finals.length, tieRule: "competition" },
      );
      return { computed: finals.length };
    });
  }
  async publishRanking(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Results Officer"]);
      const selected = scope(body);
      const batch = text(body.batch, "batch");
      const ranks = state.rankings.filter(
        (r) =>
          r.batch === batch &&
          r.year === selected.year &&
          r.semester === selected.semester,
      );
      const expected = state.students.filter(
        (s) => s.batch === batch && s.enrolmentStatus === "ACTIVE",
      ).length;
      requireThat(
        ranks.length === expected &&
          expected > 0 &&
          ranks.every(
            (r) =>
              r.stage === "VALIDATED" &&
              state.finals.some(
                (f) =>
                  f.studentId === r.studentId &&
                  f.year === r.year &&
                  f.semester === r.semester &&
                  f.stage === "PUBLISHED" &&
                  f.computedAt === r.finalComputedAt,
              ),
          ),
        409,
        "Calculate current positions for the complete published batch first.",
      );
      for (const rank of ranks) {
        const before = structuredClone(rank);
        rank.stage = "PUBLISHED";
        rank.updatedAt = this.now();
        this.audit(state, actor, "POSITION_PUBLISHED", rank.id, before, rank);
        this.notify(
          state,
          rank.studentId,
          "Your batch position is available",
          `${rank.year} · Semester ${rank.semester}`,
        );
      }
      return { published: ranks.length };
    });
  }
  async issue(raw, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Student"]);
      const mark = state.marks.find(
        (m) =>
          m.id === body.markId &&
          m.studentId === actor.studentId &&
          m.stage === "PUBLISHED",
      );
      requireThat(mark, 403, "Select one of your own published marks.");
      const row = {
        id: id(),
        studentId: actor.studentId,
        markId: mark.id,
        message: text(body.message, "description", 2000),
        status: "OPEN",
        createdAt: this.now(),
      };
      state.issues.push(row);
      this.audit(state, actor, "MARK_ISSUE_REPORTED", row.id, null, {
        markId: mark.id,
      });
      return { ok: true };
    });
  }
  async resolveIssue(raw, issueId, body) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      cleanRole(actor, ["Results Officer"]);
      const issue = state.issues.find(
        (i) => i.id === issueId && i.status === "OPEN",
      );
      requireThat(issue, 404, "Open report not found.");
      issue.response = text(body.response, "response", 2000);
      issue.status = "RESOLVED";
      issue.resolvedBy = actor.id;
      issue.resolvedAt = this.now();
      this.notify(
        state,
        issue.studentId,
        "Your mark enquiry has a response",
        issue.response,
      );
      this.audit(state, actor, "MARK_ISSUE_RESOLVED", issue.id, null, {
        status: issue.status,
      });
      return { ok: true };
    });
  }
  async readNotification(raw, notificationId) {
    return this.store.transaction((state) => {
      const actor = this.actor(state, raw);
      const notification = state.notifications.find(
        (n) => n.id === notificationId && n.studentId === actor.studentId,
      );
      requireThat(notification, 404, "Notification not found.");
      notification.read = true;
      return { ok: true };
    });
  }
  async snapshot(raw) {
    const state = await this.store.read();
    const user = this.actor(state, raw);
    const isStudent = user.role === "Student";
    const isAdmin = user.role === "Administrator";
    const isOfficer = user.role === "Results Officer";
    const courses = state.courses.filter((c) =>
      isStudent
        ? state.students
            .find((s) => s.id === user.studentId)
            ?.courseIds.includes(c.id)
        : user.role === "Teacher"
          ? c.teacherIds.includes(user.id)
          : true,
    );
    const allowed = new Set(courses.map((c) => c.id));
    const students = state.students.filter((s) =>
      isStudent
        ? s.id === user.studentId
        : user.role === "Teacher"
          ? s.courseIds.some((c) => allowed.has(c))
          : true,
    );
    return {
      user: publicUser(user),
      students,
      courses,
      marks: isAdmin
        ? []
        : state.marks.filter((m) =>
            isStudent
              ? m.studentId === user.studentId && m.stage === "PUBLISHED"
              : allowed.has(m.course),
          ),
      users: isAdmin ? state.users.map(publicUser) : [],
      teachers: isAdmin
        ? state.users.filter((u) => u.role === "Teacher").map(publicUser)
        : [],
      settings: state.settings[0] || null,
      finals: state.finals.filter((f) =>
        isStudent
          ? f.studentId === user.studentId && f.stage === "PUBLISHED"
          : isOfficer,
      ),
      rankings: state.rankings.filter((r) =>
        isStudent
          ? r.studentId === user.studentId && r.stage === "PUBLISHED"
          : isOfficer,
      ),
      permits: state.permits.filter(
        (p) => isAdmin || p.requestedBy === user.id,
      ),
      audit: isAdmin ? state.audit : [],
      notifications: state.notifications.filter(
        (n) => n.studentId === user.studentId,
      ),
      issues: state.issues.filter(
        (i) => isOfficer || (isStudent && i.studentId === user.studentId),
      ),
      emailMode: this.config.emailMode,
    };
  }
}
