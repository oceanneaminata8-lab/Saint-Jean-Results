// npm run dev — MongoDB (Docker) → seed if empty → API → Expo (Android/Expo Go).
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { networkInterfaces } from "node:os";

const root = fileURLToPath(new URL("../", import.meta.url));
const server = join(root, "backend");
const children = [];
let stopping = false;
const node = (args, cwd, env = {}, stdio = "inherit") => {
  const child = spawn(process.execPath, args, {
    cwd,
    stdio,
    windowsHide: true,
    env: { ...process.env, NODE_ENV: "development", ...env },
  });
  children.push(child);
  return child;
};
const exitCode = (child) => new Promise((resolve) => child.on("exit", resolve));

// LAN address so Expo Go on a phone (same Wi-Fi) can reach the API. Virtual
// adapters (Hyper-V, WSL, Docker, VMs, VPN tunnels) and link-local 169.254.*
// addresses are not reachable from a phone. LAN_IP overrides the detection.
const VIRTUAL = /vEthernet|WSL|Hyper-V|Default Switch|VirtualBox|VMware|Docker|vboxnet|Loopback|Bluetooth|Tailscale|ZeroTier|utun|tun\d|tap\d/i;
const PHYSICAL = /Wi-?Fi|WLAN|Wireless|^wl|^en|Ethernet/i;
function lanAddress() {
  if (process.env.LAN_IP) return process.env.LAN_IP;
  const candidates = Object.entries(networkInterfaces())
    .flatMap(([name, list]) => (list ?? []).map((i) => ({ name, ...i })))
    .filter((i) => i.family === "IPv4" && !i.internal && !i.address.startsWith("169.254.") && !VIRTUAL.test(i.name));
  const physical = candidates.filter((i) => PHYSICAL.test(i.name));
  const pick = (list) =>
    list.find((i) => /^wi-?fi|wlan|wireless|^wl/i.test(i.name)) ||
    list.find((i) => i.address.startsWith("192.168.")) ||
    list.find((i) => i.address.startsWith("10.")) ||
    list[0];
  return (pick(physical) || pick(candidates))?.address || "127.0.0.1";
}

async function ensureDatabase() {
  const waitDb = ["--env-file-if-exists=.env", "src/interfaces/cli/wait-db.mjs"];
  if ((await exitCode(node([...waitDb, "2"], server))) === 0) return;
  console.log("Starting MongoDB with Docker (docker compose up -d mongodb)…");
  const up = spawnSync("docker", ["compose", "up", "-d", "mongodb"], { cwd: root, stdio: "inherit", shell: true });
  if (up.status !== 0) {
    console.error("Could not start MongoDB. Start Docker Desktop, or set MONGODB_URI in backend/.env.");
    process.exit(1);
  }
  if ((await exitCode(node([...waitDb, "90"], server))) !== 0) {
    console.error("MongoDB did not become ready (replica set rs0).");
    process.exit(1);
  }
}

let apiRunning = false;
try {
  const r = await fetch("http://127.0.0.1:4000/api/health", { signal: AbortSignal.timeout(2000) });
  apiRunning = (await r.json()).service === "Saint Jean Results";
} catch {}

const ip = lanAddress();
const apiUrl = process.env.EXPO_PUBLIC_API_URL || `http://${ip}:4000/api`;
if (apiRunning) console.log("Using the existing results API on port 4000.");
else {
  await ensureDatabase();
  const seeded = await exitCode(node(["--env-file-if-exists=.env", "src/interfaces/cli/seed.mjs"], server));
  if (seeded !== 0) process.exit(Number(seeded) || 1);
  // Development only: listen on the LAN so a phone can connect.
  // Supervised: if the API process ever exits, it is restarted with backoff.
  let restarts = 0;
  const startApi = () => {
    const api = node(["--env-file-if-exists=.env", "src/main.mjs"], server, {
      HOST: process.env.HOST || "0.0.0.0",
      ALLOWED_ORIGINS:
        process.env.ALLOWED_ORIGINS || `http://localhost:8081,http://127.0.0.1:8081,http://${ip}:8081`,
    });
    const started = Date.now();
    api.on("exit", (code, signal) => {
      if (stopping) return;
      if (Date.now() - started > 60000) restarts = 0;
      const delay = Math.min(30000, 1000 * 2 ** restarts++);
      console.error(`API exited (${signal ?? code}); restarting in ${delay / 1000}s…`);
      setTimeout(startApi, delay);
    });
  };
  startApi();
}
console.log(`App API URL: ${apiUrl}`);
const expo = fileURLToPath(new URL("../frontend/node_modules/expo/bin/cli", import.meta.url));
// The QR code (exp://…) uses the same address as the API.
node([expo, "start", ...process.argv.slice(2)], join(root, "frontend"), {
  EXPO_PUBLIC_API_URL: apiUrl,
  REACT_NATIVE_PACKAGER_HOSTNAME: process.env.REACT_NATIVE_PACKAGER_HOSTNAME || ip,
});

for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    stopping = true;
    for (const child of children) if (child.exitCode === null) child.kill("SIGTERM");
    process.exit(0);
  });
