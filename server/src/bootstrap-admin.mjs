import { configuration, openStore } from "./config.mjs";
import { email, id, passwordHash, text } from "./security.mjs";
const config = configuration();
const store = await openStore(config);
try {
  const address = email(process.env.BOOTSTRAP_ADMIN_EMAIL);
  const name = text(
    process.env.BOOTSTRAP_ADMIN_NAME || "Academic Administrator",
    "administrator name",
  );
  const hash = await passwordHash(process.env.BOOTSTRAP_ADMIN_PASSWORD);
  await store.transaction((s) => {
    if (s.users.some((u) => u.role === "Administrator"))
      throw Error("An administrator already exists. Use the invitation flow.");
    const user = {
      id: id(),
      name,
      email: address,
      role: "Administrator",
      status: "ACTIVE",
      verified: true,
      passwordHash: hash,
      studentId: null,
      createdAt: new Date().toISOString(),
    };
    s.users.push(user);
    s.settings.push({
      id: "academic",
      years: ["2026–2027"],
      currentYear: "2026–2027",
      currentSemester: 1,
      weights: { "CA 1": 30, "CA 2": 0, "Normal session": 70 },
      passMark: 10,
      tieRule: "competition",
    });
    s.audit.push({
      id: id(),
      actorId: user.id,
      actorName: name,
      role: user.role,
      action: "ADMINISTRATOR_BOOTSTRAPPED",
      resource: user.id,
      before: null,
      after: { email: address },
      createdAt: new Date().toISOString(),
    });
  });
  console.log(
    "Initial administrator created. Remove the bootstrap password from your environment.",
  );
} finally {
  await store.close();
}
