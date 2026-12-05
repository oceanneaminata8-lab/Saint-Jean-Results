// MongoDB schema: every collection with its $jsonSchema validator and indexes
// (TRS Table 14, NFR2, NFR6). Applied at start-up with ensureSchema().
import * as identity from "./identity.schema.mjs";
import * as academic from "./academic.schema.mjs";
import * as students from "./students.schema.mjs";
import * as marks from "./marks.schema.mjs";
import * as results from "./results.schema.mjs";
import * as audit from "./audit.schema.mjs";
import * as communication from "./communication.schema.mjs";
import * as attestations from "./attestations.schema.mjs";
import * as programmeVersions from "./programmeVersions.schema.mjs";

export const COLLECTIONS = Object.fromEntries(
  [identity, academic, students, marks, results, attestations, programmeVersions, audit, communication]
    .flatMap((m) => Object.values(m))
    .map((c) => [c.name, c]),
);

// Ephemeral collections are not backed up.
export const EPHEMERAL = ["refreshTokens", "verificationChallenges", "rateLimits"];
export const DATA_COLLECTIONS = Object.keys(COLLECTIONS).filter((c) => !EPHEMERAL.includes(c));

export async function ensureSchema(db) {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const spec of Object.values(COLLECTIONS)) {
    const options = { validator: spec.validator, validationLevel: "strict", validationAction: "error" };
    if (!existing.has(spec.name)) await db.createCollection(spec.name, options);
    else await db.command({ collMod: spec.name, ...options });
    for (const [keys, opts] of spec.indexes) {
      const collection = db.collection(spec.name);
      try {
        await collection.createIndex(keys, opts || {});
      } catch (error) {
        // An index whose options changed (85/86): replace it.
        if (error.code !== 85 && error.code !== 86) throw error;
        await collection.dropIndex(Object.entries(keys).map(([k, v]) => `${k}_${v}`).join("_"));
        await collection.createIndex(keys, opts || {});
      }
    }
  }
}
