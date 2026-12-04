// Opens the configured database and builds the application context (CLI scripts).
import { configuration } from "../../config/env.mjs";
import { connect } from "../../infrastructure/database/connection.mjs";
import { createContext } from "../../container.mjs";

export async function openContext() {
  const config = configuration();
  const { client, db } = await connect(config.mongoUri, config.mongoDatabase, { attempts: 8 });
  return createContext({ client, db, config });
}
