import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("ships evidence-aware principle cards", async () => {
  const [types, principles, knowledge, model, app] = await Promise.all([
    readFile(new URL("../app/lib/types.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/principles.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/analysis-knowledge.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
  ]);

  for (const field of ["tier", "sourceKind", "evidenceLevel", "mechanism", "activationSignals", "counterSignals", "successSignals", "sources"]) {
    assert.match(types, new RegExp(field));
    assert.match(knowledge, new RegExp(field));
  }
  assert.match(principles, /validatePrincipleCards/);
  assert.match(principles, /叙事卡不能作为核心卡/);
  assert.match(principles, /pubmed\.ncbi\.nlm\.nih\.gov/);
  assert.match(model, /找不到就不要调用/);
  assert.match(model, /counterSignals/);
  assert.match(model, /analysis-v6/);
  assert.match(model, /personalModelBlueprints/);
  assert.match(app, /原则必须经得起反证/);
  assert.match(app, /什么证据会否定或降级这张卡/);
});
