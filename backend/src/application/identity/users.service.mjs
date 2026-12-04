// Use cases: current user, manage accounts (FR4 — disable/re-enable, never
// delete) and invite staff.
import { requireThat } from "../../shared/errors.mjs";
import { identifier, institutionalEmail, oneOf, text } from "../../shared/validation.mjs";
import { ROLES, STAFF_ROLES } from "../../domain/identity/roles.mjs";
import { ACCOUNT_STATUS, assertCanChangeStatus, newStaffInvitation, publicUser } from "../../domain/identity/account.mjs";
import { toApi } from "../../container.mjs";
import { audit, queueMail } from "../shared.mjs";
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

export async function listUsers(ctx, actor, query = {}) {
  const filters = [];
  if (query.role) filters.push({ role: oneOf(query.role, Object.values(ROLES), "role") });
  if (actor.role === ROLES.ADMIN && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*")) {
    const records = await ctx.repos.students.find(
      { programId: { $in: actor.managedProgramIds } },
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
    if (target.role === ROLES.STUDENT && actor.role === ROLES.ADMIN && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*")) {
      const student = await ctx.repos.students.findById(target.studentId, { session });
      requireThat(student && actor.managedProgramIds.includes(student.programId), 403, "This student is outside your administrator scope.");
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

export async function inviteStaff(ctx, actor, body) {
  const address = institutionalEmail(body.email, "Use an institutional staff email.");
  const role = oneOf(body.role, STAFF_ROLES, "staff role");
  const name = text(body.name, "staff name");
  let managedProgramIds;
  if (role === ROLES.ADMIN) {
    requireThat(Array.isArray(body.managedProgramIds) && body.managedProgramIds.length > 0, 422, "Assign at least one programme to this administrator.");
    managedProgramIds = [...new Set(body.managedProgramIds.map((id) => identifier(id, "programme")))];
    requireThat((await ctx.repos.programs.count({ _id: { $in: managedProgramIds } })) === managedProgramIds.length, 422, "Select valid programmes.");
    const actorPrograms = actor.managedProgramIds;
    requireThat(!Array.isArray(actorPrograms) || actorPrograms.includes("*") || managedProgramIds.every((id) => actorPrograms.includes(id)), 403, "You cannot assign programmes outside your own scope.");
  }
  return ctx.tx(async (session) => {
    const taken =
      (await ctx.repos.users.findByEmail(address, { session })) || (await ctx.repos.students.findByEmail(address, { session }));
    requireThat(!taken, 409, "This email already has an institutional record.");
    const user = await ctx.repos.users.insert(newStaffInvitation({ id: ctx.id(), name, email: address, role, now: ctx.now(), managedProgramIds }), {
      session,
    });
    await queueMail(
      ctx,
      session,
      address,
      "Your Saint Jean staff invitation",
      "You have been invited to Saint Jean Results. Open the app, select Activate staff invitation, and verify this institutional email to choose your own password.",
    );
    await audit(ctx, session, actor, "STAFF_INVITED", user._id, null, publicUser(user));
    return { id: user._id };
  });
}

export async function setManagedPrograms(ctx, actor, userId, body) {
  requireThat(Array.isArray(body.managedProgramIds) && body.managedProgramIds.length > 0, 422, "Assign at least one programme to this administrator.");
  const managedProgramIds = [...new Set(body.managedProgramIds.map((id) => identifier(id, "programme")))];
  return ctx.tx(async (session) => {
    const target = await ctx.repos.users.findById(identifier(userId, "account"), { session });
    requireThat(target?.role === ROLES.ADMIN, 404, "Administrator account not found.");
    requireThat((await ctx.repos.programs.count({ _id: { $in: managedProgramIds } }, { session })) === managedProgramIds.length, 422, "Select valid programmes.");
    const actorPrograms = actor.managedProgramIds;
    requireThat(!Array.isArray(actorPrograms) || actorPrograms.includes("*") || managedProgramIds.every((id) => actorPrograms.includes(id)), 403, "You cannot assign programmes outside your own scope.");
    const before = target.managedProgramIds ?? null;
    await ctx.repos.users.updateById(target._id, { managedProgramIds }, { session });
    await audit(ctx, session, actor, "ADMIN_PROGRAM_SCOPE_UPDATED", target._id, { managedProgramIds: before }, { managedProgramIds });
    return { ok: true, managedProgramIds };
  });
}
