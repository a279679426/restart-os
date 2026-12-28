export type DimensionKey =
  | "reality"
  | "clarity"
  | "willingness"
  | "assets"
  | "action"
  | "decision"
  | "energy"
  | "possibility";

export type QuestionType = "single" | "scale" | "short";

export type QuestionOption = {
  label: string;
  value: string;
  score?: number;
};

export type Question = {
  id: string;
  section: "facts" | "goals" | "scenarios" | "values" | "history";
  dimension: DimensionKey;
  type: QuestionType;
  prompt: string;
  hint?: string;
  whyAsked?: string;
  answerGuide?: string;
  example?: string;
  required?: boolean;
  analysisMode?: "score" | "profile" | "constraint" | "evidence";
  options?: QuestionOption[];
};

export type Answers = Record<string, string>;
export type AnalysisDepth = "quick" | "standard" | "deep";

export type PossibilityCategory = "main" | "latent" | "wild" | "inertia";

export type LifePossibility = {
  id: string;
  title: string;
  category: PossibilityCategory;
  identity: string;
  domain: string;
  goalScene: string;
  mechanismPathId: string;
  alignmentScore: number;
  readinessScore: number;
  confidence: "高" | "中" | "低";
  whyItMayFit: string;
  desireEvidence: string[];
  counterEvidence: string[];
  futureState: {
    dailyLife: string;
    valueCreated: string;
    assets: string[];
    relationships: string[];
    cost: string;
  };
  first24HourAction: string;
  thirtyDayTrial: string;
  valueHypothesis: string;
  valueExchange?: {
    beneficiary: string;
    contribution: string;
    carrier: string;
    returnSignal: string;
  };
  principleIds?: string[];
  stopRule: string;
  publicCaseIds: string[];
};

export type DimensionResult = {
  key: DimensionKey;
  label: string;
  score: number;
  level: "稳固" | "可用" | "待验证" | "优先修复";
  summary: string;
  evidence: string[];
  modelInterpretation?: string;
  modelHypotheses?: string[];
  modelPrinciples?: string[];
};

export type EvidenceItem = {
  claim: string;
  sourceIds: string[];
  strength: "强" | "中" | "弱";
  type: "事实" | "行为" | "价值" | "历史" | "自我解释";
};

export type PersonalModelKey =
  | "reality"
  | "needs"
  | "identity"
  | "readiness"
  | "assets"
  | "action"
  | "decision"
  | "energy"
  | "opportunity"
  | "adaptability";

export type PersonalModelOutputMode = "约束地图" | "问题定义" | "偏好画像" | "准备度" | "证据矩阵" | "机会集合";

export type PersonalModelModule = {
  key: PersonalModelKey;
  label: string;
  outputMode: PersonalModelOutputMode;
  state: string;
  summary: string;
  confidence: "高" | "中" | "低";
  evidence: string[];
  unknowns: string[];
  sourceDimensions: DimensionKey[];
  score?: number;
};

export type PreferenceAxis = {
  key: "stability" | "autonomy" | "visibility" | "horizon";
  label: string;
  left: string;
  right: string;
  position: "left" | "balanced" | "right" | "unknown";
  evidence: string;
};

export type PersonalModelV4 = {
  version: "person-model-v4";
  observedAt: string;
  thesis: string;
  modules: PersonalModelModule[];
  preferences: PreferenceAxis[];
  knownFacts: string[];
  hypotheses: string[];
  unknowns: string[];
  evidenceQuality: { strong: number; medium: number; weak: number };
};

export type AnalysisLayer = {
  id: string;
  title: string;
  conclusion: string;
  evidence: string[];
  hypotheses: string[];
  principleIds: string[];
  confidence: "高" | "中" | "低";
};

export type ModelAnalysis = {
  version: string;
  analyzedAt: string;
  executiveSummary: string;
  currentStage: string;
  coreMechanism: string;
  personalProfile?: {
    codename: string;
    archetype: string;
    currentLevel: string;
    profileSummary: string;
    coreStrength: string;
    primaryRisk: string;
    nextUnlock: string;
  };
  painProjection?: {
    title: string;
    description: string;
    signals: string[];
  };
  futureProjection?: {
    title: string;
    description: string;
    signals: string[];
  };
  lifePossibilities?: LifePossibility[];
  evidenceLedger: EvidenceItem[];
  layers: AnalysisLayer[];
  crossPatterns: Array<{
    name: string;
    description: string;
    evidence: string[];
    risk: string;
    leverage: string;
  }>;
  strengthsWithConditions: Array<{
    strength: string;
    condition: string;
    evidence: string[];
  }>;
  priorityOrder: Array<{
    rank: number;
    focus: string;
    reason: string;
    successSignal: string;
  }>;
  followUpQuestions: Array<{
    id: string;
    dimension: DimensionKey;
    question: string;
    whyItMatters: string;
  }>;
  routeAdvice: string;
  safetyNote: string;
  knownFacts?: string[];
  hypotheses?: string[];
  unknowns?: string[];
};

export type DiagnosisConflict = {
  id: string;
  title: string;
  evidence: string;
  question: string;
  dimension: DimensionKey;
};

export type FollowUpQuestion = {
  id: string;
  prompt: string;
  reason: string;
  dimension: DimensionKey;
  answered?: boolean;
};

export type ReportConfirmation = {
  verdict: "accurate" | "partial" | "inaccurate";
  correctedDilemma: string;
  notes: string;
  confirmedAt: string;
};

export type Diagnosis = {
  generatedAt: string;
  completeness: number;
  coreDilemma: string;
  dilemmaType: string;
  summary: string;
  dimensions: DimensionResult[];
  strengths: string[];
  constraints: string[];
  uncertainties: string[];
  confidence: "高" | "中" | "低";
  conflicts: DiagnosisConflict[];
  followUps: FollowUpQuestion[];
  confirmation?: ReportConfirmation;
  recommendations: Array<{
    title: string;
    reason: string;
    principleIds: string[];
  }>;
  modelNarrative?: string;
  modelAnalysis?: ModelAnalysis;
  personalModel?: PersonalModelV4;
  lifePossibilities?: LifePossibility[];
  analysisRuntime?: {
    mode: "model" | "rules";
    status: "success" | "unconfigured" | "failed";
    latencyMs?: number;
    message: string;
  };
};

export type PrincipleCard = {
  id: string;
  category: "行动习惯" | "学习专注" | "认知决策" | "职业方向" | "财富商业" | "情绪关系";
  rank: number;
  book: string;
  priority: "A" | "B" | "C";
  tier: "核心" | "辅助" | "启发";
  sourceKind: "研究支持" | "实践框架" | "专家经验" | "大众叙事";
  evidenceLevel: "较强" | "中等" | "有限" | "叙事";
  evidenceNote: string;
  principle: string;
  mechanism: string;
  rules: string[];
  useWhen: string;
  activationSignals: string[];
  counterSignals: string[];
  taskExample: string;
  successSignals: string[];
  boundary: string;
  sources: Array<{
    label: string;
    url?: string;
    note: string;
  }>;
  dimensions: DimensionKey[];
};

export type TaskKind = "main" | "side" | "maintenance" | "repair";
export type TaskStatus = "todo" | "done" | "skipped";

export type TaskScoreBreakdown = {
  diagnosisRelevance: number;
  milestoneImpact: number;
  evidenceStrength: number;
  willingnessFit: number;
  feasibility: number;
  reversibility: number;
  principleSupport: number;
};

export type LifeTask = {
  id: string;
  title: string;
  description: string;
  kind: TaskKind;
  dimension: DimensionKey;
  principleId: string;
  score: number;
  scoreBreakdown: TaskScoreBreakdown;
  week: number;
  whyNow: string;
  impactForecast: string;
  duration: number;
  evidenceStandard: string;
  requiredMaterials?: string;
  sourceInstruction?: string;
  starterStep?: string;
  starterEvidence?: string;
  standardStep?: string;
  copingFallback?: string;
  identityAction?: string;
  valueTarget?: string;
  valueCreated?: string;
  futureUnlock?: string;
  activation?: {
    level: "starter" | "standard" | "full";
    scheduledFor: "now" | "tonight" | "tomorrow";
    barrier: "time" | "unclear" | "too_big" | "fear" | "energy" | "disagree";
    startedAt: string;
    microEvidence?: string;
    microCompletedAt?: string;
  };
  status: TaskStatus;
  evidence?: string;
  createdAt: string;
  completedAt?: string;
  modelRationale?: string;
  evidenceAssessment?: {
    quality: "强" | "中" | "弱";
    finding: string;
    nextAdjustment: string;
    externality?: "外部结果" | "具体行动" | "内部感受";
    hypothesisEffect?: "支持" | "削弱" | "无关" | "待判断";
    valueEvidence?: "已创造价值" | "已产生作品" | "已接触现实" | "仅内部感受" | "待判断";
  };
};

export type Willingness = {
  thirtyDayOutcome: string;
  weeklyHours: number;
  selectedPath: string;
  goalScene?: string;
  selectedPossibilityId?: string;
  trialIdentity?: string;
  trialStartedAt?: string;
  valueHypothesis?: string;
  acceptedCosts: string[];
  boundaries: string[];
};

export type ActionBlueprint = {
  outcome: string;
  weeklyHours: number;
  milestones: Array<{
    week: number;
    title: string;
    externalEvidence: string;
    gate: string;
  }>;
};

export type WeeklyReview = {
  id: string;
  result: string;
  blocker: string;
  nextStrategy: string;
  identityFit?: number;
  valueCreated?: string;
  desireToContinue?: number;
  createdAt: string;
  modelSummary?: string;
  recalibration?: string;
  principleEffects?: Array<{
    principleId: string;
    effect: "支持" | "削弱" | "待判断";
    evidence: string;
    nextUse: string;
  }>;
};

export type AppState = {
  profileId: string;
  answers: Answers;
  diagnosis: Diagnosis | null;
  willingness: Willingness | null;
  tasks: LifeTask[];
  completedTaskCount: number;
  reviews: WeeklyReview[];
  pendingReview?: WeeklyReview;
  modelConnected: boolean;
};

export type RestartUser = {
  profileId: string;
  displayName: string;
  avatar: "male" | "female";
  issuedAt: number;
};
