export type PublicPathCase = {
  id: string;
  name: string;
  domain: string;
  scenes: string[];
  pathIds: string[];
  startTags: string[];
  pattern: string;
  timeline: Array<{ year: string; event: string }>;
  transferable: string;
  nonTransferable: string;
  sourceLabel: string;
  sourceUrl: string;
};

// Only public, source-linked facts are kept here. Names are used for factual
// path research; no portrait, voice, endorsement, or success guarantee is used.
export const publicPathCases: PublicPathCase[] = [
  {
    id:"lei-jun", name:"雷军", domain:"科技创业", scenes:["business","transition","career"], pathIds:["path-expert","path-transition"], startTags:["fulltime","student"], pattern:"技术积累 → 经营管理 → 二次创业",
    timeline:[{year:"1991",event:"武汉大学计算机专业毕业"},{year:"1992",event:"加入金山，长期积累产品与管理能力"},{year:"2000",event:"创办卓越网，后被亚马逊收购"},{year:"2010",event:"创办小米，开启第二次创业"}],
    transferable:"先把一项专业能力做成长期资产，再借助产品、团队和时代窗口放大。", nonTransferable:"资本、人脉、行业窗口与多年管理经验无法被短期复制。", sourceLabel:"小米投资者关系·雷军履历", sourceUrl:"https://ir.mi.com/board-member-management/lei-jun",
  },
  {
    id:"jack-ma", name:"马云", domain:"平台创业", scenes:["business","creator","transition"], pathIds:["path-content","path-transition"], startTags:["fulltime","transition"], pattern:"教师与表达优势 → 互联网机会 → 平台组织",
    timeline:[{year:"早期",event:"英语教师，核心资产是表达、连接和组织"},{year:"1999",event:"与17位伙伴共同创办阿里巴巴"},{year:"长期",event:"围绕中小企业数字化建立平台生态"}],
    transferable:"把既有表达和组织能力连接到真实群体的问题，而不是从零假装拥有所有能力。", nonTransferable:"创始团队、融资环境和早期互联网红利不可复刻。", sourceLabel:"阿里巴巴集团·公司历史", sourceUrl:"https://home.alibabagroup.com/en-US/about-alibaba",
  },
  {
    id:"pony-ma", name:"马化腾", domain:"产品与长期经营", scenes:["business","career"], pathIds:["path-expert"], startTags:["fulltime","freelance"], pattern:"技术产品 → 用户连接 → 长期战略经营",
    timeline:[{year:"1998",event:"联合创办腾讯"},{year:"长期",event:"持续负责战略方向与整体管理"},{year:"现在",event:"从连接工具扩展到数字生态"}],
    transferable:"从高频真实需求切入，长期迭代产品，而不是频繁更换身份叙事。", nonTransferable:"平台规模、网络效应和组织资源不能当作普通人的起点。", sourceLabel:"腾讯·管理团队", sourceUrl:"https://www.tencent.com/team/ma-huateng-pony-ma/",
  },
  {
    id:"michael-yu", name:"俞敏洪", domain:"教育与转型", scenes:["education","business","creator","transition"], pathIds:["path-content","path-transition"], startTags:["fulltime","student"], pattern:"教师 → 教育创业 → 直播业务转型",
    timeline:[{year:"1985",event:"北大毕业并留校任教"},{year:"1993",event:"创办北京新东方学校"},{year:"2006",event:"带领新东方上市"},{year:"2021",event:"推出东方甄选，验证新的内容与零售路径"}],
    transferable:"保留长期擅长的教学与表达内核，在环境变化时更换载体。", nonTransferable:"品牌、组织和渠道积累远高于个人起步条件。", sourceLabel:"新东方·管理团队", sourceUrl:"https://www.neworiental.org/profile/team/",
  },
  {
    id:"li-ziqi", name:"李子柒", domain:"内容与文化", scenes:["creator","business"], pathIds:["path-content"], startTags:["freelance","transition"], pattern:"生活经验 → 独特审美作品 → 文化型个人品牌",
    timeline:[{year:"2015",event:"开始通过短视频进入公众视野"},{year:"成长阶段",event:"将乡村生活、手艺与审美形成稳定内容母题"},{year:"停更期",event:"走访多地非遗传承人与文化工作者"},{year:"2024",event:"携非遗主题作品回归"}],
    transferable:"把真实生活资产转化为稳定母题，并用长期作品质量形成识别度。", nonTransferable:"平台传播、团队制作、个人形象与时代审美不可直接复制。", sourceLabel:"新华社·李子柒专访", sourceUrl:"https://www.news.cn/politics/20241113/c48ae0a2ab0e4225b0e88ac8dd81f054/c.html",
  },
  {
    id:"tu-youyou", name:"屠呦呦", domain:"科研与长期主义", scenes:["education","career"], pathIds:["path-expert"], startTags:["fulltime","student"], pattern:"专业训练 → 长期问题攻坚 → 关键证据突破",
    timeline:[{year:"长期",event:"围绕疟疾治疗进行系统研究"},{year:"关键转折",event:"回到中医药古籍与草药线索寻找新方案"},{year:"验证",event:"以实验结果推进青蒿素相关发现"},{year:"2015",event:"获得诺贝尔生理学或医学奖"}],
    transferable:"围绕一个重要问题持续积累证据，并在主流路径无效时回查原始资料。", nonTransferable:"科研平台、团队分工、时代任务与专业训练无法简化成个人打卡。", sourceLabel:"诺贝尔奖·屠呦呦传记", sourceUrl:"https://www.nobelprize.org/prizes/medicine/2015/tu/biographical/",
  },
  {
    id:"su-bingtian", name:"苏炳添", domain:"竞技与能力突破", scenes:["health","education"], pathIds:["path-expert"], startTags:["student","fulltime"], pattern:"长期训练 → 技术校准 → 晚阶段突破",
    timeline:[{year:"长期",event:"持续参加100米与60米高水平训练和比赛"},{year:"2018",event:"60米达到6.42秒亚洲纪录"},{year:"2021",event:"100米达到9.83秒亚洲纪录"}],
    transferable:"用同口径数据持续校准技术，不把年龄或一次失败直接解释成能力上限。", nonTransferable:"职业运动员的身体条件、训练团队和恢复资源不可类比普通健康目标。", sourceLabel:"World Athletics·运动员档案", sourceUrl:"https://worldathletics.org/athletes/pr-of-china/bingtian-su-14171509",
  },
];
