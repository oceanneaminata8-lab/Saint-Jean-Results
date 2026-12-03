// Composition root: wires configuration, clock, transactions and repositories
// into the context passed to every application service.
import { withTransaction } from "./infrastructure/database/connection.mjs";
import { createRepositories } from "./infrastructure/database/repositories/index.mjs";
import { id } from "./infrastructure/security/crypto.mjs";

export function createContext({ client, db, config, clock = Date.now }) {
  return {
    client,
    db,
    config,
    clock,
    now: () => new Date(clock()),
    id,
    tx: (fn) => withTransaction(client, fn),
    repos: createRepositories(db, clock),
  };
}

// Stored document (_id) → API object (id), without secrets or internal flags.
export function toApi(doc) {
  if (!doc) return doc;
  const { _id, passwordHash, tokenVersion, codeHash, activationHash, active, ...rest } = doc;
  return { id: _id, ...rest };
}
