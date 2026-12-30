// Use cases: current user, manage accounts (FR4 — disable/re-enable, never
// delete) and invite staff.
import { requireThat } from "../../shared/errors.mjs";
import { identifier, institutionalEmail, integer, oneOf, text } from "../../shared/validation.mjs";
import { ROLES, STAFF_ROLES } from "../../domain/identity/roles.mjs";
import { ACCOUNT_STATUS, assertCanChangeStatus, newStaffInvitation, publicUser } from "../../domain/identity/account.mjs";
import { toApi } from "../../container.mjs";
import { audit, queueMail } from "../shared.mjs";
import { assertBatchScope, isNarrowed, managedBatches } from "../academic/programScope.mjs";
import { revokeAll } from "./auth.service.mjs";
import { cohortLevel } from "../students/students.service.mjs";

export async function me(ctx, user) {
  const { students, notifications } = ctx.repos;
  const student = user.studentId ? await students.findById(user.studentId) : null;
  const current = student ? await ctx.repos.semesters.findCurrent() : null;
  const level = student ? (await cohortLevel(ctx, student, current?.yearId)).level : null;
  return {
    user: publicUser(user),
    student: student && {
      id: student._id,
      matricule: student.matricule,
      batchId: student.batchId,
      programId: student.programId,
      level,
    },
    notifications: user.studentId ? (await notifications.latestOf(user.studentId)).map(toApi) : [],
    emailMode: ctx.config.production ? "smtp" : ctx.config.emailMode,
  };
}

export async function markNotificationRead(ctx, user, notificationId) {
  const result = await ctx.repos.notifications.updateOne(
    { _id: identifier(notificationId), studentId: user.studentId ?? "-" },
    { $set: { read: true } },
  );
  requireThat(result.matchedCount, 404, "Notification not found.");
  return { ok: true };
}

// Registers this phone for push notifications, or forgets it (sign-out). A phone belongs to the last account signed in on it.
export async function setPushToken(ctx, user, body) {
  requireThat(typeof body.token === "string" && /^Expo(nent)?PushToken\[[\w-]{1,100}\]$/.test(body.token), 422, "This phone cannot receive notifications.");
  await ctx.repos.users.updateMany({ pushTokens: body.token }, { $pull: { pushTokens: body.token } });
  if (body.enabled !== false)
    await ctx.repos.users.updateOne({ _id: user._id }, { $push: { pushTokens: { $each: [body.token], $slice: -5 } } });
  return { ok: true };
}

function profilePictureValue(value) {
  if (value === null) return null;
  requireThat(typeof value === "string" && value.length <= 400_000, 422, "Choose a profile photo smaller than 256 KB.");
  const match = /^data:image\/(?:jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  requireThat(match, 422, "Choose a JPEG or PNG profile photo.");
  const bytes = Buffer.from(match[1], "base64");
  requireThat(bytes.length > 0 && bytes.length <= 256 * 1024, 422, "Choose a profile photo smaller than 256 KB.");
  return value;
}

export async function updateProfilePicture(ctx, user, body) {
  const profilePicture = profilePictureValue(body.profilePicture);
  return ctx.tx(async (session) => {
    const current = await ctx.repos.users.findById(user._id, { session });
    requireThat(current, 404, "Account not found.");
    await ctx.repos.users.updateById(current._id, { profilePicture }, { session });
    await audit(ctx, session, user, "PROFILE_PICTURE_UPDATED", current._id, { profilePicture: current.profilePicture ?? null }, { profilePicture });
    return { ok: true };
  });
}

// Language of the app, emails and notifications for this account.
export async function updateLanguage(ctx, user, body) {
  const language = oneOf(body.language, ["en", "fr"], "language");
  await ctx.repos.users.updateById(user._id, { language });
  return { ok: true, language };
}

export async function listUsers(ctx, actor, query = {}) {
  const filters = [];
  if (query.role) filters.push({ role: oneOf(query.role, Object.values(ROLES), "role") });
  const scope = await managedBatches(ctx, actor);
  if (scope) {
    const records = await ctx.repos.students.find(
      { batchId: { $in: scope } },
      { projection: { _id: 1 } },
    );
    filters.push({ $or: [{ role: { $ne: ROLES.STUDENT } }, { studentId: { $in: records.map((student) => student._id) } }] });
  }
  const filter = filters.length ? { $and: filters } : {};
  const users = await ctx.repos.users.find(filter, { sort: { role: 1, name: 1 } });
  return users.map((u) => ({ ...publicUser(u), managedProgramIds: u.managedProgramIds ?? null, invitationActive: !!u.invitationActive, disabledAt: u.disabledAt ?? null }));
}

export async function listTeachers(ctx) {
  const teachers = await ctx.repos.users.find({ role: ROLES.TEACHER, status: ACCOUNT_STATUS.ACTIVE }, { sort: { name: 1 } });
  return teachers.map((u) => ({ id: u._id, name: u.name, email: u.email }));
}

export async function setAccountStatus(ctx, actor, userId, enabled) {
  return ctx.tx(async (session) => {
    const { users, verifications } = ctx.repos;
    const target = await users.findById(identifier(userId, "account"), { session });
    requireThat(target, 404, "Account not found.");
    if (target.role === ROLES.STUDENT) {
      const student = await ctx.repos.students.findById(target.studentId, { session });
      await assertBatchScope(ctx, actor, student?.batchId, session, "This student is outside your administrator scope.");
    }
    assertCanChangeStatus({
      actor,
      target,
      enabled,
      activeAdministrators: await users.countActiveByRole(ROLES.ADMIN, { session }),
    });
    const changes = enabled
      ? { status: ACCOUNT_STATUS.ACTIVE, enabledBy: actor._id, enabledAt: ctx.now() }
      : { status: ACCOUNT_STATUS.DISABLED, invitationActive: false, disabledBy: actor._id, disabledAt: ctx.now() };
    await users.updateById(target._id, changes, { session });
    if (!enabled) {
      await revokeAll(ctx, session, target._id);
      await verifications.consumeAllOfUser(target._id, { session });
    }
    await audit(
      ctx,
      session,
      actor,
      enabled ? "ACCOUNT_ENABLED" : "ACCOUNT_DISABLED",
      target._id,
      publicUser(target),
      publicUser({ ...target, ...changes }),
    );
    return { ok: true };
  });
}

// What an administrator is given to manage, never more than the actor manages. A field left out keeps its current value.
async function scopeFrom(ctx, actor, body, current = {}, session) {
  requireThat(Array.isArray(body.managedProgramIds) && body.managedProgramIds.length > 0, 422, "Assign at least one programme to this administrator.");
  const managedProgramIds = [...new Set(body.managedProgramIds.map((id) => identifier(id, "programme")))];
  requireThat((await ctx.repos.programs.count({ _id: { $in: managedProgramIds } }, { session })) === managedProgramIds.length, 422, "Select valid programmes.");
  const own = actor.managedProgramIds;
  requireThat(!Array.isArray(own) || own.includes("*") || managedProgramIds.every((id) => own.includes(id)), 403, "You cannot assign programmes outside your own scope.");
  const levels = body.managedLevels ?? current.managedLevels ?? [];
  const batches = body.managedBatchIds ?? current.managedBatchIds ?? [];
  requireThat(Array.isArray(levels) && Array.isArray(batches) && batches.length <= 100, 422, "Select valid levels and batches.");
  const managedLevels = [...new Set(levels.map((level) => integer(level, "Level", 1, 6)))].sort();
  const managedBatchIds = [...new Set(batches.map((id) => identifier(id, "batch")))];
  requireThat(
    (await ctx.repos.batches.count({ _id: { $in: managedBatchIds }, programId: { $in: managedProgramIds } }, { session })) === managedBatchIds.length,
    422,
    "Select batches of the chosen programmes.",
  );
  // An empty list means "all": a limited administrator must pass their own limits on.
  const within = (limit, chosen) => !limit?.length || (chosen.length > 0 && chosen.every((v) => limit.includes(v)));
  requireThat(
    !isNarrowed(actor) || (within(actor.managedLevels, managedLevels) && within(actor.managedBatchIds, managedBatchIds)),
    403,
    "You cannot assign levels or batches outside your own scope.",
  );
  return { managedProgramIds, managedLevels, managedBatchIds };
}

// The invitation is written in the inviter's language (the invitee has not chosen one yet).
export async function inviteStaff(ctx, actor, body, lang = "en") {
  const address = institutionalEmail(body.email, "Use an institutional staff email.");
  const role = oneOf(body.role, STAFF_ROLES, "staff role");
  const name = text(body.name, "staff name");
  const scope = role === ROLES.ADMIN ? await scopeFrom(ctx, actor, body) : undefined;
  return ctx.tx(async (session) => {
    const taken =
      (await ctx.repos.users.findByEmail(address, { session })) || (await ctx.repos.students.findByEmail(address, { session }));
    requireThat(!taken, 409, "This email already has an institutional record.");
    const user = await ctx.repos.users.insert(newStaffInvitation({ id: ctx.id(), name, email: address, role, now: ctx.now(), scope }), {
      session,
    });
    await queueMail(
      ctx,
      session,
      address,
      { en: "Your Saint Jean staff invitation", fr: "Votre invitation au personnel de Saint Jean" },
      {
        en: "You have been invited to Saint Jean Results. Open the app, select Activate staff invitation, and verify this institutional email to choose your own password.",
        fr: "Vous avez été invité(e) sur Saint Jean Résultats. Ouvrez l'application, sélectionnez « Activer l'invitation du personnel », puis vérifiez cette adresse e-mail institutionnelle pour choisir votre propre mot de passe.",
      },
      null,
      lang,
    );
    await audit(ctx, session, actor, "STAFF_INVITED", user._id, null, publicUser(user));
    return { id: user._id };
  });
}

export async function setManagedPrograms(ctx, actor, userId, body) {
  return ctx.tx(async (session) => {
    const target = await ctx.repos.users.findById(identifier(userId, "account"), { session });
    requireThat(target?.role === ROLES.ADMIN, 404, "Administrator account not found.");
    const scope = await scopeFrom(ctx, actor, body, target, session);
    const { managedProgramIds = null, managedLevels = [], managedBatchIds = [] } = target;
    await ctx.repos.users.updateById(target._id, scope, { session });
    await audit(ctx, session, actor, "ADMIN_PROGRAM_SCOPE_UPDATED", target._id, { managedProgramIds, managedLevels, managedBatchIds }, scope);
    return { ok: true, ...scope };
  });
}
