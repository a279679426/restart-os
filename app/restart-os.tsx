"use client";

import { useEffect, useMemo, useState } from "react";
import { evidenceGainForTask, buildActionBlueprint, buildPathOptions, calculateCompleteness, dimensionLabels, principleForTask, validateThirtyDayOutcome } from "./lib/engine";
import { principles } from "./lib/principles";
import { evaluateAnswerQuality, getAnalysisDepth, getQuestionsForDepth, isCoreRequiredQuestion, isVagueCoreStatement, questionGuide, questions, sectionMeta, sectionOrder } from "./lib/questions";
import { publicPathCases } from "./lib/path-cases";
import { possibilityById } from "./lib/possibilities";
import { buildLocalShowcase } from "./lib/local-showcase";
import type { AnalysisDepth, Answers, AppState, LifeTask, PrincipleCard, ReportConfirmation, RestartUser, WeeklyReview, Willingness } from "./lib/types";

type View = "diagnosis" | "report" | "plan" | "today" | "principles";
type ReviewDraft = { result:string; blocker:string; nextStrategy:string; identityFit:number; valueCreated:string; desireToContinue:number };
type AnalysisWaitingMode = "diagnosis" | "routes" | "planning" | "review";
type AnalysisPhase = "evidence" | "layers_primary" | "layers_secondary" | "structure" | "model" | "summary" | "recalibration" | "tasks";
type ConfirmationRequest = {
  eyebrow: string;
  title: string;
  description: string;
  details: string[];
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "decision" | "danger";
  onConfirm: () => void | Promise<void>;
};

const emptyState: AppState = {
  profileId: "",
  answers: {},
  diagnosis: null,
  willingness: null,
  tasks: [],
  completedTaskCount: 0,
  reviews: [],
  modelConnected: false,
};

const defaultWillingness:Willingness = {
  thirtyDayOutcome: "",
  weeklyHours: 5,
  selectedPath: "",
  acceptedCosts: [],
  boundaries: [],
};

const defaultReviewDraft:ReviewDraft = { result:"", blocker:"", nextStrategy:"", identityFit:7, valueCreated:"", desireToContinue:7 };

function reviewDraftFromState(state:AppState):ReviewDraft {
  const review = state.pendingReview;
  return review ? {
    result:review.result ?? "",
    blocker:review.blocker ?? "",
    nextStrategy:review.nextStrategy ?? "",
    identityFit:review.identityFit ?? 7,
    valueCreated:review.valueCreated ?? "",
    desireToContinue:review.desireToContinue ?? 7,
  } : defaultReviewDraft;
}

function followUpDraftFromState(state:AppState):Answers {
  return Object.fromEntries((state.diagnosis?.followUps ?? [])
    .map((item) => [item.id, state.answers?.[item.id] ?? ""])
    .filter(([, value]) => String(value).trim()));
}

function resumeQuestion(answers: Answers, activeQuestions: ReturnType<typeof getQuestionsForDepth>) {
  const invalid = activeQuestions.findIndex((q) => isCoreRequiredQuestion(q) && evaluateAnswerQuality(q, answers[q.id]).status !== "ready");
  if (invalid >= 0) return invalid;
  if (calculateCompleteness(answers) >= 70) return Math.max(0, activeQuestions.length - 1);
  return Math.max(0, activeQuestions.findIndex((q) => !answers[q.id]));
}

function fetchApi(path: string, options: RequestInit = {}) {
  // Include response-body reads in the timeout; the backend allows 52 s per model request.
  return fetch(path, { ...options, signal: AbortSignal.timeout(path === "/api/state" && options.method === "POST" ? 75000 : 15000) });
}

async function readApiJson<T>(response:Response, fallback:string):Promise<T> {
  const text = await response.text();
  try { return JSON.parse(text) as T; }
  catch { throw new Error(response.ok ? fallback : `${fallback}（${response.status}）`); }
}

const navItems: Array<{ id: View; label: string; short: string }> = [
  { id: "diagnosis", label: "人生诊断", short: "诊" },
  { id: "report", label: "个人档案", short: "档" },
  { id: "plan", label: "可能人生", short: "路" },
  { id: "today", label: "身份行动", short: "行" },
  { id: "principles", label: "原则与价值", short: "则" },
];

const kindMeta = {
  main: { label: "主线", cls: "main" },
  side: { label: "支线", cls: "side" },
  maintenance: { label: "维护", cls: "maintenance" },
  repair: { label: "修复", cls: "repair" },
};

const planningCostOptions = ["每周固定投入时间", "主动联系陌生人", "允许公开不完美版本", "减少部分娱乐", "接受短期没有回报"];
const planningBoundaryOptions = ["不裸辞", "不借贷", "不暴露隐私", "不牺牲健康", "不做违背价值观的营销"];
const analysisStages = ["整理事实、行为与自我解释", "分析现实、方向、意愿与资产", "分析行动、决策、精力与可能性", "综合跨维模式与优先级", "生成个人档案与关键追问"];
const analysisDepthMeta = {
  quick:{ label:"快速扫描", time:"约5—8分钟", questions:"12道核心题", promise:"定位一个主要卡点", boundary:"只看问题，不生成路线" },
  standard:{ label:"深度诊断", time:"约12—18分钟", questions:"18+道自适应题", promise:"个人模型＋4条具体路线", boundary:"可进入30天方向验证" },
  deep:{ label:"完整重启", time:"约25—35分钟", questions:"完整45题", promise:"补齐反证、路线代价与价值交换", boundary:"适合认真比较人生方向" },
} as const;

type PrincipleUsageMap = Record<string, string[]>;

function buildPrincipleUsageMap(state: AppState): PrincipleUsageMap {
  const usage: PrincipleUsageMap = {};
  const add = (id: string, label: string) => {
    if (!principles.some((card) => card.id === id)) return;
    usage[id] = [...new Set([...(usage[id] ?? []), label])];
  };
  state.diagnosis?.modelAnalysis?.layers.forEach((layer) => layer.principleIds.forEach((id) => add(id, `诊断 · ${layer.title}`)));
  state.diagnosis?.lifePossibilities?.forEach((route) => route.principleIds?.forEach((id) => add(id, `路线 · ${route.title}`)));
  state.tasks.forEach((task) => add(task.principleId, `任务 · ${task.title}`));
  state.reviews?.forEach((review) => review.principleEffects?.forEach((item) => add(item.principleId, `复盘 · ${item.effect}`)));
  return usage;
}

function PrincipleKernelPanel({ state, onPrinciple }: { state: AppState; onPrinciple: (card: PrincipleCard) => void }) {
  const layers = state.diagnosis?.modelAnalysis?.layers ?? [];
  const usage = buildPrincipleUsageMap(state);
  const activeCards = [...new Set(layers.flatMap((layer) => layer.principleIds))]
    .map((id) => principles.find((card) => card.id === id))
    .filter(Boolean)
    .slice(0, 4) as PrincipleCard[];
  if (!activeCards.length) return null;
  return <article className="principle-kernel-panel">
    <header><div><span className="panel-kicker">PRINCIPLE KERNEL · 本次实际调用</span><h3>这份判断不是凭空生成的</h3><p>书籍原则只有在你的回答出现触发证据、且没有被反证否定时，才进入诊断；之后还要接受现实行动复核。</p></div><span>{activeCards.length} 条核心调用</span></header>
    <div className="principle-flow" aria-label="原则调用链"><span><i>01</i>你的证据</span><b>→</b><span><i>02</i>原则匹配</span><b>→</b><span><i>03</i>形成假设</span><b>→</b><span><i>04</i>行动验证</span></div>
    <div className="kernel-card-grid">{activeCards.map((card) => {
      const layer = layers.find((item) => item.principleIds.includes(card.id));
      const evidence = layer?.evidence?.[0] || "当前由问卷证据触发，仍需现实行动验证";
      return <button key={card.id} onClick={() => onPrinciple(card)}><img src={`/book-covers/${card.id}.jpg`} alt={`${card.book}封面`}/><div><small>{layer?.title || card.category} · {card.tier}</small><b>{card.book}</b><p>{card.principle}</p><em>用户证据：{evidence}</em><span>{usage[card.id]?.length ?? 1} 处正在调用 · 查看规则 →</span></div></button>;
    })}</div>
    <footer>书籍提供可检验的方法框架，不替代你的现实、边界和选择。</footer>
  </article>;
}

const pathVisuals: Record<string, {
  image: string;
  destination: string;
  destinationDetail: string;
  assets: string[];
  stages: Array<{ range: string; title: string; identity: string; proof: string }>;
}> = {
  "path-expert": {
    image: "/roadmaps/expert-product-v1.jpg",
    destination: "能把专业能力变成可评价、可复用交付的独立专家候选",
    destinationDetail: "你不只是“懂很多”，而是开始拥有样本、用户反馈、交付流程和继续收费验证的依据。",
    assets: ["1个可展示能力样本", "5条以上真实反馈", "1套可复用最小交付"],
    stages: [
      { range: "现在", title: "能力仍分散在脑中", identity: "知识积累者", proof: "能说出自己会什么，但外部对象还无法快速判断价值。" },
      { range: "7天", title: "交出第一份能力样本", identity: "公开验证者", proof: "完成一个可被目标对象评价的V0样本，并获得至少3条反馈。" },
      { range: "30天", title: "跑通一次最小交付", identity: "问题解决者", proof: "至少1名真实对象使用、评价或为最小交付付出成本。" },
      { range: "90天", title: "形成可复用交付闭环", identity: "独立专家候选", proof: "能清楚说明服务谁、解决什么、如何交付，以及什么证据支持继续投入。" },
    ],
  },
  "path-content": {
    image: "/roadmaps/content-brand-v1.jpg",
    destination: "能被目标人群识别、信任并主动反馈的垂直成长型创作者",
    destinationDetail: "你不再只是随机发内容，而是拥有稳定议题、真实读者信号和内容通往产品的初步闭环。",
    assets: ["1个清晰内容母题", "12条验证型内容", "一组真实私信与访谈线索"],
    stages: [
      { range: "现在", title: "经历与观点尚未资产化", identity: "表达准备者", proof: "有故事和想法，但还没有稳定发布与受众反馈。" },
      { range: "7天", title: "完成第一轮公开表达", identity: "问题型创作者", proof: "围绕同一问题发布3条内容，记录收藏、评论和私信中的真实问题。" },
      { range: "30天", title: "形成可识别内容母题", identity: "垂直表达者", proof: "目标人群能复述你在帮助哪类人解决什么问题，并出现主动咨询线索。" },
      { range: "90天", title: "建立内容—反馈—产品闭环", identity: "个人品牌候选", proof: "内容持续带来目标用户对话，并能反向指导最小产品和交付。" },
    ],
  },
  "path-transition": {
    image: "/roadmaps/career-transition-v1.jpg",
    destination: "保留现实安全垫，同时拥有新职业作品、关系和角色证据的双轨职业者",
    destinationDetail: "你不靠冲动裸辞证明决心，而是在旧身份仍安全时，让新身份通过真实项目逐步长出来。",
    assets: ["1个新角色微项目", "3次从业者深聊", "1份转型证据清单"],
    stages: [
      { range: "现在", title: "旧身份稳定，新方向模糊", identity: "职业探索者", proof: "知道想改变，但主要信息仍来自想象、课程或岗位描述。" },
      { range: "7天", title: "体验一次目标角色", identity: "角色实验者", proof: "完成一个目标岗位的微型真实任务，并与一名从业者校准判断。" },
      { range: "30天", title: "获得新职业证据链", identity: "转型候选人", proof: "拥有作品、真实反馈、能力缺口和现实约束四类证据。" },
      { range: "90天", title: "形成安全的双轨选择", identity: "双轨职业者", proof: "能依据项目结果决定继续加码、调整方向或停止，而非依赖情绪裸辞。" },
    ],
  },
};

const goalScenes: Record<string, {
  label: string;
  shortLabel: string;
  image: string;
  keywords: string[];
  destination: string;
  destinationDetail: string;
  assets: string[];
  checkpoints: Array<{ range: string; title: string; identity: string; proof: string }>;
}> = {
  career: {
    label: "职场晋升与领导力",
    shortLabel: "职场晋升",
    image: "/goal-scenes/career-leadership.jpg",
    keywords: ["职场", "晋升", "升职", "管理", "领导", "岗位", "公司", "同事", "上司", "老板"],
    destination: "从被动完成工作，走向能独立负责结果、获得关键协作信任的职场骨干",
    destinationDetail: "阶段任务不会承诺职位变化，而是逐步补齐可展示成果、关键关系、影响力和承担更大责任的证据。",
    assets: ["1项可量化工作成果", "1份能力缺口清单", "3次关键协作反馈"],
    checkpoints: [
      { range: "现在", title: "工作很多，但价值不够可见", identity: "任务执行者", proof: "能完成安排，却还难以用成果、影响和责任范围说明自己的不可替代性。" },
      { range: "7天", title: "找到影响晋升的关键差距", identity: "主动校准者", proof: "与上级或资深同事完成一次具体反馈对话，并确定一项可量化改进。" },
      { range: "30天", title: "交付一项可见成果", identity: "结果负责人", proof: "独立推动一项工作结果，留下数据、反馈或跨团队协作证据。" },
      { range: "90天", title: "形成下一角色的证据链", identity: "职场骨干候选", proof: "能够证明自己在结果、协作、判断和责任范围上已接近下一角色要求。" },
    ],
  },
  transition: {
    label: "转行与职业重启",
    shortLabel: "职业转型",
    image: "/roadmaps/career-transition-v1.jpg",
    keywords: ["转行", "跳槽", "职业转型", "换工作", "新职业", "离职", "副业转正"],
    destination: "保留现实安全垫，同时拥有新职业作品、关系和角色证据的双轨职业者",
    destinationDetail: "不靠裸辞证明决心，而是在原有生活仍可承受时，让新身份通过项目、反馈和关系逐步长出来。",
    assets: ["1个新角色微项目", "3次从业者深聊", "1份转型证据清单"],
    checkpoints: pathVisuals["path-transition"].stages,
  },
  business: {
    label: "创业、副业与产品",
    shortLabel: "创业产品",
    image: "/goal-scenes/entrepreneurship.jpg",
    keywords: ["创业", "副业", "产品", "用户", "客户", "生意", "变现", "赚钱", "商业", "交付", "付费"],
    destination: "能围绕真实问题做出最小交付，并用用户行为判断是否继续投入的个人业务验证者",
    destinationDetail: "终点不是“成为老板”的口号，而是拥有问题证据、最小交付、用户反馈和一套可停止的验证逻辑。",
    assets: ["5次问题访谈", "1个最小可用交付", "1次真实价值交换"],
    checkpoints: [
      { range: "现在", title: "有想法，但需求仍靠推测", identity: "机会探索者", proof: "能描述产品想法，却缺少目标用户最近一次真实问题和现有替代方案。" },
      { range: "7天", title: "拿到第一批问题证据", identity: "需求验证者", proof: "完成至少3次真实对话，记录重复问题、现有解决方式和付出过的成本。" },
      { range: "30天", title: "跑通一次最小价值交换", identity: "最小交付者", proof: "至少1名目标对象真实使用、评价或为交付付出时间、数据、承诺或金钱。" },
      { range: "90天", title: "形成可重复验证闭环", identity: "个人业务候选", proof: "知道服务谁、解决什么、怎么触达、如何交付，以及什么条件下应该停止。" },
    ],
  },
  creator: {
    label: "内容创作与个人品牌",
    shortLabel: "内容品牌",
    image: "/goal-scenes/content-creator.jpg",
    keywords: ["短视频", "抖音", "小红书", "博主", "内容", "创作", "账号", "粉丝", "个人品牌", "视频", "直播"],
    destination: "拥有稳定议题、公开作品和真实受众信号的垂直内容创作者",
    destinationDetail: "不是追求虚假的粉丝数字，而是让目标人群逐渐知道你在帮助谁、解决什么问题，并愿意主动对话。",
    assets: ["1个清晰内容母题", "12条验证型内容", "一组真实私信与访谈线索"],
    checkpoints: pathVisuals["path-content"].stages,
  },
  education: {
    label: "考试、学历与学习突破",
    shortLabel: "学习考试",
    image: "/goal-scenes/education-growth.jpg",
    keywords: ["考研", "考试", "学习", "学历", "专升本", "考证", "上岸", "学校", "毕业", "成绩", "公务员", "公考", "事业编", "编制", "行测", "申论", "笔试", "面试"],
    destination: "能把长期目标拆成稳定训练、反馈修正和阶段成绩的自驱学习者",
    destinationDetail: "系统不会用打卡时长冒充进步，而是持续检查提取表现、错题变化、模拟结果和现实时间承载力。",
    assets: ["1份能力基线", "1套每周训练闭环", "3次可比较结果"],
    checkpoints: [
      { range: "现在", title: "目标很重要，训练仍不稳定", identity: "目标学习者", proof: "知道要考什么，但计划、反馈和现实时间还没有形成稳定闭环。" },
      { range: "7天", title: "建立真实能力基线", identity: "诊断型学习者", proof: "完成一次限时测试，明确高频错误、薄弱动作和每周可用时间。" },
      { range: "30天", title: "跑通训练—反馈—修正", identity: "稳定训练者", proof: "至少三次同口径结果可比较，薄弱项出现可观察变化。" },
      { range: "90天", title: "形成可预测学习系统", identity: "自驱学习者", proof: "能够用阶段成绩而非情绪判断进度，并持续调整训练重点。" },
    ],
  },
  finance: {
    label: "财务安全与收入改善",
    shortLabel: "财务改善",
    image: "/goal-scenes/financial-stability.jpg",
    keywords: ["收入", "财务", "存款", "负债", "现金流", "工资", "金钱", "财富", "开支", "储蓄"],
    destination: "看清现金流、守住安全垫，并能持续提升收入能力的财务行动者",
    destinationDetail: "不承诺暴富，也不提供具体投资标的；阶段成果是账目可见、风险可控和收入能力出现现实证据。",
    assets: ["1张真实现金流表", "1条不可触碰安全线", "1项增收能力实验"],
    checkpoints: [
      { range: "现在", title: "金钱压力存在，但结构不清", identity: "财务觉察者", proof: "知道需要改善，却还不能准确说出现金流、负担和风险上限。" },
      { range: "7天", title: "看清真实财务底盘", identity: "现金流记录者", proof: "完成收入、固定支出、弹性支出、负债和安全垫的真实盘点。" },
      { range: "30天", title: "完成一次可控改善", identity: "财务行动者", proof: "降低一项无效支出或完成一次低风险增收能力验证。" },
      { range: "90天", title: "建立基础安全与增收闭环", identity: "财务系统建设者", proof: "现金流更可预测，风险边界明确，并拥有一项可持续提升的收入能力。" },
    ],
  },
  relationship: {
    label: "亲密关系与沟通修复",
    shortLabel: "关系沟通",
    image: "/goal-scenes/relationship.jpg",
    keywords: ["感情", "情感", "关系", "伴侣", "婚姻", "恋爱", "沟通", "亲密", "分手", "家庭矛盾"],
    destination: "能表达需要、设置边界并用真实互动判断关系质量的成熟沟通者",
    destinationDetail: "系统不替你诊断对方，也不保证关系结果；它帮助你从反复猜测走向具体观察、请求、边界和修复行动。",
    assets: ["1次完整需求表达", "1组关系边界", "3条真实互动反馈"],
    checkpoints: [
      { range: "现在", title: "情绪很多，问题难以说清", identity: "关系困扰者", proof: "知道自己难受，却容易混合事实、猜测、感受和对对方的判断。" },
      { range: "7天", title: "把冲突改写成可沟通问题", identity: "自我觉察者", proof: "能区分观察、感受、需要和请求，并明确一条个人边界。" },
      { range: "30天", title: "完成一轮真实沟通与观察", identity: "边界沟通者", proof: "提出具体请求，记录对方回应和自己的后续选择，而不是只评价态度。" },
      { range: "90天", title: "形成更成熟的互动模式", identity: "关系共建者", proof: "能持续表达、倾听、修复或退出不合适互动，并用行为而非想象判断关系。" },
    ],
  },
  health: {
    label: "健康、精力与生活秩序",
    shortLabel: "健康精力",
    image: "/goal-scenes/health-energy.jpg",
    keywords: ["健康", "精力", "睡眠", "运动", "减肥", "健身", "作息", "疲惫", "熬夜", "身体"],
    destination: "能保护睡眠、精力和基础行动能力，并逐步建立可持续生活节律的人",
    destinationDetail: "系统只做日常行为和环境规划，不进行医疗诊断；持续影响基本功能的情况应优先寻求合格专业支持。",
    assets: ["1份精力观察记录", "1个保护性时间块", "1套可持续最低行动"],
    checkpoints: [
      { range: "现在", title: "计划很多，身体承载不足", identity: "精力观察者", proof: "行动失败经常与睡眠、压力、环境或任务强度有关，但规律尚不清楚。" },
      { range: "7天", title: "找到主要能量泄漏点", identity: "节律记录者", proof: "连续记录睡眠、压力、任务和恢复，找到一个可调整的环境变量。" },
      { range: "30天", title: "建立最低可持续节律", identity: "精力保护者", proof: "睡眠、运动或恢复动作能稳定支持一项主线任务，不再靠短期透支。" },
      { range: "90天", title: "让身体成为行动系统底盘", identity: "生活系统建设者", proof: "知道自己的高能时段、恢复方式和风险信号，并能据此调整计划。" },
    ],
  },
  family: {
    label: "家庭责任与生活平衡",
    shortLabel: "家庭生活",
    image: "/goal-scenes/family-life.jpg",
    keywords: ["家庭", "父母", "孩子", "育儿", "家人", "家庭责任", "陪伴", "照顾"],
    destination: "能在家庭责任、个人成长和现实资源之间建立清晰协作与边界的人",
    destinationDetail: "不是追求完美平衡，而是减少隐性冲突，让重要责任、可用时间和个人主线变得可以共同讨论。",
    assets: ["1张家庭责任地图", "1次协作沟通", "1个稳定个人时间块"],
    checkpoints: [
      { range: "现在", title: "责任很多，个人时间被挤压", identity: "责任承担者", proof: "持续处理家庭事务，但各方期待、边界和可协商空间不够清楚。" },
      { range: "7天", title: "画出责任与资源地图", identity: "家庭协调者", proof: "明确必须承担、可以协商和可以停止的事项，并看见可调动支持。" },
      { range: "30天", title: "建立一个可执行协作机制", identity: "边界协作者", proof: "完成一次具体沟通，并稳定保护一项家庭或个人重要行动。" },
      { range: "90天", title: "形成更可持续的生活秩序", identity: "生活共建者", proof: "家庭责任不再完全依赖临时救火，个人成长也拥有被共同认可的空间。" },
    ],
  },
  creative: {
    label: "创作、艺术与作品输出",
    shortLabel: "创作作品",
    image: "/goal-scenes/creative-life.jpg",
    keywords: ["写作", "艺术", "设计", "画画", "摄影", "创作", "作品", "小说", "音乐", "审美"],
    destination: "能稳定完成作品、接受外部评价并逐渐形成个人表达语言的创作者",
    destinationDetail: "不是等待灵感或一次成名，而是让作品数量、反馈质量和个人主题逐渐构成真实的创作身份。",
    assets: ["1件完整作品", "3次外部反馈", "1个稳定创作主题"],
    checkpoints: [
      { range: "现在", title: "想法很多，成品很少", identity: "灵感收集者", proof: "积累了素材和审美判断，但完整作品与外部评价仍然不足。" },
      { range: "7天", title: "完成一个允许不完美的作品", identity: "公开创作者", proof: "完成并展示一件V0作品，收集至少三条具体反馈。" },
      { range: "30天", title: "形成稳定输出节奏", identity: "作品生产者", proof: "围绕同一主题完成多件可比较作品，并能说明每次修改依据。" },
      { range: "90天", title: "建立个人创作语言", identity: "独立创作者候选", proof: "作品开始呈现稳定主题、方法和受众反馈，而非只有零散模仿。" },
    ],
  },
};

function inferGoalScene(state: AppState) {
  const text = [
    ...Object.values(state.answers ?? {}),
    state.diagnosis?.summary,
    state.diagnosis?.coreDilemma,
    state.diagnosis?.modelNarrative,
    state.willingness?.thirtyDayOutcome,
  ].filter(Boolean).join(" ");
  const ranked = Object.entries(goalScenes).map(([id, scene]) => ({
    id,
    score: scene.keywords.reduce((total, keyword) => total + (text.includes(keyword) ? keyword.length + 2 : 0), 0),
  })).sort((a, b) => b.score - a.score);
  if (ranked[0]?.score > 0) return ranked[0].id;
  if (state.willingness?.selectedPath === "path-content") return "creator";
  if (state.willingness?.selectedPath === "path-transition") return "transition";
  return "business";
}

function lifeStageStrategy(stage?: string) {
  if (stage === "student") return {
    label:"学生探索模式",
    principle:"用时间换信息，不用高消费换试错",
    resources:"优先调用同学、导师、社团、校园项目与实习",
    risk:"先形成作品、表现和真实体验，不把专业或第一份工作当作终身命运",
  };
  if (stage === "fulltime") return {
    label:"青年双轨模式",
    principle:"保留收入底盘，让新身份从微项目中长出来",
    resources:"优先调用现岗位任务、同事、行业关系与周末时间块",
    risk:"不裸辞证明决心，先用作品、反馈和角色体验验证",
  };
  if (stage === "freelance") return {
    label:"独立职业模式",
    principle:"自由必须同时接受获客、交付和现金流责任",
    resources:"优先复用已有客户、案例、专业能力与同行网络",
    risk:"先守住安全垫，不因短期波动频繁更换方向",
  };
  return {
    label:"低风险转型模式",
    principle:"先恢复选择权，再扩大新方向投入",
    resources:"优先调用已有经历、可迁移能力与低成本角色体验",
    risk:"不把待业压力解释为能力不足，也不以重投入换确定感",
  };
}

type RewardEvent = {
  taskTitle: string;
  xp: number;
  dimension: string;
  dimensionGain: number;
  quality: "强" | "中" | "弱";
  effect?: "支持" | "削弱" | "无关" | "待判断";
  valueEvidence?: "仅内部感受" | "已产生作品" | "已接触现实" | "已创造价值" | "待判断";
  badge?: string;
  image: string;
};

function xpForTask(task: LifeTask) {
  const kindXp = task.kind === "main" ? 90 : task.kind === "side" ? 55 : task.kind === "repair" ? 40 : 30;
  const quality = task.evidenceAssessment?.quality ?? "中";
  const qualityXp = quality === "强" ? 35 : quality === "中" ? 20 : 5;
  return kindXp + qualityXp;
}

function rewardProfile(state: AppState) {
  const completed = state.tasks.filter((task) => task.status === "done");
  const xp = completed.reduce((total, task) => total + xpForTask(task), 0) + (state.reviews?.length ?? 0) * 45;
  const level = Math.floor(xp / 250) + 1;
  const currentXp = xp % 250;
  const levelNames = ["启动者", "证据探索者", "路线验证者", "现实行动者", "系统进化者"];
  const badges = [
    { name: "第一证据", unlocked: completed.length >= 1, note: "提交第一条行动证据" },
    { name: "主线破局", unlocked: completed.some((task) => task.kind === "main"), note: "完成第一项主线任务" },
    { name: "强证据", unlocked: completed.some((task) => task.evidenceAssessment?.quality === "强"), note: "获得一条可核验外部证据" },
    { name: "现实交付者", unlocked: completed.length >= 3, note: "形成三条行动证据" },
    { name: "周期校准者", unlocked: (state.reviews?.length ?? 0) >= 1, note: "完成一次周期复盘" },
  ];
  return { xp, level, currentXp, levelName: levelNames[Math.min(level - 1, levelNames.length - 1)], badges };
}

function demoAnswers(): Answers {
  const text: Answers = {
    G01: "我想做个人成长产品，但方向很多，总在研究和改方案，没有真正拿到用户反馈。",
    G02: "建立一个能帮助普通人重启人生、并且有人愿意付费使用的个人产品。",
    G03: "我担心方向选错，所以总想等产品和定位足够完整再开始。",
    G04: "担心失去稳定感，也担心公开表达后被别人评价。",
    H01: "过去一年认真做过AI内容和短视频产品规划。",
    H02: "查资料、看对标、写方案、做过一些界面，但真实发布和访谈不够。",
    H03: "一发现新方向就会重新设计，缺少明确的停止条件和用户反馈。",
    H04: "从专科升本再考研，能长期学习并完成高难度目标。",
  };
  questions.forEach((question, index) => {
    if (text[question.id]) return;
    const options = question.options ?? [];
    const preferred = options.find((option) => option.score === (index % 4 === 0 ? 2 : 4))
      ?? options.find((option) => option.score === 3)
      ?? options[Math.min(1, options.length - 1)];
    if (preferred) text[question.id] = preferred.value;
  });
  return text;
}

export default function RestartOS() {
  const [view, setView] = useState<View>("diagnosis");
  const [appState, setAppState] = useState<AppState>(emptyState);
  const [answers, setAnswers] = useState<Answers>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [analysisDepth, setAnalysisDepth] = useState<AnalysisDepth>("standard");
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [systemEntering, setSystemEntering] = useState(false);
  const [user, setUser] = useState<RestartUser | null>(null);
  const [recoveryCode, setRecoveryCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [analysisWaiting, setAnalysisWaiting] = useState(false);
  const [analysisWaitingMode, setAnalysisWaitingMode] = useState<AnalysisWaitingMode>("diagnosis");
  const [analysisPhase, setAnalysisPhase] = useState<AnalysisPhase>("evidence");
  const [confirmationRequest, setConfirmationRequest] = useState<ConfirmationRequest | null>(null);
  const [rewardEvent, setRewardEvent] = useState<RewardEvent | null>(null);
  const [error, setError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [principleQuery, setPrincipleQuery] = useState("");
  const [principleCategory, setPrincipleCategory] = useState("全部");
  const [openPrinciple, setOpenPrinciple] = useState<PrincipleCard | null>(null);
  const [taskEvidence, setTaskEvidence] = useState<Record<string, string>>({});
  const [followUpAnswers, setFollowUpAnswers] = useState<Answers>({});
  const [reportVerdict, setReportVerdict] = useState<ReportConfirmation["verdict"]>("accurate");
  const [reportCorrection, setReportCorrection] = useState("");
  const [reportNotes, setReportNotes] = useState("");
  const [reviewDraft, setReviewDraft] = useState<ReviewDraft>(defaultReviewDraft);
  const [willingness, setWillingness] = useState<Willingness>(defaultWillingness);
  const [localShowcase, setLocalShowcase] = useState(false);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (window.location.hostname === "localhost" && query.get("showcase") === "1") {
      if (!document.querySelector<HTMLLinkElement>('link[data-local-showcase-style="true"]')) {
        const stylesheet = document.createElement("link");
        stylesheet.rel = "stylesheet";
        stylesheet.href = "/app/globals.css?direct";
        stylesheet.dataset.localShowcaseStyle = "true";
        document.head.appendChild(stylesheet);
      }
      const showcase = buildLocalShowcase();
      const timer = window.setTimeout(() => {
        setLocalShowcase(true);
        setUser(showcase.user);
        setAppState(showcase.state);
        setAnswers(showcase.state.answers);
        setWillingness(showcase.state.willingness ?? defaultWillingness);
        setReviewDraft(reviewDraftFromState(showcase.state));
        setView("report");
        setLoading(false);
      }, 0);
      return () => window.clearTimeout(timer);
    }
    fetchApi("/api/session")
      .then(async (res) => {
        const session = await readApiJson<{ authenticated:boolean; user?:RestartUser; error?:string }>(res, "登录状态没有正确返回");
        if (!res.ok) throw new Error(session.error || "登录状态暂时不可用");
        return session;
      })
      .then(async (session) => {
        if (!session.authenticated || !session.user) return null;
        setUser(session.user);
        const response = await fetchApi("/api/state");
        if (!response.ok) throw new Error("state unavailable");
        return readApiJson<AppState & { error?:string }>(response, "个人档案没有正确返回");
      })
      .then((state: (AppState & { error?: string }) | null) => {
        if (!state) return;
        if (state.error) throw new Error(state.error);
        setAppState(state);
        setAnswers(state.answers ?? {});
        setAnalysisDepth(getAnalysisDepth(state.answers ?? {}));
        setWillingness(state.willingness ?? defaultWillingness);
        setFollowUpAnswers(followUpDraftFromState(state));
        setReviewDraft(reviewDraftFromState(state));
        const activeQuestions = getQuestionsForDepth(state.answers ?? {});
        setQuestionIndex(resumeQuestion(state.answers, activeQuestions));
        setStarted(Object.keys(state.answers ?? {}).length > 0 && !state.diagnosis);
      })
      .catch(() => setError("数据服务暂时没有响应，请刷新页面重试。"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!systemEntering) return;
    const timer = window.setTimeout(() => setSystemEntering(false), 2400);
    return () => window.clearTimeout(timer);
  }, [systemEntering]);

  async function loadAuthenticatedState(nextUser: RestartUser, code?: string) {
    setLoading(true);
    setError("");
    setUser(nextUser);
    if (code) setRecoveryCode(code);
    try {
      const response = await fetchApi("/api/state");
      const state = await readApiJson<AppState & { error?:string }>(response, "个人档案没有正确返回");
      if (!response.ok || state.error) throw new Error(state.error || "state unavailable");
      setAppState(state);
      setAnswers(state.answers ?? {});
      setAnalysisDepth(getAnalysisDepth(state.answers ?? {}));
      setWillingness(state.willingness ?? defaultWillingness);
      setFollowUpAnswers(followUpDraftFromState(state));
      setReviewDraft(reviewDraftFromState(state));
      const activeQuestions = getQuestionsForDepth(state.answers ?? {});
      setQuestionIndex(resumeQuestion(state.answers, activeQuestions));
      setStarted(Object.keys(state.answers ?? {}).length > 0 && !state.diagnosis);
    } catch {
      setError("系统已激活，但个人数据暂时没有载入，请刷新重试。");
    } finally {
      setSystemEntering(true);
      setLoading(false);
    }
  }

  async function postState(action: string, payload: Record<string, unknown> = {}) {
    if (!appState.profileId || busy) return null;
    setBusy(true);
    setError("");
    try {
      const response = await fetchApi("/api/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const next = await readApiJson<AppState & { error?: string }>(response, "系统没有返回可读取的结果");
      if (response.status === 401) {
        clearSession();
        throw new Error("登录状态已过期，请重新进入系统；已保存的档案仍可用恢复码找回。");
      }
      if (!response.ok || next.error) throw new Error(next.error || "request failed");
      setAppState(next);
      // A delayed autosave must not replace typing on the next question.
      if (action !== "save_answers") setAnswers(next.answers ?? {});
      if (["save_willingness", "analyze", "refine_diagnosis", "confirm_diagnosis", "reset"].includes(action)) {
        setWillingness(next.willingness ?? defaultWillingness);
      }
      if (["analyze", "refine_diagnosis", "confirm_diagnosis", "save_willingness"].includes(action)) {
        clearCycleInputs();
        setFollowUpAnswers(followUpDraftFromState(next));
      }
      return next;
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "request failed";
      setError(message === "Failed to fetch" || message === "request failed" || (reason instanceof Error && reason.name === "TimeoutError")
        ? "连接中断或超时，暂时无法确认是否保存。请保留当前页面再试，已保存的答案不需要重填。"
        : message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const adaptiveQuestions = useMemo(() => getQuestionsForDepth(answers, analysisDepth), [answers, analysisDepth]);
  const completeness = calculateCompleteness(answers);
  const currentQuestion = adaptiveQuestions[Math.min(questionIndex, adaptiveQuestions.length - 1)];
  const currentSectionIndex = currentQuestion ? sectionOrder.indexOf(currentQuestion.section) : 0;
  const sectionQuestions = currentQuestion ? adaptiveQuestions.filter((q) => q.section === currentQuestion.section) : [];
  const sectionPosition = currentQuestion ? sectionQuestions.findIndex((q) => q.id === currentQuestion.id) + 1 : 0;
  const inferredGoalScene = inferGoalScene({ ...appState, willingness });
  const activeGoalScene = willingness.goalScene || inferredGoalScene;
  const paths = useMemo(() => appState.diagnosis ? buildPathOptions(appState.diagnosis, activeGoalScene) : null, [appState.diagnosis, activeGoalScene]);

  function setAnswer(value: string) {
    if (!currentQuestion) return;
    setError("");
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: value }));
  }

  function applyDiagnosisDepth(depth: AnalysisDepth) {
    setAnalysisDepth(depth);
    setAnswers((previous) => ({ ...previous, __analysisDepth: depth }));
    setQuestionIndex(0);
    setStarted(true);
  }

  function startDiagnosis(depth: AnalysisDepth) {
    const meta = analysisDepthMeta[depth];
    setConfirmationRequest({
      eyebrow:"DIAGNOSIS MODE · 重要选择",
      title:`确定选择“${meta.label}”吗？`,
      description:"不同档位会改变题量、预计时间和大模型能够使用的证据范围。确认后才会进入问卷。",
      details:[`${meta.questions} · ${meta.time}`,`本档输出：${meta.promise}`,`能力边界：${meta.boundary}`,"完成答题后将调用大模型；模型不可用时会直接提示，不会生成规则版报告。"],
      confirmLabel:`确认选择${meta.label}`,
      onConfirm:()=>applyDiagnosisDepth(depth),
    });
  }

  async function moveQuestion(direction: 1 | -1) {
    if (direction > 0 && currentQuestion) {
      const quality = evaluateAnswerQuality(currentQuestion, answers[currentQuestion.id]);
      if (isCoreRequiredQuestion(currentQuestion) && quality.status !== "ready") {
        setError(quality.message);
        return;
      }
    }
    const nextIndex = Math.max(0, Math.min(adaptiveQuestions.length - 1, questionIndex + direction));
    setQuestionIndex(nextIndex);
    if (direction > 0 && (questionIndex + 1) % 5 === 0) void postState("save_answers", { answers });
  }

  async function saveAndExitDiagnosis() {
    const next = await postState("save_answers", { answers });
    if (next) setStarted(false);
  }

  function generateReport() {
    const requiredQuestions = adaptiveQuestions.filter(isCoreRequiredQuestion);
    const firstInvalid = requiredQuestions.find((question) => evaluateAnswerQuality(question, answers[question.id]).status !== "ready");
    if (firstInvalid) {
      setQuestionIndex(adaptiveQuestions.findIndex((question) => question.id === firstInvalid.id));
      setStarted(true);
      setError(`请先完善 ${firstInvalid.id}：${evaluateAnswerQuality(firstInvalid, answers[firstInvalid.id]).message}`);
      return;
    }
    if (completeness < 70) {
      setError("至少完成70%的题目再生成报告；未填写项可以稍后补充。 ");
      return;
    }
    const meta=analysisDepthMeta[analysisDepth];
    setConfirmationRequest({
      eyebrow:"MODEL ANALYSIS · 即将调用推理引擎",
      title:`确定用“${meta.label}”生成个人模型吗？`,
      description:"这会提交当前答案进行大模型分析。若已有报告和任务，成功生成新报告后会清空旧规划；模型失败则保留旧数据。",
      details:[`当前档位：${meta.questions}`,`已完成度：${completeness}%`,"会分阶段调用：证据提取、八维交叉分析、十模块个人模型与报告表达","不会静默切换到规则报告"],
      confirmLabel:"确认调用大模型",
      onConfirm:()=>runGenerateReport(),
    });
  }

  async function runGenerateReport() {
    setAnalysisWaitingMode("diagnosis");
    setAnalysisPhase("evidence");
    setAnalysisWaiting(true);
    try {
      const prepared = await postState("analyze_evidence", { answers });
      if (!prepared) return;
      setAnalysisPhase("layers_primary");
      const primary = await postState("analyze_layers_primary", { answers });
      if (!primary) return;
      setAnalysisPhase("layers_secondary");
      const secondary = await postState("analyze_layers_secondary", { answers });
      if (!secondary) return;
      setAnalysisPhase("structure");
      const structured = await postState("analyze_structure", { answers });
      if (!structured) return;
      setAnalysisPhase("model");
      const next = await postState("analyze", { answers });
      if (next?.diagnosis) {
        setStarted(false);
        setView("report");
      }
    } finally {
      setAnalysisWaiting(false);
    }
  }

  function saveWillingness() {
    const outcomeError = validateThirtyDayOutcome(willingness.thirtyDayOutcome);
    if (!willingness.selectedPossibilityId || !willingness.selectedPath || outcomeError) {
      setError(!willingness.selectedPossibilityId ? "请先亲手选择一种想试运行的人生。" : !willingness.selectedPath ? "先选择一条待验证路径。" : outcomeError || "请完善30天结果。 ");
      return;
    }
    if (!willingness.acceptedCosts.length || !willingness.boundaries.length) {
      setError("请至少确认一项愿意承担的成本和一条绝不越过的边界。 ");
      return;
    }
    const activated = { ...willingness, trialStartedAt:willingness.trialStartedAt || new Date().toISOString() };
    const possibility=appState.diagnosis?.lifePossibilities?.find((item)=>item.id===activated.selectedPossibilityId);
    setConfirmationRequest({
      eyebrow:"IDENTITY ACTIVATION · 重要选择",
      title:`确定试运行“${possibility?.title || activated.trialIdentity}”吗？`,
      description:"确认后，大模型会基于这条人生、你的现实边界和30天结果重新生成身份行动，并替换本轮全部任务（含已完成记录）。如需保留，请先导出。",
      details:[`试运行身份：${activated.trialIdentity}`,`30天验收：${activated.thirtyDayOutcome}`,`每周投入：${activated.weeklyHours}小时`,`不会越过：${activated.boundaries.join("、")}`],
      confirmLabel:"确认激活30天试运行",
      onConfirm:()=>activateWillingness(activated),
    });
  }

  async function activateWillingness(activated:Willingness) {
    setWillingness(activated);
    setAnalysisWaitingMode("planning");
    setAnalysisPhase("evidence");
    setAnalysisWaiting(true);
    try {
      const prepared = await postState("prepare_willingness", { willingness:activated });
      if (!prepared) return;
      for (let index = 0; index < 3; index += 1) {
        setAnalysisPhase(index === 0 ? "layers_primary" : index === 1 ? "layers_secondary" : "model");
        const personalized = await postState("personalize_task", { willingness:activated, index });
        if (!personalized) return;
      }
      setAnalysisPhase("tasks");
      const next = await postState("save_willingness", { willingness:activated });
      if (next) setView("today");
    } finally {
      setAnalysisWaiting(false);
    }
  }

  async function refineDiagnosis() {
    const pending = appState.diagnosis?.followUps?.filter((item) => !item.answered) ?? [];
    if (!pending.some((item) => followUpAnswers[item.id]?.trim())) {
      setError("请至少回答一个关键追问，系统才能更新判断。 ");
      return;
    }
    setAnalysisWaitingMode("diagnosis");
    setAnalysisPhase("evidence");
    setAnalysisWaiting(true);
    try {
      const prepared = await postState("prepare_refine_diagnosis", { followUpAnswers });
      if (!prepared) return;
      const refinedAnswers = { ...appState.answers, ...followUpAnswers };
      setAnalysisPhase("layers_primary");
      const primary = await postState("analyze_layers_primary", { answers:refinedAnswers });
      if (!primary) return;
      setAnalysisPhase("layers_secondary");
      const secondary = await postState("analyze_layers_secondary", { answers:refinedAnswers });
      if (!secondary) return;
      setAnalysisPhase("structure");
      const structured = await postState("analyze_structure", { answers:refinedAnswers });
      if (!structured) return;
      setAnalysisPhase("model");
      const next = await postState("refine_diagnosis", { followUpAnswers });
      if (next) setFollowUpAnswers({});
    } finally {
      setAnalysisWaiting(false);
    }
  }

  function confirmDiagnosis() {
    const correctedDilemma = reportCorrection.trim();
    if (!correctedDilemma) {
      setError("请填写报告下方「核心困境确认（规划必填）」输入框；如果认同系统判断，可以点击“使用上方系统判断”。 ");
      return;
    }
    if (isVagueCoreStatement(correctedDilemma)) {
      setError("「核心困境确认（规划必填）」还不够具体。请写清发生场景、造成的影响，以及你最想先改变哪一部分。 ");
      return;
    }
    const confirmation: ReportConfirmation = { verdict: reportVerdict, correctedDilemma, notes: reportNotes.trim(), confirmedAt: new Date().toISOString() };
    setConfirmationRequest({
      eyebrow:"HUMAN CONFIRMATION · 重要选择",
      title:"确定把这条困境作为规划前提吗？",
      description:"确认后会单独调用大模型，结合这条困境、个人模型、书籍原则和公开人物资料重新生成4条具体人生道路。",
      details:[`准确度：${reportVerdict === "accurate" ? "基本准确" : reportVerdict === "partial" ? "部分准确，已补充" : "不准确，已纠正"}`,`核心困境：${correctedDilemma}`,"路线生成失败会直接提示，不会使用规则或模板代替"],
      confirmLabel:"确认并调用大模型生成路线",
      onConfirm:()=>commitDiagnosisConfirmation(confirmation),
    });
  }

  async function commitDiagnosisConfirmation(confirmation:ReportConfirmation) {
    setAnalysisWaitingMode("routes");
    setAnalysisPhase("structure");
    setAnalysisWaiting(true);
    try {
      const prepared = await postState("prepare_life_routes", { confirmation });
      if (!prepared) return;
      setAnalysisPhase("layers_primary");
      const primary = await postState("expand_life_routes_primary", { confirmation });
      if (!primary) return;
      setAnalysisPhase("layers_secondary");
      const secondary = await postState("expand_life_routes_secondary", { confirmation });
      if (!secondary) return;
      setAnalysisPhase("model");
      const next = await postState("confirm_diagnosis", { confirmation });
      if (next) setView("plan");
    } finally {
      setAnalysisWaiting(false);
    }
  }

  async function completeTask(task: LifeTask) {
    const evidence = taskEvidence[task.id]?.trim();
    if (!evidence) {
      setError("请先写下证据。系统记录的是现实变化，不是完成按钮。 ");
      return;
    }
    const completed: LifeTask = { ...task, status: "done", evidence, completedAt: new Date().toISOString() };
    const beforeBadges = rewardProfile(appState).badges.filter((badge) => badge.unlocked).map((badge) => badge.name);
    const next = await postState("complete_task", { task: completed });
    if (next) {
      setTaskEvidence((prev) => ({ ...prev, [task.id]: "" }));
      const savedTask = next.tasks.find((item) => item.id === task.id) ?? completed;
      const newBadge = rewardProfile(next).badges.find((badge) => badge.unlocked && !beforeBadges.includes(badge.name));
      const goalSceneId = next.willingness?.goalScene || inferGoalScene(next);
      const visual = goalScenes[goalSceneId] ?? goalScenes.business;
      setRewardEvent({
        taskTitle: savedTask.title,
        xp: xpForTask(savedTask),
        dimension: dimensionLabels[savedTask.dimension],
        dimensionGain: evidenceGainForTask(savedTask),
        quality: savedTask.evidenceAssessment?.quality ?? "中",
        effect: savedTask.evidenceAssessment?.hypothesisEffect,
        valueEvidence: savedTask.evidenceAssessment?.valueEvidence,
        badge: newBadge?.name,
        image: visual.image,
      });
    }
  }

  async function startTask(task: LifeTask, activation: NonNullable<LifeTask["activation"]>) {
    await postState("start_task", { taskId: task.id, level: activation.level, scheduledFor: activation.scheduledFor, barrier: activation.barrier });
  }

  async function recordTaskProgress(task: LifeTask) {
    const evidence = taskEvidence[task.id]?.trim();
    if (!evidence) {
      setError("写下一条启动痕迹，例如已打开的页面、草稿第一句或已经定好的时间。 ");
      return;
    }
    const next = await postState("record_task_progress", { taskId: task.id, evidence });
    if (next) setTaskEvidence((prev) => ({ ...prev, [task.id]: "" }));
  }

  async function reportBlocker(task: LifeTask) {
    const blocker = taskEvidence[task.id]?.trim();
    if (!blocker) {
      setError("先写下具体阻力，系统才能把任务缩小成修复任务。 ");
      return;
    }
    const next = await postState("report_blocker", { task, blocker });
    if (next) setTaskEvidence((prev) => ({ ...prev, [task.id]: "" }));
  }

  async function saveReview() {
    if (!reviewDraft.result.trim() || !reviewDraft.nextStrategy.trim()) {
      setError("周期校准至少要写下现实结果和下一步策略。 ");
      return;
    }
    const review: WeeklyReview = { id: appState.pendingReview?.id ?? appState.tasks[0]?.id ?? crypto.randomUUID(), ...reviewDraft, createdAt: new Date().toISOString() };
    setAnalysisWaitingMode("review");
    setAnalysisPhase("summary");
    setAnalysisWaiting(true);
    try {
      const prepared = await postState("prepare_weekly_review", { review }) as (AppState & { reviewWorkflowComplete?:boolean }) | null;
      if (!prepared) return;
      if (prepared.reviewWorkflowComplete) {
        setReviewDraft(defaultReviewDraft);
        return;
      }
      setAnalysisPhase("recalibration");
      const recalibrated = await postState("recalibrate_weekly_review", { review });
      if (!recalibrated) return;
      setAnalysisPhase("tasks");
      const next = await postState("save_weekly_review", { review });
      if (next) setReviewDraft(defaultReviewDraft);
    } finally {
      setAnalysisWaiting(false);
    }
  }

  function clearCycleInputs() {
    setTaskEvidence({});
    setReportCorrection("");
    setReportNotes("");
    setReportVerdict("accurate");
    setReviewDraft(defaultReviewDraft);
    setRewardEvent(null);
  }

  function clearSession() {
    clearCycleInputs();
    setUser(null); setAppState(emptyState); setAnswers({}); setWillingness(defaultWillingness);
    setFollowUpAnswers({}); setSettingsOpen(false); setRecoveryCode(""); setError("");
    setQuestionIndex(0); setView("diagnosis"); setStarted(false); setConfirmationRequest(null);
    setOpenPrinciple(null); setPrincipleQuery(""); setPrincipleCategory("全部");
  }

  async function resetAll() {
    const next = await postState("reset");
    if (next) {
      clearCycleInputs();
      setAnswers({}); setWillingness(defaultWillingness); setFollowUpAnswers({}); setStarted(false); setQuestionIndex(0); setView("diagnosis"); setSettingsOpen(false);
    }
  }

  function exportData() {
    const payload = { exportedAt:new Date().toISOString(), user:{ displayName:user?.displayName, avatar:user?.avatar }, state:appState };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type:"application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `人生重启OS-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function logout() {
    try {
      const response = await fetchApi("/api/session", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ action:"logout" }) });
      if (!response.ok) throw new Error("logout failed");
      clearSession();
    } catch {
      setError("退出没有完成，请检查网络后重试。");
    }
  }

  async function deleteAccount() {
    try {
      const response = await fetchApi("/api/state", { method:"POST", headers:{ "Content-Type":"application/json" }, body:JSON.stringify({ action:"delete_account" }) });
      if (!response.ok) throw new Error("delete failed");
      clearSession();
    } catch {
      setError("档案删除没有完成，请刷新后重试；当前数据仍然保留。");
    }
  }

  const filteredPrinciples = useMemo(() => principles.filter((card) => {
    const matchesCategory = principleCategory === "全部" || card.category === principleCategory;
    const q = principleQuery.trim().toLowerCase();
    const matchesQuery = !q || `${card.book}${card.principle}${card.useWhen}${card.mechanism}${card.tier}${card.sourceKind}${card.evidenceLevel}`.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  }), [principleCategory, principleQuery]);
  const analysisSuccess = appState.diagnosis?.analysisRuntime?.status === "success" && Boolean(appState.diagnosis.modelAnalysis);
  const visibleNavItems = localShowcase ? navItems.filter((item) => item.id !== "diagnosis") : navItems;

  if (loading) return <LoadingScreen />;
  if (!user) return <LoginScreen initialError={error} onAuthenticated={loadAuthenticatedState} />;
  if (!appState.profileId) return <main className="loading-screen">
    <section role="alert"><h2>暂时无法载入档案</h2><p>{error}</p>
      {recoveryCode && <p>请先保存本次恢复码：<strong>{recoveryCode}</strong></p>}
      <button className="primary" onClick={() => void loadAuthenticatedState(user)}>重新载入</button>
    </section>
  </main>;

  return (
    <div className="os-shell">
      {systemEntering && <RestartProtocolTransition userName={user.displayName} hasArchive={Boolean(appState.diagnosis)} />}
      <div className="ambient ambient-a" /><div className="ambient ambient-b" />
      <div className="system-grid-bg" /><div className="system-scanline" />
      <aside className="side-nav">
        <button className="brand" onClick={() => setView(localShowcase ? "report" : "diagnosis")} aria-label={localShowcase ? "回到个人档案" : "回到人生诊断"}>
          <span className="brand-mark">R</span><span><b>人生重启</b><small>RESTART OS</small></span>
        </button>
        <nav aria-label="主导航">
          {visibleNavItems.map((item) => (
            <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => setView(item.id)}>
              <span className="nav-icon">{item.short}</span><span>{item.label}</span>
              {item.id === "today" && appState.willingness && appState.tasks.filter((t) => t.status === "todo").length > 0 && <i>{appState.tasks.filter((t) => t.status === "todo").length}</i>}
            </button>
          ))}
        </nav>
        <div className="side-status">
          <span className={`status-dot ${appState.modelConnected ? "online" : ""}`} />
          <div><b>{analysisSuccess ? "大模型分析已完成" : appState.modelConnected ? "大模型配置已检测" : "大模型尚未配置"}</b><small>{appState.diagnosis && !analysisSuccess ? "旧版规则结果不再用于规划" : "核心输出强制经过推理引擎"}</small></div>
        </div>
      </aside>

      <main className="main-stage">
        <header className="topbar">
          <div>
            <span className="eyebrow">PERSON MODEL · EVIDENCE DRIVEN</span>
            <h1>{navItems.find((item) => item.id === view)?.label}</h1>
          </div>
          <div className="top-actions">
            <span className="model-pill"><i className={appState.modelConnected ? "online" : ""} />{localShowcase ? "本地完整演示档案" : analysisSuccess ? "大模型分析成功" : appState.modelConnected ? "推理引擎已配置 · 失败即提示" : "需要配置模型"}</span>
            {!localShowcase && <button className="icon-button" onClick={() => setSettingsOpen(true)} aria-label="系统设置">•••</button>}
          </div>
        </header>
        {appState.willingness?.trialIdentity && <IdentityPulse state={appState} onAction={()=>setView("today")} onJourney={()=>setView("plan")} />}

        {error && <div className="error-banner"><span>{error}</span><button onClick={() => setError("")}>关闭</button></div>}

        <div className="content-wrap">
          {view === "diagnosis" && (
            <DiagnosisView
              started={started}
              analysisDepth={analysisDepth}
              startDiagnosis={startDiagnosis}
              appState={appState}
              answers={answers}
              completeness={completeness}
              currentQuestion={currentQuestion}
              questionsList={adaptiveQuestions}
              questionIndex={questionIndex}
              currentSectionIndex={currentSectionIndex}
              sectionPosition={sectionPosition}
              setAnswer={setAnswer}
              moveQuestion={moveQuestion}
              setQuestionIndex={setQuestionIndex}
              generateReport={generateReport}
              saveAndExit={saveAndExitDiagnosis}
              busy={busy}
              fillDemo={() => setConfirmationRequest({ eyebrow:"DEMO DATA · 将覆盖当前填写", title:"确定载入演示答案吗？", description:"演示答案只用于体验界面，会覆盖当前页面尚未保存的填写。", details:["不会立即调用大模型","可继续修改演示答案后再生成报告"], confirmLabel:"确认载入演示答案", onConfirm:()=>{ const demo = { ...demoAnswers(), __analysisDepth:analysisDepth }; setAnswers(demo); setStarted(true); setQuestionIndex(0); } })}
            />
          )}
          {view === "report" && <ReportView state={appState} followUpAnswers={followUpAnswers} setFollowUpAnswers={setFollowUpAnswers} refine={refineDiagnosis} verdict={reportVerdict} setVerdict={setReportVerdict} correction={reportCorrection} setCorrection={setReportCorrection} notes={reportNotes} setNotes={setReportNotes} confirm={confirmDiagnosis} busy={busy} onPlan={() => setView("plan")} onDiagnose={() => setView("diagnosis")} onPrinciple={(card) => { setOpenPrinciple(card); setView("principles"); }} />}
          {view === "plan" && (
            <PlanView
              state={appState}
              paths={paths}
              willingness={willingness}
              setWillingness={setWillingness}
              save={saveWillingness}
              busy={busy}
              onDiagnose={() => setView(appState.diagnosis ? "report" : "diagnosis")}
              onPrinciple={(card) => { setOpenPrinciple(card); setView("principles"); }}
            />
          )}
          {view === "today" && (
            <TodayView
              state={appState}
              taskEvidence={taskEvidence}
              setTaskEvidence={setTaskEvidence}
              completeTask={completeTask}
              startTask={startTask}
              recordTaskProgress={recordTaskProgress}
              reportBlocker={reportBlocker}
              reviewDraft={reviewDraft}
              setReviewDraft={setReviewDraft}
              saveReview={saveReview}
              busy={busy}
              onPlan={() => setView("plan")}
              onPrinciple={(card) => { setOpenPrinciple(card); setView("principles"); }}
            />
          )}
          {view === "principles" && (
            <ValueProfileView
              state={appState}
              cards={filteredPrinciples}
              query={principleQuery}
              setQuery={setPrincipleQuery}
              category={principleCategory}
              setCategory={setPrincipleCategory}
              openCard={openPrinciple}
              setOpenCard={setOpenPrinciple}
              usageMap={buildPrincipleUsageMap(appState)}
            />
          )}
        </div>
      </main>

      <nav className="mobile-nav" aria-label="移动端主导航">
        {visibleNavItems.map((item) => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => setView(item.id)}><span>{item.short}</span><small>{item.label.replace("人生", "")}</small></button>)}
      </nav>

      {settingsOpen && <SettingsModal state={appState} user={user} onClose={() => setSettingsOpen(false)} onReset={() => { setSettingsOpen(false); setConfirmationRequest({ eyebrow:"RESET SYSTEM · 不可撤销", title:"确定清空当前人生系统吗？", description:"问卷、报告、路线、任务与复盘都会被清空，但当前档案和恢复码仍保留。", details:["清空后无法恢复当前内容","不会删除登录档案"], confirmLabel:"确认清空全部内容", tone:"danger", onConfirm:resetAll }); }} onExport={exportData} onLogout={logout} onDelete={() => { setSettingsOpen(false); setConfirmationRequest({ eyebrow:"DELETE ARCHIVE · 永久删除", title:"确定永久删除整个档案吗？", description:"问卷、报告、任务、复盘和恢复码都会永久失效。", details:["此操作无法撤销","删除后需要重新激活一个新档案"], confirmLabel:"确认永久删除", tone:"danger", onConfirm:deleteAccount }); }} />}
      {recoveryCode && <RecoveryModal code={recoveryCode} onClose={() => setRecoveryCode("")} />}
      {analysisWaiting && <AnalysisWaitingOverlay key={`${analysisWaitingMode}-${analysisPhase}`} mode={analysisWaitingMode} phase={analysisPhase} />}
      {rewardEvent && <RewardOverlay reward={rewardEvent} onClose={() => setRewardEvent(null)} />}
      {confirmationRequest && <ConfirmActionModal request={confirmationRequest} onCancel={()=>setConfirmationRequest(null)} onConfirm={()=>{ const action=confirmationRequest.onConfirm; setConfirmationRequest(null); void action(); }} />}
    </div>
  );
}

function RestartProtocolTransition({ userName, hasArchive }: { userName:string; hasArchive:boolean }) {
  const stages = hasArchive
    ? ["身份权限已验证", "个人证据已同步", "人生档案已恢复"]
    : ["身份权限已验证", "重启协议已建立", "个人系统已解锁"];
  return <div className="restart-protocol-transition" role="status" aria-live="polite">
    <div className="protocol-grid"/><div className="protocol-scan"/>
    <div className="protocol-orbit"><i/><i/><i/><div className="protocol-core"><span>R</span><small>RESTART</small></div></div>
    <div className="protocol-copy">
      <span className="panel-kicker">RESTART PROTOCOL · 进入个人系统</span>
      <h2>{userName || "探索者"}，你的选择从现在开始留下证据。</h2>
      <p>这里不替你许愿，也不替你决定；系统会认真记录你如何理解自己、选择道路并接触现实。</p>
      <div>{stages.map((stage,index)=><span key={stage} style={{"--step":index} as React.CSSProperties}><i>✓</i><b>{stage}</b></span>)}</div>
      <small>请认真回答，但不需要一次就把自己说清楚。</small>
    </div>
  </div>;
}

function LoginScreen({ onAuthenticated, initialError }: { initialError:string; onAuthenticated:(user:RestartUser, recoveryCode?:string) => Promise<void> }) {
  const [mode, setMode] = useState<"activate" | "recover">("activate");
  const [displayName, setDisplayName] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [recoverCode, setRecoverCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);

  async function submit() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetchApi("/api/session", {
        method:"POST", headers:{ "Content-Type":"application/json" },
        body:JSON.stringify(mode === "activate" ? { action:"login", displayName, avatar:"male", accessCode } : { action:"recover", recoveryCode:recoverCode }),
      });
      const result = await readApiJson<{ authenticated?:boolean; user?:RestartUser; recoveryCode?:string; error?:string }>(response, "登录服务没有返回可读取的结果");
      if (!response.ok || !result.user) throw new Error(result.error || "激活失败");
      await onAuthenticated(result.user, result.recoveryCode);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "系统暂时无法激活，请稍后重试。");
    } finally { setBusy(false); }
  }

  return <main className="login-screen login-neutral">
    <div className="login-noise" /><div className="login-grid" /><div className="login-scan" />
    <div className="particle-field" aria-hidden="true">{Array.from({ length:28 }).map((_, index) => <i key={index} style={{ "--i":index } as React.CSSProperties} />)}</div>
    <section className="login-character-stage">
      <img className="login-character male" src="/characters/restart-awakening-male-v2.jpg" alt="男性人生重启角色操控成长路线系统" />
      <img className="login-character female" src="/characters/restart-awakening-female-v2.jpg" alt="女性人生重启角色启动个人成长系统" />
      <div className="character-hud"><span>PERSONA UNDEFINED</span><b>你的未来身份尚未被定义</b><small>先让经历、渴望与现实证据说话</small></div>
      <div className="orbit-hud orbit-login-a" /><div className="orbit-hud orbit-login-b" />
    </section>
    <section className="login-console">
      <div className="login-brand"><span className="brand-mark">R</span><div><b>人生重启 OS</b><small>RESTART YOUR LIFE · EVIDENCE FIRST</small></div></div>
      <div className="login-copy"><span className="panel-kicker">SYSTEM AWAKENING PROTOCOL</span><h1>不是替你决定一生，<br/><em>是找到下一条值得走的路。</em></h1><p>系统先理解你的现实、渴望、能力和行动证据，再给出多条具体人生道路。你亲手选择一种，用30天真实生活验证它。</p></div>
      <div className="login-stats"><span><b>10</b>个人模型</span><span><b>4</b>具体路线</span><span><b>30</b>天现实验证</span></div>
      <div className="login-mode"><button className={mode === "activate" ? "active" : ""} onClick={() => setMode("activate")}>首次激活</button><button className={mode === "recover" ? "active" : ""} onClick={() => setMode("recover")}>恢复档案</button></div>
      {mode === "activate" ? <div className="login-form">
        <label><span>系统称呼</span><input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="例如：阿泽（可留空）" maxLength={24} /></label>
        <label><span>系统激活码</span><input type="password" value={accessCode} onChange={(event) => setAccessCode(event.target.value)} placeholder="输入激活码" onKeyDown={(event) => event.key === "Enter" && void submit()} /></label>
      </div> : <div className="login-form"><label><span>档案恢复码</span><input value={recoverCode} onChange={(event) => setRecoverCode(event.target.value.toUpperCase())} placeholder="RO-XXX-XXX" onKeyDown={(event) => event.key === "Enter" && void submit()} /></label><p className="login-help">恢复码会把同一份诊断、路线、任务和复盘带到当前设备。</p></div>}
      {error && <div className="login-error">{error}</div>}
      <button className="login-activate" disabled={busy || (mode === "activate" ? !accessCode : !recoverCode)} onClick={() => void submit()}><span>{busy ? "SYSTEM LINKING…" : mode === "activate" ? "启动我的人生系统" : "恢复我的人生档案"}</span><i>→</i></button>
      <small className="login-boundary">非医疗、心理或命运诊断；系统只提供可修正的决策支持。</small>
    </section>
  </main>;
}

function ConfirmActionModal({ request, onCancel, onConfirm }: { request:ConfirmationRequest; onCancel:()=>void; onConfirm:()=>void }) {
  useEffect(() => {
    const handleKey = (event:KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) onConfirm();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onCancel,onConfirm]);
  return <div className="modal-backdrop decision-backdrop" role="presentation" onMouseDown={(event)=>event.target===event.currentTarget&&onCancel()}>
    <article className={`decision-modal ${request.tone || "decision"}`} role="dialog" aria-modal="true" aria-labelledby="decision-title">
      <div className="decision-core" aria-hidden="true"><i/><span>?</span></div>
      <span className="panel-kicker">{request.eyebrow}</span>
      <h2 id="decision-title">{request.title}</h2>
      <p>{request.description}</p>
      <div className="decision-details">{request.details.map((detail,index)=><div key={detail}><i>{String(index+1).padStart(2,"0")}</i><span>{detail}</span></div>)}</div>
      <div className="decision-actions"><button className="ghost" onClick={onCancel}>{request.cancelLabel || "返回再看看"}</button><button className={request.tone==="danger"?"danger-confirm":"primary"} onClick={onConfirm}>{request.confirmLabel}</button></div>
      <small>按 Esc 取消 · Ctrl/⌘ + Enter 确认</small>
    </article>
  </div>;
}

function RecoveryModal({ code, onClose }: { code:string; onClose:()=>void }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }
  return <div className="modal-backdrop recovery-backdrop"><article className="recovery-modal"><span className="panel-kicker">ARCHIVE KEY GENERATED</span><h2>保存你的档案恢复码</h2><p>换手机、清除浏览器数据或退出后，可以用它找回全部诊断与任务。系统不会再次完整展示。</p><button className="recovery-code" onClick={() => void copyCode()}>{code}<small>{copied ? "已复制" : copyFailed ? "复制失败，请手动保存上方恢复码" : "点击复制"}</small></button><label><input type="checkbox" checked={saved} onChange={(event) => setSaved(event.currentTarget.checked)} /> 我已经保存恢复码</label><button className="primary large" disabled={!copied && !saved} onClick={onClose}>进入我的系统</button></article></div>;
}

function LoadingScreen() {
  return <div className="loading-screen"><div className="loader-core">R</div><div><b>正在载入个人系统</b><small>连接诊断、原则与行动证据</small></div></div>;
}

function ModelRequiredState({ connected, onRetry }: { connected:boolean; onRetry:()=>void }) {
  return <section className="model-required-state"><div className="model-required-visual"><img src="/characters/restart-guide-v1.jpg" alt=""/><div className="model-offline-core"><i/><b>AI</b><span>REQUIRED</span></div></div><div><span className="panel-kicker">MODEL REQUIRED · 不再使用规则替代</span><h2>{connected ? "这份旧报告没有完成大模型推理" : "推理引擎尚未配置"}</h2><p>{connected ? "你的答案仍然完整保留，但旧版规则结果不会再参与路线或任务。请重新调用大模型；如果额度不足、Key失效或模型不可用，系统会直接说明原因。" : "系统不会生成规则版报告。配置模型后再继续，当前答案不会丢失。"}</p><div className="model-required-points"><span>不会静默降级</span><span>不会覆盖旧数据</span><span>失败原因直接显示</span></div><button className="primary" onClick={onRetry}>{connected ? "重新选择诊断档位并调用大模型" : "返回诊断，等待模型配置"}</button></div></section>;
}

function AnalysisWaitingOverlay({mode,phase}:{mode:AnalysisWaitingMode;phase:AnalysisPhase}) {
  const stages = mode === "routes"
    ? ["读取已确认的核心困境", "匹配书籍原则与反证", "生成4条具体道路", "审计价值交换与人物参照"]
    : mode === "planning"
      ? ["校验身份选择与现实边界", "生成主线身份行动", "生成支线与维持动作", "原子发布30天试运行"]
    : mode === "review"
      ? ["总结本周期现实证据", "校准个人模型与原则", "生成下一周期身份行动"]
      : analysisStages;
  const phaseStart = mode === "routes" && phase === "layers_primary" ? 1
    : mode === "routes" && phase === "layers_secondary" ? 2
      : mode === "routes" && phase === "model" ? 3
    : mode === "diagnosis" && phase === "layers_primary" ? 1
      : mode === "diagnosis" && phase === "layers_secondary" ? 2
        : mode === "diagnosis" && phase === "structure" ? 3
      : mode === "diagnosis" && phase === "model" ? 4
    : mode === "planning" && phase === "layers_primary" ? 1
      : mode === "planning" && (phase === "layers_secondary" || phase === "model") ? 2
        : mode === "planning" && phase === "tasks" ? 3
    : mode === "review" && phase === "recalibration" ? 1
      : mode === "review" && phase === "tasks" ? 2
        : 0;
  const [stage, setStage] = useState(phaseStart);
  useEffect(() => {
    const timer = window.setInterval(() => setStage((value) => Math.min(value + 1, stages.length - 1)), 2600);
    return () => window.clearInterval(timer);
  }, [stages.length]);
  return <div className="analysis-overlay" role="status" aria-live="polite">
    <div className="analysis-visual">
      <img src="/characters/restart-guide-v1.jpg" alt="人生重启系统原创引导角色" />
      <div className="scan-beam" />
      <div className="analysis-orbit orbit-one" /><div className="analysis-orbit orbit-two" />
      <div className="floating-node node-a">证据</div><div className="floating-node node-b">十模块</div><div className="floating-node node-c">反证</div>
    </div>
    <div className="analysis-copy">
      <span className="panel-kicker">{mode === "review" ? "REVIEW WORKFLOW · 可恢复复盘" : mode === "planning" ? "IDENTITY ACTIVATION · 可恢复任务生成" : "PERSON MODEL COMPILING"}</span>
      <h2>{mode === "routes" ? "正在推演你的可能人生" : mode === "planning" ? "正在生成你的身份行动" : mode === "review" ? "正在校准你的下一周期" : "正在建立你的个人系统"}</h2>
      <p>{mode === "routes" ? "这一步正在单独调用大模型，并使用你刚确认的核心困境、个人模型和原则卡重新生成路线；不是从固定职业列表套答案。" : mode === "planning" ? "系统正在逐项生成任务，把你选择的人生、每周时间、愿意承担的成本和禁止越过的边界落实到具体行动。" : mode === "review" ? "系统正在分阶段读取现实结果、校准原有判断并生成下一周期任务；每阶段完成后都会保存。" : "不是套模板，也不是给你贴标签。系统正在把问卷答案、真实经历和原则边界逐层交叉验证。"}</p>
      <div className="analysis-stage-list">{stages.map((item, index) => <div className={index === stage ? "active" : index < stage ? "done" : ""} key={item}><i>{index < stage ? "✓" : String(index + 1).padStart(2, "0")}</i><span>{item}</span></div>)}</div>
      <small>{mode === "routes" ? "路线生成失败会直接提示，不会切换到规则结果。" : mode === "planning" ? "每项任务完成后都会保存；网络波动时重新确认即可从未完成项继续，不会发布半套任务。" : mode === "review" ? "刷新后会恢复已经填写的复盘内容，不需要重写。" : phase === "evidence" ? "第一阶段完成后会保存证据；网络中断也不需要重填答案。" : phase === "layers_primary" || phase === "layers_secondary" ? "证据已保存，系统按维度组独立分析；完成一组就保存一组。" : phase === "structure" ? "八维分层已保存，正在综合跨维模式、反证和优先级。" : "证据与八维结构都已保存，正在生成报告表达；失败后可直接重试这一阶段。"}</small>
    </div>
  </div>;
}

type DiagnosisProps = {
  started: boolean; analysisDepth: AnalysisDepth; startDiagnosis:(depth:AnalysisDepth)=>void; appState: AppState; answers: Answers; completeness: number;
  currentQuestion: typeof questions[number]; questionIndex: number; currentSectionIndex: number; sectionPosition: number;
  questionsList: typeof questions;
  setAnswer: (value: string) => void; moveQuestion: (direction: 1 | -1) => void; setQuestionIndex: (value: number) => void;
  generateReport: () => void; saveAndExit: () => void; busy: boolean; fillDemo: () => void;
};

function DiagnosisView(props: DiagnosisProps) {
  const { started, analysisDepth, startDiagnosis, appState, completeness, currentQuestion, questionIndex, currentSectionIndex, sectionPosition, questionsList, setAnswer, moveQuestion, setQuestionIndex, generateReport, saveAndExit, busy, fillDemo, answers } = props;
  if (!started && appState.diagnosis && (appState.diagnosis.analysisRuntime?.status !== "success" || !appState.diagnosis.modelAnalysis)) {
    return <ModelRequiredState connected={appState.modelConnected} onRetry={()=>startDiagnosis(getAnalysisDepth(appState.answers))}/>;
  }
  if (!started && appState.diagnosis) {
    return <section className="dashboard-grid">
      <article className="hero-panel">
        <div className="hero-character"><img src="/characters/restart-guide-v1.jpg" alt="" /></div>
        <div className="hero-panel-content"><span className="panel-kicker">PERSON MODEL v4</span>
          <h2>系统已经形成第一版对你的理解</h2>
          <p>{appState.diagnosis.coreDilemma}</p>
          <div className="hero-stats"><div><b>{appState.diagnosis.completeness}%</b><span>信息完整度</span></div><div><b>{appState.completedTaskCount}</b><span>行动证据</span></div><div><b>10</b><span>个人模型模块</span></div></div>
          <div className="diagnosis-return-actions"><button className="primary" onClick={() => startDiagnosis(getAnalysisDepth(appState.answers))}>继续当前诊断</button><button className="ghost" onClick={() => startDiagnosis("deep")}>升级完整重启</button></div>
        </div>
      </article>
      <article className="system-flow">
        <span className="panel-kicker">SYSTEM LOOP</span><h3>这套系统如何理解你</h3>
        {["事实、行为与价值交叉验证","输出个人模型与具体道路","亲手选择一种候选人生","进行30天身份试运行","用价值证据决定继续或转向"].map((item, i) => <div key={item}><i>{i + 1}</i><span>{item}</span></div>)}
      </article>
    </section>;
  }
  if (!started) {
    return <section className="diagnosis-intro">
      <div className="intro-copy"><span className="panel-kicker">PERSON MODEL · 10 MODULES</span><h2>先理解你，<br/><em>再规划你。</em></h2><p>不是人格测试，也不会把约束、偏好和能力混成一个总分。系统通过现实事实、行为情境、价值取舍和历史证据，建立一份可以被行动修正的个人模型。</p>
        <div className="diagnosis-depth-picker">{(Object.keys(analysisDepthMeta) as AnalysisDepth[]).map((depth) => { const meta=analysisDepthMeta[depth]; return <button className={depth === "standard" ? "recommended" : ""} key={depth} onClick={() => startDiagnosis(depth)}><header><span>{meta.time}</span>{depth === "standard" && <i>推荐</i>}</header><h3>{meta.label}</h3><b>{meta.questions}</b><p>{meta.promise}</p><small>{meta.boundary}</small></button>; })}</div>
        <div className="intro-actions"><button className="ghost" onClick={fillDemo}>载入演示答案</button></div>
      </div>
      <div className="intro-character"><img src="/characters/restart-guide-v1.jpg" alt="人生重启系统原创角色" /><div><span>PERSONA LINKED</span><b>你的路线尚未被定义</b><small>完成诊断，解锁个人档案</small></div></div>
      <div className="dimension-orbit"><div className="orbit-core"><b>10</b><span>个人模型</span></div>{Object.values(dimensionLabels).map((label, i) => <span style={{ "--i": i } as React.CSSProperties} key={label}>{label}</span>)}</div>
      <div className="trust-strip"><div><b>3</b><span>种分析深度</span></div><div><b>12—45</b><span>道自适应题</span></div><div><b>60</b><span>本书原则卡</span></div><div><b>0</b><span>价值偏好高低分</span></div></div>
    </section>;
  }
  const answer = answers[currentQuestion.id] ?? "";
  const section = sectionMeta[currentQuestion.section];
  const guide = questionGuide(currentQuestion);
  const required = isCoreRequiredQuestion(currentQuestion);
  const answerQuality = evaluateAnswerQuality(currentQuestion, answer);
  return <section className="question-shell">
    <aside className="question-rail">
      <div className="overall-progress"><span>总进度</span><b>{completeness}%</b><div><i style={{ width: `${completeness}%` }} /></div></div>
      {sectionOrder.map((key, index) => {
        const sectionQs = questionsList.filter((q) => q.section === key); const done = sectionQs.filter((q) => answers[q.id]).length;
        const firstIndex = questionsList.findIndex((q) => q.section === key);
        return <button key={key} disabled={firstIndex < 0} className={index === currentSectionIndex ? "active" : ""} onClick={() => firstIndex >= 0 && setQuestionIndex(firstIndex)}><i>{index < currentSectionIndex || (sectionQs.length > 0 && done === sectionQs.length) ? "✓" : index + 1}</i><span><b>{sectionMeta[key].title}</b><small>{done}/{sectionQs.length} · {sectionMeta[key].subtitle}</small></span></button>;
      })}
    </aside>
    <article className="question-card">
      <div className="question-meta"><span>{analysisDepthMeta[analysisDepth].label} · {section.title} · {sectionPosition}/{questionsList.filter((q) => q.section === currentQuestion.section).length}</span><span className={required ? "required-badge" : "optional-badge"}>{required ? "关键必填" : "可选补充"}</span><span>{currentQuestion.dimension ? dimensionLabels[currentQuestion.dimension] : ""}</span></div>
      <div className="question-number">{currentQuestion.id}</div>
      <h2>{currentQuestion.prompt}</h2>
      {currentQuestion.hint && <p className="question-hint">{currentQuestion.hint}</p>}
      <div className="question-explainer">
        <details><summary>为什么问</summary><p>{guide.whyAsked}</p></details>
        <details><summary>怎么回答</summary><p>{guide.answerGuide}</p></details>
        <details><summary>参考示例</summary><p>{guide.example}</p></details>
      </div>
      {currentQuestion.type === "short" ? <>
        <div className="short-answer-coach"><b>回答模板</b><span>{guide.answerGuide}</span><small>{guide.example}</small></div>
        <textarea className={answerQuality.status === "needs_detail" ? "needs-detail" : ""} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={guide.example} rows={7} maxLength={600} />
        <div className={`answer-quality quality-${answerQuality.status}`}><span>{answerQuality.status === "ready" ? "✓ 可用于分析" : answerQuality.status === "empty" ? required ? "● 等待必填" : "○ 可选未填" : "△ 需要更具体"}</span><p>{answerQuality.message}</p><small>{answer.length}/600</small></div>
      </> : <><div className={`answer-options ${currentQuestion.type === "scale" ? "scale-options" : ""}`}>{currentQuestion.options?.map((option, i) => <button key={option.value} className={answer === option.value ? "selected" : ""} onClick={() => setAnswer(option.value)}><i>{currentQuestion.type === "scale" ? option.value : String.fromCharCode(65 + i)}</i><span>{option.label}</span>{answer === option.value && <b>已选</b>}</button>)}</div><div className={`answer-quality quality-${answerQuality.status}`}><span>{answerQuality.status === "ready" ? "✓ 已选择" : required ? "● 等待必填" : "○ 可选未填"}</span><p>{answerQuality.message}</p></div></>}
      <details className="question-rule"><summary>这道题如何参与分析</summary><p>单个答案不会生成标签；重要结论至少需要两类信息或一条真实行动证据支持。</p></details>
      <div className="question-actions"><button className="ghost" disabled={questionIndex === 0} onClick={() => moveQuestion(-1)}>上一题</button>{questionIndex < questionsList.length - 1 ? <button className="primary" onClick={() => moveQuestion(1)}>{!answer && !required ? "跳过此题（可选）" : "保存并进入下一题"}</button> : <button className="primary" disabled={busy} onClick={generateReport}>{busy ? "正在审计证据并建立个人模型…" : "检查必填项并生成报告"}</button>}</div>
      {questionIndex === questionsList.length - 1 && Object.keys(appState.answers ?? {}).length > 1 && <p className="answer-recovery-note">✓ 已恢复上次保存的答案，重新生成报告即可，不需要重填。</p>}
      <button className="text-action save-exit" disabled={busy} onClick={saveAndExit}>{busy ? "正在保存…" : "保存当前进度，稍后继续"}</button>
      {questionIndex < questionsList.length - 1 && completeness >= 70 && <button className="text-action" onClick={generateReport}>已有足够信息，先生成临时报告</button>}
    </article>
  </section>;
}

const radarVertices = [[50,4],[82,18],[96,50],[82,82],[50,96],[18,82],[4,50],[18,18]];

function DimensionRadar({ dimensions }: { dimensions: NonNullable<AppState["diagnosis"]>["dimensions"] }) {
  const points = dimensions.map((dimension, index) => {
    const [x, y] = radarVertices[index] ?? radarVertices[0];
    return `${50 + (x - 50) * dimension.score / 100}% ${50 + (y - 50) * dimension.score / 100}%`;
  }).join(",");
  return <div className="radar-wrap">
    <div className="radar-chart">
      <span className="radar-grid radar-grid-a" /><span className="radar-grid radar-grid-b" /><span className="radar-grid radar-grid-c" />
      <span className="radar-axis axis-a" /><span className="radar-axis axis-b" /><span className="radar-axis axis-c" /><span className="radar-axis axis-d" />
      <div className="radar-data" style={{ clipPath: `polygon(${points})` }} />
      {dimensions.map((dimension, index) => <div className={`radar-label radar-label-${index}`} key={dimension.key}><span>{dimension.label}</span><b>{dimension.score}</b></div>)}
      <div className="radar-core"><b>8D</b><span>底层信号</span></div>
    </div>
  </div>;
}

function PersonalModelPanel({ diagnosis }: { diagnosis: NonNullable<AppState["diagnosis"]> }) {
  const model = diagnosis.personalModel;
  if (!model) return null;
  const positionCopy = { left: "偏左", balanced: "阶段平衡", right: "偏右", unknown: "待确认" } as const;
  const scoredModes = new Set(["准备度", "证据矩阵"]);
  return <article className="personal-model-panel">
    <div className="section-heading">
      <div><span className="panel-kicker">PERSON MODEL v4 · P(t)</span><h3>当前版本的你，不是最终定义</h3></div>
      <span>{model.modules.length}个模块 · {model.evidenceQuality.strong}强 / {model.evidenceQuality.medium}中 / {model.evidenceQuality.weak}弱证据</span>
    </div>
    <p className="model-thesis">{model.thesis}</p>
    <div className="epistemic-grid">
      <div className="known"><span>KNOWN · 已知事实</span>{model.knownFacts.slice(0, 4).map((item) => <p key={item}>{item}</p>)}{!model.knownFacts.length && <p>暂时没有足够的中强证据。</p>}</div>
      <div className="hypothesis"><span>HYPOTHESIS · 当前假设</span>{model.hypotheses.slice(0, 4).map((item) => <p key={item}>{item}</p>)}</div>
      <div className="unknown"><span>UNKNOWN · 会改变结论的未知</span>{model.unknowns.slice(0, 4).map((item) => <p key={item}>{item}</p>)}{!model.unknowns.length && <p>当前关键字段已基本覆盖，仍需行动验证。</p>}</div>
    </div>
    <div className="preference-profile">
      <header><div><span className="panel-kicker">PREFERENCE PROFILE</span><h4>价值偏好不进入高低分</h4></div><small>偏好只用于路线适配与边界控制</small></header>
      <div>{model.preferences.map((axis) => <section key={axis.key}>
        <span>{axis.left}</span><div className={`preference-track position-${axis.position}`}><i /></div><span>{axis.right}</span>
        <b>{axis.label} · {positionCopy[axis.position]}</b><small>{axis.evidence}</small>
      </section>)}</div>
    </div>
    <div className="personal-module-grid">{model.modules.map((module, index) => {
      const showScore = typeof module.score === "number" && scoredModes.has(module.outputMode);
      return <details className={`module-${module.key}`} key={module.key}>
        <summary>
          <header><i>{String(index + 1).padStart(2, "0")}</i><span><small>{module.outputMode}</small><b>{module.label}</b></span><em>{module.confidence}置信度</em></header>
          <strong>{module.state}</strong>
          <p>{module.summary}</p>
          <span className="module-expand-label">查看证据与缺口</span>
        </summary>
        <div className="module-expanded">
          {showScore && <div className="module-signal"><b>{module.score}</b><span>当前证据快照<br/>不是能力上限</span></div>}
          {module.evidence.map((item) => <small key={item}><b>事实证据</b>{item}</small>)}
          {module.unknowns.map((item) => <small className="unknown-item" key={item}><b>关键未知</b>{item}</small>)}
        </div>
      </details>;
    })}</div>
  </article>;
}

function ReportView({ state, followUpAnswers, setFollowUpAnswers, refine, verdict, setVerdict, correction, setCorrection, notes, setNotes, confirm, busy, onPlan, onDiagnose, onPrinciple }: { state: AppState; followUpAnswers: Answers; setFollowUpAnswers: React.Dispatch<React.SetStateAction<Answers>>; refine: () => void; verdict: ReportConfirmation["verdict"]; setVerdict: (value: ReportConfirmation["verdict"]) => void; correction: string; setCorrection: (value: string) => void; notes: string; setNotes: (value: string) => void; confirm: () => void; busy: boolean; onPlan: () => void; onDiagnose: () => void; onPrinciple: (card: PrincipleCard) => void }) {
  const [reportSection, setReportSection] = useState<"overview" | "model" | "dimensions" | "evidence">("overview");
  const diagnosis = state.diagnosis;
  if (!diagnosis) return <EmptyState title="还没有诊断报告" text="先完成至少70%的诊断，系统才能基于证据生成结论。" action="开始诊断" onAction={onDiagnose} />;
  if (diagnosis.analysisRuntime?.status !== "success" || !diagnosis.modelAnalysis) return <ModelRequiredState connected={state.modelConnected} onRetry={onDiagnose}/>;
  const confirmationNeedsDetail = Boolean(diagnosis.confirmation && isVagueCoreStatement(diagnosis.confirmation.correctedDilemma));
  const routesReady = diagnosis.modelAnalysis.version === "analysis-v6" && (diagnosis.lifePossibilities?.length ?? 0) >= 4;
  const confirmationNeedsRouteRefresh = Boolean(diagnosis.confirmation && !routesReady);
  const cards = diagnosis.recommendations.flatMap((r) => r.principleIds.map((id) => principles.find((p) => p.id === id))).filter(Boolean) as PrincipleCard[];
  const sorted = [...diagnosis.dimensions].sort((a, b) => a.score - b.score);
  const weakest = sorted[0];
  const strongest = sorted[sorted.length - 1];
  const profile = diagnosis.modelAnalysis?.personalProfile ?? {
    codename: "路线觉醒者",
    archetype: `${diagnosis.dilemmaType}探索者`,
    currentLevel: "探索期 · Lv.1",
    profileSummary: diagnosis.modelNarrative || diagnosis.summary,
    coreStrength: diagnosis.strengths[0] || `${strongest.label}是当前相对优势`,
    primaryRisk: diagnosis.constraints[0] || diagnosis.uncertainties[0] || `${weakest.label}仍缺少现实证据`,
    nextUnlock: `完成一次能改善${weakest.label}的外部验证`,
  };
  const pain = diagnosis.modelAnalysis?.painProjection ?? {
    title: "如果继续维持现状",
    description: `未来6—12个月，当前“${weakest.label}”瓶颈可能继续消耗你的时间和选择空间。你未必会立刻遭遇巨大失败，但容易反复研究、犹豫或忙碌，却仍然缺少能改变判断的外部证据。`,
    signals: [`${weakest.label}长期没有新的行动证据`, "候选路线越来越多，但现实反馈仍然稀少", "对自己的判断越来越依赖情绪而非结果"],
  };
  const future = diagnosis.modelAnalysis?.futureProjection ?? {
    title: "如果完成第一轮重启",
    description: `第一轮重启不承诺彻底改变人生，但如果你围绕${weakest.label}完成30天现实验证，就可能把模糊焦虑变成一组可比较的证据，并开始调用${strongest.label}这一相对优势。`,
    signals: ["拥有至少一条来自真实对象或结果的反馈", "知道下一阶段应该继续、转向还是停止", "任务强度与现实时间、精力和边界开始匹配"],
  };
  const evidenceCount = diagnosis.modelAnalysis?.evidenceLedger.length ?? diagnosis.dimensions.flatMap((item) => item.evidence).length;
  const reportSections = [
    { id: "overview" as const, label: "30秒速览", meta: "结论与优先级" },
    { id: "model" as const, label: "个人模型", meta: "10个模块" },
    { id: "dimensions" as const, label: "八维分析", meta: "信号与解释" },
    { id: "evidence" as const, label: "证据审计", meta: `${evidenceCount}条线索` },
  ];
  return <section className="report-page">
    <header className="report-reading-header">
      <div><span className="panel-kicker">DIAGNOSIS READING MODE</span><h2>先看结论，需要时再展开依据</h2></div>
      <div className="report-state-tags"><span className="tag fact">{diagnosis.completeness}% 信息充分度</span><span className="tag hypothesis">{diagnosis.confidence ?? "中"}置信度</span><span className="tag action">{weakest.label}优先</span></div>
    </header>
    <nav className="report-section-nav" aria-label="报告分区">
      {reportSections.map((item) => <button className={reportSection === item.id ? "active" : ""} key={item.id} onClick={() => setReportSection(item.id)}><b>{item.label}</b><small>{item.meta}</small></button>)}
    </nav>

    {reportSection === "overview" && <div className="report-section report-overview-section">
    <article className="report-command-center">
      <div className="profile-portrait"><img src="/characters/restart-guide-v1.jpg" alt="你的系统人物档案形象" /><div className="portrait-scan" /><span>PROFILE SYNCHRONIZED</span></div>
      <div className="profile-main">
        <span className="panel-kicker">PERSONAL DOSSIER · {diagnosis.dilemmaType}</span>
        <div className="profile-title"><div><small>系统代号</small><h2>{profile.codename}</h2></div><span>{profile.currentLevel}</span></div>
        <b className="profile-archetype">{profile.archetype}</b>
        <p>{profile.profileSummary}</p>
        <div className="profile-facts"><div><span>核心优势</span><b>{profile.coreStrength}</b></div><div><span>主要风险</span><b>{profile.primaryRisk}</b></div><div><span>下一解锁</span><b>{profile.nextUnlock}</b></div></div>
      </div>
      <div className="profile-radar"><RadarSummary diagnosis={diagnosis} /><DimensionRadar dimensions={diagnosis.dimensions} /></div>
    </article>

    <article className="report-hero"><div><span className="panel-kicker">CORE DIAGNOSIS · {diagnosis.confidence ?? "中"}置信度</span><h2>{diagnosis.coreDilemma}</h2><p>{diagnosis.modelNarrative || diagnosis.summary}</p><div className="diagnosis-tags"><span className="tag fact">事实与行为交叉验证</span><span className="tag hypothesis">机制仍可被修正</span><span className="tag action">下一步：{profile.nextUnlock}</span></div></div><div className="confidence-gauge"><b>{diagnosis.completeness}%</b><span>信息完整度</span><small>{evidenceCount} 条证据线索</small></div></article>

    <PrincipleKernelPanel state={state} onPrinciple={onPrinciple}/>

    <div className="projection-grid">
      <article className="projection-card pain"><span className="projection-index">PATH 00</span><div><small>INERTIA PROJECTION</small><h3>{pain.title}</h3><p>{pain.description}</p>{pain.signals.map((signal) => <span key={signal}>{signal}</span>)}</div></article>
      <article className="projection-card future"><span className="projection-index">PATH 01</span><div><small>RESTART PROJECTION</small><h3>{future.title}</h3><p>{future.description}</p>{future.signals.map((signal) => <span key={signal}>{signal}</span>)}</div></article>
    </div>
    {diagnosis.modelAnalysis && <article className="ai-analysis-overview"><div className="section-heading"><div><span className="panel-kicker">SYSTEM REASONING · {diagnosis.modelAnalysis.version}</span><h3>分层个人模型</h3></div><span>{diagnosis.modelAnalysis.evidenceLedger.length}条证据</span></div><div className="analysis-stage"><div><small>当前阶段</small><b>{diagnosis.modelAnalysis.currentStage}</b></div><div><small>核心机制假设</small><b>{diagnosis.modelAnalysis.coreMechanism}</b></div></div><div className="priority-ladder">{diagnosis.modelAnalysis.priorityOrder.map((item) => <div key={item.rank}><i>{item.rank}</i><span><b>{item.focus}</b><small>{item.reason}</small><em>成功信号：{item.successSignal}</em></span></div>)}</div></article>}
    </div>}

    {reportSection === "model" && <div className="report-section"><PersonalModelPanel diagnosis={diagnosis} />
    {diagnosis.modelAnalysis?.crossPatterns?.length ? <article className="pattern-panel"><span className="panel-kicker">CROSS-DIMENSION PATTERNS</span><h3>跨维度重复模式</h3><div className="pattern-grid">{diagnosis.modelAnalysis.crossPatterns.map((pattern) => <details key={pattern.name}><summary><b>{pattern.name}</b><span className="tag hypothesis">待验证模式</span><p>{pattern.description}</p></summary><small>风险：{pattern.risk}</small><em>杠杆点：{pattern.leverage}</em><div className="pattern-evidence">{pattern.evidence.map((item) => <span key={item}>{item}</span>)}</div></details>)}</div></article> : null}
    {diagnosis.modelAnalysis?.strengthsWithConditions?.length ? <article className="conditional-strengths"><span className="panel-kicker">CONDITIONAL STRENGTHS</span><h3>优势不是标签，要看成立条件</h3>{diagnosis.modelAnalysis.strengthsWithConditions.map((item) => <details key={item.strength}><summary><b>{item.strength}</b><span className="tag action">条件优势</span></summary><span>成立条件：{item.condition}</span><small>{item.evidence.join("；")}</small></details>)}</article> : null}
    </div>}

    {reportSection === "dimensions" && <div className="report-section">
    <article className="dimension-overview">
      <div className="section-heading"><div><span className="panel-kicker">8 DIAGNOSTIC SIGNALS</span><h3>底层分析信号</h3></div><span>价值偏好不进入分数；约束只用于控制计划风险</span></div>
      <div className="dimension-bars">{diagnosis.dimensions.map((dimension) => <div key={dimension.key}><header><span>{dimension.label}</span><b>{dimension.score}</b></header><div><i style={{ width: `${dimension.score}%` }} /></div><small>{dimension.level}</small></div>)}</div>
    </article>
    <div className="detail-divider"><span>DIAGNOSTIC SIGNALS BELOW</span><b>以下八组信号服务于个人模型，不代表人的价值或能力上限</b></div>
    <div className="dimension-grid">{diagnosis.dimensions.map((dimension) => <details key={dimension.key}><summary><header><span>{dimension.label}</span><b>{dimension.score}</b></header><div className="meter"><i style={{ width: `${dimension.score}%` }} /></div><div className="dimension-card-summary"><strong className={`level level-${dimension.level}`}>{dimension.level}</strong><p>{dimension.modelInterpretation || dimension.summary}</p></div>{dimension.modelPrinciples?.length ? <div className="dimension-principle-strip">{dimension.modelPrinciples.map((id) => { const card=principles.find((item)=>item.id===id); return card?<span key={id}><img src={`/book-covers/${id}.jpg`} alt=""/><b>{card.book}</b></span>:null; })}</div>:null}<span className="module-expand-label">展开完整证据、反证与原则</span></summary><div className="dimension-card-detail">{dimension.modelPrinciples?.length ? <div className="dimension-books">{dimension.modelPrinciples.map((id) => { const card=principles.find((item)=>item.id===id); return card?<button type="button" key={id} onClick={()=>onPrinciple(card)}><b>{card.book}</b><span>{card.principle}</span></button>:null; })}</div> : null}{dimension.evidence.length ? dimension.evidence.map((e) => <small key={e}><b>事实证据</b>{e}</small>) : <small>当前证据不足，暂按中性值处理。</small>}{dimension.modelHypotheses?.map((item) => <small className="hypothesis" key={item}><b>待验证</b>{item}</small>)}</div></details>)}</div>
    </div>}

    {reportSection === "evidence" && <div className="report-section">
    {diagnosis.modelAnalysis?.evidenceLedger?.length ? <article className="evidence-ledger-panel"><div className="section-heading"><div><span className="panel-kicker">EVIDENCE LEDGER</span><h3>模型具体依据了什么</h3></div><span>{diagnosis.modelAnalysis.evidenceLedger.length}条可追溯线索</span></div><div className="evidence-ledger-list">{diagnosis.modelAnalysis.evidenceLedger.map((item, index) => <details key={`${item.claim}-${index}`}><summary><span className={`tag evidence-${item.strength}`}>{item.strength}证据</span><span className="tag neutral">{item.type}</span><b>{item.claim}</b></summary><small>来源题目：{item.sourceIds.join("、")}</small></details>)}</div></article> : null}
    <div className="report-columns"><article><span className="panel-kicker">RELATIVE STRENGTHS</span><h3>可调用的优势</h3>{diagnosis.strengths.map((item) => <p className="bullet good" key={item}>{item}</p>)}</article><article><span className="panel-kicker">CONSTRAINTS & UNKNOWN</span><h3>边界与待验证项</h3>{[...diagnosis.constraints, ...diagnosis.uncertainties].map((item) => <p className="bullet warn" key={item}>{item}</p>)}</article></div>
    {(diagnosis.conflicts ?? []).length > 0 && <article className="conflict-panel"><div className="section-heading"><div><span className="panel-kicker">CROSS VALIDATION</span><h3>系统发现的矛盾，不急着替你解释</h3></div><span>{diagnosis.conflicts.length}个关键冲突</span></div><div className="conflict-grid">{diagnosis.conflicts.map((item) => <div key={item.id}><b>{item.title}</b><p>{item.evidence}</p></div>)}</div></article>}
    {(diagnosis.followUps ?? []).some((item) => !item.answered) && <article className="followup-panel"><span className="panel-kicker">DYNAMIC FOLLOW-UP</span><h3>只追问会改变结论的问题</h3>{diagnosis.followUps.filter((item) => !item.answered).map((item) => <label key={item.id}><span>{item.prompt}</span><small>{item.reason}</small><textarea rows={3} value={followUpAnswers[item.id] ?? ""} onChange={(e) => setFollowUpAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))} placeholder="请用最近一次真实经历回答，而不是理想状态。" /></label>)}<button className="ghost" disabled={busy} onClick={refine}>{busy ? "正在重新分析…" : "提交追问，更新报告"}</button></article>}
    </div>}

    {getAnalysisDepth(state.answers) === "quick" ? <article className="analysis-upgrade-gate"><div><span className="panel-kicker">QUICK SCAN COMPLETE</span><h3>你已经找到一个主要卡点，暂时还不能据此规划整个人生</h3><p>快速扫描只用了12道核心题。继续深度诊断后，系统会补齐现实约束、行为矛盾和路径证据；已有答案全部保留。</p></div><button className="primary" onClick={onDiagnose}>升级深度诊断</button></article> : <article className="confirmation-panel">
      <div><span className="panel-kicker">HUMAN CORRECTION</span><h3>{diagnosis.confirmation && !confirmationNeedsDetail && routesReady ? "你已经确认这版个人模型" : "先判断准确度，再明确核心困境"}</h3><p>“准确度”只评价系统是否理解了你；真正进入人生路线规划的，是右侧单独确认的核心困境。</p>{confirmationNeedsDetail && <div className="inline-warning">上次确认的是“{diagnosis.confirmation?.correctedDilemma}”，它无法支撑个性化路线。请重新填写右侧「核心困境确认」。</div>}{confirmationNeedsRouteRefresh && !confirmationNeedsDetail && <div className="inline-warning">这份旧档案还没有基于你确认后的困境单独调用大模型生成路线。请在右侧重新确认一次，系统会运行最新路线推理。</div>}</div>
      {diagnosis.confirmation && !confirmationNeedsDetail && routesReady ? <div className="confirmed-state"><b>已确认 · {diagnosis.confirmation.verdict === "accurate" ? "基本准确" : diagnosis.confirmation.verdict === "partial" ? "部分准确" : "已纠正"}</b><p>{diagnosis.confirmation.correctedDilemma}</p><button className="primary" onClick={onPlan}>进入共同规划</button></div> : <div className="confirmation-form">
        <div className="field-title"><span>① 这份系统判断有多准确？</span><small>这里只选择准确度，不是在填写核心困境。</small></div>
        <div className="verdict-options">{([['accurate','基本准确'],['partial','部分准确'],['inaccurate','不准确']] as const).map(([value,label]) => <button className={verdict === value ? "selected" : ""} key={value} onClick={() => setVerdict(value)}>{label}</button>)}</div>
        <label className="core-dilemma-field"><span>② 核心困境确认 <b>规划必填</b></span><small>这是后续大模型生成人生道路的直接前提。即使选择“基本准确”，也需要明确确认一次。</small><div className="system-dilemma-reference"><em>系统当前判断</em><p>{diagnosis.coreDilemma}</p><button type="button" onClick={()=>setCorrection(diagnosis.coreDilemma)}>使用上方系统判断</button></div><textarea rows={5} value={correction} onChange={(e) => setCorrection(e.target.value)} placeholder="请写清：我在什么场景反复遇到什么问题，它已经造成什么影响，我最想先改变哪一部分。"/></label>
        <label className="optional-notes-field"><span>③ 其他补充 <small>可选</small></span><textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="还有哪些判断、现实边界或愿望需要系统记住？"/></label>
        <button className="primary" disabled={busy} onClick={confirm}>{busy ? "正在调用大模型生成路线…" : "确认核心困境并生成可能人生"}</button>
      </div>}
    </article>}
    <article className="recommendation-panel"><div><span className="panel-kicker">FIRST INTERVENTION</span><h3>接下来不是“学更多”，而是先完成共同规划</h3><p>报告只负责理解你。系统会在你确认路线、30天结果和投入边界之后，才生成今日主线与支线任务。</p></div><div className="mini-principles">{cards.slice(0, 3).map((card) => <span key={card.id}><b>{card.book}</b><small>{card.principle}</small></span>)}</div><button className="ghost" onClick={onDiagnose}>返回补充原始答案</button></article>
  </section>;
}

function RadarSummary({ diagnosis }: { diagnosis: NonNullable<AppState["diagnosis"]> }) {
  const low = [...diagnosis.dimensions].sort((a, b) => a.score - b.score)[0];
  const high = [...diagnosis.dimensions].sort((a, b) => b.score - a.score)[0];
  return <div className="radar-summary"><div><span>优势峰值</span><b>{high.label} · {high.score}</b></div><div><span>优先修复</span><b>{low.label} · {low.score}</b></div><div><span>置信等级</span><b>{diagnosis.confidence}</b></div></div>;
}

function IdentityPulse({state,onAction,onJourney}:{state:AppState;onAction:()=>void;onJourney:()=>void}) {
  const [now] = useState(() => Date.now());
  const willingness=state.willingness!;
  const started=willingness.trialStartedAt ? new Date(willingness.trialStartedAt).getTime() : now;
  const day=Math.max(1,Math.min(30,Math.floor((now-started)/86400000)+1));
  const possibility=state.diagnosis?.lifePossibilities?.find((item)=>item.id===willingness.selectedPossibilityId) ?? possibilityById(willingness.selectedPossibilityId);
  const scene=goalScenes[willingness.goalScene || possibility?.goalScene || "business"] ?? goalScenes.business;
  const done=state.tasks.filter((task)=>task.status==="done");
  const valueCount=done.filter((task)=>task.evidenceAssessment?.valueEvidence==="已创造价值").length;
  const lastEvidence=Math.max(started,...done.map((task)=>new Date(task.completedAt || task.createdAt).getTime()));
  const stalled=Math.floor((now-lastEvidence)/86400000)>=3;
  const progress=Math.max(3,Math.min(100,Math.round((day/30)*45 + Math.min(done.length,10)*4 + valueCount*5)));
  return <section className="identity-pulse"><div className="identity-pulse-image"><img src={scene.image} alt=""/><div className="pulse-shimmer"/></div><div className="identity-pulse-main"><span>当前试运行身份 · DAY {String(day).padStart(2,"0")}/30</span><b>{willingness.trialIdentity}</b><div><i style={{width:`${progress}%`}}/></div></div><div className="identity-pulse-proof"><small>现实证据</small><b>{done.length}</b><span>价值反馈 {valueCount}</span></div><button onClick={onJourney}>查看未来</button><button className="primary" onClick={onAction}>今日身份行动</button>{stalled&&<div className="stall-pulse"><span>你的未来没有消失，只是连续3天没有新增证据。</span><button onClick={onAction}>用10分钟重新连接</button></div>}</section>;
}

function PublicPathGallery({ sceneId, pathId, answers, preferredCaseIds=[] }: { sceneId:string; pathId:string; answers:Answers; preferredCaseIds?:string[] }) {
  const ranked = publicPathCases.map((item) => ({ item, score:45 + (preferredCaseIds.includes(item.id) ? 30 : 0) + (item.scenes.includes(sceneId) ? 18 : 0) + (item.pathIds.includes(pathId) ? 12 : 0) + (item.startTags.includes(answers.F01) ? 10 : 0) })).sort((a,b) => b.score-a.score).slice(0,4);
  const [selectedId,setSelectedId] = useState(ranked[0]?.item.id ?? "lei-jun");
  const selected = ranked.find((entry) => entry.item.id === selectedId) ?? ranked[0];
  if (!selected) return null;
  return <article className="public-path-lab"><div className="public-path-heading"><div><span className="panel-kicker">PUBLIC PATH LAB · 这条路线的人物参照</span><h3>借鉴他们的转折机制，不复制成功结果</h3><p>优先展示模型为当前路线选择的参照，再比较起点、能力资产、真实工作与风险方式；人物热度不参与适合度判断。</p></div><div className="path-fit-score"><b>{selected.score}</b><span>结构相似度</span><small>不是成功率</small></div></div><div className="public-path-layout"><div className="public-path-tabs">{ranked.map(({item,score}) => <button className={selected.item.id === item.id ? "selected" : ""} key={item.id} onClick={() => setSelectedId(item.id)}><i>{item.name.slice(0,1)}</i><span><b>{item.name}</b><small>{item.domain} · 相似度{score}</small></span></button>)}</div><div className="public-path-detail"><header><div><span>{selected.item.domain}</span><h4>{selected.item.pattern}</h4></div><a href={selected.item.sourceUrl} target="_blank" rel="noreferrer">查看公开来源 ↗</a></header><div className="case-timeline">{selected.item.timeline.map((node,index) => <div key={`${node.year}-${index}`}><i>{index+1}</i><span><b>{node.year}</b><p>{node.event}</p></span></div>)}</div><div className="path-transfer-grid"><div><small>可以借鉴</small><p>{selected.item.transferable}</p></div><div><small>不能照抄</small><p>{selected.item.nonTransferable}</p></div></div><footer>来源：{selected.item.sourceLabel}。无肖像、声音、虚拟分身或代言暗示；人物事实仅作路径研究。</footer></div></div></article>;
}

function RouteVisionMap({ pathId, sceneId, answers, currentState, preferredCaseIds }: { pathId: string; sceneId: string; answers:Answers; currentState:string; preferredCaseIds?:string[] }) {
  const route = pathVisuals[pathId] ?? pathVisuals["path-expert"];
  const visual = goalScenes[sceneId] ?? goalScenes.business;
  const [activeStage, setActiveStage] = useState(1);
  const stage = visual.checkpoints[activeStage];
  return <article className="route-vision">
    <div className="route-cinema">
      <img className="goal-scene-image" src={visual.image} alt={`${visual.label}目标场景示意`} />
      <div className="cinema-scan" />
      <div className="route-vision-copy">
        <span className="panel-kicker">30天决策周期 · 90天状态远景</span>
        <small>目标场景 · {visual.label}　/　执行方法 · {route.stages[3].identity}</small>
        <h2>{visual.destination}</h2>
        <p>{visual.destinationDetail}</p>
        <div className="destination-assets">{visual.assets.map((asset) => <span key={asset}>{asset}</span>)}</div>
        <em className="scene-license">这是基于目标生成的状态示意，不是结果承诺</em>
      </div>
    </div>
    <div className="life-state-compare"><div className="state-frame current"><div className="state-frame-image"><img src={visual.image} alt="" /></div><span>当前状态</span><h3>困境仍在占用注意力</h3><p>{currentState}</p></div><i className="state-transition">→</i><div className="state-frame future"><div className="state-frame-image"><img src={visual.image} alt="" /></div><span>90天可验证状态</span><h3>{visual.checkpoints[3].identity}</h3><p>{visual.checkpoints[3].proof}</p></div></div>
    <div className="state-cockpit">{visual.assets.map((asset,index) => <div key={asset}><i>{index === 0 ? "◆" : index === 1 ? "◎" : "↗"}</i><span><small>{index === 0 ? "可见成果" : index === 1 ? "现实关系" : "可复用系统"}</small><b>{asset}</b></span></div>)}</div>
    <section className="global-route-map always-visible">
      <div className="route-map-title"><div><span className="panel-kicker">GLOBAL ROUTE · 整体链路</span><h3>每个节点都回答：做完后，我的生活具体哪里不一样？</h3></div><span>点击节点切换状态</span></div>
      <div className="route-map-expanded"><div className="route-node-track">
        <i className="route-energy-line" />
        {visual.checkpoints.map((item, index) => <button className={`${activeStage === index ? "active" : ""} ${index < activeStage ? "passed" : ""}`} key={item.range} onClick={() => setActiveStage(index)}><i>{index < activeStage ? "✓" : index + 1}</i><span>{item.range}</span><b>{item.identity}</b></button>)}
      </div>
      <div className="stage-inspector"><div className="stage-visual"><b>0{activeStage+1}</b><span>{stage.range}</span></div><div><span>{stage.identity}</span><h4>{stage.title}</h4><p>{stage.proof}</p><small>没有对应证据就不会自动升级，也不会因为打卡自动获得身份。</small></div></div>
      </div>
    </section>
    <PublicPathGallery sceneId={sceneId} pathId={pathId} answers={answers} preferredCaseIds={preferredCaseIds} />
  </article>;
}

function PlanView({ state, paths, willingness, setWillingness, save, busy, onDiagnose, onPrinciple }: { state: AppState; paths: ReturnType<typeof buildPathOptions> | null; willingness: Willingness; setWillingness: React.Dispatch<React.SetStateAction<Willingness>>; save: () => void; busy: boolean; onDiagnose: () => void; onPrinciple: (card: PrincipleCard) => void }) {
  if (!state.diagnosis || !paths) return <EmptyState title="先分析，再规划" text="人生路径必须在诊断报告和改变意愿确认之后出现。" action="完成诊断" onAction={onDiagnose} />;
  if (state.diagnosis.analysisRuntime?.status !== "success" || !state.diagnosis.modelAnalysis) return <ModelRequiredState connected={state.modelConnected} onRetry={onDiagnose}/>;
  if (state.diagnosis.modelAnalysis.version !== "analysis-v6") return <ModelRequiredState connected={state.modelConnected} onRetry={onDiagnose}/>;
  if (!state.diagnosis.confirmation) return <EmptyState title="先确认系统是否理解了你" text="规划会继承诊断中的假设。请先在报告页纠正并确认核心困境。" action="返回诊断报告" onAction={onDiagnose} />;
  if (isVagueCoreStatement(state.diagnosis.confirmation.correctedDilemma)) return <EmptyState title="核心困境还没有说清" text="“不太清楚”无法支撑个性化路线。请回到报告页，补充一个真实场景并重新确认。" action="回报告重新校准" onAction={onDiagnose} />;
  const possibilities = state.diagnosis.lifePossibilities ?? [];
  if (possibilities.length < 4) return <ModelRequiredState connected={state.modelConnected} onRetry={onDiagnose}/>;
  const selectedPossibility = possibilities.find((item)=>item.id===willingness.selectedPossibilityId) ?? possibilities[0];
  const selectedPathId = willingness.selectedPath || selectedPossibility?.mechanismPathId || paths.options[0]?.id || "path-expert";
  const selectedGoalScene = willingness.goalScene || selectedPossibility?.goalScene || inferGoalScene({ ...state, willingness });
  const suggestedGoalScene = inferGoalScene({ ...state, willingness });
  const matchedScene = goalScenes[selectedGoalScene] ?? goalScenes.business;
  const stageStrategy = lifeStageStrategy(state.answers.F01);
  const blueprint = buildActionBlueprint({ ...willingness, goalScene: selectedGoalScene });
  const outcomeError = willingness.thirtyDayOutcome ? validateThirtyDayOutcome(willingness.thirtyDayOutcome) : null;
  const planningChecks = [
    { label: "激活身份", done: Boolean(willingness.selectedPossibilityId) },
    { label: "定义结果", done: Boolean(willingness.thirtyDayOutcome.trim()) },
    { label: "接受成本", done: willingness.acceptedCosts.length > 0 },
    { label: "设置边界", done: willingness.boundaries.length > 0 },
  ];
  const togglePlanningItem = (key: "acceptedCosts" | "boundaries", value: string) => {
    setWillingness((previous) => ({
      ...previous,
      [key]: previous[key].includes(value) ? previous[key].filter((item) => item !== value) : [...previous[key], value],
    }));
  };
  const selectPossibility = (item:(typeof possibilities)[number]) => setWillingness((previous)=>({
    ...previous,
    selectedPossibilityId:item.id,
    selectedPath:item.mechanismPathId,
    goalScene:item.goalScene,
    trialIdentity:item.identity,
    valueHypothesis:item.valueHypothesis,
    thirtyDayOutcome:previous.thirtyDayOutcome || item.thirtyDayTrial,
  }));
  return <section className="plan-page">
    <article className="plan-intro possibility-intro"><span className="panel-kicker">POSSIBLE SELF UNIVERSE · 可能人生宇宙</span><h2>你不需要立刻决定一生，<br/>先选择一种人生，真实生活30天。</h2><p>比较以下具体道路。内在匹配表示是否回应你的渴望；当前可达表示能力、时间和现实承载，它们都不是成功率。</p>{state.diagnosis.modelAnalysis?.routeAdvice && <blockquote className="route-advice"><b>系统路线判断</b><span>{state.diagnosis.modelAnalysis.routeAdvice}</span></blockquote>}</article>
    <article className="stage-strategy"><div><span className="panel-kicker">LIFE STAGE STRATEGY</span><h3>{stageStrategy.label}</h3></div><div><small>试错原则</small><b>{stageStrategy.principle}</b></div><div><small>优先资源</small><b>{stageStrategy.resources}</b></div><div><small>风险边界</small><b>{stageStrategy.risk}</b></div></article>
    <section className="possibility-universe"><div className="possibility-orbit" aria-hidden="true"><i/><i/><i/><b>YOU</b></div><div className="possibility-heading"><span>比较日常、代价和验证方式</span><b>{possibilities.length} 种已发现可能</b></div><div className="possibility-grid">{possibilities.map((item,index)=>{const scene=goalScenes[item.goalScene] ?? goalScenes.business;const selected=item.id===selectedPossibility?.id;return <button key={item.id} className={`possibility-card ${item.category} ${selected?"selected":""}`} onClick={()=>selectPossibility(item)}><div className="possibility-image"><img src={scene.image} alt=""/><div className="possibility-scan"/><span>{item.category==="main"?"现实主线":item.category==="latent"?"潜能路线":item.category==="wild"?"狂野可能":"惯性提醒"}</span><b>0{index+1}</b></div><div className="possibility-copy"><small>{item.domain}</small><h3>{item.title}</h3><p>{item.identity}</p><div className="dual-fit"><span><i style={{width:`${item.alignmentScore}%`}}/><b>内在匹配 {item.alignmentScore}</b></span><span><i style={{width:`${item.readinessScore}%`}}/><b>当前可达 {item.readinessScore}</b></span></div><div className="future-glimpse"><small>30天后可能看见</small><b>{item.futureState.assets.slice(0,2).join(" · ")}</b></div><div className="route-principle-covers">{item.principleIds?.slice(0,3).map((id)=><span key={id}><img src={`/book-covers/${id}.jpg`} alt=""/>{principles.find((card)=>card.id===id)?.book}</span>)}</div><small className="route-reference-count">人物参照 {item.publicCaseIds.length} · {item.principleIds?.length ?? 0}条原则共同推导</small></div>{selected&&<em>身份待激活</em>}</button>})}</div></section>
    {selectedPossibility && <article className="identity-preview"><div className="identity-preview-scene"><img src={matchedScene.image} alt=""/><div className="identity-portal"><i/><span>30 DAYS</span><b>{selectedPossibility.identity}</b></div></div><div className="identity-preview-copy"><span className="panel-kicker">IDENTITY RESIDENCY · 身份试运行</span><h2>从今天开始，先按这种人的方式生活。</h2><p className="route-fit-reason">{selectedPossibility.whyItMayFit}</p><div className="route-evidence-audit"><div><small>为什么值得试</small>{selectedPossibility.desireEvidence.map((item)=><span key={item}>＋ {item}</span>)}</div><div><small>仍然可能不适合</small>{selectedPossibility.counterEvidence.length ? selectedPossibility.counterEvidence.map((item)=><span key={item}>－ {item}</span>) : <span>－ 暂无强反证，仍需现实验证</span>}</div></div><div className="identity-preview-facts"><div><small>真实日常</small><p>{selectedPossibility.futureState.dailyLife}</p></div><div><small>创造价值</small><p>{selectedPossibility.futureState.valueCreated}</p></div><div><small>必须承担</small><p>{selectedPossibility.futureState.cost}</p></div></div>{selectedPossibility.valueExchange && <div className="value-exchange-map"><div><small>为谁</small><b>{selectedPossibility.valueExchange.beneficiary}</b></div><i>→</i><div><small>改善什么</small><b>{selectedPossibility.valueExchange.contribution}</b></div><i>→</i><div><small>现实载体</small><b>{selectedPossibility.valueExchange.carrier}</b></div><i>→</i><div><small>价值回流</small><b>{selectedPossibility.valueExchange.returnSignal}</b></div></div>}<div className="route-principles"><small>这条路线由哪些书籍原则共同推导</small>{selectedPossibility.principleIds?.map((id)=>{const card=principles.find((item)=>item.id===id);return card?<button type="button" key={id} onClick={()=>onPrinciple(card)}><img src={`/book-covers/${id}.jpg`} alt=""/><span><b>{card.book}</b><em>{card.principle}</em><small>验证信号：{card.successSignals[0]}</small></span></button>:null})}</div><div className="first-day-action"><i>01</i><span><small>24小时内留下第一项身份证据</small><b>{selectedPossibility.first24HourAction}</b></span></div><div className="route-decision-contract"><div><small>继续</small><b>30天结果出现，并且真实日常与价值对象都愿意继续</b></div><div><small>调整</small><b>过程愿意继续，但作品、反馈或价值载体还没有成立</b></div><div><small>停止</small><b>{selectedPossibility.stopRule}</b></div></div></div></article>}
    {willingness.goalScene && willingness.goalScene !== suggestedGoalScene && <article className="planning-alert compact"><div><b>系统也检测到另一种现实场景</b><p>当前身份属于“{matchedScene.label}”，原始答案同时接近“{goalScenes[suggestedGoalScene]?.label}”。这不是错误，30天后用真实体验决定。</p></div></article>}
    <RouteVisionMap key={`${selectedPathId}-${selectedGoalScene}`} pathId={selectedPathId} sceneId={selectedGoalScene} answers={state.answers} currentState={state.diagnosis.coreDilemma} preferredCaseIds={selectedPossibility?.publicCaseIds} />
    <article className="blueprint-panel"><div className="blueprint-heading"><div><span className="panel-kicker">LOCAL ROUTE · 30天局部链路</span><h3>每一周都必须留下现实世界可验收的东西</h3></div><div><b>{blueprint.weeklyHours}h</b><span>每周投入上限</span></div></div><p className="blueprint-outcome">第30天验收结果：{blueprint.outcome}</p><div className="milestone-grid">{blueprint.milestones.map((item, index) => <div key={item.week}><i>{String(index + 1).padStart(2, "0")}</i><span>WEEK 0{item.week}</span><h4>{item.title}</h4><p>{item.externalEvidence}</p><small>节点闸门：{item.gate}</small></div>)}</div></article>
    <article className="willingness-form">
      <div className="willingness-heading"><span className="panel-kicker">IDENTITY ACTIVATION</span><h3>把想象变成一次有边界的真实试运行</h3><p>你决定要试哪一种人生、愿意承担什么、绝不牺牲什么。系统只在这些边界内安排身份行动。</p><div className="planning-checks">{planningChecks.map((item) => <span className={item.done ? "done" : ""} key={item.label}><i>{item.done ? "✓" : "○"}</i>{item.label}</span>)}</div></div>
      <label><span>未来30天，哪个外部结果能证明方向值得继续？<b className="field-required">必填</b></span><textarea className={outcomeError ? "needs-detail" : ""} value={willingness.thirtyDayOutcome} onChange={(e) => setWillingness((prev) => ({ ...prev, thirtyDayOutcome: e.target.value }))} placeholder={selectedGoalScene === "education" ? "例如：完成3次同口径行测测试，把资料分析正确率从55%提高到70%，并记录高频错因。" : "例如：完成一个可用原型，并让5名目标用户真实使用。"} rows={4} />{outcomeError && <small className="field-error">{outcomeError}</small>}</label>
      <label><span>每周稳定投入时间：<b>{willingness.weeklyHours}小时</b></span><input type="range" min="2" max="15" value={willingness.weeklyHours} onChange={(e) => setWillingness((prev) => ({ ...prev, weeklyHours: Number(e.target.value) }))} /></label>
      <fieldset className="planning-choice"><legend>为了拿到现实证据，你愿意承担哪些成本？</legend><small>至少选择一项。系统不会默认你愿意牺牲时间、面子或收入。</small><div>{planningCostOptions.map((item) => <button type="button" className={willingness.acceptedCosts.includes(item) ? "selected" : ""} onClick={() => togglePlanningItem("acceptedCosts", item)} key={item}>{item}</button>)}</div></fieldset>
      <fieldset className="planning-choice"><legend>哪些边界绝对不能越过？</legend><small>至少选择一项。后续任务和模型改写都必须服从这些边界。</small><div>{planningBoundaryOptions.map((item) => <button type="button" className={willingness.boundaries.includes(item) ? "selected" : ""} onClick={() => togglePlanningItem("boundaries", item)} key={item}>{item}</button>)}</div></fieldset>
      <button className="primary" disabled={busy} onClick={save}>{busy ? "正在激活身份试运行…" : "激活这种人生，开始30天试运行"}</button>
    </article>
  </section>;
}

function TodayView({ state, taskEvidence, setTaskEvidence, completeTask, startTask, recordTaskProgress, reportBlocker, reviewDraft, setReviewDraft, saveReview, busy, onPlan, onPrinciple }: { state: AppState; taskEvidence: Record<string, string>; setTaskEvidence: React.Dispatch<React.SetStateAction<Record<string, string>>>; completeTask: (task: LifeTask) => void; startTask: (task: LifeTask, activation: NonNullable<LifeTask["activation"]>) => void; recordTaskProgress: (task: LifeTask) => void; reportBlocker: (task: LifeTask) => void; reviewDraft: ReviewDraft; setReviewDraft: React.Dispatch<React.SetStateAction<ReviewDraft>>; saveReview: () => void; busy: boolean; onPlan: () => void; onPrinciple: (card: PrincipleCard) => void }) {
  const [preparing, setPreparing] = useState(false);
  const [now] = useState(() => Date.now());
  const [activationDraft, setActivationDraft] = useState<{ level:"starter"|"standard"|"full"; scheduledFor:"now"|"tonight"|"tomorrow"; barrier:"time"|"unclear"|"too_big"|"fear"|"energy"|"disagree" }>({ level:"starter", scheduledFor:"now", barrier:"too_big" });
  if (!state.willingness) return <section className="task-locked-page"><div className="task-lock-visual"><img src="/characters/restart-guide-v1.jpg" alt="" /><div className="lock-core">LOCKED</div></div><span className="panel-kicker">IDENTITY SYSTEM · WAITING FOR CHOICE</span><h2>身份行动尚未解锁</h2><p>诊断只负责理解你。请先确认个人档案，再从可能人生中亲手选择一种身份、一个30天结果和可承受边界，系统才会发布今天的身份行动。</p><div className="unlock-chain"><span className={state.diagnosis ? "done" : ""}>完成诊断</span><i>→</i><span className={state.diagnosis?.confirmation ? "done" : ""}>确认档案</span><i>→</i><span>选择人生</span><i>→</i><span>激活身份</span></div><button className="primary" onClick={onPlan}>发现我的可能人生</button></section>;
  if (!state.tasks.length) return <EmptyState title="身份行动还没有生成" text="先选择一种可能人生并激活30天试运行，系统才会发布有身份依据、能接触现实的行动。" action="进入可能人生" onAction={onPlan} />;
  const done = state.tasks.filter((task) => task.status === "done").length;
  const rewards = rewardProfile(state);
  const suggestedGoalScene = inferGoalScene(state);
  const planningIssue = validateThirtyDayOutcome(state.willingness.thirtyDayOutcome);
  const sceneIssue = Boolean(state.willingness.goalScene && state.willingness.goalScene !== suggestedGoalScene);
  const scoreLabels: Record<string,string> = { diagnosisRelevance:"诊断相关", milestoneImpact:"里程碑影响", evidenceStrength:"证据强度", willingnessFit:"意愿匹配", feasibility:"现实可行", reversibility:"可逆程度", principleSupport:"原则支持" };
  const pending = state.tasks.filter((task) => task.status === "todo").sort((a,b) => ({ repair:0, main:1, side:2, maintenance:3 }[a.kind] - { repair:0, main:1, side:2, maintenance:3 }[b.kind]));
  const activeTask = pending[0];
  const otherTasks = pending.slice(1);
  const finishedTasks = state.tasks.filter((task) => task.status !== "todo");
  const levelMeta = { starter:{ label:"3分钟启动", time:"约3分钟", action:"只跨过开始门槛" }, standard:{ label:"10分钟现实版", time:"约10分钟", action:"拿到最小可见结果" }, full:{ label:"完整验证", time:activeTask ? `${activeTask.duration}分钟` : "完整时长", action:"按原标准形成证据" } } as const;
  const scheduleLabel = { now:"现在", tonight:"今晚", tomorrow:"明天" } as const;
  const barrierLabel = { time:"没时间", unclear:"不知道怎么做", too_big:"感觉太大", fear:"怕失败或被评价", energy:"没精力", disagree:"我不认同这个任务" } as const;
  const activeCard = activeTask ? principleForTask(activeTask) : undefined;
  const activeBreakdown = activeTask?.scoreBreakdown ?? { diagnosisRelevance:22, milestoneImpact:22, evidenceStrength:13, willingnessFit:8, feasibility:8, reversibility:8, principleSupport:5 };
  const activeLevel = activeTask?.activation?.level ?? "starter";
  const currentInstruction = !activeTask ? "" : activeLevel === "starter" ? (activeTask.starterStep ?? `打开完成“${activeTask.title}”需要的工具，留下第一个可见动作。`) : activeLevel === "standard" ? (activeTask.standardStep ?? activeTask.description) : activeTask.description;
  const trialStarted=state.willingness.trialStartedAt ? new Date(state.willingness.trialStartedAt).getTime() : now;
  const trialDay=Math.max(1,Math.min(30,Math.floor((now-trialStarted)/86400000)+1));
  const identityScene=goalScenes[state.willingness.goalScene || "business"] ?? goalScenes.business;
  return <section className="today-page">
    {(planningIssue || sceneIssue || isVagueCoreStatement(state.diagnosis?.confirmation?.correctedDilemma)) && <article className="planning-alert"><div><b>这批任务的规划前提需要校准</b><p>{isVagueCoreStatement(state.diagnosis?.confirmation?.correctedDilemma) ? "核心困境仍然过于模糊；" : ""}{sceneIssue ? `目标更像“${goalScenes[suggestedGoalScene]?.label}”，但当前场景选择不一致；` : ""}{planningIssue ? planningIssue : ""} 已有任务不会被自动删除，重新确认规划后才会刷新。</p></div><button className="primary" onClick={onPlan}>重新校准规划</button></article>}
    <article className="identity-action-hero"><img src={identityScene.image} alt=""/><div className="identity-hero-overlay"/><div><span className="panel-kicker">IDENTITY RESIDENCY · DAY {String(trialDay).padStart(2,"0")}</span><h2>今天不是“准备成为”，<br/>你已经在试运行这种人生。</h2><p>{state.willingness.trialIdentity || "正在验证的新身份"}</p><div className="identity-stage-line"><span className="active">身份已激活</span><i/><span className={done>=1?"active":""}>身份实践者</span><i/><span className={done>=3?"active":""}>价值创造者</span><i/><span>路线确认者</span></div></div></article>
    <article className="today-summary action-summary"><div><span className="panel-kicker">NOW · ONE IDENTITY ACTION</span><h2>{activeTask ? "现在只做这一件真实的事" : "本轮身份行动已经完成"}</h2><p>{activeTask ? "不需要先相信自己已经成功。先完成一个这种人今天真的会做的动作。" : "现实证据已进入价值档案，可以复盘是否更像自己、是否真的帮到了谁。"}</p></div><div className="ring" style={{ "--progress": `${Math.round(done / state.tasks.length * 100)}%` } as React.CSSProperties}><b>{done}/{state.tasks.length}</b><span>身份证据</span></div></article>
    {activeTask && <article className={`task-card action-focus-card ${activeTask.activation ? "activated" : ""}`}>
      <header><span className={`task-kind ${kindMeta[activeTask.kind].cls}`}>{kindMeta[activeTask.kind].label}</span><span>{dimensionLabels[activeTask.dimension]}</span><span className="task-score">当前唯一动作</span></header>
      <h3>{activeTask.title}</h3>
      <div className="identity-task-brief"><div><small>这种人今天会做</small><b>{activeTask.identityAction || activeTask.description}</b></div><div><small>正在为谁创造价值</small><b>{activeTask.valueTarget || "一个真实对象、自身生活或重要关系"}</b></div><div><small>完成后点亮未来</small><b>{activeTask.futureUnlock || "一项现实资产"}</b></div></div>
      {activeCard && <button className="active-principle-brief" onClick={()=>onPrinciple(activeCard)}><img src={`/book-covers/${activeCard.id}.jpg`} alt={`${activeCard.book}封面`}/><span><small>{"TODAY'S PRINCIPLE · 今日任务的生成内核"}</small><b>{activeCard.book} · {activeCard.principle}</b><em>{activeTask.modelRationale || `你的当前证据触发了“${activeCard.useWhen}”的使用条件。`}</em><i>完成后检查：{activeCard.successSignals[0]}　→</i></span></button>}
      <div className="task-materials"><div><small>开始前需要什么</small><b>{activeTask.requiredMaterials || "完成这项行动需要的现有资料、工具或真实对象"}</b></div><div><small>这些材料从哪里来</small><b>{activeTask.sourceInstruction || "只使用你已有的材料、官方公开资料或可以真实联系的对象；系统不会假装已经提供材料。"}</b></div></div>
      {!activeTask.activation && <p>{activeTask.description}</p>}
      {!activeTask.activation && !preparing && <button className="primary action-start-button" disabled={busy} onClick={() => setPreparing(true)}>开始这一个动作</button>}
      {!activeTask.activation && preparing && <div className="activation-panel">
        <div className="activation-step"><span>1</span><div><b>选一个做得动的版本</b><small>难度可以降低，但动作必须真实发生。</small></div></div>
        <div className="choice-chips">{(["starter","standard","full"] as const).map((level) => <button key={level} className={activationDraft.level === level ? "selected" : ""} onClick={() => setActivationDraft((draft) => ({...draft,level}))}><b>{levelMeta[level].label}</b><small>{levelMeta[level].action}</small></button>)}</div>
        <div className="activation-step"><span>2</span><div><b>什么时候开始</b><small>把“有空再做”改成一个明确时点。</small></div></div>
        <div className="mini-chips">{(["now","tonight","tomorrow"] as const).map((item) => <button key={item} className={activationDraft.scheduledFor === item ? "selected" : ""} onClick={() => setActivationDraft((draft) => ({...draft,scheduledFor:item}))}>{scheduleLabel[item]}</button>)}</div>
        <div className="activation-step"><span>3</span><div><b>最可能卡在哪里</b><small>系统会据此准备备用动作。</small></div></div>
        <div className="mini-chips blocker-chips">{(Object.keys(barrierLabel) as Array<keyof typeof barrierLabel>).map((item) => <button key={item} className={activationDraft.barrier === item ? "selected" : ""} onClick={() => setActivationDraft((draft) => ({...draft,barrier:item}))}>{barrierLabel[item]}</button>)}</div>
        <div className="activation-confirm"><button className="ghost" onClick={() => setPreparing(false)}>暂不开始</button><button className="primary" disabled={busy} onClick={() => startTask(activeTask,{ ...activationDraft, startedAt:new Date().toISOString() })}>锁定并开始 · {levelMeta[activationDraft.level].time}</button></div>
      </div>}
      {activeTask.activation && <div className="active-action-body">
        <div className="action-contract"><span>{levelMeta[activeLevel].label}</span><b>{scheduleLabel[activeTask.activation.scheduledFor]}开始 · {levelMeta[activeLevel].time}</b></div>
        {activeTask.activation.microCompletedAt && <div className="micro-success"><i>✓</i><div><b>你已经跨过启动门槛</b><span>{activeTask.activation.microEvidence}</span></div></div>}
        <div className="current-instruction"><small>现在照着做</small><p>{currentInstruction}</p></div>
        <div className="evidence-standard"><b>{activeLevel === "starter" ? "启动痕迹" : "完成标准"}</b><span>{activeLevel === "starter" ? (activeTask.starterEvidence ?? "一个已经开始的可见痕迹") : activeTask.evidenceStandard}</span></div>
        <textarea rows={3} value={taskEvidence[activeTask.id] ?? ""} onChange={(event) => setTaskEvidence((previous) => ({...previous,[activeTask.id]:event.target.value}))} placeholder={activeLevel === "starter" ? "例如：已打开报名页面并填完第一栏；已写下草稿第一句……" : "写下可核验的行动证据：做了什么、留下什么、得到什么反馈……"}/>
        <div className="task-buttons horizontal"><button className="ghost" disabled={busy} onClick={() => reportBlocker(activeTask)}>确实做不动</button><button className="primary" disabled={busy} onClick={() => activeLevel === "starter" ? recordTaskProgress(activeTask) : completeTask(activeTask)}>{activeLevel === "starter" ? "记录启动，进入10分钟版" : "提交证据并完成"}</button></div>
      </div>}
      <details className="task-logic-disclosure"><summary>有疑问？查看原因、备用动作和依据</summary><div className="why-now"><b>为什么是它</b><span>{activeTask.whyNow ?? "它直接连接当前诊断与现实结果。"}</span></div>{activeTask.modelRationale && <div className="model-rationale"><b>生成链路</b><span>{activeTask.modelRationale}</span></div>}<div className="why-now"><b>如果卡住</b><span>{activeTask.copingFallback ?? "只完成第一个可见步骤，并记录真实阻力。"}</span></div><div className="task-source"><span>原则依据</span><button onClick={() => activeCard && onPrinciple(activeCard)}>{activeCard?.book ?? "原则库"} · {activeCard?.principle}</button></div><details className="score-detail"><summary>查看任务评分</summary><div>{Object.entries(activeBreakdown).map(([key,value]) => <span key={key}><small>{scoreLabels[key]}</small><b>{value}</b></span>)}</div></details></details>
    </article>}
    {!activeTask && <article className="all-done-panel"><span>✓</span><h3>本轮现实接触已完成</h3><p>先复盘结果，再决定继续、转向或停止。系统不会为了连续打卡自动追加任务。</p></article>}
    {otherTasks.length > 0 && <details className="secondary-tasks"><summary><span>之后再做</span><b>其他任务 {otherTasks.length} 项</b></summary><div>{otherTasks.map((task) => <article key={task.id}><span className={`task-kind ${kindMeta[task.kind].cls}`}>{kindMeta[task.kind].label}</span><div><b>{task.title}</b><small>{task.kind === "side" ? "当前动作完成后解锁" : `${task.duration}分钟`}</small></div></article>)}</div></details>}
    <details className="reward-system compact-reward"><summary><div className="reward-level"><div className="level-core"><small>LV.</small><b>{rewards.level}</b></div><div><span className="panel-kicker">REALITY EVIDENCE</span><h3>{rewards.levelName}</h3><p>{done} 条身份证据 · 查看已经被现实点亮的部分</p></div></div><span>展开</span></summary><div className="reward-expanded"><div className="xp-panel"><header><span>试运行推进度</span><b>{rewards.xp} EP</b></header><div><i style={{ width: `${rewards.currentXp / 250 * 100}%` }} /></div><small>积分只表示参与强度；路线成立仍需作品、接触与价值反馈。</small></div><div className="badge-rack">{rewards.badges.map((badge) => <div className={badge.unlocked ? "unlocked" : ""} key={badge.name}><i>{badge.unlocked ? "◆" : "◇"}</i><span><b>{badge.name}</b><small>{badge.note}</small></span></div>)}</div></div></details>
    <details className="plan-snapshot"><summary><div><span className="panel-kicker">PLANNING CONSTRAINTS</span><h3>这批任务遵循哪些规划边界</h3></div><span>展开查看</span></summary><div className="plan-snapshot-expanded"><div><span>30天结果</span><b>{state.willingness.thirtyDayOutcome}</b></div><div><span>投入上限</span><b>每周 {state.willingness.weeklyHours} 小时</b></div><div><span>已接受成本</span><b>{state.willingness.acceptedCosts.join("、") || "尚未设置"}</b></div><div><span>不可越过</span><b>{state.willingness.boundaries.join("、") || "尚未设置"}</b></div><button className="ghost" onClick={onPlan}>调整共同规划</button></div></details>
    {finishedTasks.length > 0 && <details className="secondary-tasks completed-history"><summary><span>已经发生的现实变化</span><b>{finishedTasks.length} 条记录</b></summary><div>{finishedTasks.map((task) => <article key={task.id}><span className={`task-kind ${kindMeta[task.kind].cls}`}>{task.status === "done" ? "已完成" : "已转修复"}</span><div><b>{task.title}</b><small>{task.evidence ?? "已记录"}</small></div></article>)}</div></details>}
    <details className="review-panel compact-review"><summary><div><span className="panel-kicker">IDENTITY & VALUE REVIEW</span><h3>这条路更像你了吗？真的创造价值了吗？</h3></div><span>需要时展开</span></summary><div className="review-form"><div className="review-sliders"><label><span>这种身份有多像真实的你？<b>{reviewDraft.identityFit}/10</b></span><input type="range" min="0" max="10" value={reviewDraft.identityFit} onChange={(e)=>setReviewDraft((prev)=>({...prev,identityFit:Number(e.target.value)}))}/></label><label><span>你有多想继续生活在这条路上？<b>{reviewDraft.desireToContinue}/10</b></span><input type="range" min="0" max="10" value={reviewDraft.desireToContinue} onChange={(e)=>setReviewDraft((prev)=>({...prev,desireToContinue:Number(e.target.value)}))}/></label></div><label><span>这轮实际产生了什么结果？</span><textarea rows={2} value={reviewDraft.result} onChange={(e) => setReviewDraft((prev) => ({...prev,result:e.target.value}))}/></label><label><span>谁因为你的行动获得了一点真实改善？</span><textarea rows={2} value={reviewDraft.valueCreated} onChange={(e)=>setReviewDraft((prev)=>({...prev,valueCreated:e.target.value}))} placeholder="可以是目标用户、家人、同事，也可以是自己的生活状态。写下可观察变化。"/></label><label><span>真正阻力是什么？</span><textarea rows={2} value={reviewDraft.blocker} onChange={(e) => setReviewDraft((prev) => ({...prev,blocker:e.target.value}))}/></label><label><span>下一轮继续、转向还是停止？具体怎么做？</span><textarea rows={2} value={reviewDraft.nextStrategy} onChange={(e) => setReviewDraft((prev) => ({...prev,nextStrategy:e.target.value}))}/></label><button className="primary" disabled={busy} onClick={saveReview}>保存身份与价值校准</button></div>{state.reviews?.length > 0 && <details className="review-history"><summary>查看历史校准（{state.reviews.length}）</summary>{state.reviews.map((review) => <div key={review.id}><b>{new Date(review.createdAt).toLocaleDateString("zh-CN")}</b><p>{review.result}</p>{review.valueCreated&&<p>价值证据：{review.valueCreated}</p>}{review.modelSummary && <blockquote>{review.modelSummary}</blockquote>}{review.principleEffects?.length ? <div className="review-principle-effects">{review.principleEffects.map((item)=>{const card=principles.find((entry)=>entry.id===item.principleId);return card?<button type="button" key={item.principleId} className={`effect-${item.effect}`} onClick={()=>onPrinciple(card)}><img src={`/book-covers/${card.id}.jpg`} alt=""/><span><b>{item.effect} · {card.book}</b><small>{item.evidence}</small><em>{item.nextUse}</em></span></button>:null})}</div>:null}<small>下一步：{review.nextStrategy}</small></div>)}</details>}</details>
  </section>;
}

function ValueProfileView({state,cards,query,setQuery,category,setCategory,openCard,setOpenCard,usageMap}:{state:AppState;cards:PrincipleCard[];query:string;setQuery:(value:string)=>void;category:string;setCategory:(value:string)=>void;openCard:PrincipleCard|null;setOpenCard:(value:PrincipleCard|null)=>void;usageMap:PrincipleUsageMap}) {
  const completed=state.tasks.filter((task)=>task.status==="done");
  const created=completed.filter((task)=>task.evidenceAssessment?.valueEvidence==="已创造价值");
  const works=completed.filter((task)=>task.evidenceAssessment?.valueEvidence==="已产生作品");
  const contact=completed.filter((task)=>task.evidenceAssessment?.valueEvidence==="已接触现实");
  const strong=completed.filter((task)=>task.evidenceAssessment?.quality==="强");
  const possibility=state.diagnosis?.lifePossibilities?.find((item)=>item.id===state.willingness?.selectedPossibilityId);
  const scene=goalScenes[state.willingness?.goalScene || possibility?.goalScene || "business"] ?? goalScenes.business;
  const assets=possibility?.futureState.assets ?? ["第一项真实作品","第一条外部反馈","第一套可复用方法"];
  const unlocked=Math.min(assets.length,Math.max(created.length+works.length,Math.ceil(strong.length/2)));
  return <section className="value-profile-page"><article className="value-hero"><img src={scene.image} alt=""/><div className="value-hero-shade"/><div><span className="panel-kicker">VALUE EVIDENCE ARCHIVE · 价值档案</span><h2>你不是靠想象证明自己，<br/>而是让价值在现实中留下痕迹。</h2><p>{state.willingness?.trialIdentity || "完成身份选择后，这里会成为你的价值证据档案。"}</p></div><div className="value-core"><i/><b>{created.length}</b><span>次真实价值反馈</span></div></article><div className="value-metrics"><div><i>◆</i><span><small>身份行为</small><b>{completed.length}</b></span></div><div><i>◎</i><span><small>现实接触</small><b>{contact.length}</b></span></div><div><i>↗</i><span><small>可见作品</small><b>{works.length}</b></span></div><div><i>✦</i><span><small>价值反馈</small><b>{created.length}</b></span></div></div><article className="future-assets"><header><div><span className="panel-kicker">FUTURE ASSETS · 未来正在被点亮</span><h3>完成任务不会自动升级，只有证据能让未来变清晰。</h3></div><span>{unlocked}/{assets.length} 已形成</span></header><div>{assets.map((asset,index)=><div className={index<unlocked?"unlocked":""} key={asset}><span><i>{index<unlocked?"✓":"◇"}</i><b>{asset}</b></span><small>{index<unlocked?"已有现实证据支持":"等待作品、关系或反馈证据"}</small></div>)}</div></article>{state.diagnosis?.modelAnalysis?.futureProjection&&<div className="value-future-split"><article className="future"><span>继续创造价值</span><h3>{state.diagnosis.modelAnalysis.futureProjection.title}</h3><p>{state.diagnosis.modelAnalysis.futureProjection.description}</p></article><article className="pain"><span>只在复盘时提醒</span><h3>{state.diagnosis.modelAnalysis.painProjection?.title || "如果继续停在原地"}</h3><p>{state.diagnosis.modelAnalysis.painProjection?.description || "没有新的现实证据，选择空间可能继续缩小。"}</p></article></div>}<details className="value-evidence-ledger" open={completed.length>0}><summary><div><span className="panel-kicker">REALITY LEDGER</span><h3>已经发生的价值、反证与原则校验</h3></div><span>{completed.length} 条</span></summary><div>{completed.length?completed.map((task)=>{const card=principleForTask(task);return <article key={task.id}><img className="ledger-book-cover" src={`/book-covers/${card?.id || "P001"}.jpg`} alt=""/><i className={task.evidenceAssessment?.valueEvidence==="已创造价值"?"created":""}>{task.evidenceAssessment?.hypothesisEffect==="削弱"?"−":task.evidenceAssessment?.valueEvidence==="已创造价值"?"✦":"◆"}</i><div><span>{task.evidenceAssessment?.valueEvidence || "现实行动"} · {task.evidenceAssessment?.quality || "待评估"}证据 · 原则{task.evidenceAssessment?.hypothesisEffect || "待判断"}</span><b>{task.title}</b><p>{task.evidenceAssessment?.finding || task.evidence}</p><small>{card?.book}：{card?.principle}</small></div></article>}):<p>完成第一项身份行动后，作品、反馈和反证会出现在这里。</p>}</div></details><section className="principle-library-inside principle-library-visible"><header><div><span className="panel-kicker">PRINCIPLE ENGINE · 60本书</span><h3>身份行动背后的原则、触发证据与反证规则</h3></div><span>{Object.keys(usageMap).length}本已被你的系统调用</span></header><PrinciplesView cards={cards} query={query} setQuery={setQuery} category={category} setCategory={setCategory} openCard={openCard} setOpenCard={setOpenCard} usageMap={usageMap}/></section></section>;
}

function PrinciplesView({ cards, query, setQuery, category, setCategory, openCard, setOpenCard, usageMap }: { cards: PrincipleCard[]; query: string; setQuery: (value: string) => void; category: string; setCategory: (value: string) => void; openCard: PrincipleCard | null; setOpenCard: (value: PrincipleCard | null) => void; usageMap: PrincipleUsageMap }) {
  const categories = ["全部", "行动习惯", "学习专注", "认知决策", "职业方向", "财富商业", "情绪关系"];
  return <section className="principles-page">
    <article className="principle-header"><div><span className="panel-kicker">EVIDENCE-AWARE PRINCIPLE ENGINE · V4</span><h2>不是一堵文字墙，<br/>而是一座可调用的视觉书库。</h2><p>每本书都以封面建立来源识别，同时保留系统角色、证据性质、触发条件、反证、验证信号和禁用边界。原则必须经得起反证；封面代表“来自哪里”，不代表“天然正确”。</p><div className="library-quality-legend"><span><b>核心</b> 可参与主要判断</span><span><b>辅助</b> 补充解释与任务</span><span><b>启发</b> 只用于提问和表达</span></div></div><div className="library-count"><b>60</b><span>本视觉原则书</span><small>封面仅用于书目识别</small></div></article>
    <div className="library-tools"><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索书名、机制、证据等级或适用问题"/><div>{categories.map((item) => <button className={category === item ? "active" : ""} key={item} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
    <div className="principle-grid">{cards.map((card) => <button key={card.id} className={`principle-card tier-${card.tier} priority-${card.priority} ${usageMap[card.id]?.length ? "in-use" : ""}`} onClick={() => setOpenCard(card)}><div className="principle-cover"><img src={`/book-covers/${card.id}.jpg`} alt={`${card.book}封面`} loading="lazy" /><span>{usageMap[card.id]?.length ? `正在调用 ${usageMap[card.id].length}` : `TOP ${card.rank}`}</span><i>{card.tier}</i></div><div className="principle-card-copy"><header><span>{card.category}</span><i>{usageMap[card.id]?.length ? "已进入你的系统" : card.sourceKind}</i></header><h3>{card.book}</h3><div className="principle-badges"><em>{card.evidenceLevel}证据</em><em>{card.priority}级优先</em></div><p>{card.principle}</p><footer><span>{usageMap[card.id]?.length ? usageMap[card.id].slice(0,2).join(" / ") : `触发：${card.useWhen}`}</span><b>查看调用与反证规则 →</b></footer></div></button>)}</div>
    {!cards.length && <div className="no-results">没有找到匹配的原则卡。</div>}
    {openCard && <div className="principle-drawer-backdrop" onClick={() => setOpenCard(null)}><article className="principle-drawer" onClick={(e) => e.stopPropagation()}><button className="drawer-close" onClick={() => setOpenCard(null)}>×</button><div className="drawer-book-hero"><img src={`/book-covers/${openCard.id}.jpg`} alt={`${openCard.book}封面`} /><div><span className="panel-kicker">{openCard.category} · TOP {openCard.rank} · {openCard.tier}</span><h2>{openCard.book}</h2><div className="drawer-quality"><span>{openCard.sourceKind}</span><span>{openCard.evidenceLevel}证据</span><span>原榜单 {openCard.priority}级</span></div></div></div>{usageMap[openCard.id]?.length ? <section className="principle-live-usage"><h4>这张卡正在你的系统哪里工作</h4>{usageMap[openCard.id].map((item)=><p key={item}>◆ {item}</p>)}</section>:null}<blockquote>{openCard.principle}</blockquote><section><h4>为什么可能有效</h4><p>{openCard.mechanism}</p><small className="evidence-note">{openCard.evidenceNote}</small></section><section><h4>系统执行规则</h4>{openCard.rules.map((rule) => <p className="bullet good" key={rule}>{rule}</p>)}</section><section><h4>必须先出现的触发证据</h4>{openCard.activationSignals.map((signal) => <p className="bullet trigger" key={signal}>{signal}</p>)}</section><section><h4>什么证据会否定或降级这张卡</h4>{openCard.counterSignals.map((signal) => <p className="bullet counter" key={signal}>{signal}</p>)}</section><section><h4>任务示例</h4><p className="task-example">{openCard.taskExample}</p></section><section><h4>怎样判断它真的有用</h4>{openCard.successSignals.map((signal) => <p className="bullet signal" key={signal}>{signal}</p>)}</section><section><h4>禁用边界</h4><p className="boundary">{openCard.boundary}</p></section><section><h4>来源与使用说明</h4><div className="principle-sources">{openCard.sources.map((source) => <div key={source.label}>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a> : <b>{source.label}</b>}<p>{source.note}</p></div>)}</div></section></article></div>}
  </section>;
}

function RewardOverlay({ reward, onClose }: { reward: RewardEvent; onClose: () => void }) {
  return <div className="reward-overlay" role="dialog" aria-modal="true" aria-label="任务完成奖励">
    <div className="reward-burst">{Array.from({ length: 12 }).map((_, index) => <i style={{ "--i": index } as React.CSSProperties} key={index} />)}</div>
    <article className="reward-modal">
      <div className="reward-visual"><img src={reward.image} alt="" /><div className="reward-scan" /><span>MISSION COMPLETE</span></div>
      <div className="reward-copy"><span className="panel-kicker">REALITY EVIDENCE ACQUIRED</span><h2>未来画面被点亮了一块，<br/>因为现实真的发生了变化。</h2><p>{reward.taskTitle}</p><div className="reward-gains"><div><small>价值层级</small><b>{reward.valueEvidence || "现实行动"}</b></div><div><small>证据质量</small><b>{reward.quality}</b></div><div><small>路线作用</small><b>{reward.effect === "削弱" ? "发现反证" : reward.dimensionGain ? `${reward.dimension} +${reward.dimensionGain}` : reward.effect ?? "待复盘"}</b></div></div>{reward.badge && <div className="badge-unlocked"><i>◆</i><span><small>NEW IDENTITY BADGE</small><b>{reward.badge}</b></span></div>}<blockquote>支持原判断和推翻原判断都值得奖励；你不是在刷等级，而是在用现实判断这是不是你想生活的人生。</blockquote><button className="primary" onClick={onClose}>收下证据，查看被点亮的未来</button></div>
    </article>
  </div>;
}

function SettingsModal({ state, user, onClose, onReset, onExport, onLogout, onDelete }: { state: AppState; user:RestartUser; onClose: () => void; onReset: () => void; onExport:()=>void; onLogout:()=>void; onDelete:()=>void }) {
  const runtime = state.diagnosis?.analysisRuntime;
  const modelValid = runtime?.status === "success" && Boolean(state.diagnosis?.modelAnalysis);
  const runtimeTitle = modelValid ? "大模型推理已完成并验证" : state.modelConnected ? "推理引擎已配置，等待重新分析" : "推理引擎尚未配置";
  return <div className="modal-backdrop" onClick={onClose}><article className="settings-modal" onClick={(e) => e.stopPropagation()}><button className="drawer-close" onClick={onClose}>×</button><span className="panel-kicker">SYSTEM CONTROL</span><h2>{user.displayName}的系统</h2><div className="settings-status"><span className={`status-dot ${state.modelConnected ? "online" : ""}`} /><div><b>{runtimeTitle}</b><p>{modelValid ? runtime?.message : "诊断、人生可能性、任务个性化、证据审核和周期复盘都强制调用大模型；调用失败会停止并提示，不再生成规则替代结果。"}</p></div></div><div className="settings-list"><div><span>个人模型</span><b>{modelValid ? "大模型深度版 v4" : state.diagnosis ? "旧版结果待重做" : "尚未建立"}</b></div><div><span>已采集答案</span><b>{Object.keys(state.answers).length}题</b></div><div><span>行动证据</span><b>{state.completedTaskCount}条</b></div><div><span>推理策略</span><b>大模型必需 · 禁止静默降级</b></div></div><div className="settings-actions"><button className="ghost" onClick={onExport}>导出我的全部数据</button><button className="ghost" onClick={onLogout}>退出当前设备</button></div><div className="privacy-note">推理引擎不能把价值偏好变成优劣、进行心理诊断或替你决定人生。结构校验和安全边界只审核模型输出，不会在模型失败时替代生成内容。</div><button className="danger" onClick={onReset}>清空内容，保留档案</button><button className="danger danger-outline" onClick={onDelete}>永久删除档案与全部数据</button></article></div>;
}

function EmptyState({ title, text, action, onAction }: { title: string; text: string; action: string; onAction: () => void }) {
  return <section className="empty-state"><div className="empty-core">R</div><h2>{title}</h2><p>{text}</p><button className="primary" onClick={onAction}>{action}</button></section>;
}
