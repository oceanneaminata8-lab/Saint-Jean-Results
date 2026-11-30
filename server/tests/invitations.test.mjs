import { test } from "node:test";
import assert from "node:assert/strict";
import { sqliteStore } from "../src/store.mjs";
import { seed } from "../src/seed.mjs";
import { ResultsService } from "../src/service.mjs";
test("only administrators can invite staff and the owner chooses a password after verification", async (t) => {
  const store = sqliteStore(":memory:");
  t.after(() => store.close());
  await seed(store);
  const service = new ResultsService(store);
  const admin = (
    await service.login(
      { email: "admin@institutsaintjean.org", password: "Admin123!" },
      "test",
    )
  ).token;
  const student = (
    await service.login(
      { email: "amina.ndi@institutsaintjean.org", password: "Student123!" },
      "test",
    )
  ).token;
  const record = {
    name: "Test lecturer",
    email: "lecturer@institutsaintjean.org",
    role: "Teacher",
  };
  await assert.rejects(
    () => service.inviteStaff(student, record),
    (e) => e.status === 403,
  );
  await service.inviteStaff(admin, record);
  const invited = (await store.read()).users.find(
    (u) => u.email === record.email,
  );
  assert.equal(invited.verified, false);
  assert.equal(invited.status, "DISABLED");
  await assert.rejects(
    () => service.accountStatus(admin, invited.id, true),
    (e) => e.status === 422,
  );
  const challenge = await service.challenge(
    { email: record.email, role: "Administrator" },
    "invite",
    "test",
  );
  const verified = await service.verify(
    { challengeId: challenge.challengeId, code: challenge.developmentCode },
    "test",
  );
  await service.activate({
    challengeId: challenge.challengeId,
    activationToken: verified.activationToken,
    password: "NewLecturer123!",
    role: "Administrator",
  });
  const logged = await service.login(
    { email: record.email, password: "NewLecturer123!" },
    "test",
  );
  assert.equal(logged.user.role, "Teacher");
  assert.equal(logged.user.verified, true);
  await service.accountStatus(admin, invited.id, false);
  const unavailable = await service.challenge(
    { email: record.email },
    "invite",
    "test-2",
  );
  assert.equal(unavailable.developmentCode, undefined);
});
