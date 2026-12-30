// Identity context: users, verification codes, refresh tokens, rate limits.
import { collection, str, strOrNull, bool, int, enumOf, date, dateOrNull, refs, ROLES } from "./types.mjs";

export const users = collection({
  name: "users",
  description: "User accounts (Student | Teacher | Results Officer | Administrator). Never deleted (FR4).",
  required: ["email", "name", "role", "status", "verified", "tokenVersion"],
  properties: {
    email: str("Institutional email, lower case, unique"),
    name: str("Full name"),
    passwordHash: strOrNull("scrypt salted hash; null until the owner chooses a password"),
    role: enumOf(ROLES, "Role (RBAC, Table 5)"),
    status: enumOf(["ACTIVE", "DISABLED"], "Account status"),
    verified: bool("Institutional email verified"),
    studentId: strOrNull("→ students._id for student accounts"),
    profilePicture: strOrNull("Small, user-provided profile image data URI"),
    language: enumOf(["en", "fr"], "Language of the app, emails and notifications; students start with their section's"),
    roles: { bsonType: "array", items: { enum: ["TEACHER", "RESULTS_OFFICER", "COURSE_ADMIN", "ADMIN"] }, description: "Extra staff roles this account may act as (X-Acting-Role header)" },
    managedProgramIds: refs("→ programs._id managed by this administrator; absent = legacy unrestricted administrator"),
    managedLevels: { bsonType: "array", items: { bsonType: "int" }, description: "Study levels this administrator is limited to; empty = every level" },
    managedBatchIds: refs("→ batches._id this administrator is limited to; empty = every batch"),
    pushTokens: refs("Expo push tokens of the phones signed in to this account"),
    tokenVersion: int("Incremented to revoke every JWT of the account"),
    invitationActive: bool("Staff invitation not yet activated"),
    disabledBy: strOrNull("→ users._id"),
    disabledAt: dateOrNull("When the account was disabled"),
  },
  indexes: [
    [{ email: 1 }, { unique: true }],
    [{ studentId: 1 }, { unique: true, partialFilterExpression: { studentId: { $type: "string" } } }],
    [{ role: 1, status: 1 }],
  ],
});

export const verificationChallenges = collection({
  name: "verificationChallenges",
  description: "One-time email codes for registration, staff invitation and password reset (FR3).",
  required: ["email", "purpose", "attempts", "verified", "consumed", "expiresAt", "purgeAt"],
  properties: {
    email: str("Target institutional email"),
    purpose: enumOf(["register", "invite", "reset"], "Why the code was issued"),
    studentId: strOrNull("→ students._id (registration)"),
    userId: strOrNull("→ users._id (invitation, reset)"),
    section: enumOf(["ANGLOPHONE", "FRANCOPHONE"], "Language section chosen at registration"),
    codeHash: strOrNull("HMAC of the code; cleared once verified"),
    attempts: int("Failed attempts (max 5)"),
    verified: bool("Code accepted"),
    consumed: bool("Used or superseded"),
    activationHash: strOrNull("Hash of the activation token issued after verification"),
    activationExpiresAt: dateOrNull("Activation token expiry"),
    expiresAt: date("Code expiry (25 minutes)"),
    purgeAt: date("TTL: document removed after this time"),
  },
  indexes: [[{ email: 1, purpose: 1 }], [{ purgeAt: 1 }, { expireAfterSeconds: 0 }]],
});

export const refreshTokens = collection({
  name: "refreshTokens",
  description: "Hashed refresh tokens, rotated on every use (JWT sessions).",
  required: ["userId", "tokenVersion", "expiresAt"],
  properties: {
    userId: str("→ users._id"),
    tokenVersion: int("Account tokenVersion at issue time"),
    expiresAt: date("TTL expiry"),
  },
  indexes: [[{ userId: 1 }], [{ expiresAt: 1 }, { expireAfterSeconds: 0 }]],
});

export const rateLimits = collection({
  name: "rateLimits",
  description: "Attempt counters for authentication endpoints.",
  required: ["count", "resetAt"],
  properties: { count: int("Attempts in the window"), resetAt: date("TTL: end of the 15-minute window") },
  indexes: [[{ resetAt: 1 }, { expireAfterSeconds: 0 }]],
});
