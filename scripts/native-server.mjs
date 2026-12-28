import { dirname, resolve } from "node:path";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { installWindowsStaticPathFix } from "../server/windows-static-paths.mjs";

process.env.NODE_ENV = "production";
const args = process.argv.slice(2);
function argument(short, long, fallback) {
  const index = args.findIndex((item) => item === short || item === long);
  return index >= 0 ? args[index + 1] : fallback;
}
const port = Number(argument("-p", "--port", process.env.PORT || 11155));
const host = argument("-H", "--hostname", "0.0.0.0");
const vinextServerDirectory = dirname(fileURLToPath(import.meta.resolve("vinext/server/prod-server")));
const { StaticFileCache } = await import(pathToFileURL(resolve(vinextServerDirectory, "static-file-cache.js")).href);
installWindowsStaticPathFix(StaticFileCache);
const { startProdServer } = await import("vinext/server/prod-server");
await startProdServer({ port, host, outDir: resolve("dist") });
const pidFile = resolve(process.env.RESTART_DATA_DIR || "data", "server.pid.json");
mkdirSync(dirname(pidFile), { recursive:true });
writeFileSync(pidFile, JSON.stringify({ pid:process.pid, port }));
process.on("exit", () => {
  try {
    if (JSON.parse(readFileSync(pidFile, "utf8")).pid === process.pid) unlinkSync(pidFile);
  } catch { /* No active record to clear. */ }
});
