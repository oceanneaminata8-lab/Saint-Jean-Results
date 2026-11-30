import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { sqliteStore, mongoStore } from "./store.mjs";
export function configuration() {
  const production = process.env.NODE_ENV === "production";
  const database = process.env.DATABASE || "sqlite";
  const emailMode = process.env.EMAIL_MODE || "development";
  if (!["sqlite", "mongodb"].includes(database))
    throw Error("DATABASE must be sqlite or mongodb.");
  if (!["development", "smtp"].includes(emailMode))
    throw Error("EMAIL_MODE must be development or smtp.");
  if (
    emailMode === "smtp" &&
    (!process.env.SMTP_HOST || !process.env.EMAIL_FROM)
  )
    throw Error("SMTP_HOST and EMAIL_FROM are required for SMTP email.");
  let secret = process.env.AUTH_SECRET;
  if (!secret && !production) {
    mkdirSync("data", { recursive: true });
    const path = resolve("data/auth-secret");
    if (!existsSync(path))
      writeFileSync(path, randomBytes(48).toString("base64url"), {
        mode: 0o600,
        flag: "wx",
      });
    secret = readFileSync(path, "utf8").trim();
  }
  if (
    production &&
    (database !== "mongodb" ||
      emailMode !== "smtp" ||
      !secret ||
      secret.length < 32 ||
      !process.env.SMTP_HOST ||
      !process.env.EMAIL_FROM)
  )
    throw Error(
      "Production requires MongoDB, SMTP, EMAIL_FROM and AUTH_SECRET (32+ characters).",
    );
  if (database === "mongodb" && !process.env.MONGODB_URI)
    throw Error("Set MONGODB_URI for the MongoDB database.");
  return {
    production,
    database,
    emailMode,
    secret,
    sessionHours: Number(process.env.SESSION_HOURS) || 12,
    origins: (
      process.env.ALLOWED_ORIGINS ||
      "http://localhost:8082,http://127.0.0.1:8082,http://localhost:8081"
    )
      .split(",")
      .map((s) => s.trim()),
    trustProxy: process.env.TRUST_PROXY_HOPS,
  };
}
export async function openStore(config) {
  return config.database === "mongodb"
    ? mongoStore(
        process.env.MONGODB_URI,
        process.env.MONGODB_DATABASE || "saint_jean_results",
      )
    : sqliteStore(process.env.SQLITE_PATH || "data/results.sqlite");
}
