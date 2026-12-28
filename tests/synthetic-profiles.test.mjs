import assert from "node:assert/strict";
import test from "node:test";
import { syntheticProfiles } from "./fixtures/synthetic-profiles.mjs";

const allowedAnswers = {
  F01:["fulltime","freelance","student","transition"], F02:["lt1k","1k3k","3k8k","gt8k"],
  F03:["lt2","2to4","5to8","gt9"], F06:["1","2","3","4","5"], F08:["unknown","one","two_three","four_plus"],
  F09:["none","draft","some","portfolio"], G05:["1","2","3","4","5"], G06:["feeling","rough","clear","verified"],
  G07:["none","friends","demand","paid"], S01:["research","prototype","talk","parallel"],
  S03:["learn","identity","switch","avoid"], S08:["project","collect","finish","practice"],
  V02:["stable","explore","barbell","unknown"], V05:["cash","skill","balance","random"], V06:["certainty","experiment","risk","avoid"],
};

test("ships a diverse 20-person diagnosis regression corpus", () => {
  assert.equal(syntheticProfiles.length, 20);
  assert.equal(new Set(syntheticProfiles.map((profile) => profile.id)).size, 20);
  for (const profile of syntheticProfiles) {
    assert.ok(Object.keys(profile.answers).length >= 18);
    assert.ok(profile.answers.G01.length >= 10);
    assert.ok(profile.answers.G02.length >= 4);
    assert.doesNotMatch(JSON.stringify(profile), /身份证|银行卡|详细住址/);
    for (const [id, values] of Object.entries(allowedAnswers)) {
      if (profile.answers[id] !== undefined) assert.ok(values.includes(profile.answers[id]), `${profile.id} ${id} 使用了不存在的选项 ${profile.answers[id]}`);
    }
  }
});
