import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
const root = fileURLToPath(new URL("../", import.meta.url));
const children = [];
const run = (args, cwd) => {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio: "inherit",
    windowsHide: true,
    env: { ...process.env, NODE_ENV: "development" },
  });
  children.push(child);
  return child;
};
let apiRunning = false;
try {
  const response = await fetch("http://127.0.0.1:4000/api/health", {
    signal: AbortSignal.timeout(2000),
  });
  apiRunning = (await response.json()).service === "Saint Jean Results";
} catch {}
if (!apiRunning) {
  const seed = run(
    ["--env-file-if-exists=.env", "src/seed-cli.mjs"],
    join(root, "server"),
  );
  const code = await new Promise((resolve) => seed.on("exit", resolve));
  if (code !== 0) process.exit(Number(code) || 1);
  run(["--env-file-if-exists=.env", "src/index.mjs"], join(root, "server"));
} else console.log("Using the existing local results API on port 4000.");
let webRunning = false;
try {
  webRunning = (
    await fetch("http://localhost:8082", { signal: AbortSignal.timeout(2000) })
  ).ok;
} catch {}
if (webRunning)
  console.log(
    "A web server is already available at http://localhost:8082 — open it to view the app.",
  );
else {
  const expo = fileURLToPath(
    new URL("../node_modules/expo/bin/cli", import.meta.url),
  );
  run([expo, "start", "--web", "--port", "8082"], root);
}
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    for (const child of children)
      if (child.exitCode === null) child.kill("SIGTERM");
    process.exit(0);
  });
