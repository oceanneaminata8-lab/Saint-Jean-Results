// Use cases: log in (UC1), refresh, log out, register with matricule and name (UC2),
// verify institutional email (FR3), activate, reset or change a password.
import { randomInt } from "node:crypto";
import { requireThat, HttpError } from "../../shared/errors.mjs";
import { email, identifier, oneOf, passwordRule, text } from "../../shared/validation.mjs";
import { token, digest, otpDigest, passwordHash, passwordMatches } from "../../infrastructure/security/crypto.mjs";
import { signAccessToken } from "../../infrastructure/security/jwt.mjs";
import { canSignIn, newStudentAccount, publicUser } from "../../domain/identity/account.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { sameName } from "../../domain/students/student.mjs";
import { parseYearLabel } from "../../domain/academic/academicYear.mjs";
import {
  CODE_MINUTES,
  MAX_CODE_ATTEMPTS,
  NEUTRAL_MESSAGE,
  RESEND_DELAY_MS,
  SUBJECTS,
  isEligible,
} from "../../domain/identity/verification.mjs";
import { sectionLang, translate, userLang } from "../../shared/i18n.mjs";
import { audit, consumeRateLimit, queueMail } from "../shared.mjs";

const DAY = 86400000;

async function issueTokens(ctx, user, session) {
  const refreshToken = token();
  await ctx.repos.refreshTokens.insert(
    {
      _id: digest(refreshToken),
      userId: user._id,
      tokenVersion: user.tokenVersion || 0,
      expiresAt: new Date(ctx.clock() + ctx.config.refreshTokenDays * DAY),
    },
    { session },
  );
  return {
    accessToken: signAccessToken(ctx.config, user, ctx.clock()),
    refreshToken,
    expiresIn: ctx.config.accessTokenMinutes * 60,
    user: publicUser(user),
  };
}

// FR4: disabling, password reset or change revokes every token of the account.
export async function revokeAll(ctx, session, userId) {
  await ctx.repos.users.bumpTokenVersion(userId, { session });
  await ctx.repos.users.updateById(userId, { pushTokens: [] }, { session });
  await ctx.repos.refreshTokens.revokeAllOf(userId, { session });
}

export async function login(ctx, body, ip) {
  const address = email(body.email);
  await consumeRateLimit(ctx, `login:${ip}:${address}`, ctx.config.rateLimit);
  await consumeRateLimit(ctx, `login-ip:${ip}`, ctx.config.rateLimit * 5);
  const user = await ctx.repos.users.findByEmail(address);
  const match = await passwordMatches(body.password, user?.passwordHash);
  if (!match || !canSignIn(user))
    throw new HttpError(401, "Email or password is incorrect, or the account is unavailable.", "INVALID_CREDENTIALS");
  return ctx.tx(async (session) => {
    await audit(ctx, session, user, "SIGNED_IN", user._id);
    return issueTokens(ctx, user, session);
  });
}

// Refresh-token rotation: each refresh token is used once.
export async function refresh(ctx, body) {
  const raw = typeof body.refreshToken === "string" ? body.refreshToken : "";
  return ctx.tx(async (session) => {
    const row = await ctx.repos.refreshTokens.findOneAndDelete({ _id: digest(raw) }, { session });
    const user = row && (await ctx.repos.users.findById(row.userId, { session }));
    if (!row || row.expiresAt <= ctx.now() || !canSignIn(user) || (user.tokenVersion || 0) !== row.tokenVersion)
      throw new HttpError(401, "Please sign in again.", "UNAUTHENTICATED");
    return issueTokens(ctx, user, session);
  });
}

export async function logout(ctx, body) {
  if (typeof body.refreshToken === "string") await ctx.repos.refreshTokens.deleteOne({ _id: digest(body.refreshToken) });
  return { ok: true };
}

// The record's batch (admission year) must be the one given, and its programme's language section must match
// the chosen one. A programme whose section the administration has not set yet accepts either.
async function inBatchAndSection(ctx, student, batchYear, section, session) {
  const batch = await ctx.repos.batches.findById(student.batchId, { session });
  const year = batch && (await ctx.repos.years.findById(batch.yearId, { session }));
  const program = await ctx.repos.programs.findById(student.programId, { session });
  const stream = program?.language ?? "UNASSIGNED";
  return year?.label === batchYear && (stream === "UNASSIGNED" || stream === section);
}

// `lang` is the language of the request; the code email follows the section (registration) or the account.
export async function startChallenge(ctx, body, purpose, ip, lang = "en") {
  // Student registration: the active record is found by matricule and registered name. The record has
  // no email; owning the one given here is proved by the code sent to it.
  const address = email(body.email);
  const matricule = purpose === "register" ? text(body.matricule, "matricule", 50).toUpperCase() : null;
  const name = purpose === "register" ? text(body.name, "name") : null;
  const batchYear = purpose === "register" ? parseYearLabel(body.batchYear).label : null;
  const section = purpose === "register" ? oneOf(body.section, ["ANGLOPHONE", "FRANCOPHONE"], "section") : null;
  await consumeRateLimit(ctx, `challenge:${ip}:${address}`, 5, "Too many verification requests. Try again later.");
  if (matricule) await consumeRateLimit(ctx, `challenge-matricule:${matricule}`, 10, "Too many attempts for this matricule. Try again later.");
  return ctx.tx(async (session) => {
    const { students, users, verifications } = ctx.repos;
    let student = null;
    if (matricule) {
      const candidate = await students.findOne({ matricule, enrolmentStatus: "ACTIVE" }, { session });
      if (candidate && sameName(candidate.name, name) && (await inBatchAndSection(ctx, candidate, batchYear, section, session))) {
        const emailOwner = await students.findByEmail(address, { session });
        const taken = (await users.findByStudentId(candidate._id, { session })) || (emailOwner && emailOwner._id !== candidate._id);
        if (!taken) student = candidate;
      }
    }
    const user = await users.findByEmail(address, { session });
    if (!isEligible(purpose, { student, user })) {
      if (purpose === "register")
        throw new HttpError(
          422,
          "No active student record matches this matricule and name, or an account already exists. Contact the administration.",
          "REGISTRATION_REFUSED",
        );
      return { challengeId: ctx.id(), message: translate(NEUTRAL_MESSAGE[purpose], lang) };
    }
    const recent = await verifications.findRecent(address, purpose, new Date(ctx.clock() - RESEND_DELAY_MS), { session });
    requireThat(!recent, 429, "Wait one minute before requesting another code.", "RATE_LIMITED");
    await verifications.supersede(address, purpose, { session });
    const challengeId = ctx.id();
    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(ctx.clock() + CODE_MINUTES * 60000);
    await verifications.insert(
      {
        _id: challengeId,
        email: address,
        purpose,
        studentId: student?._id ?? null,
        userId: user?._id ?? null,
        ...(section ? { section } : {}),
        codeHash: otpDigest(ctx.config.secret, challengeId, code),
        attempts: 0,
        verified: false,
        consumed: false,
        expiresAt,
        purgeAt: new Date(expiresAt.getTime() + DAY),
      },
      { session },
    );
    await queueMail(
      ctx,
      session,
      address,
      SUBJECTS[purpose],
      {
        en: `Your verification code is ${code}. It expires in ${CODE_MINUTES} minutes. Do not share this code.`,
        fr: `Votre code de vérification est ${code}. Il expire dans ${CODE_MINUTES} minutes. Ne le communiquez à personne.`,
      },
      { expiresAt, minutes: CODE_MINUTES, programme: student ? await programmeCard(ctx, { ...student, section }, session) : null },
      purpose === "register" ? sectionLang(section) : userLang(user, lang),
    );
    return {
      challengeId,
      message: translate(NEUTRAL_MESSAGE[purpose], lang),
      ...(!ctx.config.production && ctx.config.emailMode === "development" ? { developmentCode: code } : {}),
    };
  });
}

// The programme the student is joining, shown in the verification email.
async function programmeCard(ctx, student, session) {
  const [program, batch] = await Promise.all([
    ctx.repos.programs.findById(student.programId, { session }),
    ctx.repos.batches.findById(student.batchId, { session }),
  ]);
  const intake = batch && (await ctx.repos.years.findById(batch.yearId, { session }));
  return {
    name: student.name,
    matricule: student.matricule,
    programme: program?.name ?? "",
    code: program?.code ?? "",
    degree: program?.degree ?? "",
    years: program?.durationYears ?? null,
    batch: batch?.label ?? "",
    intake: intake?.label ?? "",
    section: { FRANCOPHONE: "Francophone", ANGLOPHONE: "Anglophone" }[student.section ?? program?.language] ?? "",
  };
}

export async function verifyCode(ctx, body, ip) {
  await consumeRateLimit(ctx, `verify:${ip}`, 30, "Too many verification attempts.");
  const challengeId = identifier(body.challengeId, "verification request");
  const row = await ctx.repos.verifications.registerAttempt(challengeId, ctx.now(), MAX_CODE_ATTEMPTS);
  requireThat(row, 422, "This code has expired or is no longer valid.", "CODE_EXPIRED");
  requireThat(
    typeof body.code === "string" && row.codeHash === otpDigest(ctx.config.secret, row._id, body.code),
    422,
    "The verification code is incorrect.",
    "CODE_INCORRECT",
  );
  const activationToken = token();
  await ctx.repos.verifications.updateById(row._id, {
    verified: true,
    codeHash: null,
    activationHash: digest(activationToken),
    activationExpiresAt: new Date(ctx.clock() + CODE_MINUTES * 60000),
  });
  return { activationToken, purpose: row.purpose };
}

// `lang`: the language the invited staff member chose on the activation screens (kept on the account).
export async function activate(ctx, body, lang = "en") {
  const hashed = await passwordHash(body.password);
  return ctx.tx(async (session) => {
    const { verifications, users, students } = ctx.repos;
    const row = await verifications.findOne(
      {
        _id: identifier(body.challengeId, "verification request"),
        verified: true,
        consumed: false,
        activationHash: digest(typeof body.activationToken === "string" ? body.activationToken : ""),
        activationExpiresAt: { $gt: ctx.now() },
      },
      { session },
    );
    requireThat(row, 422, "Verify your email again before setting a password.", "CODE_EXPIRED");
    let user;
    if (row.purpose === "register") {
      const student = await students.findOne({ _id: row.studentId, enrolmentStatus: "ACTIVE" }, { session });
      const emailOwner = student && (await students.findByEmail(row.email, { session }));
      const taken =
        student &&
        ((await users.findByEmail(row.email, { session })) ||
          (await users.findByStudentId(student._id, { session })) ||
          (emailOwner && emailOwner._id !== student._id));
      requireThat(student && !taken, 409, "The institutional record is no longer eligible.");
      // The verified email now belongs to the record and to the account.
      // The section chosen at registration is kept on the record and sets the account language.
      const section = row.section ?? student.section;
      await students.updateById(student._id, { email: row.email, ...(section ? { section } : {}) }, { session });
      user = await users.insert(
        newStudentAccount({ id: ctx.id(), student: { ...student, email: row.email, section }, passwordHash: hashed, now: ctx.now() }),
        { session },
      );
    } else if (row.purpose === "invite") {
      user = await users.findOneAndUpdate(
        { _id: row.userId, status: "DISABLED", verified: false, invitationActive: true, role: { $ne: ROLES.STUDENT } },
        { $set: { passwordHash: hashed, status: "ACTIVE", verified: true, invitationActive: false, language: lang === "fr" ? "fr" : "en" } },
        { session },
      );
      requireThat(user, 422, "This invitation is unavailable.");
    } else {
      user = await users.findOneAndUpdate({ _id: row.userId, status: "ACTIVE" }, { $set: { passwordHash: hashed } }, { session });
      requireThat(user, 422, "This account is unavailable.");
      await revokeAll(ctx, session, user._id);
    }
    await verifications.updateById(row._id, { consumed: true, activationHash: null }, { session });
    await audit(ctx, session, user, row.purpose === "reset" ? "PASSWORD_RESET" : "ACCOUNT_ACTIVATED", user._id);
    return { ok: true };
  });
}

export async function changePassword(ctx, user, body) {
  passwordRule(body.newPassword);
  requireThat(await passwordMatches(body.currentPassword, user.passwordHash), 422, "Current password is incorrect.");
  const hashed = await passwordHash(body.newPassword);
  return ctx.tx(async (session) => {
    await ctx.repos.users.updateById(user._id, { passwordHash: hashed }, { session });
    await revokeAll(ctx, session, user._id);
    await audit(ctx, session, user, "PASSWORD_CHANGED", user._id);
    return { ok: true };
  });
}
