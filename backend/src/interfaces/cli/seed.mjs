// npm run seed — fictional development data into an empty database.
import { openContext } from "./open.mjs";
import { seed } from "./development-seed.mjs";

const ctx = await openContext();
try {
  if (ctx.config.production) throw Error("Fictional seeding is disabled in production.");
  console.log(await seed(ctx));
} finally {
  await ctx.client.close();
}
