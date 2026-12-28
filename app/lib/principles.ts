import type { DimensionKey, PrincipleCard } from "./types";

type Seed = Omit<
  PrincipleCard,
  | "id"
  | "rules"
  | "tier"
  | "sourceKind"
  | "evidenceLevel"
  | "evidenceNote"
  | "mechanism"
  | "activationSignals"
  | "counterSignals"
  | "successSignals"
  | "sources"
> & { rules?: string[] };

const seeds: Seed[] = [
  // 行动、自律与习惯 Top10
  { category:"行动习惯", rank:1, book:"《原子习惯》/《掌控习惯》", priority:"A", principle:"用微小行动为目标身份投票，并优先设计环境。", useWhen:"知道要做什么却难以持续时", taskExample:"把主线第一步缩到15分钟，并提前摆好所需材料。", boundary:"不能用打卡次数替代真实结果。", dimensions:["action","energy"] },
  { category:"行动习惯", rank:2, book:"《自控力》", priority:"B", principle:"先识别冲动与压力，再使用预先承诺保护选择。", useWhen:"压力下反复偏离计划时", taskExample:"写下最常见诱因，并为明天设置一个物理阻断。", boundary:"自控不是无限意志力，长期透支要先修复环境。", dimensions:["action","energy"] },
  { category:"行动习惯", rank:3, book:"《高效能人士的七个习惯》", priority:"A", principle:"以终为始，把重要但不紧急的事排进日程。", useWhen:"每天很忙但主线没有推进时", taskExample:"写下30天结果，并锁定明天唯一关键动作。", boundary:"价值宣言必须落到现实日程。", dimensions:["clarity","action"] },
  { category:"行动习惯", rank:4, book:"《微习惯》", priority:"A", principle:"起步动作要小到几乎不可能失败。", useWhen:"任务连续两次没开始时", taskExample:"把“完成方案”改成“打开文档写3句话”。", boundary:"微动作只负责启动，不能永远停在低难度。", dimensions:["action"] },
  { category:"行动习惯", rank:5, book:"《福格行为模型》", priority:"A", principle:"行为由动机、能力和提示共同发生，先降低难度。", useWhen:"意愿很强但总做不到时", taskExample:"保留提示不变，把任务难度降低一半。", boundary:"不要把所有失败归因于动机不足。", dimensions:["action","energy"] },
  { category:"行动习惯", rank:6, book:"《拖延心理学》", priority:"A", principle:"拖延常在保护自尊或回避不确定性，要拆除完美主义。", useWhen:"反复准备却不交付时", taskExample:"提交一个允许不完美的V0版本并收一条反馈。", boundary:"持续严重功能受损需要专业支持。", dimensions:["action","decision"] },
  { category:"行动习惯", rank:7, book:"《搞定》", priority:"A", principle:"把模糊承诺转成可见的下一步行动，并定期回顾。", useWhen:"脑中事项太多、任务含糊时", taskExample:"清空收集箱，为主线写出动词开头的下一步。", boundary:"整理系统不能代替实际执行。", dimensions:["action","clarity"] },
  { category:"行动习惯", rank:8, book:"《深度工作》", priority:"A", principle:"为高价值认知工作建立无干扰时间块。", useWhen:"时间不少但总被消息切碎时", taskExample:"安排25分钟飞行模式，只完成主线产出。", boundary:"不能忽略恢复与必要协作。", dimensions:["action","energy"] },
  { category:"行动习惯", rank:9, book:"《精力管理》", priority:"B", principle:"任务要匹配精力周期，工作与恢复交替。", useWhen:"计划合理但总在低能量时段失败时", taskExample:"记录三天精力曲线，把主线移到峰值时段。", boundary:"长期异常疲劳不能只靠效率方法解释。", dimensions:["energy","action"] },
  { category:"行动习惯", rank:10, book:"《最重要的事，只有一件》", priority:"A", principle:"每天只保留一个能让其他事情更容易的关键动作。", useWhen:"同时推进太多方向时", taskExample:"删除今天两项伪优先级，只保留一项现实接触任务。", boundary:"唯一主线不等于忽视健康和必要责任。", dimensions:["clarity","action"] },

  // 学习、专注与知识转化 Top10
  { category:"学习专注", rank:1, book:"《刻意练习》", priority:"A", principle:"练习要有明确目标、及时反馈，并针对薄弱环节。", useWhen:"投入很多但能力提升不明显时", taskExample:"选一个薄弱动作练20分钟，并让真实对象评分。", boundary:"不是所有领域都有成熟标准，反馈源需要甄别。", dimensions:["assets","action"] },
  { category:"学习专注", rank:2, book:"《认知天性》", priority:"A", principle:"提取、间隔和交错练习比重复阅读更能形成记忆。", useWhen:"看懂了却用不出来时", taskExample:"关闭资料，用自己的话写出5个要点和一个应用。", boundary:"提取练习服务于应用，不以记忆量作为唯一结果。", dimensions:["assets"] },
  { category:"学习专注", rank:3, book:"《如何阅读一本书》", priority:"B", principle:"先明确阅读目的，再选择检视、分析或主题阅读。", useWhen:"书看得多但与当前问题脱节时", taskExample:"围绕主线问题比较三本书的不同答案。", boundary:"不是每本书都值得逐页精读。", dimensions:["assets","decision"] },
  { category:"学习专注", rank:4, book:"《费曼学习法》", priority:"A", principle:"用自己的话解释，暴露理解缺口。", useWhen:"概念会复述但不会使用时", taskExample:"录一段3分钟解释给零基础者，再标出卡顿处。", boundary:"表达流畅不代表结论真实，仍需事实校验。", dimensions:["assets"] },
  { category:"学习专注", rank:5, book:"《学习之道》", priority:"A", principle:"在专注与发散之间切换，并通过组块降低负担。", useWhen:"钻牛角尖或学习容易卡死时", taskExample:"专注25分钟后散步10分钟，再回看同一问题。", boundary:"发散不是无限刷信息。", dimensions:["assets","energy"] },
  { category:"学习专注", rank:6, book:"《心流》", priority:"B", principle:"挑战与能力匹配、目标清晰、反馈及时，才更容易沉浸。", useWhen:"任务太难而焦虑或太易而无聊时", taskExample:"把任务调整到“略高于现有能力”并定义即时反馈。", boundary:"沉浸感不是价值判断，可能沉浸在低价值活动。", dimensions:["action","energy"] },
  { category:"学习专注", rank:7, book:"《考试脑科学》", priority:"B", principle:"睡眠、间隔复习和主动回忆共同影响巩固。", useWhen:"短期记住、很快遗忘时", taskExample:"为关键知识安排1天、3天、7天三次回忆。", boundary:"不用于医疗或神经科学诊断。", dimensions:["assets","energy"] },
  { category:"学习专注", rank:8, book:"《金字塔原理》", priority:"A", principle:"结论先行，信息按同一标准分组并形成逻辑递进。", useWhen:"表达冗长、方案别人看不懂时", taskExample:"用“一句话结论+三个理由”重写当前方案。", boundary:"结构清晰不能弥补事实错误。", dimensions:["assets","clarity"] },
  { category:"学习专注", rank:9, book:"《卡片笔记写作法》", priority:"B", principle:"记录可独立理解的原子观点，并通过连接推动输出。", useWhen:"笔记很多但无法形成作品时", taskExample:"把今天输入改写成3张自己的观点卡并连接到一个选题。", boundary:"不要把收集卡片变成新的拖延。", dimensions:["assets","action"] },
  { category:"学习专注", rank:10, book:"《第一性原理学习法》", priority:"B", principle:"拆开默认假设，从基础事实重新组合路径。", useWhen:"被既有教程限制、成本过高时", taskExample:"列出当前方案的5个假设，找出可删除的一个。", boundary:"第一性原理不是拒绝经验与证据。", dimensions:["decision","assets"] },

  // 认知、思维与决策 Top10
  { category:"认知决策", rank:1, book:"《认知觉醒》", priority:"B", principle:"通过元认知观察自己，并用行动反馈替代空想。", useWhen:"懂得很多却改变很少时", taskExample:"记录一次念头—行为—结果链，设计明天的小实验。", boundary:"不能用“认知层级”给人贴优劣标签。", dimensions:["decision","action"] },
  { category:"认知决策", rank:2, book:"《思考，快与慢》", priority:"A", principle:"重要决策要检查锚定、损失厌恶和过度自信。", useWhen:"面对高代价选择或情绪化判断时", taskExample:"写出初始锚点、反方证据和基准概率。", boundary:"偏差清单不能自动得出正确答案。", dimensions:["decision"] },
  { category:"认知决策", rank:3, book:"《穷查理宝典》", priority:"A", principle:"用多元模型、能力圈和逆向思考避免重大错误。", useWhen:"只从单一视角判断复杂问题时", taskExample:"从用户、现金流、激励和失败四个角度重看方案。", boundary:"名人经验不是对所有人的处方。", dimensions:["decision","possibility"] },
  { category:"认知决策", rank:4, book:"《原则》", priority:"A", principle:"把反复出现的错误转成可检验规则，并按可信度吸收意见。", useWhen:"同类错误反复发生时", taskExample:"将本周一个错误写成“当…就…”规则并设复查日期。", boundary:"个人原则必须接受新证据修正。", dimensions:["decision","action"] },
  { category:"认知决策", rank:5, book:"《底层逻辑》", priority:"B", principle:"把事实、观点、利益与规则分开分析。", useWhen:"争论很多但问题定义不清时", taskExample:"把困境拆成已知事实、个人判断、各方利益和制度约束。", boundary:"框架不能替代具体行业知识。", dimensions:["clarity","decision"] },
  { category:"认知决策", rank:6, book:"《影响力》", priority:"A", principle:"识别互惠、承诺一致、社会认同和稀缺对判断的影响。", useWhen:"销售、沟通或被强烈说服时", taskExample:"检查当前决定中是否存在稀缺倒计时或从众压力。", boundary:"不得把原则用于操控和隐瞒。", dimensions:["decision","energy"] },
  { category:"认知决策", rank:7, book:"《反脆弱》", priority:"A", principle:"保留下行有限、上行开放的可选择性。", useWhen:"方向不确定但需要行动时", taskExample:"设计一个损失不超过两小时、可能获得真实机会的实验。", boundary:"不能把高风险赌博包装成反脆弱。", dimensions:["decision","possibility"] },
  { category:"认知决策", rank:8, book:"《置身事内》", priority:"B", principle:"个人选择要放回制度、地区和产业结构中理解。", useWhen:"职业选择受城市和行业政策影响时", taskExample:"补充目标行业的区域、组织和政策约束清单。", boundary:"宏观框架不预测个人必然结果。", dimensions:["reality","possibility"] },
  { category:"认知决策", rank:9, book:"《乌合之众》", priority:"C", principle:"群体情境可能放大情绪和从众。", useWhen:"观点主要来自热搜或群体情绪时", taskExample:"离开信息流24小时，再独立写判断依据。", boundary:"历史概括不能用于给具体群体或个人定性。", dimensions:["decision"] },
  { category:"认知决策", rank:10, book:"《社会心理学》", priority:"B", principle:"区分情境影响、归因偏差和从众压力。", useWhen:"把失败全部归因于自己或他人品质时", taskExample:"分别写出个人因素、情境因素和可改变因素。", boundary:"不进行人格或临床诊断。", dimensions:["decision","energy"] },

  // 职业成长与人生方向 Top10
  { category:"职业方向", rank:1, book:"《终身成长》", priority:"A", principle:"把能力看作可发展过程，用过程证据替代身份判决。", useWhen:"因一次失败判断自己不适合时", taskExample:"把“我不行”改成一个可训练动作并完成一次反馈练习。", boundary:"成长思维不能否认现实约束和差异。", dimensions:["assets","action"] },
  { category:"职业方向", rank:2, book:"《纳瓦尔宝典》", priority:"B", principle:"寻找特殊知识、责任和可复制杠杆的交点。", useWhen:"想建立个人业务或长期资产时", taskExample:"列出三项难以外包的个人优势，并做一个可重复交付。", boundary:"成功者经验存在幸存者偏差。", dimensions:["assets","possibility"] },
  { category:"职业方向", rank:3, book:"《斯坦福大学人生设计课》", priority:"A", principle:"同时设计多个版本的人生，用原型体验而非空想选择。", useWhen:"不知道还有什么路可走时", taskExample:"画三条五年路线，并为最陌生路线约一次访谈。", boundary:"路线是待验证假设，不是命运预测。", dimensions:["clarity","possibility"] },
  { category:"职业方向", rank:4, book:"《远见》", priority:"A", principle:"用长期职业阶段管理能力资产、关系资产与声誉资产。", useWhen:"只看眼前薪资或职位时", taskExample:"评估当前机会在三类职业资产上的净增量。", boundary:"长期规划必须允许环境变化。", dimensions:["assets","clarity"] },
  { category:"职业方向", rank:5, book:"《能力陷阱》", priority:"A", principle:"先尝试新的行动与关系，再更新职业身份。", useWhen:"被旧身份限制、不敢转型时", taskExample:"完成一次新角色的小型真实交付，而不是继续自我分析。", boundary:"行动实验不能绕过资质与安全要求。", dimensions:["action","possibility"] },
  { category:"职业方向", rank:6, book:"《优秀到不能被忽视》", priority:"A", principle:"先积累稀缺而有价值的职业资本，再换取控制力。", useWhen:"只追随兴趣但缺少市场能力时", taskExample:"找出目标领域最稀缺的一项能力并做可评分练习。", boundary:"职业资本不等于无止境忍受有害环境。", dimensions:["assets","possibility"] },
  { category:"职业方向", rank:7, book:"《跃迁》", priority:"B", principle:"选择高价值区，用系统和杠杆放大个人能力。", useWhen:"努力分散、回报增长缓慢时", taskExample:"比较三个方向的需求密度、优势匹配和杠杆空间。", boundary:"高价值区必须用真实需求验证。", dimensions:["possibility","decision"] },
  { category:"职业方向", rank:8, book:"《把时间当作朋友》", priority:"B", principle:"接受积累规律，用持续行动替代速成焦虑。", useWhen:"频繁换方向、期待立刻逆袭时", taskExample:"为一项长期能力定义连续12周的最低产出。", boundary:"长期主义不能成为不复盘的借口。", dimensions:["action","willingness"] },
  { category:"职业方向", rank:9, book:"《你的降落伞是什么颜色》", priority:"A", principle:"从技能、偏好、环境和人群四面盘点理想工作。", useWhen:"职业选择只有岗位名称、缺少具体条件时", taskExample:"写出最想使用的技能、服务的人和工作环境。", boundary:"兴趣盘点必须与现实机会交叉验证。", dimensions:["assets","clarity"] },
  { category:"职业方向", rank:10, book:"《转行》", priority:"A", principle:"新职业身份通过项目、关系和实验逐步形成。", useWhen:"想转行但无法承担一次性跳跃时", taskExample:"用7天完成目标职业的一项微型真实任务。", boundary:"不建议在无安全垫时冲动裸辞。", dimensions:["possibility","reality"] },

  // 财富、搞钱与商业 Top10
  { category:"财富商业", rank:1, book:"《富爸爸穷爸爸》", priority:"C", principle:"区分带来现金流的资产与持续消耗现金的负担。", useWhen:"缺少基础现金流意识时", taskExample:"按真实现金流重做个人资产负债清单。", boundary:"案例与投资结论需核验，不提供具体投资建议。", dimensions:["reality","decision"] },
  { category:"财富商业", rank:2, book:"《小狗钱钱》", priority:"A", principle:"把目标账户、基础储蓄和成功证据做成简单机制。", useWhen:"收入不高且财务目标模糊时", taskExample:"建立一个具体目标账户，并记录今天的一条成功证据。", boundary:"不替代专业财务规划。", dimensions:["reality","action"] },
  { category:"财富商业", rank:3, book:"《纳瓦尔宝典》", priority:"B", principle:"将特殊知识产品化，并寻找代码、媒体或团队杠杆。", useWhen:"希望从时间换钱转向可复制交付时", taskExample:"把一次服务拆成可复用模板、内容或工具。", boundary:"杠杆不等于无成本被动收入。", dimensions:["assets","possibility"] },
  { category:"财富商业", rank:4, book:"《穷查理宝典》", priority:"A", principle:"守住能力圈，先避免不可逆的大错误。", useWhen:"面对陌生项目、投资或合作时", taskExample:"列出不懂的变量和最坏损失，不能解释就不扩大投入。", boundary:"不输出个股、基金或借贷建议。", dimensions:["decision","reality"] },
  { category:"财富商业", rank:5, book:"《金钱心理学》", priority:"A", principle:"财务结果受行为、风险和运气影响，留出足够余地。", useWhen:"因别人收益而焦虑或过度冒险时", taskExample:"写下自己的“够用”标准和不可触碰安全垫。", boundary:"历史收益不代表未来表现。", dimensions:["decision","reality"] },
  { category:"财富商业", rank:6, book:"《巴比伦最富有的人》", priority:"B", principle:"先支付自己、控制支出，并只承担能理解的风险。", useWhen:"缺少最基础储蓄纪律时", taskExample:"设置收入到账后的自动储蓄比例。", boundary:"比例需适应实际生活责任。", dimensions:["reality","action"] },
  { category:"财富商业", rank:7, book:"《财务自由之路》", priority:"B", principle:"同时改善储蓄率、主动收入和长期计划。", useWhen:"只靠节省或只想暴增收入时", taskExample:"分别写一个降成本动作和一个提升收入能力动作。", boundary:"不承诺财务自由时间表。", dimensions:["reality","assets"] },
  { category:"财富商业", rank:8, book:"《有钱人和你想的不一样》", priority:"C", principle:"金钱信念可以作为反思问题，但不能当作贫富因果。", useWhen:"对收费、销售或金钱有强烈羞耻时", taskExample:"写下一个金钱判断及其反例，再做一次小额价值交换。", boundary:"不得把贫困归咎于个人心态。", dimensions:["decision","willingness"] },
  { category:"财富商业", rank:9, book:"《投资最重要的事》", priority:"A", principle:"关注风险、周期、第二层思维和安全边际。", useWhen:"评估投入大、周期长的选择时", taskExample:"写出共识预期、不同判断、下行风险和退出条件。", boundary:"仅用于通用决策教育，不给投资标的。", dimensions:["decision","reality"] },
  { category:"财富商业", rank:10, book:"《从0到1》", priority:"B", principle:"寻找差异化价值，而不是在同质竞争中只拼效率。", useWhen:"产品定位与同行几乎一样时", taskExample:"找到一个被忽略的人群问题并完成5次访谈。", boundary:"差异化必须通过用户付费或行为验证。", dimensions:["possibility","assets"] },

  // 情绪、内耗与关系 Top10
  { category:"情绪关系", rank:1, book:"《被讨厌的勇气》", priority:"B", principle:"区分自己的课题与他人的课题，把注意力放回可控制行动。", useWhen:"过度受评价影响时", taskExample:"列出当前冲突中自己能负责的三件事。", boundary:"课题分离不能用于逃避责任或切断关系。", dimensions:["energy","decision"] },
  { category:"情绪关系", rank:2, book:"《蛤蟆先生去看心理医生》", priority:"C", principle:"观察情绪状态和互动位置，增加自我觉察。", useWhen:"在关系中反复出现同一种反应时", taskExample:"记录一次事件、感受、念头和行为，不急着解释人格。", boundary:"故事不能替代心理治疗或临床判断。", dimensions:["energy"] },
  { category:"情绪关系", rank:3, book:"《非暴力沟通》", priority:"A", principle:"区分观察、感受、需要和具体请求。", useWhen:"需要谈边界、反馈或合作时", taskExample:"用四步结构提出一个可回答的请求。", boundary:"沟通技巧不能保证对方同意，也不能用于操控。", dimensions:["energy","action"] },
  { category:"情绪关系", rank:4, book:"《人性的弱点》", priority:"B", principle:"真诚关注他人，减少指责，从对方关心的问题开始。", useWhen:"合作关系紧张或表达只讲自己时", taskExample:"先复述对方目标，再提出你的合作建议。", boundary:"过滤讨好和操控式表达。", dimensions:["energy","possibility"] },
  { category:"情绪关系", rank:5, book:"《也许你该找个人聊聊》", priority:"C", principle:"允许求助，通过叙事重新看见自己。", useWhen:"长期独自打转、需要外部视角时", taskExample:"向可信任的人讲述完整事件并只请对方指出盲区。", boundary:"不提炼治疗方案；严重困扰应寻求专业帮助。", dimensions:["energy","clarity"] },
  { category:"情绪关系", rank:6, book:"《亲密关系》", priority:"C", principle:"关系质量来自持续沟通、边界和冲突修复。", useWhen:"重要关系持续影响行动计划时", taskExample:"约定一次不指责的30分钟需求沟通。", boundary:"同名版本较多，不做依恋类型诊断。", dimensions:["energy","reality"] },
  { category:"情绪关系", rank:7, book:"《高敏感是种天赋》", priority:"C", principle:"关注刺激负荷、边界和恢复方式。", useWhen:"环境刺激后精力快速耗尽时", taskExample:"减少一个高刺激来源并记录三天恢复变化。", boundary:"“高敏感”不是产品可诊断的人格标签。", dimensions:["energy"] },
  { category:"情绪关系", rank:8, book:"《情绪急救》", priority:"A", principle:"面对拒绝、失败和反刍，先采用低风险日常自助。", useWhen:"短期挫折影响正常行动时", taskExample:"停止反刍10分钟，完成一个恢复性动作并联系支持者。", boundary:"持续或严重症状必须寻求专业帮助。", dimensions:["energy","action"] },
  { category:"情绪关系", rank:9, book:"《爱的五种语言》", priority:"B", principle:"表达偏好不同，需要通过具体行为确认。", useWhen:"双方都在付出但彼此感受不到时", taskExample:"询问对方本周最希望得到的一项具体支持。", boundary:"不把偏好固化成人格分类。", dimensions:["energy"] },
  { category:"情绪关系", rank:10, book:"《允许一切发生》/《屏蔽力》类", priority:"C", principle:"允许情绪存在，同时选择不被所有刺激牵引。", useWhen:"受舆论、评价和小事持续干扰时", taskExample:"设置信息边界，并把注意力拉回今天唯一主线。", boundary:"流行表达不作为系统底层理论。", dimensions:["energy","action"] },
];

type QualityFields = Pick<
  PrincipleCard,
  | "tier"
  | "sourceKind"
  | "evidenceLevel"
  | "evidenceNote"
  | "mechanism"
  | "activationSignals"
  | "counterSignals"
  | "successSignals"
  | "sources"
>;

const coreIds = new Set([
  "P001", "P003", "P005", "P007", "P009", "P011", "P012", "P018",
  "P022", "P024", "P027", "P030", "P033", "P035", "P036", "P043",
  "P045", "P050", "P053",
]);

const researchIds = new Set(["P005", "P011", "P012", "P016", "P022", "P030", "P031"]);
const frameworkIds = new Set([
  "P001", "P002", "P003", "P004", "P007", "P008", "P009", "P010",
  "P014", "P015", "P018", "P019", "P020", "P024", "P025", "P026",
  "P033", "P035", "P036", "P039", "P040", "P053",
]);
const narrativeIds = new Set(["P009", "P021", "P029", "P041", "P042", "P048", "P052", "P055", "P057", "P059", "P060"]);
const strongerEvidenceIds = new Set(["P005", "P011", "P012"]);
const moderateEvidenceIds = new Set(["P001", "P002", "P007", "P014", "P016", "P022", "P030", "P033", "P035", "P053"]);

const categoryMechanisms: Record<PrincipleCard["category"], string> = {
  行动习惯: "把笼统意愿改造成可被环境、提示、难度和反馈影响的具体行为条件。",
  学习专注: "通过更主动的提取、练习、组织或反馈，减少“看懂了”与“能使用”之间的落差。",
  认知决策: "把默认假设、情绪判断和单一视角外显化，再用反证或小实验降低决策失真。",
  职业方向: "把身份想象转成能力证据、角色实验和真实关系反馈，逐步增加路径信息。",
  财富商业: "把金钱、价值、风险和杠杆的抽象判断改写成现金流、用户行为与下行边界。",
  情绪关系: "把模糊情绪和关系解释拆成可观察事件、需要、边界与可回答的行动请求。",
};

const categorySuccessSignals: Record<PrincipleCard["category"], string[]> = {
  行动习惯: ["在限定时间内出现可观察的启动或交付", "相同阻力下一次所需启动成本下降"],
  学习专注: ["脱离原资料仍能解释或完成目标动作", "获得作品、测试或他人反馈而非只增加阅读量"],
  认知决策: ["明确写出反方证据、退出条件或待验证假设", "用一次可逆实验增加了新信息"],
  职业方向: ["产生作品、访谈、角色体验或市场反馈", "路线判断因新证据而更清楚或被主动否定"],
  财富商业: ["现金流、付费意愿或风险边界变得可核验", "避免一次超出能力圈或安全垫的投入"],
  情绪关系: ["完成一次具体边界、请求或支持行动", "情绪被记录和处理后，基本行动能力有所恢复"],
};

function baseQuality(id: string, seed: Seed): QualityFields {
  const sourceKind: PrincipleCard["sourceKind"] = researchIds.has(id)
    ? "研究支持"
    : frameworkIds.has(id)
      ? "实践框架"
      : narrativeIds.has(id)
        ? "大众叙事"
        : "专家经验";
  const evidenceLevel: PrincipleCard["evidenceLevel"] = strongerEvidenceIds.has(id)
    ? "较强"
    : moderateEvidenceIds.has(id)
      ? "中等"
      : sourceKind === "大众叙事"
        ? "叙事"
        : "有限";
  const tier: PrincipleCard["tier"] = coreIds.has(id)
    ? "核心"
    : seed.priority === "C" || sourceKind === "大众叙事"
      ? "启发"
      : "辅助";
  const evidenceNote = evidenceLevel === "较强"
    ? "该机制有较直接的研究或原始模型支持，但仍需结合用户情境，不能据此做人格或命运判断。"
    : evidenceLevel === "中等"
      ? "方向与相关研究或成熟实践一致，适合转成低风险实验，不适合宣称对所有人都有效。"
      : evidenceLevel === "有限"
        ? "主要来自作者框架、案例或经验总结，应作为工作假设，必须用现实反馈验证。"
        : "主要用于引发理解和表达，不作为系统诊断、因果判断或高风险决策的单独依据。";
  return {
    tier,
    sourceKind,
    evidenceLevel,
    evidenceNote,
    mechanism: categoryMechanisms[seed.category],
    activationSignals: [
      `用户答案或行动历史中出现“${seed.useWhen}”的具体例子`,
      "能指出近期一次行为、后果或外部反馈，而不只是认同这句话",
    ],
    counterSignals: [
      "没有与适用条件相符的具体证据，只有抽象自我评价",
      "现实安全、健康、资质或专业支持需求比该原则更优先",
    ],
    successSignals: categorySuccessSignals[seed.category],
    sources: [{
      label: seed.book,
      note: `原始观点来源；在系统中按“${sourceKind}”使用，不等同于普遍因果证据。`,
    }],
  };
}

const qualityOverrides: Record<string, Partial<QualityFields>> = {
  P001: {
    mechanism: "通过降低线索摩擦、调整默认环境并重复小行为，增加目标行为发生的概率；“身份投票”只作为自我叙事，不作为效果证据。",
    activationSignals: ["用户能描述一个明确想持续的目标行为", "失败主要发生在启动、环境诱因或行为步骤过大"],
    counterSignals: ["真正瓶颈是目标不清、资源不足或缺少外部需求", "只有打卡增长，没有作品、结果或能力变化"],
  },
  P005: {
    mechanism: "行为更可能在动机、完成能力与有效提示同一时刻具备时发生；系统优先检查难度和提示，而不是责备意志力。",
    activationSignals: ["用户意愿明确，但同一任务至少一次没有启动", "可以定位行为发生的时间、地点、提示和最小动作"],
    counterSignals: ["用户并不认同目标或不愿承担其代价", "任务涉及医疗、法律、财务等不能靠降低难度解决的风险"],
    successSignals: ["缩小动作或调整提示后，在约定情境中完成首次启动", "失败时能定位缺的是动机、能力还是提示"],
    sources: [{
      label: "B.J. Fogg Behavior Model",
      url: "https://www.behaviormodel.org/home",
      note: "原始模型说明行为在动机、能力与提示汇合时发生。",
    }],
  },
  P006: {
    tier: "辅助",
    sourceKind: "专家经验",
    evidenceLevel: "有限",
    evidenceNote: "“拖延在保护自尊”只能作为可能解释，不能从一次拖延直接推断完美主义、恐惧或人格特征。",
    mechanism: "通过把回避对象、不确定性和交付风险说清楚，设计一个允许不完美的外部动作来检验真正阻力。",
    activationSignals: ["用户多次准备、学习或修改，却回避发送、发布、提交或询问", "用户自己提到害怕评价、失败或结果不确定"],
    counterSignals: ["任务本身不重要、目标并非用户意愿或现实条件确实不足", "长期严重影响基本功能，需要先寻求合格专业支持"],
  },
  P007: {
    mechanism: "把占用工作记忆的模糊承诺外化，并明确唯一可执行的下一步，减少任务切换和认知负担。",
    activationSignals: ["用户同时记挂多件未定义事项", "任务描述是名词或大项目，无法回答下一步具体做什么"],
    successSignals: ["主线被改写为动词开头、可在单次时间块完成的动作", "回顾后能删除、推迟或委派无关事项"],
  },
  P009: {
    sourceKind: "实践框架",
    evidenceLevel: "有限",
    evidenceNote: "精力周期适合用作自我观察框架，但不能从主观精力曲线推断疾病、神经类型或固定生理规律。",
    mechanism: "通过短期记录任务表现与恢复状态，寻找更适合高负荷任务的时间和环境。",
    activationSignals: ["同一类任务在不同时间段表现差异明显", "用户能记录睡眠、压力、任务难度和完成情况"],
    counterSignals: ["持续异常疲劳、睡眠或基本功能受损", "没有记录数据，只凭一次感受断言固定类型"],
  },
  P011: {
    mechanism: "针对可明确评价的薄弱动作进行专注练习，借助及时反馈修正错误表征，并重复到表现改善。",
    activationSignals: ["目标能力存在可拆分动作和相对可靠的评价标准", "用户投入很多，但错误模式或成绩长期没有变化"],
    counterSignals: ["领域没有成熟标准且反馈者不可靠", "当前缺的是实际交付机会，而不是继续训练"],
    successSignals: ["同一薄弱动作在重复测量中表现改善", "反馈指出的具体错误减少，而非只有练习时长增加"],
    sources: [
      {
        label: "Ericsson, 2008：Deliberate practice and acquisition of expert performance",
        url: "https://pubmed.ncbi.nlm.nih.gov/18778378/",
        note: "概述聚焦任务、即时反馈和重复表现等关键条件。",
      },
      {
        label: "Ericsson, 2019：Toward a science of exceptional achievement",
        url: "https://pubmed.ncbi.nlm.nih.gov/31708836/",
        note: "用于说明刻意练习的适用前提，不把练习时长等同于必然成就。",
      },
    ],
  },
  P012: {
    mechanism: "主动从记忆中提取并在间隔后再次提取，会暴露知识缺口并加强长期可访问性；反馈用于纠错。",
    activationSignals: ["目标确实包含需要长期保留和调用的知识", "用户主要靠重复阅读、划线或观看来判断自己已经掌握"],
    counterSignals: ["任务核心是创造、判断或真实操作，记忆不是主要瓶颈", "只追求背诵量而没有应用场景"],
    successSignals: ["脱离资料后能正确回忆并应用关键内容", "间隔复测错误率下降，且反馈中的错误得到修正"],
    sources: [{
      label: "Karpicke & Roediger, 2010：Retrieval practice produces more learning",
      url: "https://pubmed.ncbi.nlm.nih.gov/20951630/",
      note: "支持主动提取对长期保持的作用，并说明反馈可增强学习。",
    }],
  },
  P022: {
    mechanism: "在高代价决策中显式检查初始锚点、基准概率、损失框架和反方证据，迫使快速直觉接受第二次审查。",
    activationSignals: ["选择代价高、不可逆或强烈受情绪影响", "用户能指出初始报价、参照对象、群体意见或害怕损失的具体来源"],
    counterSignals: ["低代价日常选择，检查成本高于潜在收益", "只是机械罗列偏差名称，没有基准数据或反方证据"],
  },
  P027: {
    sourceKind: "专家经验",
    evidenceLevel: "有限",
    mechanism: "把一次性重押改造成下行受限、可退出、能获得真实信息的小实验，保留后续选择权。",
    activationSignals: ["方向不确定但继续空想无法增加信息", "可以明确实验成本上限、退出条件和潜在上行"],
    counterSignals: ["所谓实验可能造成难以恢复的财务、健康、法律或关系损失", "没有停止条件，只是把赌博重新命名"],
    successSignals: ["在预设成本内拿到用户、作品、收入或角色反馈", "无论结果好坏，都能明确继续、转向或停止"],
  },
  P030: {
    mechanism: "同时列出个人因素、情境因素与可改变变量，降低把单次结果全部归因于稳定人格的倾向。",
    activationSignals: ["用户用“我就是”“他就是”解释复杂结果", "同一行为在不同环境中出现明显差异"],
    counterSignals: ["已有持续、多情境、可核验的行为证据", "分析被用来逃避个人应承担的责任"],
  },
  P031: {
    tier: "辅助",
    sourceKind: "研究支持",
    evidenceLevel: "有限",
    evidenceNote: "成长型思维干预的总体平均效果很小且高度依赖人群、情境和执行质量，不能作为核心改变机制或励志保证。",
    mechanism: "把一次失败从固定身份判决改写为一个可训练、可反馈的具体动作，再观察表现是否真的改善。",
    activationSignals: ["用户因一次或少量失败做出稳定身份结论", "存在可训练动作、反馈来源和再次尝试机会"],
    counterSignals: ["现实门槛、资质、资源或系统约束才是主要原因", "只改口号和自我暗示，没有训练设计与反馈"],
    sources: [
      {
        label: "Macnamara & Burgoyne, 2023：growth mindset meta-analysis",
        url: "https://pubmed.ncbi.nlm.nih.gov/36326645/",
        note: "总体效应很小，校正发表偏差后不显著。",
      },
      {
        label: "Sisk et al., 2018：mindset and academic achievement",
        url: "https://pubmed.ncbi.nlm.nih.gov/29505339/",
        note: "支持谨慎使用：总体关联和干预效果较弱。",
      },
    ],
  },
  P033: {
    mechanism: "把“选对唯一人生”改成多个可比较假设，再用低成本原型接触真实角色、环境和人群，获得决策数据。",
    activationSignals: ["用户看不见替代路径或在多个方向间长期空想", "至少可以构造两条不同路线，并找到可访谈或体验的现实入口"],
    counterSignals: ["用户当前存在必须先稳定的安全底盘问题", "所谓原型只是继续搜资料，没有真实接触"],
    successSignals: ["完成至少一次访谈、角色体验或微型交付", "原路线的关键假设被支持、修正或否定"],
    sources: [{
      label: "Designing Your Life：How to prototype life designs",
      url: "https://designingyour.life/insights/how-to-prototype-life-designs/",
      note: "原型用于暴露假设、降低风险并生成现实数据。",
    }],
  },
  P035: {
    mechanism: "职业身份不是先想清楚再行动，而是在新项目、新关系和新叙事的循环中逐步更新。",
    activationSignals: ["用户被旧职位或旧自我描述限制", "存在不必立即辞职就能尝试的新角色微项目"],
    counterSignals: ["目标角色有资质、安全或法律门槛，不能靠非正式实验绕过", "实验没有真实对象、评价或关系反馈"],
    successSignals: ["完成一项目标角色的真实微型交付", "获得从业者或使用者对角色匹配的具体反馈"],
  },
  P043: {
    sourceKind: "专家经验",
    evidenceLevel: "有限",
    mechanism: "把重复服务中的判断、流程和素材沉淀为模板、内容或工具，测试价值能否脱离一次性人工时间。",
    activationSignals: ["已经完成过至少一次有人使用或愿意付费的服务", "交付中存在可复用步骤，而非每次都完全不同"],
    counterSignals: ["尚未验证真实需求，只有产品化想象", "自动化会显著降低安全、质量或信任"],
    successSignals: ["同类交付时间下降且用户结果不下降", "复用资产被第二个真实用户采用或付费"],
  },
  P045: {
    sourceKind: "专家经验",
    evidenceLevel: "有限",
    mechanism: "提前定义个人安全垫、“足够”与不可承受损失，降低比较、运气误判和短期收益诱发的过度风险。",
    activationSignals: ["决策涉及较大现金、长期承诺或不可逆损失", "用户能列出现金流、责任和最坏情形"],
    counterSignals: ["缺少真实账目，只用感觉判断风险", "需要持牌专业人士才能判断的具体投资、税务或借贷问题"],
    successSignals: ["明确写出安全垫、最大损失和退出条件", "方案在最坏情形下仍不破坏基本生活责任"],
  },
  P053: {
    sourceKind: "实践框架",
    evidenceLevel: "中等",
    mechanism: "把评价和指责改写为可观察事实、主观感受、未满足需要与具体请求，提升信息清晰度和可回应性。",
    activationSignals: ["冲突中大量使用“总是、从不、你就是”等评价", "用户希望表达边界、反馈或合作请求，而非控制对方"],
    counterSignals: ["存在暴力、胁迫或安全风险，需要先寻求现实支持", "四步表达被用来包装指令、道德施压或保证对方同意"],
    successSignals: ["请求具体到对方可以明确同意、拒绝或协商", "沟通后双方对事实和边界的理解更清楚"],
  },
  P059: {
    tier: "启发",
    sourceKind: "大众叙事",
    evidenceLevel: "叙事",
    evidenceNote: "“五种语言”适合作为沟通偏好的对话提示，不应被当作稳定人格分类、关系诊断或匹配工具。",
    mechanism: "用具体询问替代对他人偏好的猜测，观察哪类支持在当前情境中真正有效。",
    activationSignals: ["双方都表达在付出，但对支持行为的理解不同", "可以直接询问并观察具体行为反馈"],
    counterSignals: ["把人固定归类为单一类型", "关系问题涉及安全、控制或持续伤害"],
  },
};

export const principles: PrincipleCard[] = seeds.map((seed, index) => {
  const id = `P${String(index + 1).padStart(3, "0")}`;
  const quality = { ...baseQuality(id, seed), ...qualityOverrides[id] };
  return {
    ...seed,
    ...quality,
    id,
    rules: seed.rules ?? [
      seed.principle,
      "只有触发条件被用户证据支持时才能调用；若出现反证，降级为待验证假设。",
      "结论必须连接一个可执行、可验证、可停止的现实动作。",
    ],
  };
});

export const principleMap = Object.fromEntries(principles.map((item) => [item.id, item]));

const dimensionCardOrder: Record<DimensionKey, string[]> = {
  reality: ["P045", "P027", "P044", "P049", "P041", "P008"],
  clarity: ["P033", "P003", "P007", "P018", "P010", "P025"],
  willingness: ["P024", "P002", "P051", "P038", "P048"],
  assets: ["P011", "P012", "P036", "P035", "P043", "P050", "P018"],
  action: ["P005", "P001", "P007", "P003", "P009", "P004", "P008"],
  decision: ["P022", "P027", "P030", "P024", "P045", "P044", "P026"],
  energy: ["P009", "P053", "P051", "P058", "P002", "P016"],
  possibility: ["P033", "P035", "P043", "P050", "P027", "P036", "P032"],
};

export function principlesForDimension(dimension: DimensionKey, limit = 4) {
  const tierOrder: Record<PrincipleCard["tier"], number> = { 核心: 0, 辅助: 1, 启发: 2 };
  const evidenceOrder: Record<PrincipleCard["evidenceLevel"], number> = { 较强: 0, 中等: 1, 有限: 2, 叙事: 3 };
  const preferredOrder = new Map(dimensionCardOrder[dimension].map((id, index) => [id, index]));
  return principles
    .filter((item) => item.dimensions.includes(dimension) || preferredOrder.has(item.id))
    .sort((a, b) => {
      const aPreferred = preferredOrder.get(a.id);
      const bPreferred = preferredOrder.get(b.id);
      if (aPreferred !== undefined || bPreferred !== undefined) {
        if (aPreferred === undefined) return 1;
        if (bPreferred === undefined) return -1;
        return aPreferred - bPreferred;
      }
      return tierOrder[a.tier] - tierOrder[b.tier]
      || evidenceOrder[a.evidenceLevel] - evidenceOrder[b.evidenceLevel]
      || a.priority.localeCompare(b.priority)
      || a.rank - b.rank;
    })
    .slice(0, limit);
}

export function auditPrincipleSelection(
  ids: string[],
  dimension: DimensionKey,
  options: { allowInspirational?: boolean; limit?: number } = {},
) {
  const limit = options.limit ?? 3;
  const accepted: PrincipleCard[] = [];
  const rejected: Array<{ id: string; reason: string }> = [];
  for (const id of [...new Set(ids)]) {
    const card = principleMap[id];
    if (!Object.hasOwn(principleMap, id)) { rejected.push({ id, reason: "卡片不存在" }); continue; }
    if (!card.dimensions.includes(dimension)) { rejected.push({ id, reason: "与当前分析维度不匹配" }); continue; }
    if (!options.allowInspirational && (card.tier === "启发" || card.evidenceLevel === "叙事")) {
      rejected.push({ id, reason: "启发或叙事卡不能单独支撑诊断与任务" });
      continue;
    }
    if (!card.activationSignals.length || !card.counterSignals.length || !card.successSignals.length) {
      rejected.push({ id, reason: "缺少触发、反证或验证标准" });
      continue;
    }
    accepted.push(card);
    if (accepted.length >= limit) break;
  }
  return { accepted: accepted.slice(0, limit), rejected };
}

export function validatePrincipleCards(cards: PrincipleCard[] = principles) {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const card of cards) {
    if (ids.has(card.id)) errors.push(`${card.id} 重复`);
    ids.add(card.id);
    if (!card.activationSignals.length) errors.push(`${card.id} 缺少触发证据`);
    if (!card.counterSignals.length) errors.push(`${card.id} 缺少反证`);
    if (!card.successSignals.length) errors.push(`${card.id} 缺少验证信号`);
    if (!card.boundary.trim()) errors.push(`${card.id} 缺少禁用边界`);
    if (card.tier === "核心" && !card.sources.length) errors.push(`${card.id} 核心卡缺少来源`);
    if (card.evidenceLevel === "叙事" && card.tier === "核心") errors.push(`${card.id} 叙事卡不能作为核心卡`);
  }
  return errors;
}
