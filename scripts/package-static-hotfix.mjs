import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { zipSync, unzipSync } from "fflate";

const destination = resolve(process.argv[2] || "outputs");
await mkdir(destination, { recursive: true });
const files = {};
for (const file of ["scripts/native-server.mjs", "server/windows-static-paths.mjs", "WINDOWS-静态资源修复.md"]) {
  files[`restart-os/${file}`] = new Uint8Array(await readFile(file));
}
const bytes = zipSync(files, { level: 6 });
if (Object.keys(unzipSync(bytes)).length !== 3) throw new Error("Unexpected hotfix contents");
const output = resolve(destination, "人生重启OS-静态资源404修复补丁-20261015.zip");
await writeFile(output, bytes);
console.log(output);
