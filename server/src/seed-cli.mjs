import { configuration, openStore } from "./config.mjs";
import { seed } from "./seed.mjs";
const config = configuration();
if (config.production)
  throw Error("Fictional seeding is disabled in production.");
const store = await openStore(config);
console.log(await seed(store));
await store.close();
