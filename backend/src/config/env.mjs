// Environment configuration. MongoDB is the only database (TRS Table 7).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";

export function configuration(env = process.env) {
  const production = env.NODE_ENV === "production";
  const emailMode = env.EMAIL_MODE || "development";
  if (!["development", "smtp"].includes(emailMode))
    throw Error("EMAIL_MODE must be development or smtp.");
  if (emailMode === "smtp" && (!env.SMTP_HOST || !env.EMAIL_FROM))
    throw Error("SMTP_HOST and EMAIL_FROM are required for SMTP email.");
  if (emailMode === "smtp" && env.SMTP_USER && !env.SMTP_PASSWORD)
    throw Error("SMTP_PASSWORD is required when SMTP_USER is set.");

  let secret = env.AUTH_SECRET;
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
  if (production && (emailMode !== "smtp" || !secret || secret.length < 32))
    throw Error(
      "Production requires SMTP email and AUTH_SECRET (32+ characters).",
    );

  return {
    production,
    emailMode,
    secret,
    mongoUri:
      env.MONGODB_URI || "mongodb://127.0.0.1:27018/?replicaSet=rs0&directConnection=true",
    mongoDatabase: env.MONGODB_DATABASE || "saint_jean_results",
    accessTokenMinutes: Number(env.ACCESS_TOKEN_MINUTES) || 15,
    refreshTokenDays: Number(env.REFRESH_TOKEN_DAYS) || 30,
    rateLimit: Number(env.RATE_LIMIT) || 10,
    origins: (
      env.ALLOWED_ORIGINS ||
      "http://localhost:8081,http://127.0.0.1:8081,http://localhost:8082,http://127.0.0.1:8082"
    )
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    trustProxy: env.TRUST_PROXY_HOPS,
    port: Number(env.PORT) || 4000,
    host: env.HOST || "127.0.0.1",
  };
}
