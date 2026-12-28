import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("native database preserves state, applies migrations once, and rolls back atomic writes", () => {
  const directory = mkdtempSync(join(tmpdir(), "restart-native-db-"));
  const options = { cwd: process.cwd(), env: { ...process.env, RESTART_DATA_DIR: directory }, encoding: "utf8" };
  try {
    execFileSync(process.execPath, ["--input-type=module", "-e", `
      import assert from 'node:assert/strict';
      import {env,applyMigrations} from './server/node-runtime.mjs';
      assert.equal(applyMigrations(),0);
      await env.DB.prepare('INSERT INTO profiles (id,answers_json,created_at,updated_at) VALUES (?, ?, ?, ?)').bind('test-profile','{}','now','now').run();
      await assert.rejects(env.DB.batch([
        env.DB.prepare('UPDATE profiles SET answers_json = ? WHERE id = ?').bind('{"value":"bad"}','test-profile'),
        env.DB.prepare('INSERT INTO missing_table VALUES (?)').bind('test-profile'),
      ]));
      assert.equal(await env.DB.prepare('SELECT answers_json FROM profiles WHERE id = ?').bind('test-profile').first('answers_json'),'{}');
      await env.DB.batch([
        env.DB.prepare('UPDATE profiles SET answers_json = ? WHERE id = ?').bind('{"value":"saved"}','test-profile'),
        env.DB.prepare('INSERT INTO workflow_drafts (profile_id,kind,input_json,payload_json,updated_at) VALUES (?,?,?,?,?)').bind('test-profile','evidence','v1','{}','now'),
      ]);
    `], options);
    const result = execFileSync(process.execPath, ["--input-type=module", "-e", `
      import assert from 'node:assert/strict';
      import {env,applyMigrations} from './server/node-runtime.mjs';
      assert.equal(applyMigrations(),0);
      assert.equal(await env.DB.prepare('SELECT answers_json FROM profiles WHERE id = ?').bind('test-profile').first('answers_json'),'{"value":"saved"}');
      assert.equal((await env.DB.prepare('SELECT * FROM workflow_drafts').all()).results.length,1);
      console.log('persisted');
    `], options);
    assert.match(result, /persisted/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
