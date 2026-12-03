// Initiates a single-node replica set "rs0" on a mongod started with
// replication.replSetName = rs0 (used by scripts/setup-local-mongodb.ps1).
// Usage: node src/interfaces/cli/init-replica-set.mjs mongodb://127.0.0.1:27017
import { MongoClient } from "mongodb";

const uri = process.argv[2] || "mongodb://127.0.0.1:27017";
const client = new MongoClient(`${uri}${uri.includes("?") ? "&" : "/?"}directConnection=true`, { serverSelectionTimeoutMS: 5000 });
const host = new URL(uri.replace("mongodb://", "http://")).host;
try {
  await client.connect();
  const admin = client.db("admin");
  try {
    const status = await admin.command({ replSetGetStatus: 1 });
    console.log(`Replica set "${status.set}" already initiated.`);
  } catch (error) {
    if (!/no replset config|NotYetInitialized/i.test(`${error.codeName} ${error.message}`)) throw error;
    await admin.command({ replSetInitiate: { _id: "rs0", members: [{ _id: 0, host }] } });
    console.log(`Replica set "rs0" initiated on ${host}.`);
  }
  for (let i = 0; i < 30; i++) {
    const hello = await admin.command({ hello: 1 });
    if (hello.isWritablePrimary) {
      console.log("Primary is ready. Transactions are available.");
      process.exit(0);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw Error("The node did not become primary within 30 seconds.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
