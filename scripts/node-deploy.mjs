import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const [nodeMajor, nodeMinor] = process.versions.node.split(".").map(Number);
if (!(nodeMajor >= 24 || (nodeMajor === 22 && nodeMinor >= 16))) {
  throw new Error("Node.js 24 LTS or 22.16+ is required for the native SQLite deployment.");
}
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
process.env.RESTART_DEPLOY_TARGET = "node";

const [action, ...args] = process.argv.slice(2);
if (action === "migrate") {
  await import("../server/node-runtime.mjs");
  console.log("SQLite database ready. All migrations applied.");
} else if (action === "build" || action === "start") {
  if (action === "start") {
    const marker = resolve("dist/server/restart-deployment.json");
    const build = existsSync(marker) && JSON.parse(readFileSync(marker, "utf8"));
    if (build.runtime !== "node" || build.version !== JSON.parse(readFileSync("package.json", "utf8")).version) {
      throw new Error("This build is not for Node.js. Run npm run build:windows first.");
    }
    for (const key of ["MODEL_API_KEY", "APP_ACCESS_CODE", "SESSION_SECRET"]) {
      if (!process.env[key]) throw new Error(`Missing ${key} in .env.local`);
    }
  }
  const cli = action === "build" ? resolve("node_modules/vinext/dist/cli.js") : resolve("scripts/native-server.mjs");
  const childArgs = action === "build" ? [cli, action, ...args] : [cli, ...args];
  const child = spawn(process.execPath, childArgs, { stdio: "inherit", env: process.env });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
  const code = await new Promise((accept, reject) => {
    child.on("error", reject);
    child.on("exit", (code) => accept(code ?? 1));
  });
  if (code === 0 && action === "build") {
    writeFileSync("dist/server/restart-deployment.json", JSON.stringify({ runtime: "node", database: "sqlite", version: JSON.parse(readFileSync("package.json", "utf8")).version }));
  }
  process.exitCode = code;
} else {
  throw new Error("Usage: node scripts/node-deploy.mjs build|migrate|start");
}
