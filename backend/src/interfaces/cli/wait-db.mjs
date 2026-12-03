// Exits 0 once the configured MongoDB replica set accepts transactions,
// or 1 after the given number of seconds (default 1). Used by npm run dev.
import { MongoClient } from "mongodb";
import { configuration } from "../../config/env.mjs";

const seconds = Number(process.argv[2]) || 1;
const { mongoUri } = configuration();
const deadline = Date.now() + seconds * 1000;
while (true) {
  const client = new MongoClient(mongoUri, { serverSelectionTimeoutMS: 1500 });
  try {
    await client.connect();
    const hello = await client.db("admin").command({ hello: 1 });
    if (hello.isWritablePrimary && hello.setName) {
      await client.close();
      process.exit(0);
    }
  } catch {
    // not ready yet
  }
  await client.close().catch(() => {});
  if (Date.now() > deadline) process.exit(1);
  await new Promise((r) => setTimeout(r, 1000));
}
