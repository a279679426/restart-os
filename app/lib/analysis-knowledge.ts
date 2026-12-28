import { principlesForDimension } from "./principles";
import type { DimensionKey, PersonalModelKey, PersonalModelOutputMode } from "./types";

export type AnalysisFramework = {
  dimension: DimensionKey;
  title: string;
  questions: string[];
  bookLenses: string[];
  forbiddenInferences: string[];
};

export const analysisFrameworks: AnalysisFramework[] = [
  {
    dimension: "reality",
    title: "现实底盘与安全边界",
    questions: ["现金、时间、责任和可调整空间是否支持目标？", "计划是否按理想状态而非真实约束设计？", "哪些风险必须先做可逆化？"],
    bookLenses: ["《反脆弱》：杠铃策略、可逆实验与避免毁灭性风险", "《金钱心理学》：安全边际与个人风险承受能力", "《高效能人士的七个习惯》：影响圈与关注圈"],
    forbiddenInferences: ["不能因收入或学历判断人的价值", "不能建议裸辞、借贷或高风险投入", "不能把暂时资源不足解释为能力不足"],
  },
  {
    dimension: "clarity",
    title: "困境定义与目标清晰度",
    questions: ["用户描述的是问题、情绪还是解决方案想象？", "目标能否被外部事实、期限和对象验证？", "真正要解决的问题是否被表面目标遮蔽？"],
    bookLenses: ["《斯坦福大学人生设计课》：重构问题与多路线原型", "《金字塔原理》：结论、理由与证据分层", "《最重要的事，只有一件》：识别当前关键问题"],
    forbiddenInferences: ["不能把一句自述当作稳定人格", "不能替用户决定人生意义", "不能把目标不清楚等同于懒惰"],
  },
  {
    dimension: "willingness",
    title: "改变意愿、代价与价值冲突",
    questions: ["想要的结果与愿付代价是否匹配？", "用户害怕失去什么，是否存在身份或关系成本？", "承诺是情绪强度还是可持续选择？"],
    bookLenses: ["《自控力》：目标冲突、当下偏好与长期价值", "《被讨厌的勇气》：课题分离与评价恐惧", "《原则》：把价值取舍写成可执行原则"],
    forbiddenInferences: ["不能用意愿分数进行道德评价", "不能鼓励牺牲健康和重要关系", "不能把犹豫直接解释为不想改变"],
  },
  {
    dimension: "assets",
    title: "能力、职业资本与可迁移资产",
    questions: ["能力是自我评价还是有作品、结果和他人反馈？", "哪些经历能形成可迁移的技能组合？", "能力与市场需求之间缺哪段证据？"],
    bookLenses: ["《优秀到不能被忽视》：职业资本与稀缺能力", "《能力陷阱》：通过行动扩展身份", "《刻意练习》：反馈、弱项和有效训练"],
    forbiddenInferences: ["不能只按证书和职位判断能力", "不能把兴趣直接等同于商业机会", "不能虚构用户没有提供的技能"],
  },
  {
    dimension: "action",
    title: "行动模式与行为系统",
    questions: ["阻力发生在启动、持续、聚焦还是反馈？", "用户是否用学习、规划或忙碌替代现实接触？", "环境、能力、提示和任务难度如何共同影响行为？"],
    bookLenses: ["《福格行为模型》：动机、能力、提示同时发生", "《原子习惯》：线索、行为、奖励与环境设计", "《搞定》：把模糊项目变成下一步动作", "《深度工作》：保护高价值注意力"],
    forbiddenInferences: ["不能把执行失败都归因于自律", "不能一次发布大量任务", "不能用打卡次数替代现实结果"],
  },
  {
    dimension: "decision",
    title: "认知偏差与决策质量",
    questions: ["用户如何处理反方证据、失败和不确定性？", "是否存在完美答案、沉没成本、从众或身份驱动？", "能否用小实验替代不可逆判断？"],
    bookLenses: ["《思考，快与慢》：启发式、损失厌恶与过度自信", "《穷查理宝典》：多元模型、能力圈与逆向思考", "《原则》：可信度加权和复盘", "《反脆弱》：可选择性与试错"],
    forbiddenInferences: ["不能声称识别了临床认知障碍", "不能把单次选择固化为性格", "不能用名人经验替用户做决定"],
  },
  {
    dimension: "energy",
    title: "精力、情绪与关系环境",
    questions: ["计划是否考虑睡眠、压力、恢复与关系支持？", "情绪是短期信号还是持续影响功能？", "边界、沟通和环境刺激如何影响行动？"],
    bookLenses: ["《精力管理》：体能、情绪、注意力和意义的周期恢复", "《非暴力沟通》：观察、感受、需要与请求", "《情绪急救》：低风险日常恢复", "《被讨厌的勇气》：课题分离"],
    forbiddenInferences: ["不能进行心理疾病诊断", "严重或持续症状必须建议专业帮助", "不能劝用户切断关系或做重大关系决定"],
  },
  {
    dimension: "possibility",
    title: "路径可能性与市场现实",
    questions: ["路线来自真实需求还是信息想象？", "是否存在用户、作品、收入、合作或角色变化证据？", "下一步怎样最低成本地增加信息量？"],
    bookLenses: ["《斯坦福大学人生设计课》：好奇、行动、重构与原型", "《纳瓦尔宝典》：专长、杠杆与长期主义", "《从0到1》：真实价值与差异化假设", "《精益创业》思想：最小验证与反馈循环"],
    forbiddenInferences: ["不能把匹配度说成成功率", "不能承诺收入或职业结果", "没有需求证据时不能建议重投入开发"],
  },
];

export function frameworkPacket(dimension: DimensionKey) {
  const framework = analysisFrameworks.find((item) => item.dimension === dimension);
  const cards = principlesForDimension(dimension, 60)
    .filter((card) => card.dimensions.includes(dimension) && card.tier !== "启发" && card.evidenceLevel !== "叙事")
    .slice(0, 6).map((card) => ({
    id: card.id,
    book: card.book,
    tier: card.tier,
    sourceKind: card.sourceKind,
    evidenceLevel: card.evidenceLevel,
    evidenceNote: card.evidenceNote,
    principle: card.principle,
    mechanism: card.mechanism,
    rules: card.rules,
    useWhen: card.useWhen,
    activationSignals: card.activationSignals,
    counterSignals: card.counterSignals,
    successSignals: card.successSignals,
    boundary: card.boundary,
    sources: card.sources,
  }));
  return { framework, cards };
}

export type PersonalModelBlueprint = {
  key: PersonalModelKey;
  label: string;
  outputMode: PersonalModelOutputMode;
  distinction: string;
  auditQuestions: string[];
  sourceDimensions: DimensionKey[];
};

export const personalModelBlueprints: PersonalModelBlueprint[] = [
  { key:"reality", label:"现实约束", outputMode:"约束地图", distinction:"描述硬约束、软约束、可调用资源与不可触碰边界，不评价人的价值。", auditQuestions:["哪些约束不可协商？","哪些资源可以被重新配置？","最坏情况下计划是否仍可退出？"], sourceDimensions:["reality"] },
  { key:"needs", label:"需求与痛点", outputMode:"问题定义", distinction:"区分情绪、表面问题、核心需求和用户提前想好的解决方案。", auditQuestions:["问题在哪个场景重复发生？","改善后会出现什么外部变化？","是否把解决方案误当成了问题？"], sourceDimensions:["clarity"] },
  { key:"identity", label:"价值与身份", outputMode:"偏好画像", distinction:"价值偏好没有高低分，只用于判断路线代价是否与用户想要的生活一致。", auditQuestions:["用户更看重什么？","害怕失去什么身份或关系？","公开、风险和时间偏好有什么边界？"], sourceDimensions:["willingness","decision"] },
  { key:"readiness", label:"改变准备度", outputMode:"准备度", distinction:"把渴望强度、重要程度、代价接受度和实际承诺分开。", auditQuestions:["说想改变还是已经投入？","愿付代价是否具体？","边界与承诺是否冲突？"], sourceDimensions:["willingness"] },
  { key:"assets", label:"能力与资产", outputMode:"证据矩阵", distinction:"分开知识、技能、作品、信任资产与可调用资源。", auditQuestions:["能力是否有作品或结果？","谁给过具体反馈？","哪些能力能迁移到候选路径？"], sourceDimensions:["assets"] },
  { key:"action", label:"行动系统", outputMode:"准备度", distinction:"分别定位启动、聚焦、持续、反馈与中断恢复。", auditQuestions:["行动链断在哪一步？","是否用学习替代交付？","中断后怎样重新开始？"], sourceDimensions:["action"] },
  { key:"decision", label:"决策系统", outputMode:"准备度", distinction:"观察信息充分度、反方证据、可逆性、止损与复盘。", auditQuestions:["如何处理不确定性？","什么会改变当前判断？","退出条件是否提前写清？"], sourceDimensions:["decision"] },
  { key:"energy", label:"能量与环境", outputMode:"约束地图", distinction:"区分睡眠与体力、认知负荷、情绪消耗、关系和环境支持；不做疾病诊断。", auditQuestions:["负荷来自哪里？","什么环境提高执行？","是否持续影响基本功能？"], sourceDimensions:["energy","reality"] },
  { key:"opportunity", label:"路径与机会", outputMode:"机会集合", distinction:"区分路径可见度、机会可达性、真实需求、能力迁移、试错成本与结构约束。", auditQuestions:["机会来自想象还是真实接触？","能否进入相关人群和场景？","什么最低成本实验能增加信息？"], sourceDimensions:["possibility","assets","reality"] },
  { key:"adaptability", label:"学习与适应", outputMode:"证据矩阵", distinction:"观察能否吸收反馈、迁移能力、修正假设并在中断后复原。", auditQuestions:["失败是否转成下一次实验？","学习是否留下表现变化？","反馈是否真的改变策略？"], sourceDimensions:["assets","action","decision"] },
];

export const routeDesignFramework = [
  {
    book: "《斯坦福大学人生设计课》",
    role: "并行生成多个奥德赛计划，再用低成本原型体验，而不是寻找唯一正确答案。",
    guardrail: "每条路线必须能在30天内接触真实日常；不能只是职业名称或成功想象。",
  },
  {
    book: "《能力陷阱》",
    role: "新身份通过行动、关系和真实项目逐渐形成，不等待先想清楚再改变。",
    guardrail: "24小时动作必须是目标身份真实会做的行为，不能只是学习和规划。",
  },
  {
    book: "《优秀到不能被忽视》",
    role: "兴趣之外还要检查稀缺能力、作品证据与可积累的职业资本。",
    guardrail: "喜欢结果光环不等于喜欢真实工作过程；路线必须写清日常与代价。",
  },
  {
    book: "《反脆弱》",
    role: "保留现实安全垫，用可逆、下行有限的小实验换取信息和选择权。",
    guardrail: "学生不以高消费换试错，上班族不以裸辞证明决心。",
  },
  {
    book: "《精益创业》",
    role: "用最小验证、真实反馈和停止条件判断路线，而不是按投入时长投票。",
    guardrail: "30天验收必须留下作品、表现、关系、使用或价值反馈等外部证据。",
  },
  {
    book: "《纳瓦尔宝典》与《从0到1》",
    role: "把个人专长连接到具体对象的问题，说明价值通过什么载体被使用和交换。",
    guardrail: "价值不只等于收入，也可以表现为机会、信任、认可或生活改善，但必须可观察。",
  },
] as const;
