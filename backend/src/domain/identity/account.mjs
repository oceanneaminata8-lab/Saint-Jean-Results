// Identity bounded context — User account rules (FR1, FR4, class diagram: User).
// No user account is ever deleted: it is DISABLED (FR4).
import { requireThat } from "../../shared/errors.mjs";
import { ROLES } from "./roles.mjs";

export const ACCOUNT_STATUS = Object.freeze({ ACTIVE: "ACTIVE", DISABLED: "DISABLED" });

// FR1 business rule: authenticated AND status = ACTIVE (AND role permission, see roles.mjs).
export const canSignIn = (user) => user?.status === ACCOUNT_STATUS.ACTIVE && user.verified === true;

// The API representation of an account: never includes secrets.
export const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  profilePicture: u.profilePicture ?? null,
  role: u.role,
  status: u.status,
  studentId: u.studentId ?? null,
  managedProgramIds: u.managedProgramIds ?? null,
  verified: u.verified,
});

export function assertCanChangeStatus({ actor, target, enabled, activeAdministrators }) {
  requireThat(target._id !== actor._id || enabled, 422, "You cannot disable your own administrator account.");
  if (!enabled && target.role === ROLES.ADMIN)
    requireThat(activeAdministrators > 1, 422, "Keep at least one active administrator.");
  if (enabled) requireThat(target.verified, 422, "The account owner must verify their invitation before activation.");
}

export function newStudentAccount({ id, student, passwordHash, now }) {
  return {
    _id: id,
    name: student.name,
    email: student.email,
    role: ROLES.STUDENT,
    studentId: student._id,
    status: ACCOUNT_STATUS.ACTIVE,
    verified: true,
    passwordHash,
    tokenVersion: 0,
    invitationActive: false,
    createdAt: now,
  };
}

export function newStaffInvitation({ id, name, email, role, now, managedProgramIds }) {
  return {
    _id: id,
    name,
    email,
    role,
    status: ACCOUNT_STATUS.DISABLED,
    verified: false,
    invitationActive: true,
    passwordHash: null,
    studentId: null,
    ...(role === ROLES.ADMIN ? { managedProgramIds } : {}),
    tokenVersion: 0,
    createdAt: now,
  };
}
