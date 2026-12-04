// npm run bootstrap-admin — first Administrator of an empty production database.
import { openContext } from "./open.mjs";
import { email, text } from "../../shared/validation.mjs";
import { passwordHash } from "../../infrastructure/security/crypto.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { audit } from "../../application/shared.mjs";

const ctx = await openContext();
try {
  const address = email(process.env.BOOTSTRAP_ADMIN_EMAIL);
  const name = text(process.env.BOOTSTRAP_ADMIN_NAME || "Academic Administrator", "administrator name");
  const hash = await passwordHash(process.env.BOOTSTRAP_ADMIN_PASSWORD);
  await ctx.tx(async (session) => {
    if (await ctx.repos.users.findOne({ role: ROLES.ADMIN }, { session }))
      throw Error("An administrator already exists. Use the invitation flow.");
    const user = await ctx.repos.users.insert(
      { _id: ctx.id(), name, email: address, role: ROLES.ADMIN, status: "ACTIVE", verified: true, passwordHash: hash, studentId: null, tokenVersion: 0, invitationActive: false },
      { session },
    );
    await audit(ctx, session, user, "ADMINISTRATOR_BOOTSTRAPPED", user._id, null, { email: address });
  });
  console.log("Initial administrator created. Remove the bootstrap password from your environment.");
} finally {
  await ctx.client.close();
}
