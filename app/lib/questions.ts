import type { AnalysisDepth, Answers, Question } from "./types";

const scale = (low: string, high: string) => [
  { label: `1 · ${low}`, value: "1", score: 1 },
  { label: "2", value: "2", score: 2 },
  { label: "3", value: "3", score: 3 },
  { label: "4", value: "4", score: 4 },
  { label: `5 · ${high}`, value: "5", score: 5 },
];

export const sectionMeta = {
  facts: { title: "现实底盘", subtitle: "先确认资源与硬约束", count: 12 },
  goals: { title: "困境与目标", subtitle: "把模糊烦恼变成可分析的问题", count: 8 },
  scenarios: { title: "行为情境", subtitle: "按过去真实行为选择，不选正确答案", count: 12 },
  values: { title: "价值取舍", subtitle: "没有最好，只有你愿意承担的代价", count: 7 },
  history: { title: "行动证据", subtitle: "用真实经历校正自我评价", count: 6 },
} as const;

export const questions: Question[] = [
  { id: "F01", section: "facts", dimension: "reality", type: "single", analysisMode: "constraint", prompt: "你目前主要处于什么状态？", required: true, options: [
    { label: "全职工作", value: "fulltime" }, { label: "自由职业/创业", value: "freelance" },
    { label: "在校/备考", value: "student" }, { label: "待业或转型期", value: "transition" },
  ]},
  { id: "F02", section: "facts", dimension: "reality", type: "single", analysisMode: "constraint", prompt: "扣除固定支出后，你每月可自由支配的现金大约是？", options: [
    { label: "不足1000元", value: "lt1k", score: 1 }, { label: "1000—3000元", value: "1k3k", score: 2 },
    { label: "3000—8000元", value: "3k8k", score: 3 }, { label: "8000元以上", value: "gt8k", score: 5 },
  ]},
  { id: "F03", section: "facts", dimension: "reality", type: "single", analysisMode: "constraint", prompt: "每周能稳定用于改变计划的时间有多少？", options: [
    { label: "不足2小时", value: "lt2", score: 1 }, { label: "2—4小时", value: "2to4", score: 2 },
    { label: "5—8小时", value: "5to8", score: 4 }, { label: "9小时以上", value: "gt9", score: 5 },
  ]},
  { id: "F04", section: "facts", dimension: "reality", type: "single", analysisMode: "constraint", prompt: "如果收入突然中断，你的安全垫能支撑多久？", options: [
    { label: "不足1个月", value: "lt1m", score: 1 }, { label: "1—3个月", value: "1to3m", score: 2 },
    { label: "3—6个月", value: "3to6m", score: 4 }, { label: "6个月以上", value: "gt6m", score: 5 },
  ]},
  { id: "F05", section: "facts", dimension: "reality", type: "single", analysisMode: "constraint", prompt: "当前家庭或照护责任对你行动的限制是？", options: [
    { label: "非常强，几乎无法调整", value: "heavy", score: 1 }, { label: "较强，需要提前协调", value: "medium", score: 2 },
    { label: "有一些，但可协商", value: "light", score: 4 }, { label: "基本没有", value: "none", score: 5 },
  ]},
  { id: "F06", section: "facts", dimension: "energy", type: "scale", prompt: "过去两周，你每天可用于重要事情的精力总体如何？", options: scale("经常透支", "稳定充足") },
  { id: "F07", section: "facts", dimension: "reality", type: "scale", analysisMode: "constraint", prompt: "未来半年，你对城市、工作方式或作息的调整空间有多大？", options: scale("几乎不能动", "高度灵活") },
  { id: "F08", section: "facts", dimension: "assets", type: "single", prompt: "你目前最有把握、能解决真实问题的技能数量是？", options: [
    { label: "暂时说不清", value: "unknown", score: 1 }, { label: "1项", value: "one", score: 2 },
    { label: "2—3项", value: "two_three", score: 4 }, { label: "4项以上", value: "four_plus", score: 5 },
  ]},
  { id: "F09", section: "facts", dimension: "assets", type: "single", prompt: "你有没有能向陌生人展示的作品、案例或结果证据？", options: [
    { label: "没有", value: "none", score: 1 }, { label: "有草稿或内部成果", value: "draft", score: 2 },
    { label: "有1—2个完整案例", value: "some", score: 4 }, { label: "有持续公开作品与反馈", value: "portfolio", score: 5 },
  ]},
  { id: "F10", section: "facts", dimension: "assets", type: "single", prompt: "你能直接联系并请教、访谈或测试的人大约有多少？", options: [
    { label: "0人", value: "zero", score: 1 }, { label: "1—3人", value: "one_three", score: 2 },
    { label: "4—10人", value: "four_ten", score: 4 }, { label: "10人以上", value: "gt10", score: 5 },
  ]},
  { id: "F11", section: "facts", dimension: "clarity", type: "single", prompt: "你对自己当前所处的人生阶段判断有多明确？", options: [
    { label: "完全混乱", value: "chaos", score: 1 }, { label: "知道不满意，但说不清问题", value: "vague", score: 2 },
    { label: "问题较清楚，方案不清楚", value: "problem_clear", score: 3 }, { label: "问题与下一步都清楚", value: "clear", score: 5 },
  ]},
  { id: "F12", section: "facts", dimension: "assets", type: "single", prompt: "别人最常因为什么事情来找你帮忙？", options: [
    { label: "专业技术或工具", value: "tech", score: 4 }, { label: "表达、建议或协调", value: "people", score: 4 },
    { label: "执行、组织或推动", value: "execute", score: 4 }, { label: "暂时没有稳定答案", value: "unknown", score: 1 },
  ]},

  { id: "G01", section: "goals", dimension: "clarity", type: "short", prompt: "你现在最想解决、已经困扰你一段时间的问题是什么？", hint: "尽量写一个具体场景，而不是“我很迷茫”。", required: true },
  { id: "G02", section: "goals", dimension: "willingness", type: "short", prompt: "如果未来一年只能改变一件事，你最希望改变什么？", required: true },
  { id: "G03", section: "goals", dimension: "clarity", type: "short", prompt: "你认为自己为什么一直没有解决这个问题？", hint: "可以写资源、能力、害怕、环境或不知道怎么做。" },
  { id: "G04", section: "goals", dimension: "willingness", type: "short", prompt: "你最担心改变之后会失去什么？", hint: "稳定收入、关系、面子、时间、确定性都可以。" },
  { id: "G05", section: "goals", dimension: "willingness", type: "scale", prompt: "如果继续维持现状一年，你的不接受程度有多高？", options: scale("还能接受", "必须改变") },
  { id: "G06", section: "goals", dimension: "clarity", type: "single", prompt: "你现在想要的结果能否用一个外部事实证明？", options: [
    { label: "完全不能，只是一种感觉", value: "feeling", score: 1 }, { label: "大概能，但还没有标准", value: "rough", score: 2 },
    { label: "有明确结果标准", value: "clear", score: 4 }, { label: "有标准、期限和验证对象", value: "verified", score: 5 },
  ]},
  { id: "G07", section: "goals", dimension: "possibility", type: "single", prompt: "是否有人明确愿意为你想做的事情提供反馈、机会或付费？", options: [
    { label: "没有接触过真实的人", value: "none", score: 1 }, { label: "朋友说过不错", value: "friends", score: 2 },
    { label: "有目标用户表达过需求", value: "demand", score: 4 }, { label: "已经有真实成交或合作", value: "paid", score: 5 },
  ]},
  { id: "G08", section: "goals", dimension: "clarity", type: "single", prompt: "你希望多久看到第一项可验证的变化？", options: [
    { label: "7天内", value: "7d", score: 5 }, { label: "30天内", value: "30d", score: 5 },
    { label: "半年左右", value: "6m", score: 4 }, { label: "没有明确期限", value: "none", score: 1 },
  ]},

  { id: "S01", section: "scenarios", dimension: "action", type: "single", prompt: "当你有一个新想法时，过去半年通常先做什么？", options: [
    { label: "继续搜索资料，直到觉得准备充分", value: "research", score: 2 }, { label: "先做一个很小的版本给别人看", value: "prototype", score: 5 },
    { label: "告诉很多人，但很少真正开始", value: "talk", score: 1 }, { label: "同时推进几个想法", value: "parallel", score: 2 },
  ]},
  { id: "S02", section: "scenarios", dimension: "action", type: "single", prompt: "面对一个模糊而重要的任务，你通常会？", options: [
    { label: "先定义下一步可见动作", value: "next", score: 5 }, { label: "等状态好或方向完全清楚", value: "wait", score: 1 },
    { label: "列很长的计划", value: "plan", score: 3 }, { label: "先做容易但不关键的部分", value: "easy", score: 2 },
  ]},
  { id: "S03", section: "scenarios", dimension: "decision", type: "single", prompt: "一次尝试失败后，你最常见的反应是？", options: [
    { label: "记录假设、结果并设计下一次实验", value: "learn", score: 5 }, { label: "认为自己可能不适合", value: "identity", score: 1 },
    { label: "马上换一个新方向", value: "switch", score: 2 }, { label: "先休息，之后很少复盘", value: "avoid", score: 2 },
  ]},
  { id: "S04", section: "scenarios", dimension: "decision", type: "single", prompt: "别人给出与你预期相反的反馈时，你通常？", options: [
    { label: "追问具体事实和使用场景", value: "probe", score: 5 }, { label: "先解释自己为什么这样做", value: "defend", score: 2 },
    { label: "立刻全盘修改", value: "obey", score: 2 }, { label: "只采纳认同自己的部分", value: "confirm", score: 1 },
  ]},
  { id: "S05", section: "scenarios", dimension: "energy", type: "single", prompt: "工作压力突然增大的一周，你会怎样保护重要计划？", options: [
    { label: "缩小任务但保留最低行动", value: "minimum", score: 5 }, { label: "完全暂停，等压力结束", value: "pause", score: 2 },
    { label: "硬撑原计划，随后透支", value: "push", score: 2 }, { label: "先处理大量琐事获得掌控感", value: "busy", score: 1 },
  ]},
  { id: "S06", section: "scenarios", dimension: "energy", type: "single", prompt: "重要的人不支持你的计划时，你通常？", options: [
    { label: "表达需求并谈一个可试行边界", value: "boundary", score: 5 }, { label: "表面答应，私下继续", value: "hidden", score: 2 },
    { label: "为了关系直接放弃", value: "giveup", score: 1 }, { label: "激烈争辩谁对谁错", value: "fight", score: 2 },
  ]},
  { id: "S07", section: "scenarios", dimension: "decision", type: "single", prompt: "突然出现一个看起来很好的机会，你通常？", options: [
    { label: "检查它是否服务当前主线", value: "filter", score: 5 }, { label: "怕错过，先答应再说", value: "fomo", score: 1 },
    { label: "向很多人询问，迟迟不决定", value: "ask", score: 2 }, { label: "只看可能收益", value: "upside", score: 2 },
  ]},
  { id: "S08", section: "scenarios", dimension: "assets", type: "single", prompt: "学习一项新技能时，你过去最常采用哪种方式？", options: [
    { label: "边做真实作品边找反馈", value: "project", score: 5 }, { label: "收藏很多课程和资料", value: "collect", score: 1 },
    { label: "完整学完再尝试使用", value: "finish", score: 2 }, { label: "连续练习，但很少找外部反馈", value: "practice", score: 3 },
  ]},
  { id: "S09", section: "scenarios", dimension: "action", type: "single", prompt: "计划被临时事件打断后，你通常多久能重新开始？", options: [
    { label: "当天用更小动作重启", value: "same", score: 5 }, { label: "第二天", value: "next", score: 4 },
    { label: "等到下周或下个月", value: "later", score: 2 }, { label: "经常就此中断", value: "stop", score: 1 },
  ]},
  { id: "S10", section: "scenarios", dimension: "willingness", type: "single", prompt: "一个重要方向三个月没有明显回报时，你通常？", options: [
    { label: "检查领先指标与证据再决定", value: "metrics", score: 5 }, { label: "只要喜欢就一直坚持", value: "blind", score: 2 },
    { label: "快速判断没有天赋", value: "talent", score: 1 }, { label: "因为投入过而不愿停止", value: "sunk", score: 2 },
  ]},
  { id: "S11", section: "scenarios", dimension: "action", type: "single", prompt: "当没人监督你时，重要任务的完成情况通常？", options: [
    { label: "有固定时间和交付对象", value: "system", score: 5 }, { label: "靠临近截止日期爆发", value: "deadline", score: 3 },
    { label: "看当天状态", value: "mood", score: 1 }, { label: "常被更紧急的事情替代", value: "urgent", score: 2 },
  ]},
  { id: "S12", section: "scenarios", dimension: "decision", type: "single", prompt: "面对两个都不错的方向，你通常如何选择？", options: [
    { label: "设计低成本实验比较真实反馈", value: "experiment", score: 5 }, { label: "继续分析，希望找到完美答案", value: "analyze", score: 2 },
    { label: "选看起来更体面的", value: "status", score: 1 }, { label: "让最信任的人替我决定", value: "delegate", score: 2 },
  ]},

  { id: "V01", section: "values", dimension: "willingness", type: "single", analysisMode: "profile", prompt: "如果必须取舍，你更愿意选择？", options: [
    { label: "收入更高，但自主时间较少", value: "income", score: 3 }, { label: "收入暂时较低，但自主度更高", value: "freedom", score: 4 },
    { label: "取决于明确的阶段目标", value: "stage", score: 5 }, { label: "不愿做任何取舍", value: "both", score: 1 },
  ]},
  { id: "V02", section: "values", dimension: "willingness", type: "single", analysisMode: "profile", prompt: "未来两年，你更愿意承担哪种代价？", options: [
    { label: "稳定但成长较慢", value: "stable", score: 3 }, { label: "波动更大但快速探索", value: "explore", score: 4 },
    { label: "保留底线，分阶段实验", value: "barbell", score: 5 }, { label: "还无法判断", value: "unknown", score: 2 },
  ]},
  { id: "V03", section: "values", dimension: "willingness", type: "single", analysisMode: "profile", prompt: "获得影响力需要公开表达时，你能接受到什么程度？", options: [
    { label: "不公开个人信息", value: "private", score: 3 }, { label: "只公开专业内容", value: "professional", score: 4 },
    { label: "可以公开部分经历", value: "story", score: 5 }, { label: "为了流量几乎都能公开", value: "all", score: 2 },
  ]},
  { id: "V04", section: "values", dimension: "willingness", type: "single", analysisMode: "profile", prompt: "面对一份更体面但受控制的机会，你更看重？", options: [
    { label: "身份与认可", value: "status", score: 3 }, { label: "自主与创造", value: "autonomy", score: 4 },
    { label: "它是否积累长期资产", value: "asset", score: 5 }, { label: "别人怎么看", value: "others", score: 1 },
  ]},
  { id: "V05", section: "values", dimension: "decision", type: "single", analysisMode: "profile", prompt: "短期收入与长期能力冲突时，你通常更愿意？", options: [
    { label: "优先短期现金流", value: "cash", score: 3 }, { label: "优先长期能力", value: "skill", score: 4 },
    { label: "先守住底线，再配置能力投资", value: "balance", score: 5 }, { label: "每次临时决定", value: "random", score: 1 },
  ]},
  { id: "V06", section: "values", dimension: "decision", type: "single", analysisMode: "profile", prompt: "你对不确定性的真实接受程度更接近？", options: [
    { label: "希望开始前尽量确定", value: "certainty", score: 2 }, { label: "能接受可控的小实验", value: "experiment", score: 5 },
    { label: "喜欢高风险的大变化", value: "risk", score: 2 }, { label: "回避决定，维持现状", value: "avoid", score: 1 },
  ]},
  { id: "V07", section: "values", dimension: "willingness", type: "scale", prompt: "未来30天，你愿意每周稳定拿出约5小时完成现实任务吗？", options: scale("很难承诺", "可以做到") },

  { id: "H01", section: "history", dimension: "action", type: "short", prompt: "过去一年，你最认真尝试改变的一件事是什么？", required: true },
  { id: "H02", section: "history", dimension: "action", type: "short", prompt: "当时你具体做了哪些行动？", hint: "写行为，不写“努力了”“学习了”。" },
  { id: "H03", section: "history", dimension: "decision", type: "short", prompt: "这件事后来为什么停止，或者为什么没有达到预期？" },
  { id: "H04", section: "history", dimension: "assets", type: "short", prompt: "过去做成的事情中，哪一件最能证明你的能力？你是怎么做到的？" },
  { id: "H05", section: "history", dimension: "action", type: "single", prompt: "最近一次认真尝试持续了多久？", options: [
    { label: "不足3天", value: "lt3d", score: 1 }, { label: "3—14天", value: "3to14d", score: 2 },
    { label: "15—60天", value: "15to60d", score: 4 }, { label: "60天以上", value: "gt60d", score: 5 },
  ]},
  { id: "H06", section: "history", dimension: "possibility", type: "single", prompt: "这次尝试获得了什么外部证据？", options: [
    { label: "没有外部证据", value: "none", score: 1 }, { label: "有人口头鼓励", value: "praise", score: 2 },
    { label: "产生作品、数据或明确反馈", value: "evidence", score: 4 }, { label: "产生收入、录用或长期合作", value: "result", score: 5 },
  ]},
];

export const questionMap = Object.fromEntries(questions.map((q) => [q.id, q]));

export const adaptiveCoreQuestionIds = [
  "F01", "F02", "F03", "F06", "F08", "F09",
  "G01", "G02", "G03", "G05", "G06", "G07",
  "S01", "S03", "S08", "V02", "V05", "H04",
];

export const quickScanQuestionIds = ["F01", "F03", "F06", "F09", "G01", "G02", "G05", "G07", "S01", "S03", "V05", "H04"];

export function getAnalysisDepth(answers: Answers): AnalysisDepth {
  return answers.__analysisDepth === "quick" || answers.__analysisDepth === "deep" ? answers.__analysisDepth : "standard";
}

export function getAdaptiveQuestions(answers: Answers) {
  const ids = new Set(adaptiveCoreQuestionIds);
  const add = (...values: string[]) => values.forEach((id) => ids.add(id));
  if (["1", "2"].includes(answers.F06)) add("F05", "F07", "S05", "V07");
  if (answers.F03 === "lt2") add("F04", "V07");
  if (["none", "draft"].includes(answers.F09) || answers.G07 === "none") add("F10", "H01", "H02", "H06");
  if (["feeling", "rough"].includes(answers.G06)) add("G04", "S02");
  if (["avoid", "risk"].includes(answers.V06) || answers.V05 === "random" || answers.S03 === "identity") add("S04", "V06");
  if (answers.S01 === "research" || answers.S08 === "collect") add("S06", "S07", "H03");
  if (answers.G05 === "5") add("F11", "V01");
  const core = adaptiveCoreQuestionIds.map((id) => questionMap[id]).filter(Boolean);
  const adaptive = questions.filter((question) => ids.has(question.id) && !adaptiveCoreQuestionIds.includes(question.id));
  return [...core, ...adaptive];
}

export function getQuestionsForDepth(answers: Answers, depth: AnalysisDepth = getAnalysisDepth(answers)) {
  if (depth === "quick") return quickScanQuestionIds.map((id) => questionMap[id]).filter(Boolean);
  if (depth === "deep") return questions;
  return getAdaptiveQuestions(answers);
}

export const sectionOrder = ["facts", "goals", "scenarios", "values", "history"] as const;

const dimensionPurpose: Record<Question["dimension"], string> = {
  reality: "这道题用于确认你的现实资源和不可忽略的约束，避免系统按理想状态替你规划。",
  clarity: "这道题用于判断你现在卡在“问题没说清”还是“方案还没验证”，两者需要完全不同的下一步。",
  willingness: "这道题用于识别你真正愿意承担的改变代价，而不是只测当下情绪有多强烈。",
  assets: "这道题用于区分自我评价与已经被作品、结果或他人反馈证明的能力。",
  action: "这道题用于定位行动阻力发生在启动、持续、聚焦还是反馈环节。",
  decision: "这道题用于观察你在不确定性、失败和反方信息面前的真实决策方式。",
  energy: "这道题用于判断精力、压力和关系环境是否正在限制行动承载力。",
  possibility: "这道题用于确认候选路径是否已经接触过真实的人、需求、机会或市场反馈。",
};

const sectionGuide: Record<Question["section"], string> = {
  facts: "按你最近1—3个月的通常情况回答，不需要提供身份证、银行卡、详细住址等敏感信息。",
  goals: "尽量描述一个具体对象、场景或结果；如果暂时说不清，也请保留真实的模糊感。",
  scenarios: "不要选择你认为更正确的答案，请回忆过去半年最近一次类似情况，你实际上做了什么。",
  values: "这里没有标准答案，也不会进入高低分。系统只用它建立你的偏好画像和规划边界。",
  history: "优先写发生过的动作、结果和外部反馈，少用“努力了、很认真、感觉不错”等概括。",
};

const guideOverrides: Record<string, Pick<Question, "whyAsked" | "answerGuide" | "example">> = {
  F02: {
    whyAsked: "可支配现金决定实验可以有多重，也帮助系统避开借贷、裸辞或超出安全垫的建议。",
    answerGuide: "用近三个月平均值估算即可；只算扣除房租、吃饭、还款、照护等固定责任后的部分。",
    example: "例如月收入8000元，固定支出6500元，可自由支配约1500元，应选择1000—3000元。",
  },
  F06: {
    whyAsked: "精力低可能让合理计划仍然失败，因此系统需要判断应该先推进主线，还是先降低任务负荷。",
    answerGuide: "综合睡眠、注意力和完成重要事情后的剩余精力，选择过去两周的平均状态。",
    example: "偶尔一天状态差不算“经常透支”；如果多数天工作后完全无法做重要事情，更接近1—2分。",
  },
  G01: {
    whyAsked: "这是整份报告的问题入口。系统会把它和现实、行为、价值及历史证据交叉验证，而不会照抄你的自我解释。",
    answerGuide: "写清楚“在什么场景、反复发生什么、已经造成什么影响”，不要只写一个抽象词。",
    example: "例如：我想做个人产品，但连续三个月都在换定位，没有访谈过真实用户，也迟迟不敢发布。",
  },
  G02: {
    whyAsked: "系统需要知道这一年你最愿意优先改变什么。若同时写很多方向，后续路线和任务会彼此争夺资源。",
    answerGuide: "只选一个主方向，并写清一年后什么事实能证明它真的改变了。其他愿望可以保留，但不进入第一主线。",
    example: "例如：一年内通过公务员笔试并进入面试，而不是只写‘身体、思想、职业都变好’。",
  },
  G03: {
    whyAsked: "你的解释可能准确，也可能只是当前假设。系统会将它与过去行为进行对照，寻找真正可验证的机制。",
    answerGuide: "可以写多个可能原因，并注明哪些是事实、哪些只是你的猜测。",
    example: "例如：事实是我做了4版方案却没找用户；我的猜测是害怕被否定，也可能是不知道如何访谈。",
  },
  G04: {
    whyAsked: "任何改变都会带来代价。系统需要知道你真正害怕失去什么，才能避免给出你根本不会执行的路线。",
    answerGuide: "写下最可能发生的损失，以及它为什么重要；如果确实想不到，也请写‘暂时想不到’，不要迎合系统。",
    example: "例如：担心备考投入太多后仍没上岸，也担心因此错过校招和稳定收入。",
  },
  G05: {
    whyAsked: "它用于估计维持现状的主观代价，但不会单独决定任务强度或给你贴“缺乏动力”的标签。",
    answerGuide: "想象一年后问题完全没有变化，你最真实的接受程度是多少。",
    example: "如果会失望但仍能承受，可选3；如果已经明显影响生活且必须采取行动，更接近4—5。",
  },
  G07: {
    whyAsked: "朋友鼓励、目标用户需求和真实付费代表完全不同的路径证据，系统需要据此控制投入规模。",
    answerGuide: "只统计对方为解决这个问题付出过时间、行动、机会或金钱的反馈。",
    example: "朋友说“这个想法不错”仍属于朋友评价；目标用户愿意参加访谈或试用，才更接近真实需求。",
  },
  S01: {
    whyAsked: "新想法出现后的第一反应，能帮助系统判断你是在增加现实信息，还是用继续准备缓解不确定感。",
    answerGuide: "回忆最近两个新想法中更常出现的行为，而不是你理想中应该做的行为。",
    example: "如果先看了两周资料、写完整方案后仍未给任何人看，应选择“继续搜索资料”。",
  },
  S03: {
    whyAsked: "失败后的解释方式会影响你是积累有效经验、频繁换方向，还是把一次结果变成身份判决。",
    answerGuide: "选择失败后的24—72小时内最常见的真实反应。",
    example: "嘴上说复盘，但没有记录假设和下一次动作，更接近休息回避或直接换方向。",
  },
  S08: {
    whyAsked: "系统需要区分知识输入、重复练习和带反馈的真实作品，才能决定该给学习任务还是交付任务。",
    answerGuide: "看过去真正花时间最多的方式，而不是偶尔做过的最好方式。",
    example: "收藏20门课、完成2门但没有作品，应选择收藏或完整学完再尝试，而不是项目反馈。",
  },
  V02: {
    whyAsked: "不同人适合的改变速度不同。系统会用它决定采用稳定积累、快速探索还是保留底线的小实验。",
    answerGuide: "把收入、家庭责任和精神压力一起考虑，选择你能持续两年的版本。",
    example: "想探索但不能承受收入清零，可以选择“保留底线，分阶段实验”。",
  },
  H02: {
    whyAsked: "具体行动比“我很努力”更能说明你的执行结构，也能暴露你是否一直停留在学习和准备。",
    answerGuide: "按时间顺序列出3—6个动作，尽量包含发送、发布、访谈、练习、交付或停止。",
    example: "例如：查了10个账号→写了20个选题→拍了3条→发布1条→收到2条评论→之后停更。",
  },
  H01: {
    whyAsked: "过去最认真投入的改变，比你现在对自己的评价更能说明行动承载力和常见断点。",
    answerGuide: "写清目标、开始时间、持续多久以及当时为什么决定开始。",
    example: "例如：去年9月开始准备研究生考试，坚持了4个月，希望通过升学进入新的职业方向。",
  },
  H03: {
    whyAsked: "停止原因能帮助系统区分方向不合适、方法无反馈、现实约束变化和单纯启动困难。",
    answerGuide: "写最后一次行动发生后，具体出现了什么，随后你做了什么决定。",
    example: "例如：连续两次模拟分数没有变化后，我开始频繁换资料，之后两周没有再做完整测试。",
  },
  H04: {
    whyAsked: "系统需要找到已经发生过的成功机制，避免只围绕你的短板设计人生计划。",
    answerGuide: "选择最能被结果证明的一件事，并写清困难、关键动作、持续时间和外部结果。",
    example: "例如升学、完成项目、带人成长、拿到客户结果都可以，重点是你如何做到，而不只是结果名称。",
  },
};

export function questionGuide(question: Question) {
  const override = guideOverrides[question.id];
  return {
    whyAsked: question.whyAsked || override?.whyAsked || dimensionPurpose[question.dimension],
    answerGuide: question.answerGuide || override?.answerGuide || sectionGuide[question.section],
    example: question.example || override?.example || (
      question.type === "scale"
        ? "请把1分理解为左侧描述长期、明显地成立，把5分理解为右侧描述长期、明显地成立；中间分代表程度差异。"
        : question.type === "single"
          ? "如果两个选项都像你，请选择过去半年出现次数更多、或最近一次真实发生的那个。"
          : "建议用“发生了什么—我做了什么—结果是什么”的顺序，写2—5句话。"
    ),
  };
}

export function isCoreRequiredQuestion(question: Question) {
  return Boolean(question.required || adaptiveCoreQuestionIds.includes(question.id));
}

export type AnswerQuality = {
  status: "empty" | "needs_detail" | "ready";
  message: string;
};

const vagueAnswer = /^(不太清楚|不清楚|不知道|说不清|迷茫|规划迷茫|没想过|没有|暂无|暂时没有)[。！!？?\s]*$/;

export function evaluateAnswerQuality(question: Question, value?: string): AnswerQuality {
  const answer = String(value ?? "").trim();
  if (!answer) return {
    status: "empty",
    message: isCoreRequiredQuestion(question) ? "这是建立个人模型的关键题，需要回答后才能继续。" : "本题可以跳过，但相关判断会降低置信度。",
  };
  if (question.type !== "short") return { status: "ready", message: "已记录这个答案。" };
  if (vagueAnswer.test(answer)) return {
    status: "needs_detail",
    message: "现在的回答还不足以产生针对性建议。请写一个真实场景，或明确写出你暂时不知道的具体部分。",
  };
  if (question.id === "G01" && answer.length < 12) return {
    status: "needs_detail",
    message: "请再补充：这个问题在什么场景反复发生，已经影响了什么？",
  };
  if (question.id === "G02") {
    const tooManyDirections = /(身体|健康).*(思想|认知).*(职业|工作)|(职业|工作).*(身体|健康)/.test(answer);
    const observable = /(通过|完成|达到|获得|进入|改善|减少|增加|发布|拿到|考上|上岸|建立|做到)/.test(answer);
    if (tooManyDirections || (!observable && answer.length < 12)) return {
      status: "needs_detail",
      message: "请只选一个一年主方向，并写出可以被事实证明的结果。",
    };
  }
  if (["G03", "H01", "H03"].includes(question.id) && answer.length < 10) return {
    status: "needs_detail",
    message: "请再补充发生了什么、你做了什么，以及最后结果怎样。",
  };
  if (question.id === "H04" && answer.length < 18) return {
    status: "needs_detail",
    message: "请补充当时的困难、你的关键动作，以及能证明结果的外部事实。",
  };
  if (answer.length < 6) return {
    status: "needs_detail",
    message: "回答过短。再补充一个具体动作、场景或结果，分析会更可靠。",
  };
  return { status: "ready", message: "信息具体度合格，系统会把它与其他答案交叉验证。" };
}

export function isVagueCoreStatement(value?: string) {
  const answer = String(value ?? "").trim();
  return !answer || vagueAnswer.test(answer) || answer.length < 8;
}
