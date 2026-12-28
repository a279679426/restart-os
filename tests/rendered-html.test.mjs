import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";

test("ships the finished Restart OS shell", async () => {
  const [layout, app, page] = await Promise.all([
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(layout, /人生重启 OS｜发现可能人生，用30天真实试运行/);
  assert.match(app, /正在载入个人系统/);
  assert.match(app, /人生诊断/);
  assert.match(app, /身份行动/);
  assert.match(page, /<RestartOS/);
  assert.doesNotMatch(`${layout}${app}${page}`, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});

test("ships the complete diagnostic and principle datasets", async () => {
  const [questions, principles, packageJson, hosting] = await Promise.all([
    readFile(new URL("../app/lib/questions.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/principles.ts", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../.openai/hosting.json", import.meta.url), "utf8"),
  ]);
  assert.equal((questions.match(/id: "[FGSVH]\d{2}"/g) ?? []).length, 45);
  assert.ok((questions.match(/analysisMode: "profile"/g) ?? []).length >= 6);
  assert.match(questions, /questionGuide/);
  assert.match(questions, /whyAsked/);
  assert.equal((principles.match(/category:"/g) ?? []).length, 60);
  assert.match(hosting, /"d1": "DB"/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
});

test("ships both product iteration loops", async () => {
  const [app, engine, storage, route, migration] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/engine.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/storage.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0001_conscious_doorman.sql", import.meta.url), "utf8"),
  ]);
  assert.match(engine, /detectConflicts/);
  assert.match(app, /提交追问，更新报告/);
  assert.match(app, /确认核心困境并生成可能人生/);
  assert.match(engine, /buildActionBlueprint/);
  assert.match(app, /查看任务评分/);
  assert.match(app, /周期校准/);
  assert.match(migration, /CREATE TABLE `reviews`/);
  assert.doesNotMatch(storage, /CREATE TABLE IF NOT EXISTS/);
  assert.match(storage, /commitDiagnosisCycle/);
  assert.ok((route.match(/await commitDiagnosisCycle\(profileId/g) ?? []).length >= 3);
  const analyzeBlock = route.slice(route.indexOf('action === "analyze"'), route.indexOf('action === "refine_diagnosis"'));
  assert.doesNotMatch(analyzeBlock, /generateTasks/);
  assert.match(app, /身份行动尚未解锁/);
  assert.match(route, /recalibrateAfterReview/);
  assert.match(route, /prepare_weekly_review/);
  assert.match(route, /recalibrate_weekly_review/);
  assert.match(route, /generateTasks\(payload\.diagnosis, current\.willingness, nextWeek\)/);
});

test("ships the layered reasoning engine", async () => {
  const [model, knowledge, app] = await Promise.all([
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/analysis-knowledge.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(model, /extractDiagnosisEvidence/);
  assert.match(model, /evidenceLedger/);
  assert.match(model, /personalizeTasks/);
  assert.match(model, /assessTaskEvidence/);
  assert.match(model, /summarizeWeeklyReview/);
  assert.equal((knowledge.match(/dimension: "/g) ?? []).length, 8);
  assert.equal((knowledge.match(/key:"(?:reality|needs|identity|readiness|assets|action|decision|energy|opportunity|adaptability)"/g) ?? []).length, 10);
  assert.match(knowledge, /不能进行心理疾病诊断/);
  assert.match(app, /跨维度重复模式/);
  assert.match(app, /生成链路/);
  assert.match(app, /正在建立你的个人系统/);
  assert.match(app, /8 DIAGNOSTIC SIGNALS/);
  assert.match(app, /PERSON MODEL v4/);
  assert.match(app, /价值偏好不进入高低分/);
  assert.match(app, /如果继续维持现状/);
  assert.match(app, /保存当前进度，稍后继续/);
  assert.match(app, /为了拿到现实证据，你愿意承担哪些成本/);
  assert.match(app, /PLANNING CONSTRAINTS/);
  assert.doesNotMatch(app, /DeepSeek/i);
});

test("ships progressive mobile report reading without dropping evidence", async () => {
  const [app, css] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);
  assert.match(app, /30秒速览/);
  assert.match(app, /个人模型/);
  assert.match(app, /八维分析/);
  assert.match(app, /证据审计/);
  assert.match(app, /EVIDENCE LEDGER/);
  assert.match(app, /查看证据与缺口/);
  assert.match(app, /有疑问？查看原因、备用动作和依据/);
  assert.match(css, /report-section-nav/);
  assert.match(css, /scroll-snap-type:x mandatory/);
  assert.match(css, /principle-grid \{ grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test("guards model projections and task planning boundaries", async () => {
  const [model, route] = await Promise.all([
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
  ]);
  assert.match(model, /safeGeneratedText/);
  assert.match(model, /只能使用用户明确接受的成本/);
  assert.match(model, /任何任务不得触碰 boundaries/);
  assert.match(route, /validateThirtyDayOutcome/);
  assert.match(route, /规划信息尚未填写完整/);
  assert.match(route, /hypothesisEffect/);
  assert.match(route, /evidenceGainForTask\(task\)/);
});

test("ships first-user-feedback fixes for mobile readability and useful planning", async () => {
  const [app, css, questions, engine, model] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/questions.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/engine.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
  ]);
  assert.match(app, /关键必填/);
  assert.match(app, /跳过此题（可选）/);
  assert.match(app, /系统也检测到另一种现实场景/);
  assert.match(css, /question-card textarea \{ min-height:170px; font-size:16px/);
  assert.match(questions, /evaluateAnswerQuality/);
  assert.match(engine, /完成一次限时基线小测/);
  assert.match(engine, /稳态备考闭环/);
  assert.match(model, /education：限时真题、正确率、分数、用时、错因变化/);
});

test("ships visual route maps, evidence rewards, and book covers", async () => {
  const [app, css, covers] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readdir(new URL("../public/book-covers/", import.meta.url)),
  ]);
  assert.match(app, /30天决策周期 · 90天状态远景/);
  assert.match(app, /GLOBAL ROUTE · 整体链路/);
  assert.match(app, /LOCAL ROUTE · 30天局部链路/);
  assert.match(app, /REALITY EVIDENCE/);
  assert.match(app, /MISSION COMPLETE/);
  assert.match(app, /book-covers/);
  assert.match(app, /goal-scenes\/career-leadership\.jpg/);
  assert.match(app, /inferGoalScene/);
  assert.match(css, /reward-modal-enter/);
  assert.match(css, /\.principle-cover img[^}]+object-fit:contain/);
  assert.equal(covers.filter((name) => /^P\d{3}\.jpg$/.test(name)).length, 60);
});

test("ships tiered diagnosis, attainable public paths, and concrete future states", async () => {
  const [app, questions, route, model, cases] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/questions.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/path-cases.ts", import.meta.url), "utf8"),
  ]);
  assert.match(app, /快速扫描/);
  assert.match(app, /深度诊断/);
  assert.match(app, /完整重启/);
  assert.match(app, /当前状态/);
  assert.match(app, /90天可验证状态/);
  assert.match(app, /不是成功率/);
  assert.match(app, /这条路线的人物参照/);
  assert.match(questions, /quickScanQuestionIds/);
  assert.match(questions, /getQuestionsForDepth/);
  assert.match(route, /快速扫描只用于定位问题/);
  assert.match(route, /questionCount:activeQuestions\.length/);
  assert.match(model, /analysisDepth === "quick" \? 4500/);
  assert.equal((cases.match(/sourceUrl:"https:/g) ?? []).length, 7);
  assert.match(cases, /无法被短期复制/);
});

test("ships a low-friction action activation loop with progressive disclosure", async () => {
  const [app, css, model, route, storage, types] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/storage.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/types.ts", import.meta.url), "utf8"),
  ]);
  assert.match(app, /现在只做这一件真实的事/);
  assert.match(app, /开始这一个动作/);
  assert.match(app, /3分钟启动/);
  assert.match(app, /记录启动，进入10分钟版/);
  assert.match(app, /有疑问？查看原因、备用动作和依据/);
  assert.match(app, /之后再做/);
  assert.match(css, /action-focus-card/);
  assert.match(model, /starterStep/);
  assert.match(model, /copingFallback/);
  assert.match(route, /action === "start_task"/);
  assert.match(route, /action === "record_task_progress"/);
  assert.match(storage, /action_events/);
  assert.match(types, /microCompletedAt/);
});

test("ships the possible-life, identity residency, and value evidence loop", async () => {
  const [app, css, model, engine, route, types, possibilities] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/engine.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/types.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/possibilities.ts", import.meta.url), "utf8"),
  ]);
  assert.ok((possibilities.match(/baseCategory:/g) ?? []).length >= 10);
  assert.match(model, /可能人生路线推理引擎/);
  assert.match(model, /alignmentScore 只表示内在渴望匹配/);
  assert.match(model, /valueEvidence/);
  assert.match(app, /POSSIBLE SELF UNIVERSE/);
  assert.match(app, /IDENTITY RESIDENCY/);
  assert.match(app, /VALUE EVIDENCE ARCHIVE/);
  assert.match(app, /激活这种人生，开始30天试运行/);
  assert.match(app, /未来画面被点亮了一块/);
  assert.match(css, /possibility-universe/);
  assert.match(css, /future-breathe/);
  assert.match(engine, /identityAction/);
  assert.match(types, /selectedPossibilityId/);
  assert.match(route, /identity_trial_started/);
});

test("requires model output and confirms consequential choices", async () => {
  const [app, css, model, route, envExample] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../.env.example", import.meta.url), "utf8"),
  ]);
  assert.match(model, /class ModelRequiredError/);
  assert.match(model, /没有使用规则结果代替大模型/);
  assert.match(model, /MODEL_NOT_CONFIGURED/);
  assert.match(model, /模型额度可能已用尽/);
  assert.doesNotMatch(model, /analysisRuntime:\s*\{\s*mode:"rules"/);
  assert.doesNotMatch(model, /fallbackPossibilities/);
  assert.match(route, /modelRequired:true/);
  const planningBlock = route.slice(route.indexOf('action === "save_willingness"'), route.indexOf('action === "start_task"'));
  assert.ok(planningBlock.indexOf("personalizeTasks") < planningBlock.indexOf("commitPlanningCycle"));
  assert.match(app, /确定选择“\$\{meta\.label\}”吗/);
  assert.match(app, /确认调用大模型/);
  assert.match(app, /确认激活30天试运行/);
  assert.match(app, /确定把这条困境作为规划前提吗/);
  assert.match(app, /ConfirmActionModal/);
  assert.doesNotMatch(app, /window\.confirm/);
  assert.match(css, /decision-modal/);
  assert.match(css, /model-required-state/);
  assert.match(envExample, /大模型是必需项/);
});

test("ships the focused youth direction-validation product", async () => {
  const [app, model, knowledge, possibilities, readme, constitution] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/analysis-knowledge.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/possibilities.ts", import.meta.url), "utf8"),
    readFile(new URL("../README.md", import.meta.url), "utf8"),
    readFile(new URL("../docs/current-product-constitution.md", import.meta.url), "utf8"),
  ]);
  assert.match(readme, /18—32岁大学生和青年上班族/);
  assert.match(constitution, /我接下来值得往哪条路走/);
  assert.match(model, /只生成4条彼此不同的具体人生候选/);
  assert.match(model, /valueExchange/);
  assert.match(model, /analysis-v6/);
  assert.match(knowledge, /routeDesignFramework/);
  assert.match(knowledge, /《斯坦福大学人生设计课》/);
  assert.match(app, /学生探索模式/);
  assert.match(app, /青年双轨模式/);
  assert.match(app, /价值回流/);
  assert.match(app, /继续/);
  assert.match(app, /调整/);
  assert.match(app, /停止/);
  assert.match(app, /30天决策周期 · 90天状态远景/);
  assert.match(app, /你的未来身份尚未被定义/);
  assert.doesNotMatch(app, /选择系统形象/);
  assert.doesNotMatch(possibilities, /buildFallbackPossibilities/);
});

test("regenerates routes after human confirmation and never publishes material-free tasks", async () => {
  const [app, model, route, types] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/types.ts", import.meta.url), "utf8"),
  ]);
  assert.match(model, /export async function generateLifeRouteCandidates/);
  assert.match(model, /confirmedCoreDilemma/);
  const stagedCalls = ["await generateLifeRouteCandidates(", "await expandLifeRouteCandidates(", "const withRoutes = finalizeLifeRoutes(", "await commitDiagnosisCycle(profileId, withRoutes)"];
  const positions = stagedCalls.map((call) => route.indexOf(call));
  assert.ok(positions.every((position, index) => position >= 0 && (!index || position > positions[index - 1])));
  assert.match(app, /核心困境确认/);
  assert.match(app, /使用上方系统判断/);
  assert.match(app, /单独调用大模型/);
  assert.match(types, /requiredMaterials/);
  assert.match(types, /sourceInstruction/);
  assert.match(model, /系统没有内置题库/);
  assert.match(app, /开始前需要什么/);
  assert.match(app, /这些材料从哪里来/);
  assert.match(app, /principle-library-visible/);
  assert.doesNotMatch(app, /<details className="principle-library-inside"/);
});

test("plays the original-theme restart protocol only after authentication", async () => {
  const [app, css] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);
  assert.match(app, /RestartProtocolTransition/);
  assert.match(app, /身份权限已验证/);
  assert.match(app, /个人证据已同步/);
  assert.match(app, /你的选择从现在开始留下证据/);
  assert.match(app, /setSystemEntering\(true\)/);
  assert.match(app, /setTimeout\(\(\) => setSystemEntering\(false\), 2400\)/);
  assert.match(css, /restart-protocol-transition/);
  assert.match(css, /protocol-scan-pass/);
  assert.match(css, /prefers-reduced-motion/);
  assert.doesNotMatch(css, /云端实验室：登录后使用明亮/);
});

test("surfaces the book-principle chain from diagnosis through reality review", async () => {
  const [app, model, types, route, css] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/types.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);
  assert.match(app, /PRINCIPLE KERNEL · 本次实际调用/);
  assert.match(app, /你的证据/);
  assert.match(app, /原则匹配/);
  assert.match(app, /形成假设/);
  assert.match(app, /行动验证/);
  assert.match(app, /route-principle-covers/);
  assert.match(app, /TODAY'S PRINCIPLE · 今日任务的生成内核/);
  assert.match(app, /正在你的系统哪里工作/);
  assert.match(types, /principleEffects/);
  assert.match(model, /effect 只能是“支持”“削弱”“待判断”/);
  assert.match(route, /principleEffects:reviewAnalysis\.principleEffects/);
  assert.match(css, /principle-kernel-panel/);
  assert.match(css, /active-principle-brief/);
});

test("enforces a readable mobile typography baseline across the product", async () => {
  const css = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(css, /手机可读性基线：正文14px、说明13px、元信息11px/);
  assert.match(css, /input,textarea,select \{ font-size:16px!important/);
  assert.match(css, /\.mobile-nav small \{ font-size:11px/);
  assert.match(css, /\.answer-options button \{ min-height:62px; font-size:15px/);
  assert.match(css, /\.why-now span,\.model-rationale span \{ font-size:14px/);
  assert.match(css, /\.principle-drawer section>p,\.principle-sources p \{ font-size:14px/);
});

test("recovers completed answers and splits long diagnosis model calls", async () => {
  const [app, model, route, storage, migration] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/storage.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0003_flowery_maelstrom.sql", import.meta.url), "utf8"),
  ]);
  assert.match(app, /postState\("analyze_evidence"/);
  assert.match(app, /postState\("analyze_structure"/);
  assert.match(app, /postState\("analyze_layers_primary"/);
  assert.match(app, /postState\("analyze_layers_secondary"/);
  assert.match(app, /不需要重填/);
  assert.match(app, /Math\.max\(0, activeQuestions\.length - 1\)/);
  assert.match(route, /action === "analyze_evidence"/);
  assert.match(route, /action === "analyze_structure"/);
  assert.match(route, /analyze_layers_primary/);
  assert.match(route, /analyze_layers_secondary/);
  assert.match(route, /loadAnalysisEvidence/);
  assert.match(model, /preparedEvidence\?\.length/);
  assert.match(model, /analyzeDiagnosisStructure/);
  assert.match(model, /analyzeDiagnosisLayerGroup/);
  assert.match(model, /preparedStructure/);
  assert.match(model, /Date\.now\(\) \+ 52_000/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS `analysis_drafts`/);
  assert.doesNotMatch(storage, /CREATE TABLE IF NOT EXISTS/);
});

test("makes refinement and weekly review resumable and commits state atomically", async () => {
  const [app, route, storage, types, migration] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/storage.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/types.ts", import.meta.url), "utf8"),
    readFile(new URL("../drizzle/0003_flowery_maelstrom.sql", import.meta.url), "utf8"),
  ]);
  assert.match(app, /prepare_refine_diagnosis/);
  assert.match(app, /prepare_life_routes/);
  assert.match(app, /expand_life_routes_primary/);
  assert.match(app, /expand_life_routes_secondary/);
  assert.match(app, /prepare_weekly_review/);
  assert.match(app, /prepare_willingness/);
  assert.match(app, /personalize_task/);
  assert.match(app, /recalibrate_weekly_review/);
  assert.match(app, /reviewDraftFromState/);
  assert.match(route, /loadWorkflowDraft/);
  assert.match(route, /life_route_candidates/);
  assert.match(route, /planning_base/);
  assert.match(route, /planning_task_/);
  assert.match(route, /life_route_details_primary/);
  assert.match(route, /life_route_details_secondary/);
  assert.match(route, /reviewWorkflowComplete/);
  assert.match(storage, /commitDiagnosisCycle/);
  assert.match(storage, /commitPlanningCycle/);
  assert.match(storage, /commitWeeklyReviewCycle/);
  assert.match(storage, /Telemetry must never turn a successful user action/);
  assert.match(types, /pendingReview/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS `workflow_drafts`/);
});

test("ships protected login, adaptive diagnosis, recovery, and honest model state", async () => {
  const [app, css, questions, auth, sessionRoute, stateRoute, model, principles, envExample] = await Promise.all([
    readFile(new URL("../app/restart-os.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/questions.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/auth.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/session/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/state/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/model.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/principles.ts", import.meta.url), "utf8"),
    readFile(new URL("../.env.example", import.meta.url), "utf8"),
  ]);
  assert.match(app, /启动我的人生系统/);
  assert.match(app, /restart-awakening-male-v2\.jpg/);
  assert.match(app, /restart-awakening-female-v2\.jpg/);
  assert.match(css, /particleRise/);
  assert.match(css, /characterBreath/);
  assert.match(questions, /adaptiveCoreQuestionIds/);
  assert.match(questions, /getAdaptiveQuestions/);
  assert.match(auth, /HMAC/);
  assert.match(sessionRoute, /generateRecoveryCode/);
  assert.match(stateRoute, /authentication required/);
  assert.match(stateRoute, /consumeRateLimit/);
  assert.match(model, /AbortController/);
  assert.match(model, /analysisRuntime/);
  assert.match(principles, /auditPrincipleSelection/);
  assert.match(envExample, /APP_ACCESS_CODE/);
  assert.match(envExample, /SESSION_SECRET/);
});
