import { readFile, readdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { unzipSync, zipSync } from "fflate";

const [sourceArgument, outputArgument] = process.argv.slice(2);
if (!sourceArgument || !outputArgument) {
  throw new Error("Usage: node scripts/create-windows-zip.mjs <source-directory> <output.zip>");
}

const source = resolve(sourceArgument);
const output = resolve(outputArgument);
const files = {};

async function collect(directory, prefix) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const absolute = join(directory, entry.name);
    const archiveName = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      await collect(absolute, `${archiveName}/`);
    } else if (entry.isFile()) {
      files[archiveName] = new Uint8Array(await readFile(absolute));
    }
  }
}

await collect(source, `${basename(source)}/`);
for (const [alias, original] of Object.entries({
  "start.bat": "一键部署并启动.bat",
  "stop.bat": "停止网站.bat",
  "status.bat": "查看运行状态.bat",
})) {
  files[`restart-os/${alias}`] = files[`restart-os/${original}`];
}
const archive = zipSync(files, { level: 6 });
const verified = unzipSync(archive);
const required = [
  "restart-os/一键部署并启动.bat",
  "restart-os/停止网站.bat",
  "restart-os/查看运行状态.bat",
  "restart-os/start.bat",
  "restart-os/stop.bat",
  "restart-os/status.bat",
  "restart-os/.env.local",
  "restart-os/dist/server/index.js",
  "restart-os/dist/server/restart-deployment.json",
  "restart-os/server/node-runtime.mjs",
];
for (const name of required) {
  if (!verified[name]) throw new Error(`Windows package is missing required file: ${name}`);
}
const marker = JSON.parse(Buffer.from(verified["restart-os/dist/server/restart-deployment.json"]).toString("utf8"));
if (marker.runtime !== "node") throw new Error("Package is not a native Node.js build");
const manifest = JSON.parse(Buffer.from(verified["restart-os/package.json"]).toString("utf8"));
if (marker.version !== manifest.version) throw new Error("Outdated Node build. Run npm run build:windows before packaging.");
for (const name of required.filter((name) => name.endsWith(".bat"))) {
  const content = verified[name];
  if ([...content].some((byte) => byte > 127)) throw new Error(`Batch script must be ASCII: ${name}`);
  if (!Buffer.from(content).includes(Buffer.from("\r\n"))) throw new Error(`Batch script must use CRLF: ${name}`);
}
for (const name of Object.keys(verified)) {
  if (/(^|\/)(node_modules|\.git|\.wrangler|data)(\/|$)|\.DS_Store$|\.sqlite(?:-wal|-shm)?$/.test(name)) {
    throw new Error(`Windows package contains excluded path: ${name}`);
  }
}
await writeFile(output, archive, { mode: 0o600 });
console.log(`Created UTF-8 Windows zip with ${Object.keys(files).length} files`);
