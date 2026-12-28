import assert from "node:assert/strict";
import { syntheticProfiles } from "../tests/fixtures/synthetic-profiles.mjs";

const baseUrl = process.env.E2E_BASE_URL || "http://localhost:3000";
const accessCode = process.env.APP_ACCESS_CODE;
assert.ok(accessCode, "APP_ACCESS_CODE is required");

async function readJson(response, label) {
  const text = await response.text();
  try { return JSON.parse(text); } catch { throw new Error(`${label}: non-JSON response ${response.status} ${text.slice(0, 160)}`); }
}

async function runFlow(profile, avatar) {
  const login = await fetch(`${baseUrl}/api/session`, {
    method:"POST", headers:{ "Content-Type":"application/json" },
    body:JSON.stringify({ action:"login", displayName:`验收-${profile.name}`, avatar, accessCode }),
  });
  const loginBody = await readJson(login, "login");
  assert.equal(login.status, 200, loginBody.error);
  assert.ok(loginBody.recoveryCode);
  let cookie = login.headers.get("set-cookie")?.split(";")[0];
  assert.ok(cookie, "session cookie missing");

  async function state(action, payload = {}, expectedStatus = 200) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const startedAt = Date.now();
      const response = await fetch(`${baseUrl}/api/state`, {
        method:"POST", headers:{ "Content-Type":"application/json", Cookie:cookie },
        body:JSON.stringify({ action, ...payload }),
      });
      const result = await readJson(response, action);
      console.log(`${action}: ${response.status} (${Date.now() - startedAt}ms)${attempt ? ` retry=${attempt}` : ""}`);
      if ([502, 503].includes(response.status) && expectedStatus === 200 && attempt < 2) continue;
      assert.equal(response.status, expectedStatus, `${action}: ${result.error ?? response.status}`);
      return result;
    }
    throw new Error(`${action}: exhausted retries`);
  }

  async function cleanup() {
    try { await state("delete_account"); } catch { /* best-effort cleanup after an earlier assertion */ }
  }

  try {
    const answers = { ...profile.answers, __analysisDepth:"standard" };
    let current = await state("save_answers", { answers });
    assert.equal(current.answers.G01, answers.G01);

    current = await state("analyze_evidence", { answers });
    assert.equal(current.diagnosis, null);
    current = await state("analyze_layers_primary", { answers });
    current = await state("analyze_layers_secondary", { answers });
    current = await state("analyze_structure", { answers });
    assert.equal(current.diagnosis, null);
    current = await state("analyze", { answers });
    assert.equal(current.diagnosis?.personalModel?.modules?.length, 10);
    assert.equal(current.diagnosis?.modelAnalysis?.layers?.length, 8);
    assert.equal(current.diagnosis?.analysisRuntime?.status, "success");

    const followUp = current.diagnosis.followUps[0];
    if (followUp) {
      const followUpAnswers = { [followUp.id]:"最近一次是在做公开内容时，我连续整理了两周资料，却没有发布；真正阻力是害怕收到负面反馈。" };
      current = await state("prepare_refine_diagnosis", { followUpAnswers });
      assert.equal(current.answers[followUp.id], followUpAnswers[followUp.id]);
      const refinedAnswers = { ...current.answers, ...followUpAnswers };
      current = await state("analyze_layers_primary", { answers:refinedAnswers });
      current = await state("analyze_layers_secondary", { answers:refinedAnswers });
      current = await state("analyze_structure", { answers:refinedAnswers });
      current = await state("refine_diagnosis", { followUpAnswers });
      assert.equal(current.diagnosis?.analysisRuntime?.status, "success");
    }

    const confirmation = {
      verdict:"accurate",
      correctedDilemma:`在${profile.name}的真实场景中，我长期停留在准备阶段，缺少公开作品和外部反馈，导致方向无法被现实验证。`,
      notes:"自动化完整链路验收",
      confirmedAt:new Date().toISOString(),
    };
    current = await state("prepare_life_routes", { confirmation });
    current = await state("expand_life_routes_primary", { confirmation });
    current = await state("expand_life_routes_secondary", { confirmation });
    current = await state("confirm_diagnosis", { confirmation });
    assert.ok(current.diagnosis?.lifePossibilities?.length >= 4);
    const possibility = current.diagnosis.lifePossibilities[0];

    const planningWillingness = {
      thirtyDayOutcome:"30天内完成并公开1个最小作品，邀请3名真实目标对象评价并记录至少2条具体反馈。",
      weeklyHours:5,
      selectedPath:possibility.mechanismPathId,
      goalScene:possibility.goalScene,
      selectedPossibilityId:possibility.id,
      trialIdentity:possibility.identity,
      valueHypothesis:possibility.valueHypothesis,
      acceptedCosts:["每周固定投入时间"],
      boundaries:["不裸辞","不借贷"],
    };
    current = await state("prepare_willingness", { willingness:planningWillingness });
    for (let index = 0; index < 3; index += 1) current = await state("personalize_task", { willingness:planningWillingness, index });
    current = await state("save_willingness", { willingness:planningWillingness });
    assert.equal(current.tasks.length, 3);
    assert.equal(current.willingness.selectedPossibilityId, possibility.id);
    const main = current.tasks.find((item) => item.kind === "main");
    const side = current.tasks.find((item) => item.kind === "side");
    assert.ok(main && side);

    await state("start_task", { taskId:side.id, level:"starter", scheduledFor:"now", barrier:"too_big" }, 400);
    current = await state("start_task", { taskId:main.id, level:"starter", scheduledFor:"now", barrier:"fear" });
    assert.ok(current.tasks.find((item) => item.id === main.id)?.activation?.startedAt);
    current = await state("record_task_progress", { taskId:main.id, evidence:"已经打开发布页面并写下第一段公开文案。" });
    assert.ok(current.tasks.find((item) => item.id === main.id)?.activation?.microCompletedAt);
    current = await state("complete_task", { task:{ ...main, evidence:"已把最小作品发送给3名真实目标对象，收到2条具体修改建议并保存了聊天记录。" } });
    assert.equal(current.tasks.find((item) => item.id === main.id)?.status, "done");
    assert.ok(current.tasks.find((item) => item.id === main.id)?.evidenceAssessment?.quality);

    const currentSide = current.tasks.find((item) => item.id === side.id);
    current = await state("report_blocker", { task:currentSide, blocker:"当前动作仍然太大，而且不知道先联系谁。" });
    assert.ok(current.tasks.some((item) => item.kind === "repair"));

    const review = {
      id:crypto.randomUUID(),
      result:"完成了真实发送并收到两条可执行反馈，证明我可以跨过公开发布的门槛。",
      blocker:"对目标对象的定义仍然偏宽。",
      nextStrategy:"下一轮只选择一个具体场景，根据重复反馈修改作品并再次交付。",
      identityFit:7,
      valueCreated:"目标对象指出其中一个方法愿意继续使用。",
      desireToContinue:8,
      createdAt:new Date().toISOString(),
    };
    current = await state("prepare_weekly_review", { review });
    assert.equal(current.pendingReview?.result, review.result);
    current = await state("recalibrate_weekly_review", { review });
    assert.equal(current.pendingReview?.result, review.result);
    current = await state("save_weekly_review", { review });
    assert.equal(current.reviews.length, 1);
    assert.ok(current.tasks.length === 3 && current.tasks.every((item) => item.week === 2));
    assert.ok(current.diagnosis.personalModel.observedAt);

    const logout = await fetch(`${baseUrl}/api/session`, {
      method:"POST", headers:{ "Content-Type":"application/json", Cookie:cookie },
      body:JSON.stringify({ action:"logout" }),
    });
    assert.equal(logout.status, 200);
    const recover = await fetch(`${baseUrl}/api/session`, {
      method:"POST", headers:{ "Content-Type":"application/json" },
      body:JSON.stringify({ action:"recover", recoveryCode:loginBody.recoveryCode }),
    });
    const recoverBody = await readJson(recover, "recover");
    assert.equal(recover.status, 200, recoverBody.error);
    cookie = recover.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    const restored = await fetch(`${baseUrl}/api/state`, { headers:{ Cookie:cookie } });
    current = await readJson(restored, "restored state");
    assert.equal(current.reviews.length, 1);
    assert.equal(current.tasks[0].week, 2);

    current = await state("reset");
    assert.equal(Object.keys(current.answers).length, 0);
    assert.equal(current.diagnosis, null);
    assert.equal(current.tasks.length, 0);
    await cleanup();
    return { profile:profile.name, modelConnected:current.modelConnected, recovery:true, reset:true, deleted:true };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

const index = Number(process.env.E2E_PROFILE_INDEX || 0);
const result = await runFlow(syntheticProfiles[index], index % 2 ? "female" : "male");
console.log(JSON.stringify({ passed:true, flow:result }, null, 2));
