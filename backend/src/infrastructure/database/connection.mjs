// Resilient MongoDB connection (NFR5). Multi-document transactions require a
// replica set (Windows service converted with scripts/setup-local-mongodb.ps1,
// Docker "rs0", Atlas, or the in-memory set used by the tests).
//  - start-up: waits for the database with exponential backoff instead of crashing;
//  - runtime: the driver reconnects automatically and retries reads/writes once;
//    the live state is tracked from heartbeats and exposed by databaseStatus();
//  - requests made while the database is down fail fast with HTTP 503 (see
//    interfaces/http/middleware/errors.mjs) and succeed again once it is back.
import { MongoClient } from "mongodb";
import { ensureSchema } from "./schema/index.mjs";

const status = { connected: false, since: null, lastError: null, reconnects: 0, uri: null };
export const databaseStatus = () => ({ ...status });

function track(client) {
  const up = () => {
    if (!status.connected) {
      status.connected = true;
      status.since = new Date();
      status.lastError = null;
    }
  };
  const down = (error) => {
    if (status.connected) {
      status.connected = false;
      status.since = new Date();
      status.reconnects++;
      console.error(`[mongodb] connection lost: ${error?.message ?? "heartbeat failed"} — reconnecting automatically`);
    }
    status.lastError = error?.message ?? String(error);
  };
  client.on("serverHeartbeatSucceeded", up);
  client.on("serverHeartbeatFailed", (event) => down(event.failure));
  client.on("topologyDescriptionChanged", (event) => {
    const writable = [...event.newDescription.servers.values()].some((s) => s.type === "RSPrimary" || s.type === "Standalone");
    if (writable) up();
    else down(new Error("no writable primary"));
  });
}

// True for errors caused by the database being unreachable (→ HTTP 503).
export const isConnectionError = (error) =>
  ["MongoServerSelectionError", "MongoNetworkError", "MongoNetworkTimeoutError", "MongoNotConnectedError", "MongoTopologyClosedError"].includes(
    error?.name,
  ) || error?.errorLabels?.includes?.("RetryableWriteError") === true;

// Errors worth waiting for: the server is down, starting, or electing a primary.
// Anything else (wrong credentials, invalid schema data) is permanent and fails fast.
const STARTING_CODES = new Set([91, 189, 10107, 11600, 11602, 13435, 13436]);
export const isTransientStartupError = (error) =>
  isConnectionError(error) || STARTING_CODES.has(error?.code) || error?.errorLabels?.includes?.("ResetPool") === true;

export function createClient(uri) {
  return new MongoClient(uri, {
    appName: "saint-jean-results",
    serverSelectionTimeoutMS: 5000, // fail fast (503) instead of hanging requests
    connectTimeoutMS: 15000, // also the heartbeat timeout: 5 s raised false "connection lost" alarms on a busy machine
    heartbeatFrequencyMS: 5000, // detect outages and recoveries quickly
    retryWrites: true,
    retryReads: true,
    maxPoolSize: 50,
    minPoolSize: 2,
    maxIdleTimeMS: 300000,
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Connects, waiting for the database if necessary. attempts = 0 → wait forever.
export async function connect(uri, databaseName, { attempts = 0, log = console.log } = {}) {
  status.uri = uri.replace(/\/\/[^@/]*@/, "//***@");
  const client = createClient(uri);
  track(client);
  for (let attempt = 1, delay = 500; ; attempt++, delay = Math.min(delay * 2, 15000)) {
    try {
      await client.connect();
      const hello = await client.db("admin").command({ hello: 1 });
      if (!hello.setName)
        throw Error(
          "MongoDB is running without a replica set; transactions are unavailable. Run scripts/setup-local-mongodb.ps1 (Windows service) or docker compose up -d mongodb.",
        );
      status.connected = true;
      status.since = new Date();
      status.lastError = null;
      const db = client.db(databaseName);
      await ensureSchema(db);
      if (attempt > 1) log(`[mongodb] connected after ${attempt} attempts`);
      return { client, db };
    } catch (error) {
      status.lastError = error.message;
      if (/without a replica set/.test(error.message) || !isTransientStartupError(error) || (attempts && attempt >= attempts)) {
        await client.close().catch(() => {});
        throw error;
      }
      log(`[mongodb] not reachable (${error.message}); retrying in ${Math.round(delay / 1000)}s…`);
      await wait(delay);
    }
  }
}

// Runs fn(session) in one transaction: every write commits, or none does.
// The driver retries transient transaction errors and unknown commit results.
export async function withTransaction(client, fn) {
  const session = client.startSession();
  try {
    let result;
    await session.withTransaction(
      async () => {
        result = await fn(session);
      },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" }, readPreference: "primary" },
    );
    return result;
  } finally {
    await session.endSession();
  }
}
