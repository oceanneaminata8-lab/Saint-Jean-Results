import { requireThat } from "../../shared/errors.mjs";

export function assertProgramScope(actor, programId) {
  if (actor.role === "ADMIN" && Array.isArray(actor.managedProgramIds) && !actor.managedProgramIds.includes("*"))
    requireThat(actor.managedProgramIds.includes(programId), 403, "This programme is outside your administrator scope.");
}
