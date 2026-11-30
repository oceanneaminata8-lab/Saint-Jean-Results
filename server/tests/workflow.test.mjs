import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sqliteStore } from "../src/store.mjs";
import { seed } from "../src/seed.mjs";
import { ResultsService } from "../src/service.mjs";
const selected = { year: "2026–2027", semester: 1 };
async function setup(t) {
  const store = sqliteStore(":memory:");
  await seed(store);
  let clock = Date.now();
  const service = new ResultsService(store, {
    clock: () => clock,
    rateLimit: 100,
  });
  t.after(() => store.close());
  const login = async (email, password) =>
    (await service.login({ email, password }, "test")).token;
  return {
    store,
    service,
    advance: (ms) => (clock += ms),
    student: await login("amina.ndi@institutsaintjean.org", "Student123!"),
    other: await login("daniel.foba@institutsaintjean.org", "Student123!"),
    teacher: await login("paul.meka@institutsaintjean.org", "Teacher123!"),
    officer: await login("results@institutsaintjean.org", "Officer123!"),
    admin: await login("admin@institutsaintjean.org", "Admin123!"),
  };
}
const rejects = (fn, status) => assert.rejects(fn, (e) => e.status === status);
test("student snapshots expose only their own published records and no staff secrets", async (t) => {
  const f = await setup(t);
  const s = await f.service.snapshot(f.student);
  assert.equal(s.students.length, 1);
  assert.ok(s.marks.length > 0);
  assert.ok(
    s.marks.every((m) => m.studentId === "amina" && m.stage === "PUBLISHED"),
  );
  assert.equal(s.audit.length, 0);
  assert.equal(s.users.length, 0);
  assert.equal(JSON.stringify(s).includes("passwordHash"), false);
  await rejects(() => f.service.computeFinals(f.student, selected), 403);
});
test("complete entry → submission → validation → publication persists atomically", async (t) => {
  const f = await setup(t);
  const all = await f.service.snapshot(f.teacher);
  const marks = all.marks.filter(
    (m) => m.course === "INP3286" && m.assessment === "CA 2",
  );
  await rejects(
    () =>
      f.service.submit(f.teacher, {
        ...selected,
        course: "INP3286",
        assessment: "CA 2",
      }),
    422,
  );
  const body = {
    ...selected,
    course: "INP3286",
    assessment: "CA 2",
    scores: marks.map((m, i) => ({
      studentId: m.studentId,
      score: 15 + i,
      version: m.version,
    })),
  };
  const before = (await f.store.read()).audit.length;
  await rejects(
    () =>
      f.service.saveMarks(f.teacher, {
        ...body,
        scores: [body.scores[0], { ...body.scores[1], score: 21 }],
      }),
    422,
  );
  assert.equal((await f.store.read()).audit.length, before);
  assert.equal(
    (await f.store.read()).marks.find((m) => m.id === marks[0].id).score,
    null,
  );
  await f.service.saveMarks(f.teacher, body);
  await rejects(() => f.service.saveMarks(f.teacher, body), 409);
  await f.service.submit(f.teacher, {
    ...selected,
    course: "INP3286",
    assessment: "CA 2",
  });
  const ids = marks.map((m) => m.id);
  await rejects(
    () => f.service.transition(f.teacher, { ids, to: "PUBLISHED" }),
    403,
  );
  await rejects(
    () => f.service.transition(f.officer, { ids, to: "PUBLISHED" }),
    409,
  );
  await f.service.transition(f.officer, { ids, to: "VALIDATED" });
  assert.equal(
    (await f.service.snapshot(f.student)).marks.some((m) => ids.includes(m.id)),
    false,
  );
  await f.service.transition(f.officer, { ids, to: "PUBLISHED" });
  const student = await f.service.snapshot(f.student);
  assert.equal(student.marks.filter((m) => ids.includes(m.id)).length, 1);
  assert.ok(
    student.notifications.some((n) => n.title === "New result published"),
  );
  const log = (await f.store.read()).audit.find(
    (a) => a.action === "MARK_PUBLISHED" && a.resource === ids[0],
  );
  assert.equal(log.before.stage, "VALIDATED");
  assert.equal(log.after.stage, "PUBLISHED");
});
test("teacher assignment restrictions are enforced on the server", async (t) => {
  const f = await setup(t);
  await rejects(
    () =>
      f.service.saveMarks(f.teacher, {
        ...selected,
        course: "MAT3222",
        assessment: "CA 2",
        scores: [{ studentId: "amina", score: 16, version: 1 }],
      }),
    403,
  );
  const m = (await f.store.read()).marks.find((m) => m.course === "MAT3222");
  await rejects(
    () => f.service.requestPermit(f.teacher, m.id, { reason: "Recheck" }),
    403,
  );
});
test("correction grants are scoped, expiring and consumed by one correction", async (t) => {
  const f = await setup(t);
  const m = (await f.store.read()).marks.find(
    (m) =>
      m.studentId === "amina" &&
      m.course === "INP3286" &&
      m.assessment === "CA 1",
  );
  await rejects(
    () =>
      f.service.correct(f.teacher, m.id, {
        score: 19,
        reason: "Rechecked script",
        version: m.version,
      }),
    403,
  );
  await f.service.requestPermit(f.teacher, m.id, {
    reason: "Rechecked script",
  });
  const permit = (await f.store.read()).permits[0];
  await rejects(
    () => f.service.decidePermit(f.officer, permit.id, { decision: "GRANTED" }),
    403,
  );
  await f.service.decidePermit(f.admin, permit.id, { decision: "GRANTED" });
  await f.service.correct(f.teacher, m.id, {
    score: 19,
    reason: "Rechecked script",
    version: m.version,
  });
  let saved = (await f.store.read()).marks.find((x) => x.id === m.id);
  assert.equal(saved.stage, "DRAFT");
  assert.equal((await f.store.read()).permits[0].used, true);
  await rejects(
    () =>
      f.service.correct(f.teacher, m.id, {
        score: 18,
        reason: "Again",
        version: saved.version,
      }),
    403,
  );
  assert.equal(
    (await f.service.snapshot(f.student)).marks.some((x) => x.id === m.id),
    false,
  );
  await f.service.requestPermit(f.teacher, m.id, {
    reason: "Another verified correction",
  });
  const second = (await f.store.read()).permits.at(-1);
  await f.service.decidePermit(f.admin, second.id, { decision: "GRANTED" });
  f.advance(86400001);
  const freshTeacher = (
    await f.service.login(
      { email: "paul.meka@institutsaintjean.org", password: "Teacher123!" },
      "test",
    )
  ).token;
  await rejects(
    () =>
      f.service.correct(freshTeacher, m.id, {
        score: 18,
        reason: "Expired",
        version: saved.version,
      }),
    403,
  );
});
test("account disabling revokes sessions permanently, even after re-enabling", async (t) => {
  const f = await setup(t);
  await f.service.accountStatus(f.admin, "amina", false);
  await rejects(() => f.service.snapshot(f.student), 401);
  await f.service.accountStatus(f.admin, "amina", true);
  await rejects(() => f.service.snapshot(f.student), 401);
  await rejects(() => f.service.accountStatus(f.admin, "admin", false), 422);
  await assert.rejects(
    () =>
      f.store.transaction((s) => {
        s.users = s.users.filter((u) => u.id !== "amina");
      }),
    /cannot be deleted/,
  );
});
test("registration verifies the institutional pair and consumes codes and activation grants", async (t) => {
  const f = await setup(t);
  await rejects(
    () =>
      f.service.challenge(
        { email: "sarah.etame@institutsaintjean.org", matricule: "wrong" },
        "register",
        "test",
      ),
    422,
  );
  const challenge = await f.service.challenge(
    { email: "sarah.etame@institutsaintjean.org", matricule: "ISJ26-SE-0144" },
    "register",
    "test",
  );
  await rejects(
    () =>
      f.service.verify(
        { challengeId: challenge.challengeId, code: "000000" },
        "test",
      ),
    422,
  );
  assert.equal((await f.store.read()).challenges[0].attempts, 1);
  const verified = await f.service.verify(
    { challengeId: challenge.challengeId, code: challenge.developmentCode },
    "test",
  );
  await rejects(
    () =>
      f.service.verify(
        { challengeId: challenge.challengeId, code: challenge.developmentCode },
        "test",
      ),
    422,
  );
  await f.service.activate({
    challengeId: challenge.challengeId,
    activationToken: verified.activationToken,
    password: "SarahTest123!",
  });
  await rejects(
    () =>
      f.service.activate({
        challengeId: challenge.challengeId,
        activationToken: verified.activationToken,
        password: "Another123!",
      }),
    422,
  );
  const logged = await f.service.login(
    {
      email: "sarah.etame@institutsaintjean.org",
      password: "SarahTest123!",
      role: "Administrator",
    },
    "test",
  );
  assert.equal(logged.user.role, "Student");
});
test("verification locks after five failed codes and expires", async (t) => {
  const f = await setup(t);
  const ch = await f.service.challenge(
    { email: "kevin.abena@institutsaintjean.org", matricule: "ISJ26-SE-0145" },
    "register",
    "test",
  );
  for (let i = 0; i < 5; i++)
    await rejects(
      () =>
        f.service.verify(
          { challengeId: ch.challengeId, code: "000000" },
          "test",
        ),
      422,
    );
  await rejects(
    () =>
      f.service.verify(
        { challengeId: ch.challengeId, code: ch.developmentCode },
        "test",
      ),
    422,
  );
  f.advance(600001);
  await rejects(
    () =>
      f.service.verify(
        { challengeId: ch.challengeId, code: ch.developmentCode },
        "test",
      ),
    422,
  );
});
test("finals and competition ranks use the complete batch, remain private and are invalidated by corrections", async (t) => {
  const f = await setup(t);
  await f.service.computeFinals(f.officer, {
    ...selected,
    weights: { "CA 1": 30, "CA 2": 0, "Normal session": 70 },
  });
  assert.equal((await f.service.snapshot(f.student)).finals.length, 0);
  await rejects(
    () => f.service.publishRanking(f.officer, { ...selected, batch: "SE-L3" }),
    409,
  );
  await f.service.finalTransition(f.officer, selected, "VALIDATED");
  await f.service.finalTransition(f.officer, selected, "PUBLISHED");
  await f.service.computeRanking(f.officer, { ...selected, batch: "SE-L3" });
  assert.equal((await f.service.snapshot(f.student)).rankings.length, 0);
  await f.service.publishRanking(f.officer, { ...selected, batch: "SE-L3" });
  const student = await f.service.snapshot(f.student);
  assert.equal(student.rankings.length, 1);
  assert.equal(student.rankings[0].studentId, "amina");
  assert.equal(student.rankings[0].total, 4);
  const mark = student.marks[0];
  await f.service.correct(f.officer, mark.id, {
    score: 11,
    reason: "Verified correction",
    version: mark.version,
  });
  const changed = await f.service.snapshot(f.student);
  assert.equal(changed.finals.length, 0);
  assert.equal(changed.rankings.length, 0);
});
test("audit records are immutable and never contain passwords or bearer tokens", async (t) => {
  const f = await setup(t);
  const s = await f.store.read();
  const encoded = JSON.stringify(s.audit);
  assert.equal(encoded.includes("Student123!"), false);
  assert.equal(encoded.includes(f.student), false);
  await assert.rejects(
    () =>
      f.store.transaction((s) => {
        s.audit[0].action = "Changed";
      }),
    /immutable/,
  );
});
test("records survive closing and reopening the local database", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sj-results-test-"));
  const path = join(dir, "test.sqlite");
  let store = sqliteStore(path);
  try {
    await seed(store);
    await store.close();
    store = sqliteStore(path);
    assert.equal((await store.read()).students.length, 4);
    assert.ok(
      (await store.read()).users.every((u) =>
        u.passwordHash.startsWith("scrypt:"),
      ),
    );
  } finally {
    await store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("tied final averages receive shared competition positions", async (t) => {
  const f = await setup(t);
  await f.store.transaction((s) => {
    for (const m of s.marks)
      if (m.assessment !== "CA 2")
        m.score = { amina: 20, daniel: 20, sarah: 15, kevin: 10 }[m.studentId];
  });
  await f.service.computeFinals(f.officer, selected);
  await f.service.finalTransition(f.officer, selected, "VALIDATED");
  await f.service.finalTransition(f.officer, selected, "PUBLISHED");
  await f.service.computeRanking(f.officer, { ...selected, batch: "SE-L3" });
  assert.deepEqual(
    (await f.store.read()).rankings
      .sort((a, b) => a.position - b.position)
      .map((r) => r.position),
    [1, 1, 3, 4],
  );
});
test("resetting a password consumes the grant and revokes old sessions", async (t) => {
  const f = await setup(t);
  const ch = await f.service.challenge(
    { email: "amina.ndi@institutsaintjean.org" },
    "reset",
    "test",
  );
  const verified = await f.service.verify(
    { challengeId: ch.challengeId, code: ch.developmentCode },
    "test",
  );
  await f.service.activate({
    challengeId: ch.challengeId,
    activationToken: verified.activationToken,
    password: "ChangedStudent123!",
  });
  await rejects(() => f.service.snapshot(f.student), 401);
  await rejects(
    () =>
      f.service.login(
        { email: "amina.ndi@institutsaintjean.org", password: "Student123!" },
        "test",
      ),
    401,
  );
  assert.equal(
    (
      await f.service.login(
        {
          email: "amina.ndi@institutsaintjean.org",
          password: "ChangedStudent123!",
        },
        "test",
      )
    ).user.id,
    "amina",
  );
});
test("failed login counters persist and eventually rate-limit attempts", async (t) => {
  const f = await setup(t);
  f.service.config.rateLimit = 2;
  for (let i = 0; i < 2; i++)
    await rejects(
      () =>
        f.service.login(
          { email: "unknown@institutsaintjean.org", password: "Wrong123!" },
          "limited",
        ),
      401,
    );
  await rejects(
    () =>
      f.service.login(
        { email: "unknown@institutsaintjean.org", password: "Wrong123!" },
        "limited",
      ),
    429,
  );
});
test("academic status is published independently of login access", async (t) => {
  const f = await setup(t);
  await f.service.saveStudent(f.admin, "amina", {
    enrolmentStatus: "SUSPENDED",
  });
  const pending = await f.service.snapshot(f.student);
  assert.equal(pending.user.status, "ACTIVE");
  assert.equal(pending.students[0].enrolmentStatus, "SUSPENDED");
  assert.equal(pending.students[0].statusPublished, false);
  await f.service.saveStudent(f.admin, "amina", { statusPublished: true });
  assert.equal(
    (await f.service.snapshot(f.student)).students[0].statusPublished,
    true,
  );
});
test("adding an enrolled student invalidates previously published batch positions", async (t) => {
  const f = await setup(t);
  await f.service.computeFinals(f.officer, selected);
  await f.service.finalTransition(f.officer, selected, "VALIDATED");
  await f.service.finalTransition(f.officer, selected, "PUBLISHED");
  await f.service.computeRanking(f.officer, { ...selected, batch: "SE-L3" });
  await f.service.publishRanking(f.officer, { ...selected, batch: "SE-L3" });
  assert.equal((await f.service.snapshot(f.student)).rankings.length, 1);
  await f.service.importStudents(f.admin, {
    records: [
      {
        name: "New Test Student",
        matricule: "ISJ26-SE-0199",
        email: "new.test@institutsaintjean.org",
        batch: "SE-L3",
        level: 3,
        programme: "Software engineering",
      },
    ],
  });
  assert.equal((await f.service.snapshot(f.student)).rankings.length, 0);
});
