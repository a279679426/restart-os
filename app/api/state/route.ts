import { NextRequest, NextResponse } from "next/server";
import { isRecord, planningInputKey, routeInputKey, validStateInput } from "../../lib/workflow-input";
import { evidenceGainForTask, levelForScore, analyzeAnswers, generateRepairTask, generateTasks, validateThirtyDayOutcome } from "../../lib/engine";
import { analyzeDiagnosisLayerGroup, analyzeDiagnosisStructure, assessTaskEvidence, enrichDiagnosis, expandLifeRouteCandidates, extractDiagnosisEvidence, finalizeLifeRoutes, generateLifeRouteCandidates, ModelRequiredError, personalizeTasks, recalibrateAfterReview, summarizeWeeklyReview } from "../../lib/model";
import type { DiagnosisStructure, LifeRouteCandidate } from "../../lib/model";
import { readSession, SESSION_COOKIE } from "../../lib/auth";
import { evaluateAnswerQuality, getAnalysisDepth, getQuestionsForDepth, isCoreRequiredQuestion, isVagueCoreStatement } from "../../lib/questions";
import { commitBlockedTask, commitTaskCompletion, hasAccessProfile, MissingProfileError, StaleTaskError, commitDiagnosisCycle, commitPlanningCycle, commitWeeklyReviewCycle, consumeRateLimit, deleteProfile, loadAnalysisEvidence, loadState, loadWorkflowDraft, recordActionEvent, replaceTasks, resetProfile, saveAnalysisEvidence, saveAnswers, saveWorkflowDraft, updateTask } from "../../lib/storage";
import type { Answers, Diagnosis, LifeTask, ReportConfirmation, WeeklyReview, Willingness } from "../../lib/types";

function expiredSession() {
  const response = NextResponse.json({ error:"登录已失效，请重新进入系统。" }, { status:401 });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

function validProfileId(value: unknown) {
  return typeof value === "string" && /^[a-zA-Z0-9-]{8,80}$/.test(value) ? value : null;
}

function reviewInputKey(review:WeeklyReview, diagnosisGeneratedAt:string, tasks:LifeTask[]) {
  return JSON.stringify({
    result:String(review?.result ?? "").trim(),
    blocker:String(review?.blocker ?? "").trim(),
    nextStrategy:String(review?.nextStrategy ?? "").trim(),
    identityFit:Number(review?.identityFit ?? 0),
    valueCreated:String(review?.valueCreated ?? "").trim(),
    desireToContinue:Number(review?.desireToContinue ?? 0),
    diagnosisGeneratedAt,
    tasks:tasks.map((task) => [task.id, task.status, task.evidence ?? ""]),
  });
}

function reviewIsValid(review:WeeklyReview) {
  return Boolean(review?.result?.trim() && review?.nextStrategy?.trim());
}

function normalizePlanningSelection(diagnosis:Diagnosis | null | undefined, willingness:Willingness) {
  const outcomeError = validateThirtyDayOutcome(willingness?.thirtyDayOutcome);
  if (
    !willingness?.selectedPossibilityId
    || !willingness?.trialIdentity
    || !willingness?.selectedPath
    || Boolean(outcomeError)
    || !Number.isFinite(willingness.weeklyHours)
    || willingness.weeklyHours < 2
    || willingness.weeklyHours > 15
    || !Array.isArray(willingness.acceptedCosts)
    || willingness.acceptedCosts.length < 1
    || !Array.isArray(willingness.boundaries)
    || willingness.boundaries.length < 1
  ) return { error:outcomeError || "规划信息尚未填写完整。", status:400 } as const;
  if (!diagnosis?.modelAnalysis || diagnosis.analysisRuntime?.status !== "success") {
    return { error:"需要先完成一次成功的大模型诊断，才能激活身份试运行。", status:400 } as const;
  }
  const selectedPossibility = diagnosis.lifePossibilities?.find((item) => item.id === willingness.selectedPossibilityId);
  if (!selectedPossibility) return { error:"所选人生路线已经失效，请返回可能人生页面重新选择。", status:409 } as const;
  return { normalized:{
    ...willingness,
    selectedPath:selectedPossibility.mechanismPathId,
    goalScene:selectedPossibility.goalScene,
    trialIdentity:selectedPossibility.identity,
    valueHypothesis:selectedPossibility.valueHypothesis,
  } as Willingness } as const;
}

export async function GET(request: NextRequest) {
  const session = await readSession(request);
  const profileId = validProfileId(session?.profileId);
  if (!profileId) return NextResponse.json({ error: "authentication required" }, { status: 401 });
  try {
    if (!(await consumeRateLimit(`state:${profileId}:read`, 180, 3600))) return NextResponse.json({ error:"请求过于频繁，请稍后再试。" }, { status:429 });
    return NextResponse.json(await loadState(profileId));
  } catch (error) {
    if (error instanceof MissingProfileError) return expiredSession();
    console.error("state load failed", error);
    return NextResponse.json({ error:"个人档案暂时没有载入，请刷新重试。" }, { status:500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await readSession(request);
  let body:Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error:"请求内容格式不正确，请刷新页面后重试。" }, { status:400 });
  }
  const profileId = validProfileId(session?.profileId);
  if (!profileId) return NextResponse.json({ error: "authentication required" }, { status: 401 });
  if (!isRecord(body) || !validStateInput(body)) {
    return NextResponse.json({ error:"提交内容的格式或长度不正确，请检查后重试。原存档未修改。" }, { status:400 });
  }
  try {
    if (!(await hasAccessProfile(profileId))) return expiredSession();
  } catch (error) {
    console.error("state bootstrap failed", error);
    return NextResponse.json({ error:"个人档案暂时没有载入，本次操作尚未开始。请刷新重试。" }, { status:500 });
  }
  const action = body.action;
  const modelActions = new Set(["analyze_evidence", "analyze_layers_primary", "analyze_layers_secondary", "analyze_structure", "analyze", "prepare_refine_diagnosis", "refine_diagnosis", "prepare_life_routes", "expand_life_routes_primary", "expand_life_routes_secondary", "confirm_diagnosis", "personalize_task", "complete_task", "report_blocker", "regenerate_tasks", "prepare_weekly_review", "recalibrate_weekly_review", "save_weekly_review"]);
  let allowed = false;
  try {
    allowed = await consumeRateLimit(`state:${profileId}:${modelActions.has(String(action)) ? "model" : "write"}`, modelActions.has(String(action)) ? 36 : 180, 3600);
  } catch (error) {
    console.error("rate limit check failed", error);
    return NextResponse.json({ error:"系统暂时无法确认请求状态，请稍后重试。" }, { status:503 });
  }
  if (!allowed) return NextResponse.json({ error:"本小时系统推理次数已达上限，请稍后继续。" }, { status:429 });

  try {
  if (action === "save_answers") {
    await saveAnswers(profileId, (body.answers ?? {}) as Answers);
  } else if (action === "analyze_evidence") {
    const answers = (body.answers ?? {}) as Answers;
    await saveAnswers(profileId, answers);
    const activeQuestions = getQuestionsForDepth(answers);
    const firstInvalid = activeQuestions
      .filter(isCoreRequiredQuestion)
      .find((question) => evaluateAnswerQuality(question, answers[question.id]).status !== "ready");
    if (firstInvalid) return NextResponse.json({ error:`请先完善 ${firstInvalid.id}：${evaluateAnswerQuality(firstInvalid, answers[firstInvalid.id]).message}` }, { status:400 });
    const existingEvidence = await loadAnalysisEvidence(profileId, answers);
    if (!existingEvidence) {
      const evidence = await extractDiagnosisEvidence(answers);
      await saveAnalysisEvidence(profileId, answers, evidence);
    }
    return NextResponse.json({ ...(await loadState(profileId)), analysisEvidenceReady:true });
  } else if (action === "analyze_layers_primary" || action === "analyze_layers_secondary") {
    const answers = (body.answers ?? {}) as Answers;
    await saveAnswers(profileId, answers);
    const evidence = await loadAnalysisEvidence(profileId, answers);
    if (!evidence) return NextResponse.json({ error:"答案已经保存，但证据整理尚未完成。请重新点击生成报告，系统会从证据阶段继续。", code:"EVIDENCE_REQUIRED" }, { status:409 });
    const input = JSON.stringify(answers);
    const primary = action === "analyze_layers_primary";
    const kind = primary ? "diagnosis_layers_primary" : "diagnosis_layers_secondary";
    const dimensions = primary
      ? ["reality", "clarity", "willingness", "assets"] as const
      : ["action", "decision", "energy", "possibility"] as const;
    let layers = await loadWorkflowDraft<NonNullable<Awaited<ReturnType<typeof analyzeDiagnosisLayerGroup>>>>(profileId, kind, input);
    if (!layers) {
      layers = await analyzeDiagnosisLayerGroup(answers, evidence, [...dimensions]);
      await saveWorkflowDraft(profileId, kind, input, layers);
    }
    return NextResponse.json({ ...(await loadState(profileId)), analysisLayerGroupReady:primary ? "primary" : "secondary" });
  } else if (action === "analyze_structure") {
    const answers = (body.answers ?? {}) as Answers;
    await saveAnswers(profileId, answers);
    const evidence = await loadAnalysisEvidence(profileId, answers);
    if (!evidence) return NextResponse.json({ error:"答案已经保存，但证据整理尚未完成。请重新点击生成报告，系统会从证据阶段继续。", code:"EVIDENCE_REQUIRED" }, { status:409 });
    const input = JSON.stringify(answers);
    const primary = await loadWorkflowDraft<Awaited<ReturnType<typeof analyzeDiagnosisLayerGroup>>>(profileId, "diagnosis_layers_primary", input);
    const secondary = await loadWorkflowDraft<Awaited<ReturnType<typeof analyzeDiagnosisLayerGroup>>>(profileId, "diagnosis_layers_secondary", input);
    if (!primary || !secondary) return NextResponse.json({ error:"证据已经保存，但分维分析尚未完成。请重新点击生成报告，系统会从当前维度组继续。", code:"LAYERS_REQUIRED" }, { status:409 });
    let structure = await loadWorkflowDraft<DiagnosisStructure>(profileId, "diagnosis_structure", input);
    if (!structure) {
      structure = await analyzeDiagnosisStructure(answers, evidence, [...primary, ...secondary]);
      await saveWorkflowDraft(profileId, "diagnosis_structure", input, structure);
    }
    return NextResponse.json({ ...(await loadState(profileId)), analysisStructureReady:true });
  } else if (action === "analyze") {
    const answers = (body.answers ?? {}) as Answers;
    await saveAnswers(profileId, answers);
    const activeQuestions = getQuestionsForDepth(answers);
    const firstInvalid = activeQuestions
      .filter(isCoreRequiredQuestion)
      .find((question) => evaluateAnswerQuality(question, answers[question.id]).status !== "ready");
    if (firstInvalid) return NextResponse.json({ error:`请先完善 ${firstInvalid.id}：${evaluateAnswerQuality(firstInvalid, answers[firstInvalid.id]).message}` }, { status:400 });
    const evidence = await loadAnalysisEvidence(profileId, answers);
    if (!evidence) return NextResponse.json({ error:"答案已经保存，但证据整理尚未完成。请重新点击生成报告，系统会从证据阶段继续，不需要重填。", code:"EVIDENCE_REQUIRED" }, { status:409 });
    const structure = await loadWorkflowDraft<DiagnosisStructure>(profileId, "diagnosis_structure", JSON.stringify(answers));
    if (!structure) return NextResponse.json({ error:"证据已经保存，但八维结构尚未完成。请重新点击生成报告，系统会从结构阶段继续。", code:"STRUCTURE_REQUIRED" }, { status:409 });
    const diagnosis = await enrichDiagnosis(analyzeAnswers(answers), answers, evidence, structure);
    await commitDiagnosisCycle(profileId, diagnosis);
    await recordActionEvent(profileId, "diagnosis_generated", { depth:getAnalysisDepth(answers), questionCount:activeQuestions.length });
  } else if (action === "prepare_refine_diagnosis") {
    const current = await loadState(profileId);
    if (!current.diagnosis?.modelAnalysis) return NextResponse.json({ error:"需要先完成一份大模型诊断，才能提交追问。" }, { status:400 });
    const followUpAnswers = (body.followUpAnswers ?? {}) as Answers;
    const answeredFollowUp = current.diagnosis.followUps.some((item) => String(followUpAnswers[item.id] ?? current.answers[item.id] ?? "").trim());
    if (!answeredFollowUp) return NextResponse.json({ error:"请至少回答一个关键追问，系统才能更新判断。" }, { status:400 });
    const answers = { ...current.answers, ...followUpAnswers };
    await saveAnswers(profileId, answers);
    const existingEvidence = await loadAnalysisEvidence(profileId, answers);
    if (!existingEvidence) await saveAnalysisEvidence(profileId, answers, await extractDiagnosisEvidence(answers));
    return NextResponse.json({ ...(await loadState(profileId)), analysisEvidenceReady:true });
  } else if (action === "refine_diagnosis") {
    const current = await loadState(profileId);
    const followUpAnswers = (body.followUpAnswers ?? {}) as Answers;
    const answers = { ...current.answers, ...followUpAnswers };
    await saveAnswers(profileId, answers);
    const evidence = await loadAnalysisEvidence(profileId, answers);
    if (!evidence) return NextResponse.json({ error:"追问答案已经保存，但证据整理尚未完成。请重新提交，系统会从当前阶段继续。", code:"EVIDENCE_REQUIRED" }, { status:409 });
    const structure = await loadWorkflowDraft<DiagnosisStructure>(profileId, "diagnosis_structure", JSON.stringify(answers));
    if (!structure) return NextResponse.json({ error:"追问证据已经保存，但八维结构尚未完成。请重新提交，系统会从当前阶段继续。", code:"STRUCTURE_REQUIRED" }, { status:409 });
    const diagnosis = await enrichDiagnosis(analyzeAnswers(answers), answers, evidence, structure);
    await commitDiagnosisCycle(profileId, diagnosis);
    await recordActionEvent(profileId, "diagnosis_refined", { followUpCount:Object.keys(followUpAnswers).length });
  } else if (action === "prepare_life_routes") {
    const current = await loadState(profileId);
    if (!current.diagnosis) return NextResponse.json({ error: "diagnosis required" }, { status: 400 });
    if (getAnalysisDepth(current.answers) === "quick") return NextResponse.json({ error: "快速扫描只用于定位问题，请升级到深度诊断后再进入人生规划。" }, { status: 400 });
    const confirmation = body.confirmation as ReportConfirmation;
    if (!confirmation?.correctedDilemma?.trim()) return NextResponse.json({ error: "请填写报告页「核心困境确认（规划必填）」输入框；如果认同系统判断，可以点击“使用上方系统判断”。" }, { status: 400 });
    if (!confirmation?.verdict || isVagueCoreStatement(confirmation.correctedDilemma)) return NextResponse.json({ error: "报告页「核心困境确认（规划必填）」还不够具体，请补充真实场景、造成的影响和优先改变项。" }, { status: 400 });
    const confirmed = { ...current.diagnosis, coreDilemma: confirmation.correctedDilemma.trim(), confirmation };
    const input = routeInputKey(current.diagnosis.generatedAt, confirmation);
    let candidates = await loadWorkflowDraft<LifeRouteCandidate[]>(profileId, "life_route_candidates", input);
    if (!candidates) {
      candidates = await generateLifeRouteCandidates(confirmed, current.answers);
      await saveWorkflowDraft(profileId, "life_route_candidates", input, candidates);
    }
    return NextResponse.json({ ...(await loadState(profileId)), lifeRouteCandidatesReady:true });
  } else if (action === "expand_life_routes_primary" || action === "expand_life_routes_secondary") {
    const current = await loadState(profileId);
    if (!current.diagnosis?.modelAnalysis) return NextResponse.json({ error:"需要先完成大模型诊断。" }, { status:400 });
    const confirmation = body.confirmation as ReportConfirmation;
    if (!confirmation?.verdict || !confirmation.correctedDilemma?.trim() || isVagueCoreStatement(confirmation.correctedDilemma)) {
      return NextResponse.json({ error:"请先确认一条具体的核心困境。" }, { status:400 });
    }
    const input = routeInputKey(current.diagnosis.generatedAt, confirmation);
    const candidates = await loadWorkflowDraft<LifeRouteCandidate[]>(profileId, "life_route_candidates", input);
    if (!candidates?.length) return NextResponse.json({ error:"人生候选尚未完成，请重新确认，系统会从候选推演阶段继续。", code:"ROUTE_CANDIDATES_REQUIRED" }, { status:409 });
    const primary = action === "expand_life_routes_primary";
    const group = primary ? candidates.slice(0, 2) : candidates.slice(2, 4);
    const kind = primary ? "life_route_details_primary" : "life_route_details_secondary";
    let details = await loadWorkflowDraft<Awaited<ReturnType<typeof expandLifeRouteCandidates>>>(profileId, kind, input);
    if (!details) {
      const confirmed = { ...current.diagnosis, coreDilemma:confirmation.correctedDilemma.trim(), confirmation };
      details = await expandLifeRouteCandidates(confirmed, group);
      await saveWorkflowDraft(profileId, kind, input, details);
    }
    return NextResponse.json({ ...(await loadState(profileId)), lifeRouteDetailsReady:primary ? "primary" : "secondary" });
  } else if (action === "confirm_diagnosis") {
    const current = await loadState(profileId);
    if (!current.diagnosis) return NextResponse.json({ error: "diagnosis required" }, { status: 400 });
    if (getAnalysisDepth(current.answers) === "quick") return NextResponse.json({ error: "快速扫描只用于定位问题，请升级到深度诊断后再进入人生规划。" }, { status: 400 });
    const confirmation = body.confirmation as ReportConfirmation;
    if (!confirmation?.correctedDilemma?.trim()) return NextResponse.json({ error: "请填写报告页「核心困境确认（规划必填）」输入框；如果认同系统判断，可以点击“使用上方系统判断”。" }, { status: 400 });
    if (!confirmation?.verdict || isVagueCoreStatement(confirmation.correctedDilemma)) return NextResponse.json({ error: "报告页「核心困境确认（规划必填）」还不够具体，请补充真实场景、造成的影响和优先改变项。" }, { status: 400 });
    const confirmed = { ...current.diagnosis, coreDilemma: confirmation.correctedDilemma.trim(), confirmation };
    const input = routeInputKey(current.diagnosis.generatedAt, confirmation);
    const primary = await loadWorkflowDraft<Awaited<ReturnType<typeof expandLifeRouteCandidates>>>(profileId, "life_route_details_primary", input);
    const secondary = await loadWorkflowDraft<Awaited<ReturnType<typeof expandLifeRouteCandidates>>>(profileId, "life_route_details_secondary", input);
    if (!primary || !secondary) return NextResponse.json({ error:"人生候选已保留，但路线详情尚未全部完成。请重新确认，系统会从未完成的路线组继续。", code:"ROUTE_DETAILS_REQUIRED" }, { status:409 });
    const withRoutes = finalizeLifeRoutes(confirmed, `${primary.routeAdvice} ${secondary.routeAdvice}`, [...primary.lifePossibilities, ...secondary.lifePossibilities]);
    await commitDiagnosisCycle(profileId, withRoutes);
    await recordActionEvent(profileId, "diagnosis_confirmed", { verdict: confirmation.verdict });
  } else if (action === "prepare_willingness" || action === "personalize_task" || action === "save_willingness") {
    const willingness = body.willingness as Willingness;
    const current = await loadState(profileId);
    const selection = normalizePlanningSelection(current.diagnosis, willingness);
    if ("error" in selection) return NextResponse.json({ error:selection.error }, { status:selection.status });
    const normalizedWillingness = selection.normalized;
    const input = planningInputKey(current.diagnosis!.generatedAt, normalizedWillingness);
    if (action === "prepare_willingness") {
      const existing = await loadWorkflowDraft(profileId, "planning_base", input);
      if (!existing) {
        const tasks = generateTasks(current.diagnosis!, normalizedWillingness);
        await saveWorkflowDraft(profileId, "planning_base", input, { willingness:normalizedWillingness, tasks });
      }
      return NextResponse.json({ ...(await loadState(profileId)), planningStage:"prepared" });
    }
    const base = await loadWorkflowDraft<{ willingness:Willingness; tasks:LifeTask[] }>(profileId, "planning_base", input);
    if (!base?.tasks?.length) return NextResponse.json({ error:"身份规划已经保留，但任务准备阶段尚未完成。请重新确认激活，系统会从准备阶段继续。", code:"PLANNING_BASE_REQUIRED" }, { status:409 });
    if (action === "personalize_task") {
      const index = Number(body.index);
      if (!Number.isInteger(index) || index < 0 || index >= base.tasks.length) return NextResponse.json({ error:"任务阶段编号无效。" }, { status:400 });
      const kind = `planning_task_${index}`;
      let task = await loadWorkflowDraft<LifeTask>(profileId, kind, input);
      if (!task) {
        [task] = await personalizeTasks([base.tasks[index]], current.diagnosis!, normalizedWillingness);
        await saveWorkflowDraft(profileId, kind, input, task);
      }
      return NextResponse.json({ ...(await loadState(profileId)), planningTaskReady:index });
    }
    const personalizedTasks:LifeTask[] = [];
    for (let index = 0; index < base.tasks.length; index += 1) {
      const task = await loadWorkflowDraft<LifeTask>(profileId, `planning_task_${index}`, input);
      if (!task) return NextResponse.json({ error:"个性化任务尚未全部完成。请重新确认激活，系统会从未完成的任务继续。", code:"PLANNING_TASK_REQUIRED" }, { status:409 });
      personalizedTasks.push(task);
    }
    await commitPlanningCycle(profileId, normalizedWillingness, personalizedTasks);
    await recordActionEvent(profileId, "identity_trial_started", { possibilityId:normalizedWillingness.selectedPossibilityId ?? "unknown", goalScene: normalizedWillingness.goalScene ?? "unknown", weeklyHours: normalizedWillingness.weeklyHours });
  } else if (action === "start_task") {
    const taskId = typeof body.taskId === "string" ? body.taskId : "";
    const current = await loadState(profileId);
    const task = current.tasks.find((item) => item.id === taskId && item.status === "todo");
    const level = ["starter", "standard", "full"].includes(String(body.level)) ? body.level as "starter" | "standard" | "full" : "starter";
    const scheduledFor = ["now", "tonight", "tomorrow"].includes(String(body.scheduledFor)) ? body.scheduledFor as "now" | "tonight" | "tomorrow" : "now";
    const barrier = ["time", "unclear", "too_big", "fear", "energy", "disagree"].includes(String(body.barrier)) ? body.barrier as "time" | "unclear" | "too_big" | "fear" | "energy" | "disagree" : "too_big";
    if (!task) return NextResponse.json({ error: "任务不存在或已经结束。" }, { status: 400 });
    const mainPending = current.tasks.some((item) => item.kind === "main" && item.status === "todo");
    if (task.kind === "side" && mainPending) return NextResponse.json({ error: "先推进当前主线，避免用支线替代关键动作。" }, { status: 400 });
    const activated: LifeTask = { ...task, activation: { level, scheduledFor, barrier, startedAt: new Date().toISOString() } };
    await updateTask(profileId, activated);
    await recordActionEvent(profileId, "task_started", { taskKind: task.kind, dimension: task.dimension, level, scheduledFor, barrier });
  } else if (action === "record_task_progress") {
    const taskId = typeof body.taskId === "string" ? body.taskId : "";
    const evidence = typeof body.evidence === "string" ? body.evidence.trim().slice(0, 600) : "";
    const current = await loadState(profileId);
    const task = current.tasks.find((item) => item.id === taskId && item.status === "todo");
    if (!task?.activation || evidence.length < 2) return NextResponse.json({ error: "请先开始任务，并留下一个真实启动痕迹。" }, { status: 400 });
    const progressed: LifeTask = { ...task, activation: { ...task.activation, level: "standard", microEvidence: evidence, microCompletedAt: new Date().toISOString() } };
    await updateTask(profileId, progressed);
    await recordActionEvent(profileId, "task_micro_step_completed", { taskKind: task.kind, dimension: task.dimension, barrier: task.activation.barrier });
  } else if (action === "complete_task") {
    const submitted = body.task as LifeTask;
    if (!submitted?.id) return NextResponse.json({ error: "invalid task" }, { status: 400 });
    const current = await loadState(profileId);
    const stored = current.tasks.find((item) => item.id === submitted.id && item.status === "todo");
    const submittedEvidence = typeof submitted.evidence === "string" ? submitted.evidence.trim().slice(0, 4000) : "";
    if (!stored || !submittedEvidence) return NextResponse.json({ error: "任务不存在、已经结束或缺少行动证据。" }, { status: 400 });
    if (!current.diagnosis?.modelAnalysis) return NextResponse.json({ error:"缺少大模型个人档案，无法审核行动证据。" }, { status:400 });
    let task: LifeTask = { ...stored, status: "done", evidence: submittedEvidence, completedAt: new Date().toISOString() };
    const evidenceAssessment = await assessTaskEvidence(task, current.diagnosis);
    task = { ...task, evidenceAssessment };
    {
      const assessment = evidenceAssessment;
      const increment = evidenceGainForTask(task);
      const evidenceLabel = assessment?.hypothesisEffect === "削弱"
        ? "反证"
        : increment ? "行动证据" : "待补强证据";
      const dimensions = current.diagnosis.dimensions.map((dimension) => {
        if (dimension.key !== task.dimension) return dimension;
        return {
          ...dimension,
          score: Math.min(100, dimension.score + increment),
          level: levelForScore(Math.min(100, dimension.score + increment)),
          evidence: [...dimension.evidence, `${evidenceLabel}：${task.evidence ?? task.title}`].slice(-5),
        };
      });
      const personalModel = current.diagnosis.personalModel ? {
        ...current.diagnosis.personalModel,
        observedAt: new Date().toISOString(),
        modules: current.diagnosis.personalModel.modules.map((module) => {
          if (!module.sourceDimensions.includes(task.dimension)) return module;
          return {
            ...module,
            state: assessment?.hypothesisEffect === "削弱" ? "原判断出现反证，等待周期复盘" : module.state,
            evidence: [...module.evidence, `${evidenceLabel}：${task.evidence ?? task.title}`].slice(-5),
          };
        }),
        evidenceQuality: {
          ...current.diagnosis.personalModel.evidenceQuality,
          strong: current.diagnosis.personalModel.evidenceQuality.strong + Number(assessment?.quality === "强"),
          medium: current.diagnosis.personalModel.evidenceQuality.medium + Number(assessment?.quality === "中"),
          weak: current.diagnosis.personalModel.evidenceQuality.weak + Number(assessment?.quality === "弱"),
        },
      } : undefined;
      await commitTaskCompletion(profileId, task, current.diagnosis, { ...current.diagnosis, dimensions, personalModel, generatedAt: new Date().toISOString() });
    }
    await recordActionEvent(profileId, "task_completed", { taskKind: task.kind, dimension: task.dimension, evidenceQuality: evidenceAssessment.quality, valueEvidence:evidenceAssessment.valueEvidence });
  } else if (action === "report_blocker") {
    const submitted = body.task as LifeTask;
    const blocker = typeof body.blocker === "string" ? body.blocker.trim() : "任务仍然过大或环境阻力未处理";
    const current = await loadState(profileId);
    const task = current.tasks.find((item) => item.id === submitted?.id && item.status === "todo");
    if (!task) return NextResponse.json({ error: "任务不存在或已经结束。" }, { status: 400 });
    if (!current.diagnosis?.modelAnalysis || !current.willingness) return NextResponse.json({ error:"缺少大模型个人档案或身份试运行信息，无法生成修复任务。" }, { status:400 });
    const blockedTask: LifeTask = { ...task, status: "skipped", evidence: `阻力记录：${blocker.slice(0, 1200)}` };
    const repair = generateRepairTask(task, blocker);
    const personalizedRepair = (await personalizeTasks([repair], current.diagnosis, current.willingness))[0];
    await commitBlockedTask(profileId, blockedTask, personalizedRepair);
    await recordActionEvent(profileId, "task_blocked", { taskKind: task.kind, dimension: task.dimension });
  } else if (action === "regenerate_tasks") {
    const current = await loadState(profileId);
    if (!current.diagnosis?.modelAnalysis || !current.willingness) return NextResponse.json({ error:"缺少大模型个人档案或身份试运行信息。" }, { status:400 });
    const tasks = generateTasks(current.diagnosis, current.willingness);
    await replaceTasks(profileId, await personalizeTasks(tasks, current.diagnosis, current.willingness));
  } else if (action === "prepare_weekly_review") {
    const review = body.review as WeeklyReview;
    if (!reviewIsValid(review)) return NextResponse.json({ error:"请填写本周期现实结果和下一步策略。" }, { status:400 });
    const current = await loadState(profileId);
    if (!current.diagnosis?.modelAnalysis || !current.willingness) return NextResponse.json({ error:"缺少大模型个人档案或身份试运行信息，无法完成周期复盘。" }, { status:400 });
    const alreadySaved = current.reviews.some((item) => item.id === review.id);
    if (alreadySaved) return NextResponse.json({ ...(await loadState(profileId)), reviewWorkflowComplete:true });
    const input = reviewInputKey(review, current.diagnosis.generatedAt, current.tasks);
    let payload = await loadWorkflowDraft<{ review:WeeklyReview }>(profileId, "review_summary", input);
    if (!payload) {
      const reviewAnalysis = await summarizeWeeklyReview(review, current.diagnosis, current.tasks);
      payload = { review:{ ...review, modelSummary:reviewAnalysis.summary, principleEffects:reviewAnalysis.principleEffects } };
      await saveWorkflowDraft(profileId, "review_summary", input, payload);
    }
    return NextResponse.json({ ...(await loadState(profileId)), reviewSummaryReady:true });
  } else if (action === "recalibrate_weekly_review") {
    const review = body.review as WeeklyReview;
    if (!reviewIsValid(review)) return NextResponse.json({ error:"请填写本周期现实结果和下一步策略。" }, { status:400 });
    const current = await loadState(profileId);
    if (!current.diagnosis?.modelAnalysis || !current.willingness) return NextResponse.json({ error:"缺少大模型个人档案或身份试运行信息，无法校准个人模型。" }, { status:400 });
    const input = reviewInputKey(review, current.diagnosis.generatedAt, current.tasks);
    const summaryPayload = await loadWorkflowDraft<{ review:WeeklyReview }>(profileId, "review_summary", input);
    if (!summaryPayload) return NextResponse.json({ error:"复盘内容已保留，请重新提交，系统会从证据总结阶段继续。", code:"REVIEW_SUMMARY_REQUIRED" }, { status:409 });
    let payload = await loadWorkflowDraft<{ review:WeeklyReview; diagnosis:NonNullable<typeof current.diagnosis> }>(profileId, "review_recalibrated", input);
    if (!payload) {
      payload = {
        review:summaryPayload.review,
        diagnosis:await recalibrateAfterReview(current.diagnosis, summaryPayload.review, current.tasks),
      };
      await saveWorkflowDraft(profileId, "review_recalibrated", input, payload);
    }
    return NextResponse.json({ ...(await loadState(profileId)), reviewRecalibrationReady:true });
  } else if (action === "save_weekly_review") {
    const review = body.review as WeeklyReview;
    if (!reviewIsValid(review)) return NextResponse.json({ error:"请填写本周期现实结果和下一步策略。" }, { status:400 });
    const current = await loadState(profileId);
    if (!current.diagnosis?.modelAnalysis || !current.willingness) return NextResponse.json({ error:"缺少大模型个人档案或身份试运行信息，无法完成周期复盘。" }, { status:400 });
    const input = reviewInputKey(review, current.diagnosis.generatedAt, current.tasks);
    const payload = await loadWorkflowDraft<{ review:WeeklyReview; diagnosis:NonNullable<typeof current.diagnosis> }>(profileId, "review_recalibrated", input);
    if (!payload) return NextResponse.json({ error:"复盘内容已保留，请重新提交，系统会从个人模型校准阶段继续。", code:"REVIEW_RECALIBRATION_REQUIRED" }, { status:409 });
    const nextWeek = Math.min(12, current.reviews.length + 2);
    const tasks = generateTasks(payload.diagnosis, current.willingness, nextWeek);
    const personalizedTasks = await personalizeTasks(tasks, payload.diagnosis, current.willingness);
    await commitWeeklyReviewCycle(profileId, payload.review, payload.diagnosis, personalizedTasks);
    await recordActionEvent(profileId, "weekly_review_saved");
  } else if (action === "reset") {
    await resetProfile(profileId);
  } else if (action === "delete_account") {
    await deleteProfile(profileId);
    const response = NextResponse.json({ deleted:true });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  } else {
    return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }

  return NextResponse.json(await loadState(profileId));
  } catch (error) {
    if (error instanceof MissingProfileError) return expiredSession();
    if (error instanceof StaleTaskError) return NextResponse.json({ error:"任务或档案已经更新，请刷新后核对，本次没有重复记分。" }, { status:409 });
    if (error instanceof ModelRequiredError) {
      return NextResponse.json({ error:error.message, code:error.code, modelRequired:true }, { status:error.status });
    }
    console.error("state action failed", { action, error });
    return NextResponse.json({ error:"系统没有完成这次操作，已保存的档案不会被覆盖。请刷新后重试。" }, { status:500 });
  }
}
