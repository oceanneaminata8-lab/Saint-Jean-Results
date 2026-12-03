// Identity bounded context — one-time verification codes (FR3, UC2).
export const CODE_MINUTES = 10;
export const MAX_CODE_ATTEMPTS = 5;
export const RESEND_DELAY_MS = 60_000;
export const PURPOSES = Object.freeze(["register", "invite", "reset"]);

export const SUBJECTS = {
  register: "Verify your Saint Jean account",
  invite: "Activate your Saint Jean staff account",
  reset: "Reset your Saint Jean password",
};

// Neutral answers: "reset" and "invite" never reveal whether an account exists.
export const NEUTRAL_MESSAGE = {
  register: "Verification code queued.",
  invite: "If a staff invitation is available, an activation code has been queued.",
  reset: "If this account is eligible, a reset code has been queued.",
};

// Who may receive a code for each purpose.
export function isEligible(purpose, { student, user }) {
  if (purpose === "register") return !!student && !user;
  if (purpose === "reset") return user?.status === "ACTIVE" && user.verified;
  return (
    !!user && user.role !== "STUDENT" && user.status === "DISABLED" && !user.verified && user.invitationActive === true
  );
}
