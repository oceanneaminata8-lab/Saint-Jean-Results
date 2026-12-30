// Use cases: issue the attestations of rank of a class after a complete semester,
// sign them (Administrator), let each student download their signed attestation,
// and verify an attestation from its reference.
import { requireThat } from "../../shared/errors.mjs";
import { identifier, identifiers, text } from "../../shared/validation.mjs";
import { ROLES } from "../../domain/identity/roles.mjs";
import { ATTESTATION_STATUS, assertCompleteSemester, matchesFinal, newReference, signatureOf } from "../../domain/results/attestation.mjs";
import { curriculumSemesterOf, levelInYear } from "../../domain/academic/curriculum.mjs";
import { toApi } from "../../container.mjs";
import { audit, consumeRateLimit, notify } from "../shared.mjs";
import { assertBatchScope, managedBatches } from "../academic/programScope.mjs";
import { classOf } from "./ranking.service.mjs";

const view = (a, final) => ({ ...toApi(a), upToDate: a.status !== ATTESTATION_STATUS.SUPERSEDED && matchesFinal(a, final) });

export async function issueForClass(ctx, actor, body) {
  return ctx.tx(async (session) => {
    const { semester, batch, studentIds } = await classOf(ctx, session, body);
    await assertBatchScope(ctx, actor, batch._id, session);
    const { finalResults, attestations, students, programs, years } = ctx.repos;
    const finals = await finalResults.find({ semesterId: semester._id, studentId: { $in: studentIds } }, { session });
    assertCompleteSemester(finals, studentIds.length);
    const [year, intake] = await Promise.all([years.findById(semester.yearId, { session }), years.findById(batch.yearId, { session })]);
    const program = await programs.findById(batch.programId, { session });
    const level = levelInYear(intake.label, year.label);
    const members = await students.findByIds(studentIds, { session });
    const existing = await attestations.findCurrentFor(semester._id, batch._id, { session });
    let issued = 0;
    let unchanged = 0;
    for (const final of finals) {
      const previous = existing.find((a) => a.studentId === final.studentId);
      if (previous && matchesFinal(previous, final)) {
        unchanged++;
        continue;
      }
      if (previous)
        await attestations.updateById(previous._id, { status: ATTESTATION_STATUS.SUPERSEDED, current: false, supersededAt: ctx.now() }, { session });
      const student = members.find((s) => s._id === final.studentId);
      const attestation = {
        _id: ctx.id(),
        reference: newReference(),
        studentId: student._id,
        batchId: batch._id,
        semesterId: semester._id,
        finalResultId: final._id,
        snapshot: {
          name: student.name,
          matricule: student.matricule,
          programme: program?.option ?? program?.name ?? "",
          degree: program?.degree ?? "",
          cohort: batch.label,
          level,
          yearLabel: year.label,
          semesterName: semester.name,
          curriculumSemester: curriculumSemesterOf(level, semester.number),
          position: final.position,
          total: final.total,
          finalAverage: final.finalAverage,
          creditsEarned: final.creditsEarned,
          creditsTotal: final.creditsTotal,
          rankedAt: final.rankedAt,
        },
        status: ATTESTATION_STATUS.PENDING_SIGNATURE,
        current: true,
        issuedBy: actor._id,
        issuedAt: ctx.now(),
        signedBy: null,
        signedByName: null,
        signatoryTitle: null,
        signedAt: null,
        signature: null,
        supersededAt: null,
      };
      await attestations.insert(attestation, { session });
      issued++;
    }
    await audit(ctx, session, actor, "RANK_ATTESTATIONS_ISSUED", `${batch._id}:${semester._id}`, null, { issued, unchanged });
    return { issued, unchanged, class: batch.label, semester: semester.name, year: year.label };
  });
}

export async function listForClass(ctx, user, query) {
  const semesterId = identifier(query.semesterId, "semester");
  const batchId = identifier(query.batchId, "batch");
  await assertBatchScope(ctx, user, batchId);
  const rows = await ctx.repos.attestations.findCurrentFor(semesterId, batchId);
  const finals = await ctx.repos.finalResults.findByIds(rows.map((r) => r.finalResultId));
  return rows.map((a) => view(a, finals.find((f) => f._id === a.finalResultId)));
}

// Administrator overview: how many current attestations wait for the signature.
export async function awaitingSignature(ctx, user) {
  const scope = await managedBatches(ctx, user);
  return { count: await ctx.repos.attestations.count({ ...(scope ? { batchId: { $in: scope } } : {}), current: true, status: ATTESTATION_STATUS.PENDING_SIGNATURE }) };
}

// Administrator: sign attestations (the administrative body's signature).
export async function sign(ctx, actor, body) {
  const ids = identifiers(body.ids, "attestations");
  const signatoryTitle = text(body.signatoryTitle, "signatory title", 120);
  return ctx.tx(async (session) => {
    const rows = await ctx.repos.attestations.findByIds(ids, { session });
    requireThat(rows.length === ids.length, 404, "Attestation not found.");
    for (const batchId of new Set(rows.map((r) => r.batchId))) await assertBatchScope(ctx, actor, batchId, session);
    const finals = await ctx.repos.finalResults.findByIds(rows.map((r) => r.finalResultId), { session });
    let signed = 0;
    for (const a of rows) {
      requireThat(a.current && a.status === ATTESTATION_STATUS.PENDING_SIGNATURE, 409, `Attestation ${a.reference} is not awaiting a signature.`);
      requireThat(
        matchesFinal(a, finals.find((f) => f._id === a.finalResultId)),
        409,
        `The result of ${a.snapshot.name} changed after ${a.reference} was issued; issue the attestations again.`,
        "ATTESTATION_OUTDATED",
      );
      const signing = { signedBy: actor._id, signedByName: actor.name, signatoryTitle, signedAt: ctx.now() };
      const signature = signatureOf(ctx.config.secret, { ...a, ...signing });
      await ctx.repos.attestations.updateById(a._id, { ...signing, signature, status: ATTESTATION_STATUS.SIGNED }, { session });
      await notify(ctx, session, a.studentId, { en: "Your attestation of rank is available", fr: "Votre attestation de rang est disponible" }, { en: `${a.snapshot.semesterName} ${a.snapshot.yearLabel} · rank ${a.snapshot.position}/${a.snapshot.total}`, fr: `${a.snapshot.semesterName} ${a.snapshot.yearLabel} · rang ${a.snapshot.position}/${a.snapshot.total}` }, "ATTESTATION", { screen: "Tabs", params: { screen: "Status" } });
      await audit(ctx, session, actor, "RANK_ATTESTATION_SIGNED", a._id, { status: a.status }, { status: "SIGNED", reference: a.reference, signatoryTitle });
      signed++;
    }
    return { signed };
  });
}

// Student: own signed, up-to-date attestations.
export async function mine(ctx, user) {
  const rows = await ctx.repos.attestations.find({ studentId: user.studentId, status: ATTESTATION_STATUS.SIGNED, current: true }, { sort: { signedAt: -1 } });
  const finals = await ctx.repos.finalResults.findByIds(rows.map((r) => r.finalResultId));
  return rows.map((a) => view(a, finals.find((f) => f._id === a.finalResultId))).filter((a) => a.upToDate);
}

// Document access: the student (own, signed, up to date) or staff allowed to read attestations.
export async function forDocument(ctx, user, attestationId) {
  const a = await ctx.repos.attestations.findById(identifier(attestationId, "attestation"));
  requireThat(a, 404, "Attestation not found.");
  if (user.role === ROLES.STUDENT) {
    const final = await ctx.repos.finalResults.findById(a.finalResultId);
    requireThat(a.studentId === user.studentId && a.status === ATTESTATION_STATUS.SIGNED && matchesFinal(a, final), 404, "Attestation not found.");
  } else await assertBatchScope(ctx, user, a.batchId);
  return a;
}

// Public verification from the reference printed on the document.
export async function verify(ctx, reference, ip) {
  await consumeRateLimit(ctx, `verify-attestation:${ip}`, 60, "Too many verification requests.");
  const a = await ctx.repos.attestations.findByReference(text(reference, "reference", 40).toUpperCase());
  if (!a || a.status === ATTESTATION_STATUS.PENDING_SIGNATURE) return { valid: false, reason: "Unknown or unsigned attestation." };
  const authentic = a.signature === signatureOf(ctx.config.secret, a);
  const final = await ctx.repos.finalResults.findById(a.finalResultId);
  const valid = authentic && a.status === ATTESTATION_STATUS.SIGNED && matchesFinal(a, final);
  return {
    valid,
    reason: !authentic ? "Signature does not match." : valid ? "Authentic and current." : "Superseded by a later correction.",
    reference: a.reference,
    student: a.snapshot.name,
    matricule: a.snapshot.matricule,
    semester: `${a.snapshot.semesterName} ${a.snapshot.yearLabel}`,
    rank: `${a.snapshot.position} / ${a.snapshot.total}`,
    signedBy: a.signedByName,
    signatoryTitle: a.signatoryTitle,
    signedAt: a.signedAt,
  };
}
