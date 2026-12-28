import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { installWindowsStaticPathFix } from "../server/windows-static-paths.mjs";

test("Windows static cache serves CSS, JavaScript and nested images with URL slashes", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "restart-static-"));
  const serverDirectory = path.dirname(fileURLToPath(import.meta.resolve("vinext/server/prod-server")));
  const { StaticFileCache } = await import(pathToFileURL(path.resolve(serverDirectory, "static-file-cache.js")).href);
  const originalRelative = path.relative;
  const originalCreate = StaticFileCache.create;
  try {
    await mkdir(path.join(directory, "assets"));
    await mkdir(path.join(directory, "book-covers"));
    await writeFile(path.join(directory, "assets/app-12345678.css"), "body{color:white}");
    await writeFile(path.join(directory, "assets/app-12345678.js"), "console.log('ready')");
    await writeFile(path.join(directory, "book-covers/P001.jpg"), "image fixture");
    path.relative = (...args) => originalRelative(...args).replaceAll("/", "\\");
    const broken = await StaticFileCache.create(directory);
    assert.equal(broken.lookup("/assets/app-12345678.css"), undefined);
    installWindowsStaticPathFix(StaticFileCache);
    const fixed = await StaticFileCache.create(directory);
    assert.equal(fixed.lookup("/assets/app-12345678.css").original.headers["Content-Type"], "text/css");
    assert.equal(fixed.lookup("/assets/app-12345678.js").original.headers["Content-Type"], "application/javascript");
    assert.ok(fixed.lookup("/book-covers/P001.jpg"));
    assert.equal(fixed.lookup("/"), undefined);
    assert.equal(fixed.lookup("/.vite/manifest.json"), undefined);
  } finally {
    path.relative = originalRelative;
    StaticFileCache.create = originalCreate;
    await rm(directory, { recursive: true, force: true });
  }
});
