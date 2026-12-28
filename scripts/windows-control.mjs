import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
try { process.loadEnvFile(resolve(root, ".env.local")); } catch (error) { if (error.code !== "ENOENT") throw error; }
let record;
try { record = JSON.parse(readFileSync(resolve(root, process.env.RESTART_DATA_DIR || "data", "server.pid.json"), "utf8")); }
catch { console.log("No running server record. Start the website first."); process.exit(0); }

if (process.argv[2] === "stop") {
  if (!Number.isSafeInteger(record.pid) || record.pid <= 1) throw new Error("Invalid website PID");
  if (process.platform === "win32") {
    const query = spawnSync("powershell.exe", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter 'ProcessId = ${Number(record.pid)}').CommandLine`], { encoding: "utf8" });
    if (!query.stdout?.includes(resolve(root, "scripts/native-server.mjs"))) {
      console.log("Recorded process is no longer this website. Nothing was stopped.");
      process.exit(0);
    }
    spawnSync("taskkill", ["/PID", String(record.pid), "/T", "/F"], { stdio: "inherit" });
  } else {
    const query = spawnSync("ps", ["-p", String(record.pid), "-o", "command="], { encoding:"utf8" });
    if (!query.stdout?.includes(resolve(root, "scripts/native-server.mjs"))) {
      console.log("Recorded process is no longer this website. Nothing was stopped.");
      process.exit(0);
    }
    try { process.kill(record.pid, "SIGTERM"); } catch { /* Already stopped. */ }
  }
} else {
  try {
    const response = await fetch(`http://127.0.0.1:${record.port}/api/session`, { signal: AbortSignal.timeout(5000) });
    console.log(response.ok ? `Website is running: http://127.0.0.1:${record.port}/` : `Website returned HTTP ${response.status}`);
  } catch { console.log("Website is not responding. Check the startup window."); }
}
