import { getQuestionsForDepth, questionMap, questions } from "./questions";
import { auditPrincipleSelection, principleMap, principlesForDimension } from "./principles";
import { possibilityById } from "./possibilities";
import type { ActionBlueprint, Answers, Diagnosis, DiagnosisConflict, DimensionKey, DimensionResult, FollowUpQuestion, LifeTask, PersonalModelModule, PersonalModelV4, PreferenceAxis, TaskKind, TaskScoreBreakdown, Willingness } from "./types";

export const dimensionLabels: Record<DimensionKey, string> = {
  reality: "现实底盘",
  clarity: "方向清晰度",
  willingness: "改变意愿",
  assets: "能力与资产",
  action: "行动系统",
  decision: "认知与决策",
  energy: "精力与关系",
  possibility: "人生可能性",
};

const dimensionCopy: Record<DimensionKey, { low: string; high: string }> = {
  reality: { low: "当前资源和安全边界需要先稳定，否则计划容易过载。", high: "现实资源与约束较清楚，可以进行低风险路线实验。" },
  clarity: { low: "困境仍较模糊，需要先把烦恼改写成可验证问题。", high: "问题、结果和期限比较清楚，适合进入规划。" },
  willingness: { low: "想改变与愿付代价之间仍有冲突，需要先做意愿校准。", high: "改变意愿较强，也能接受阶段性代价。" },
  assets: { low: "现有能力缺少作品和外部证据，需要用小交付建立职业资本。", high: "已有可迁移能力与部分证据，适合围绕优势扩大验证。" },
  action: { low: "主要阻力在启动、聚焦或反馈闭环，而不只是缺知识。", high: "已有较稳定的行动与复盘方式，可以承担更真实的任务。" },
  decision: { low: "选择容易受完美答案、情绪或单一视角影响，需要低成本实验。", high: "能使用证据、反方信息和实验做决定。" },
  energy: { low: "精力或关系环境正在消耗执行，需要先建立恢复与边界。", high: "精力和支持环境基本可用，能保护稳定行动。" },
  possibility: { low: "目前路径更多来自想象，真实需求和外部反馈不足。", high: "已经有真实反馈或结果证据，可进一步比较候选路径。" },
};

function scoreForAnswer(questionId: string, answer?: string) {
  if (!answer) return null;
  const question = questionMap[questionId];
  if (question?.analysisMode === "profile") return null;
  const option = question?.options?.find((item) => item.value === answer);
  return option?.score ?? null;
}

function evidenceText(questionId: string, answer?: string) {
  if (!answer) return null;
  const q = questionMap[questionId];
  if (!q) return null;
  const label = q.options?.find((item) => item.value === answer)?.label ?? answer;
  return `${q.prompt}：${label}`;
}

export function levelForScore(score: number): DimensionResult["level"] {
  if (score >= 76) return "稳固";
  if (score >= 61) return "可用";
  if (score >= 46) return "待验证";
  return "优先修复";
}

function confidenceFromEvidence(evidence: string[], unknowns: string[]): "高" | "中" | "低" {
  if (evidence.length >= 3 && unknowns.length === 0) return "高";
  if (evidence.length >= 2) return "中";
  return "低";
}

function preferenceAxis(
  key: PreferenceAxis["key"],
  label: string,
  left: string,
  right: string,
  answer: string | undefined,
  positions: Record<string, PreferenceAxis["position"]>,
  sourceId: string,
): PreferenceAxis {
  return {
    key, label, left, right,
    position: answer ? positions[answer] ?? "unknown" : "unknown",
    evidence: evidenceText(sourceId, answer) ?? "尚未提供足够信息",
  };
}

function missingPrompts(answers: Answers, ids: string[]) {
  return ids.filter((id) => !answers[id]?.trim()).map((id) => questionMap[id]?.prompt).filter(Boolean) as string[];
}

function buildPersonalModel(answers: Answers, dimensions: DimensionResult[], coreDilemma: string, conflicts: DiagnosisConflict[]): PersonalModelV4 {
  const dimension = (key: DimensionKey) => dimensions.find((item) => item.key === key)!;
  const evidenceFor = (keys: DimensionKey[]) => keys.flatMap((key) => dimension(key)?.evidence ?? []).slice(0, 4);
  const makeModule = (
    key: PersonalModelModule["key"], label: string, outputMode: PersonalModelModule["outputMode"],
    state: string, summary: string, sourceDimensions: DimensionKey[], unknownIds: string[], score?: number,
  ): PersonalModelModule => {
    const evidence = evidenceFor(sourceDimensions);
    const unknowns = missingPrompts(answers, unknownIds).slice(0, 3);
    return { key, label, outputMode, state, summary, confidence: confidenceFromEvidence(evidence, unknowns), evidence, unknowns, sourceDimensions, score };
  };

  const reality = dimension("reality");
  const clarity = dimension("clarity");
  const willingness = dimension("willingness");
  const assets = dimension("assets");
  const action = dimension("action");
  const decision = dimension("decision");
  const energy = dimension("energy");
  const opportunity = dimension("possibility");
  const preferenceAnswers = [answers.V01, answers.V02, answers.V03, answers.V04, answers.V05, answers.V06].filter(Boolean).length;
  const preferences: PreferenceAxis[] = [
    preferenceAxis("stability", "稳定与探索", "稳定积累", "主动探索", answers.V02, { stable:"left", explore:"right", barbell:"balanced", unknown:"unknown" }, "V02"),
    preferenceAxis("autonomy", "收入与自主", "收入/身份", "自主/创造", answers.V01 || answers.V04, answers.V01 ? { income:"left", freedom:"right", stage:"balanced", both:"unknown" } : { status:"left", autonomy:"right", asset:"balanced", others:"left" }, answers.V01 ? "V01" : "V04"),
    preferenceAxis("visibility", "隐私与公开", "低公开", "经历表达", answers.V03, { private:"left", professional:"balanced", story:"right", all:"right" }, "V03"),
    preferenceAxis("horizon", "现金与长期资产", "短期现金流", "长期能力", answers.V05, { cash:"left", skill:"right", balance:"balanced", random:"unknown" }, "V05"),
  ];
  const adaptabilityScore = Math.round((action.score + decision.score + assets.score) / 3);
  const modules: PersonalModelModule[] = [
    makeModule("reality", "现实约束", "约束地图", reality.score < 46 ? "调整空间受限" : reality.score >= 61 ? "调整空间可用" : "边界仍需校准", reality.summary, ["reality"], ["F02","F03","F04","F05","F07"]),
    makeModule("needs", "需求与痛点", "问题定义", clarity.score >= 61 ? "问题已有可验证轮廓" : "表面困境仍需重构", clarity.summary, ["clarity"], ["G01","G03","G06"], clarity.score),
    makeModule("identity", "价值与身份", "偏好画像", preferenceAnswers >= 4 ? "偏好轮廓已形成" : "偏好证据不足", "这里描述你更愿意怎样生活和承担代价，不评价哪种选择更高级。", ["willingness","decision"], ["V01","V02","V03","V04","V05","V06"]),
    makeModule("readiness", "改变准备度", "准备度", willingness.score >= 61 ? "愿望与行为承诺较匹配" : "愿望、代价与承诺尚未对齐", willingness.summary, ["willingness"], ["G02","G04","G05","V07","H02"], willingness.score),
    makeModule("assets", "能力与资产", "证据矩阵", assets.score >= 61 ? "已有可调用能力证据" : "能力仍需要作品或结果证明", assets.summary, ["assets"], ["F08","F09","F10","H04"], assets.score),
    makeModule("action", "行动系统", "准备度", action.score >= 61 ? "行动闭环基本可用" : "需要定位启动、持续或反馈断点", action.summary, ["action"], ["S01","S02","S09","S11","H01","H02","H05"], action.score),
    makeModule("decision", "决策系统", "准备度", decision.score >= 61 ? "能用证据处理不确定性" : "决策仍容易被单一路径或完美答案牵制", decision.summary, ["decision"], ["S03","S04","S07","S12","H03"], decision.score),
    makeModule("energy", "能量与环境", "约束地图", energy.score < 46 ? "当前负荷可能限制执行" : "能量与支持环境基本可用", energy.summary, ["energy"], ["F06","S05","S06"]),
    makeModule("opportunity", "路径与机会", "机会集合", opportunity.score >= 61 ? "已有部分现实机会证据" : "目前路径更多来自想象", opportunity.summary, ["possibility"], ["G07","H06"], opportunity.score),
    makeModule("adaptability", "学习与适应", "证据矩阵", adaptabilityScore >= 61 ? "具备从反馈中修正策略的基础" : "学习投入尚未稳定转成反馈和迁移", "观察你是否能把失败、反馈和新能力转成下一次更好的行动。", ["assets","action","decision"], ["S03","S08","S09","H03","H06"], adaptabilityScore),
  ];
  const knownFacts = ["F01","F02","F03","F04","F05","G01","G02","H04","H06"]
    .map((id) => evidenceText(id, answers[id])).filter(Boolean).slice(0, 8) as string[];
  const strong = Number(["evidence","result"].includes(answers.H06)) + Number(["some","portfolio"].includes(answers.F09)) + Number(["demand","paid"].includes(answers.G07));
  const medium = ["H01","H02","H03","H04"].filter((id) => answers[id]?.trim()).length;
  const weak = ["G01","G02","G03","G04"].filter((id) => answers[id]?.trim()).length;
  return {
    version: "person-model-v4",
    observedAt: new Date().toISOString(),
    thesis: "这不是对人的最终定性，而是当前证据下可被行动修正的个人模型。",
    modules,
    preferences,
    knownFacts,
    hypotheses: [coreDilemma, ...conflicts.map((item) => item.title)].slice(0, 4),
    unknowns: modules.flatMap((item) => item.unknowns.map((unknown) => `${item.label}：${unknown}`)).slice(0, 8),
    evidenceQuality: { strong, medium, weak },
  };
}

function dynamicEvidenceQuestions(answers: Answers, dimensions: DimensionResult[]): FollowUpQuestion[] {
  const score = (key: DimensionKey) => dimensions.find((item) => item.key === key)?.score ?? 50;
  const followUps: FollowUpQuestion[] = [];
  if (["two_three","four_plus"].includes(answers.F08) && answers.F09 === "none") followUps.push({ id:"D01", dimension:"assets", prompt:"请选择一项你最有把握的能力：过去一年哪一次真实结果最接近作品或案例？如果没有，具体缺少哪一步？", reason:"这能区分‘拥有能力’与‘拥有可被陌生人判断的能力证据’。" });
  if (answers.G07 === "none") followUps.push({ id:"D02", dimension:"possibility", prompt:"你想做的方向中，哪三类人最可能真的遇到这个问题？请写出你能在7天内联系到的具体入口。", reason:"没有真实对象时，系统无法判断路径机会，只能判断探索准备度。" });
  if (["1","2"].includes(answers.F06)) followUps.push({ id:"D03", dimension:"energy", prompt:"回忆最近一次精力很低却必须完成重要事情的那一天：消耗来自睡眠、工作负荷、情绪、关系还是环境？什么动作曾让状态稍有恢复？", reason:"低精力可能来自不同机制，任务强度和恢复方案不能共用一个模板。" });
  if (score("willingness") >= 65 && score("action") < 55) followUps.push({ id:"D04", dimension:"action", prompt:"最近一次你很想改变却没有连续行动的事情，准确中断在启动、第二次重复、遇到反馈还是被其他事情打断？", reason:"只有定位行动链断点，系统才能决定缩小任务、增加提示还是改变反馈方式。" });
  if (["feeling","rough"].includes(answers.G06)) followUps.push({ id:"D05", dimension:"clarity", prompt:"如果30天后问题确实改善，别人或数据能观察到哪三个变化？", reason:"把主观期待改写成外部变化，后续路线和任务才有验收标准。" });
  if (!answers.H04?.trim()) followUps.push({ id:"D06", dimension:"assets", prompt:"请补充一件你真正做成过的事：当时最难的部分、你的关键动作和最终外部结果分别是什么？", reason:"系统不能只从失败理解你，还需要找到已经发生过的有效机制。" });
  return followUps.slice(0, 4);
}

export function calculateCompleteness(answers: Answers) {
  const activeQuestions = getQuestionsForDepth(answers);
  const answered = activeQuestions.filter((q) => String(answers[q.id] ?? "").trim()).length;
  return Math.round((answered / activeQuestions.length) * 100);
}

function detectConflicts(answers: Answers, dimensions: DimensionResult[]): DiagnosisConflict[] {
  const score = (key: DimensionKey) => dimensions.find((item) => item.key === key)?.score ?? 50;
  const conflicts: DiagnosisConflict[] = [];
  if (score("willingness") >= 65 && score("action") < 55) conflicts.push({
    id: "C01", title: "改变意愿很强，但行动系统暂时承载不住", dimension: "action",
    evidence: `改变意愿 ${score("willingness")}，行动系统 ${score("action")}。想改变是真的，但当前执行方式可能让目标反复落空。`,
    question: "最近一次你非常想改变、却没有连续行动的事情是什么？具体卡在第几步？",
  });
  if (answers.F03 === "lt2" && score("willingness") >= 60) conflicts.push({
    id: "C02", title: "目标投入与现实时间不匹配", dimension: "reality",
    evidence: "你表达了较强改变意愿，但每周可稳定投入不足2小时。计划必须先接受这个真实上限。",
    question: "未来30天，你愿意固定牺牲哪一件事，换出每周至少2小时？如果不愿意，也请直接写明。",
  });
  if (answers.G07 === "none" && Boolean(answers.G02?.trim())) conflicts.push({
    id: "C03", title: "目标清楚，但外部需求证据不足", dimension: "possibility",
    evidence: "你已经描述了一年目标，但候选路径还没有真实访谈、付费或使用证据。",
    question: "哪三类真实的人最可能需要这条路径？你与其中任何一人聊过最近一次真实困境吗？",
  });
  if (["two_three", "four_plus"].includes(answers.F08) && answers.F09 === "none") conflicts.push({
    id: "C04", title: "能力储备与可见作品之间存在断层", dimension: "assets",
    evidence: "你拥有多项可迁移能力，但暂时没有能让陌生人评价的作品或结果。",
    question: "如果只能用48小时证明一项能力，你能交付什么看得见、可被评价的最小作品？",
  });
  if (answers.H05 === "gt60d" && answers.H06 === "none") conflicts.push({
    id: "C05", title: "长期坚持尚未转化为外部结果", dimension: "action",
    evidence: "你曾经长时间投入，但缺少来自用户、作品、收入或角色变化的外部证据。",
    question: "那段长期投入最终留下了什么？如果没有结果，你认为真正的停止条件缺在哪里？",
  });
  return conflicts.slice(0, 3);
}

export function analyzeAnswers(answers: Answers): Diagnosis {
  const directKeys: DimensionKey[] = ["reality", "clarity", "willingness", "assets", "action", "decision", "energy"];
  const dimensions = directKeys.map((key) => {
    const related = questions.filter((q) => q.dimension === key);
    const numeric = related
      .map((q) => ({ q, score: scoreForAnswer(q.id, answers[q.id]) }))
      .filter((item): item is { q: typeof related[number]; score: number } => item.score !== null);
    const average = numeric.length ? numeric.reduce((sum, item) => sum + item.score, 0) / numeric.length : 2.5;
    const score = Math.round(average * 20);
    const evidence = related
      .filter((q) => answers[q.id])
      .slice(0, 3)
      .map((q) => evidenceText(q.id, answers[q.id]))
      .filter(Boolean) as string[];
    return {
      key,
      label: dimensionLabels[key],
      score,
      level: levelForScore(score),
      summary: score >= 61 ? dimensionCopy[key].high : dimensionCopy[key].low,
      evidence,
    } satisfies DimensionResult;
  });

  const possibilityDirect = questions
    .filter((q) => q.dimension === "possibility")
    .map((q) => scoreForAnswer(q.id, answers[q.id]))
    .filter((score): score is number => score !== null);
  const asset = dimensions.find((d) => d.key === "assets")?.score ?? 50;
  const action = dimensions.find((d) => d.key === "action")?.score ?? 50;
  const willingness = dimensions.find((d) => d.key === "willingness")?.score ?? 50;
  const directPossibility = possibilityDirect.length
    ? (possibilityDirect.reduce((sum, score) => sum + score, 0) / possibilityDirect.length) * 20
    : 50;
  const possibilityScore = Math.round(directPossibility * 0.45 + asset * 0.25 + action * 0.15 + willingness * 0.15);
  dimensions.push({
    key: "possibility",
    label: dimensionLabels.possibility,
    score: possibilityScore,
    level: levelForScore(possibilityScore),
    summary: possibilityScore >= 61 ? dimensionCopy.possibility.high : dimensionCopy.possibility.low,
    evidence: [evidenceText("G07", answers.G07), evidenceText("H06", answers.H06)].filter(Boolean) as string[],
  });

  const sorted = [...dimensions].sort((a, b) => a.score - b.score);
  const weakest = sorted[0];
  const second = sorted[1];
  const strongest = [...dimensions].sort((a, b) => b.score - a.score).slice(0, 2);
  const openProblem = answers.G01?.trim();
  const desired = answers.G02?.trim();
  const coreDilemma = openProblem
    ? `你表面想解决“${openProblem.slice(0, 42)}${openProblem.length > 42 ? "…" : ""}”，当前更可能的关键瓶颈是${weakest.label}。`
    : `当前关键瓶颈更可能是${weakest.label}，其次是${second.label}。`;

  const dilemmaTypes: Record<DimensionKey, string> = {
    reality: "资源错配型", clarity: "方向模糊型", willingness: "目标冲突型", assets: "能力证据不足型",
    action: "行动摩擦型", decision: "决策失真型", energy: "能量消耗型", possibility: "现实反馈不足型",
  };

  const recommendations = sorted.slice(0, 3).map((dimension) => {
    const cards = principlesForDimension(dimension.key, 2);
    return {
      title: `先修复${dimension.label}`,
      reason: dimension.summary,
      principleIds: cards.map((card) => card.id),
    };
  });

  const openIds = ["G01", "G02", "G03", "G04", "H01", "H02", "H03", "H04"];
  const missingOpen = openIds.filter((id) => !answers[id]?.trim());
  const uncertainties = [
    ...(missingOpen.length ? [`仍有${missingOpen.length}道关键经历题未填写，相关结论只作为假设。`] : []),
    ...(answers.G07 === "none" ? ["候选路径缺少真实需求证据，需要先访谈而不是直接投入开发。"] : []),
    ...(answers.H06 === "none" ? ["当前自我判断缺少外部结果证据，首周任务应优先产生证据。"] : []),
  ];
  const conflicts = detectConflicts(answers, dimensions);
  const answeredFollowUps = conflicts.filter((item) => Boolean(answers[item.id]?.trim())).length;
  const effectiveUncertainty = Math.max(0, uncertainties.length + conflicts.length - answeredFollowUps);

  const followUps = [
    ...conflicts.map((item) => ({ id: item.id, prompt: item.question, reason: item.evidence, dimension: item.dimension, answered: Boolean(answers[item.id]?.trim()) })),
    ...dynamicEvidenceQuestions(answers, dimensions).map((item) => ({ ...item, answered: Boolean(answers[item.id]?.trim()) })),
  ].filter((item, index, items) => items.findIndex((candidate) => candidate.id === item.id) === index).slice(0, 5);
  const core = {
    generatedAt: new Date().toISOString(),
    completeness: calculateCompleteness(answers),
    coreDilemma,
    dilemmaType: dilemmaTypes[weakest.key],
    summary: desired
      ? `你想在未来一年实现“${desired.slice(0, 48)}${desired.length > 48 ? "…" : ""}”。系统不会立刻替你选路，而会先用30天主线验证${weakest.label}能否改善。`
      : `系统会先用30天主线验证${weakest.label}能否改善，再决定是否扩大人生路径。`,
    dimensions,
    strengths: strongest.map((d) => `${d.label}是当前相对优势：${d.summary}`),
    constraints: [
      ...(dimensions.find((d) => d.key === "reality")!.score < 50 ? ["现实安全垫偏弱，不建议裸辞、借贷或一次性高投入。"] : []),
      ...(dimensions.find((d) => d.key === "energy")!.score < 50 ? ["精力与关系约束需要进入计划，不能按理想状态排任务。"] : []),
      ...(answers.F03 === "lt2" ? ["每周可用时间不足2小时，主线必须压缩到最小验证。"] : []),
    ],
    uncertainties,
    confidence: calculateCompleteness(answers) >= 90 && effectiveUncertainty <= 2 ? "高" : calculateCompleteness(answers) >= 70 ? "中" : "低",
    conflicts,
    followUps,
    recommendations,
  } satisfies Diagnosis;
  return { ...core, personalModel: buildPersonalModel(answers, dimensions, coreDilemma, conflicts) };
}

type TaskTemplate = {
  title: string;
  description: string;
  evidence: string;
  duration: number;
};

const taskTemplates: Record<DimensionKey, TaskTemplate> = {
  reality: { title:"画出你的现实安全边界", description:"列出未来30天不可违反的时间、现金、健康和关系约束，并圈出仍可调动的资源。", evidence:"一张包含4类约束和3项可用资源的清单", duration:25 },
  clarity: { title:"把困境改写成可验证问题", description:"用“我能否在30天内，通过___让___产生___结果”重写当前困境。", evidence:"一个包含对象、期限和外部结果的问题陈述", duration:20 },
  willingness: { title:"完成一次改变代价确认", description:"写下想得到的结果、愿付出的三项代价和绝不触碰的两条边界。", evidence:"3项可接受代价与2条明确边界", duration:20 },
  assets: { title:"交付一个可被评价的能力样本", description:"选择一项现有能力，做出最小作品并发送给一名真实对象。", evidence:"作品链接或截图，以及至少一条外部反馈", duration:45 },
  action: { title:"完成今天唯一的现实动作", description:"停止继续准备，选择一个能接触用户、作品或结果的15分钟动作。", evidence:"发送、发布、预约或交付的截图/文字记录", duration:15 },
  decision: { title:"用低成本实验代替完美决定", description:"为两个候选方向各设计一个损失可控的验证动作，先执行成本更低的一项。", evidence:"两个实验方案和一个已执行结果", duration:30 },
  energy: { title:"建立一个可执行的精力保护块", description:"找到明天精力较好的25分钟，提前移除一个干扰，并与相关的人说明边界。", evidence:"日程截图、移除的干扰和边界表达记录", duration:15 },
  possibility: { title:"联系3个真实的人验证路径", description:"不要介绍完整产品，只询问他们最近一次遇到该问题的真实经历和现有解决方式。", evidence:"3条去标识化访谈记录与共同问题", duration:45 },
};

const educationTaskTemplates: Partial<Record<DimensionKey, TaskTemplate>> = {
  action: {
    title:"完成一次限时基线小测",
    description:"从目标考试中选一个当前最需要提升的模块，用真题完成一次25分钟限时测试；记录正确率、实际用时和3个主要错因，不先换资料。",
    evidence:"一张包含题型、题量、正确率、用时和3个错因的基线记录",
    duration:35,
  },
  clarity: {
    title:"把备考目标改写成30天可测指标",
    description:"只选一个考试模块，写清当前基线、30天目标、每周训练次数和统一复测口径。",
    evidence:"一条包含当前值、目标值、期限和复测方式的书面指标",
    duration:20,
  },
  assets: {
    title:"盘点可迁移到考试的已有优势",
    description:"从阅读、写作、数学、记忆、表达或持续训练中选一项，用一道真题或一次限时表达验证它能否迁移到目标考试。",
    evidence:"一份能力—考试模块对应表和一次实际测试结果",
    duration:35,
  },
  decision: {
    title:"用同口径小测比较两种训练方法",
    description:"为同一薄弱题型选择两种训练方式，各完成一个最小样本，并用正确率、用时和错因数量决定下周保留哪一种。",
    evidence:"两组同口径测试结果和一条基于数据的训练选择",
    duration:40,
  },
  possibility: {
    title:"核验目标考试的真实要求",
    description:"查看一份最新官方招考要求或询问一名真实备考者，把岗位条件、考试模块和当前差距写成清单。",
    evidence:"一份注明来源的要求—差距清单",
    duration:30,
  },
};

function scoreForTask(kind: TaskKind): TaskScoreBreakdown {
  if (kind === "main") return { diagnosisRelevance:22, milestoneImpact:22, evidenceStrength:13, willingnessFit:8, feasibility:8, reversibility:8, principleSupport:5 };
  if (kind === "side") return { diagnosisRelevance:17, milestoneImpact:16, evidenceStrength:10, willingnessFit:7, feasibility:7, reversibility:7, principleSupport:4 };
  if (kind === "repair") return { diagnosisRelevance:20, milestoneImpact:18, evidenceStrength:11, willingnessFit:8, feasibility:9, reversibility:8, principleSupport:4 };
  return { diagnosisRelevance:12, milestoneImpact:10, evidenceStrength:8, willingnessFit:6, feasibility:8, reversibility:7, principleSupport:3 };
}

function makeTask(kind: TaskKind, dimension: DimensionKey, template: TaskTemplate, offset: number): LifeTask {
  const candidates = principlesForDimension(dimension, 6);
  const audited = auditPrincipleSelection(candidates.map((card) => card.id), dimension, { limit: 3 });
  const card = audited.accepted[offset % Math.max(1, audited.accepted.length)];
  const scoreBreakdown = scoreForTask(kind);
  if (card) {
    const evidenceWeight: Record<typeof card.evidenceLevel, number> = { 较强: 3, 中等: 2, 有限: 1, 叙事: 0 };
    const tierWeight: Record<typeof card.tier, number> = { 核心: 4, 辅助: 2, 启发: 0 };
    scoreBreakdown.principleSupport = evidenceWeight[card.evidenceLevel] + tierWeight[card.tier];
  }
  const score = Object.values(scoreBreakdown).reduce((sum, value) => sum + value, 0);
  return {
    id: crypto.randomUUID(),
    title: template.title,
    description: template.description,
    kind,
    dimension,
    principleId: card?.id ?? "P001",
    score,
    scoreBreakdown,
    week: 1,
    whyNow: kind === "main" ? `它直接修复当前最低维度“${dimensionLabels[dimension]}”，并在最短时间接触外部现实。` : kind === "side" ? "它只补主线验证所需的关键缺口，不能替代主线。" : "它保护执行能力，避免计划按理想精力运行。",
    impactForecast: `形成合格证据后，${dimensionLabels[dimension]}将获得新的现实依据。`,
    duration: template.duration,
    evidenceStandard: template.evidence,
    starterStep: `只做启动：打开完成“${template.title}”需要的页面或工具，写下第一个可见动作。`,
    starterEvidence: "一张已打开页面、已建立草稿或已写下第一步的截图/文字记录",
    standardStep: `用10分钟完成“${template.title}”的最小现实版本，至少留下一个可观察结果。`,
    copingFallback: "如果到点仍做不动，就只打开所需工具、写下卡点，并把下一次开始时间定到具体时刻。",
    status: "todo",
    createdAt: new Date().toISOString(),
  };
}

export function evidenceGainForTask(task: LifeTask) {
  const assessment = task.evidenceAssessment;
  if (assessment?.hypothesisEffect !== "支持") return 0;
  if (assessment.quality === "中") return task.kind === "maintenance" ? 0 : 1;
  if (assessment.quality !== "强") return 0;
  return task.kind === "main" ? 3 : task.kind === "side" ? 2 : 1;
}

export function generateTasks(diagnosis: Diagnosis, willingness?: Willingness | null, week = 1): LifeTask[] {
  const ordered = [...diagnosis.dimensions].sort((a, b) => a.score - b.score);
  const mainDimension = ordered[0].key;
  const sideDimension = ordered.find((d) => d.key !== mainDimension && d.key !== "energy")?.key ?? ordered[1].key;
  const education = willingness?.goalScene === "education";
  const templateFor = (dimension: DimensionKey) => (education && educationTaskTemplates[dimension]) || taskTemplates[dimension];
  const maintenanceTemplate: TaskTemplate = education ? {
    title: "保护下一次高质量训练窗口",
    description: "记录今天的精力和备考阻力，确定明天最适合完成限时训练的30分钟，并提前移除一个干扰。",
    evidence: "一条精力记录、一个具体训练时间块和一个已移除的干扰",
    duration: 10,
  } : {
    title: "10分钟系统维护",
    description: "记录今天的精力、主线阻力和明天的最佳行动时间，不新增学习任务。",
    evidence: "一条精力记录和一个明确时间块",
    duration: 10,
  };
  const main = makeTask("main", mainDimension, templateFor(mainDimension), 0);
  if (willingness?.thirtyDayOutcome) {
    main.description += ` 本周期结果目标：${willingness.thirtyDayOutcome}`;
  }
  const possibility = diagnosis.lifePossibilities?.find((item) => item.id === willingness?.selectedPossibilityId)
    ?? possibilityById(willingness?.selectedPossibilityId);
  return [
    main,
    makeTask("side", sideDimension, templateFor(sideDimension), 1),
    makeTask("maintenance", "energy", maintenanceTemplate, 2),
  ].map((task,index) => ({
    ...task,
    week,
    identityAction:index===0 ? possibility?.first24HourAction ?? `作为“${willingness?.trialIdentity || "当前候选身份"}”完成一次真实核心行为。` : task.description,
    valueTarget:index===0 ? possibility?.valueHypothesis ?? willingness?.valueHypothesis ?? "让一个真实对象、自身生活或重要关系获得可观察改善。" : "为身份试运行补充能力、关系或生活底盘。",
    valueCreated:index===0 ? possibility?.futureState.valueCreated ?? "产生一条可被使用或反馈的现实结果。" : "让主线行动更可持续。",
    futureUnlock:index===0 ? possibility?.futureState.assets[0] ?? "第一项身份证据" : index===1 ? "一项能力或关系资产" : "可持续行动底盘",
    requiredMaterials:education ? "一个与你当前目标同口径、可合法使用的真实题源，以及计时和错因记录工具" : "完成这项行动需要的现有资料、记录工具或真实沟通对象",
    sourceInstruction:education ? "优先使用学校、考试主办方、官方公开样题或你已合法持有的资料；系统本身不提供题库。没有题源时，本轮先确认题源，不虚构题目。" : "只使用你已有的材料、官方公开资料或可以真实联系的对象；系统不会假装已经提供材料。",
  }));
}

export function generateRepairTask(task: LifeTask, blocker: string): LifeTask {
  const card = principlesForDimension(task.dimension, 1)[0] ?? principlesForDimension("action", 1)[0];
  return {
    id: crypto.randomUUID(),
    title: `修复“${task.title}”的启动阻力`,
    description: `你遇到的阻力是：${blocker}。先不追求原任务完成，只把它缩小到10分钟内可开始的版本，并移除一个环境阻力。`,
    kind: "repair",
    dimension: task.dimension,
    principleId: card?.id ?? "P005",
    score: 78,
    scoreBreakdown: scoreForTask("repair"),
    week: task.week ?? 1,
    whyNow: "阻力本身已经成为新的诊断证据。先修复启动条件，再决定是否恢复原任务。",
    impactForecast: `完成后会更新${dimensionLabels[task.dimension]}的可执行性证据。`,
    duration: 10,
    evidenceStandard: "写出缩小后的动作，并完成它的第一个可见步骤",
    requiredMaterials:task.requiredMaterials ?? "原任务所需的现有资料或工具",
    sourceInstruction:task.sourceInstruction ?? "沿用原任务的合法材料来源；如果材料不存在，先把确认来源作为第一步。",
    starterStep: "把原任务缩小为一个3分钟动作：只准备工具、打开页面或写下第一句话。",
    starterEvidence: "一个已经开始的可见痕迹",
    standardStep: "用10分钟完成缩小后的动作，并记录它是否真的降低了阻力。",
    copingFallback: "如果仍无法开始，先移除一个环境阻力，再记录剩余阻力。",
    status: "todo",
    createdAt: new Date().toISOString(),
  };
}

export function buildActionBlueprint(willingness: Willingness): ActionBlueprint {
  const outcome = willingness.thirtyDayOutcome || "用一个真实外部结果验证候选人生路径";
  const scene = willingness.goalScene ?? "business";
  const milestonesByFamily: Record<string, ActionBlueprint["milestones"]> = {
    education: [
      { week:1, title:"建立能力基线", externalEvidence:"完成一次同口径限时测试，记录正确率、用时和高频错因", gate:"没有基线数据，不凭感觉决定训练重点" },
      { week:2, title:"完成专项训练", externalEvidence:"围绕一个高频错因完成训练，并留下第二次可比较结果", gate:"训练材料、题量和时间口径必须可比较" },
      { week:3, title:"复测并修正", externalEvidence:"完成第三次同口径测试，确认哪类错误减少、哪类仍未变化", gate:"没有数据变化就调整方法，不靠增加时长掩盖" },
      { week:4, title:"阶段验收", externalEvidence:`对照30天结果：${outcome}`, gate:"用成绩、正确率、用时或错因变化决定下一周期重点" },
    ],
    health: [
      { week:1, title:"记录真实基线", externalEvidence:"记录睡眠、精力、运动和主线完成情况，找到一个主要能量泄漏点", gate:"持续影响基本功能时优先寻求合格专业支持" },
      { week:2, title:"改变一个变量", externalEvidence:"只调整一个睡眠、环境或最低行动变量并记录结果", gate:"一次只改变一个变量，避免无法判断原因" },
      { week:3, title:"重复验证", externalEvidence:"在相同情境下再执行一次，比较精力和行动完成情况", gate:"无法持续就继续缩小，不用意志力硬撑" },
      { week:4, title:"阶段验收", externalEvidence:`对照30天结果：${outcome}`, gate:"保留真正改善日常功能的动作" },
    ],
    relationship: [
      { week:1, title:"拆开事实与猜测", externalEvidence:"记录一次真实互动中的观察、感受、需要和请求", gate:"不诊断对方，不用猜测代替事实" },
      { week:2, title:"完成一次具体沟通", externalEvidence:"提出一个可回应的请求，并记录对方实际回应", gate:"请求必须允许对方拒绝，边界由自己执行" },
      { week:3, title:"观察重复模式", externalEvidence:"比较两次互动，确认哪些行为改变、哪些没有", gate:"用持续行为判断，不用一次情绪定性关系" },
      { week:4, title:"阶段验收", externalEvidence:`对照30天结果：${outcome}`, gate:"根据真实互动决定继续沟通、调整边界或停止某种做法" },
    ],
    finance: [
      { week:1, title:"看清现金流", externalEvidence:"完成真实收入、固定支出、弹性支出、负担和安全垫盘点", gate:"不掌握现金流前不做投资或借贷建议" },
      { week:2, title:"完成一次可控调整", externalEvidence:"减少一项无效支出或完成一个低风险增收能力动作", gate:"不触碰基本生活和安全垫" },
      { week:3, title:"验证可持续性", externalEvidence:"记录调整后的实际金额、时间成本和是否可重复", gate:"一次偶然收入不等于可持续能力" },
      { week:4, title:"阶段验收", externalEvidence:`对照30天结果：${outcome}`, gate:"用现金流变化和可重复性决定下一步" },
    ],
    career: [
      { week:1, title:"校准角色要求", externalEvidence:"获得一条来自岗位、上级或从业者的具体能力要求", gate:"没有真实角色要求，不凭想象补能力" },
      { week:2, title:"完成角色样本", externalEvidence:"交付一个接近目标角色的微型任务或可展示成果", gate:"样本必须能被目标角色相关的人评价" },
      { week:3, title:"根据反馈修正", externalEvidence:"根据具体反馈修改一次，并记录能力差距", gate:"只修重复出现或高影响的问题" },
      { week:4, title:"阶段验收", externalEvidence:`对照30天结果：${outcome}`, gate:"用作品、反馈和现实约束决定是否加码" },
    ],
    creator: [
      { week:1, title:"公开第一批样本", externalEvidence:"围绕同一问题完成并发布一个最小作品", gate:"先完成再优化，不用收藏替代发布" },
      { week:2, title:"收集具体反馈", externalEvidence:"记录目标人群的收藏、评论、私信或作品评价", gate:"泛点赞不算问题证据" },
      { week:3, title:"完成一次迭代", externalEvidence:"根据重复反馈修改并再次发布或展示", gate:"不追逐单一意见，不随意更换主题" },
      { week:4, title:"阶段验收", externalEvidence:`对照30天结果：${outcome}`, gate:"用作品数量、反馈质量和主题稳定度判断下一步" },
    ],
    business: [
      { week:1, title:"接触现实", externalEvidence:"完成问题访谈或能力样本，拿到第一条外部反馈", gate:"没有真实反馈，不进入完整产品设计" },
      { week:2, title:"最小交付", externalEvidence:"让至少1名目标对象真实使用或评价一个最小交付", gate:"对方能复述价值，才继续迭代" },
      { week:3, title:"修正方案", externalEvidence:"根据反馈完成一次可见修改，并再次交付", gate:"只修正重复出现的问题，不追逐单一意见" },
      { week:4, title:"结果决策", externalEvidence:`对照30天结果：${outcome}`, gate:"用证据决定继续、转向或停止，不用沉没成本投票" },
    ],
  };
  const family = ["transition", "career"].includes(scene) ? "career"
    : ["creator", "creative"].includes(scene) ? "creator"
      : ["relationship", "family"].includes(scene) ? "relationship"
        : scene;
  return {
    outcome,
    weeklyHours: willingness.weeklyHours,
    milestones: milestonesByFamily[family] ?? milestonesByFamily.business,
  };
}

export function validateThirtyDayOutcome(value?: string) {
  const outcome = String(value ?? "").trim();
  if (!outcome) return "请填写30天后可以验收的外部结果。";
  if (/^(备考|准备|学习|减肥|健身|赚钱|提升自己|改变自己|找方向|做产品|做账号|考公务员|备考公务员)[。！!？?\s]*$/.test(outcome)) {
    return "这还是方向名称，不是30天结果。请补充数量、分数、作品、反馈或完成标准。";
  }
  const observable = /\d|一|两|三|四|五|完成|通过|达到|提高|降低|发布|获得|拿到|交付|访谈|测试|正确率|分数|用时|反馈|作品|结果/.test(outcome);
  if (outcome.length < 10 || !observable) return "请写清30天后能看到什么变化，以及用什么数据、作品或他人反馈验收。";
  return null;
}

export function principleForTask(task: LifeTask) {
  return principleMap[task.principleId];
}

export function buildPathOptions(diagnosis: Diagnosis, goalScene?: string) {
  const strongest = [...diagnosis.dimensions].sort((a, b) => b.score - a.score)[0]?.key ?? "assets";
  const goal = diagnosis.summary;
  const base = [
    { id:"path-transition", prototype:"保守路线", title:"低风险职业转型", fit: diagnosis.dimensions.find((d) => d.key === "reality")!.score >= 55 ? 82 : 64, evidenceConfidence:"中", description:"保留现实底盘，通过项目和关系逐步形成新职业身份。", experiment:"完成一次目标角色微项目和一次从业者访谈", stopRule:"如果无法在不破坏现实底盘的前提下获得角色反馈，暂停扩大投入。" },
    { id:"path-expert", prototype:"邻近路线", title:"个人能力产品化", fit: strongest === "assets" ? 88 : 76, evidenceConfidence:strongest === "assets" ? "中" : "低", description:"把已有能力做成可展示案例，再用真实用户反馈确定产品。", experiment:"7天完成一个可评价样本并访谈3人", stopRule:"如果目标对象无法复述样本价值，先重做问题定义，不开发完整产品。" },
    { id:"path-content", prototype:"跃迁路线", title:"内容驱动的个人品牌", fit: strongest === "action" || strongest === "clarity" ? 84 : 70, evidenceConfidence:"低", description:"围绕真实成长经历持续输出，用内容吸引同类问题人群。", experiment:"发布3条问题型内容，记录收藏、私信与访谈线索", stopRule:"如果只有泛互动而没有具体问题、私信或访谈线索，不扩大内容产量。" },
  ];
  if (goalScene === "education") {
    return { context: goal, options: [
      { id:"path-transition", prototype:"保守路线", title:"稳态备考闭环", fit:82, evidenceConfidence:"中", description:"保留当前生活底盘，先建立每周可持续的训练—复测—修正闭环。", experiment:"完成一次限时基线测试，并锁定一个30天薄弱模块", stopRule:"如果连续两周无法保留最低训练窗口，先修现实时间与精力，不盲目增加资料。" },
      { id:"path-expert", prototype:"邻近路线", title:"短板专项突破", fit:78, evidenceConfidence:"中", description:"集中处理最影响总成绩的一个模块，用同口径结果判断训练方法是否有效。", experiment:"对一个薄弱题型完成两次同口径测试并比较错因", stopRule:"如果结果不变，优先更换训练方法或寻求具体反馈，而不是继续堆时长。" },
      { id:"path-content", prototype:"跃迁路线", title:"高反馈全真训练", fit:68, evidenceConfidence:"低", description:"提高真实考试情境和外部反馈密度，适合已有基础且能承受较高训练强度的人。", experiment:"完成一次完整限时模拟，并让老师或高分者复核错因", stopRule:"如果高强度训练明显破坏健康、学业或基本生活，立即退回稳态路线。" },
    ] };
  }
  return { context: goal, options: base.sort((a, b) => b.fit - a.fit) };
}
