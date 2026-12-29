// Rules for Mandarin Chinese, written from Chinese usage rather than translated from English. Idioms, four-character
// phrases, passive forms, formal words and ordinary conjunctions are not flagged by themselves.
const rules = [
  {
    id: "zh-leftover-chat", strength: 3,
    why: "A chatbot's reply to its user is still in the text.", fix: "Delete it.",
    find: /作为(?:一个|一名)?(?:AI|人工智能|大语言模型|语言模型|智能助手)(?:助手)?[^。\n]{0,30}|希望(?:这|以上|这些|本篇)(?:篇|些|个|段)?(?:内容|回答|建议|文字|信息)?(?:能够|能|可以)?(?:对(?:您|你|大家))?(?:有所)?帮助|如果(?:您|你)(?:还)?有(?:任何|其他)?(?:问题|疑问|需要|想法)[^。\n]{0,25}(?:随时|欢迎|请|可以)(?:告诉|联系|问|留言)|以下(?:是|为)(?:我|我们)?(?:为您|为你|您|你)?(?:准备|整理|提供|撰写|生成)的/giu,
    examples: [["作为一个AI语言模型，我无法获取您的实时位置。", "这个位置信息我没有，请查最新的站点公告。"], ["希望以上内容对您有所帮助！如果您还有其他问题，请随时告诉我。", "报价单已经放在附件里，周三前确认数量即可。"]],
    fine: ["请查看附件里的报价单。", "如有疑问，请在前台登记。"],
  },
  {
    id: "zh-contrast-frame", strength: 3,
    why: "It knocks down something nobody claimed in order to praise something else.", fix: "Say what it is. Keep the contrast only if a real person holds the first view.",
    find: /(?:不是|并非|不只是|不仅仅是|不仅是)[^。！？\n]{1,50}?(?:而是|更是|更是对|更是一种|也是)[^。！？\n]{0,40}|与其说[^。！？\n]{1,40}不如说|不只是[^。！？\n]{1,30}更是/gu,
    examples: [["这次升级不是简单的功能更新，而是全方位的体验革新。", "这次升级新增了离线模式和批量导出，包月价格没变。"], ["与其说是一次培训，不如说是一场思维方式的转变。", "培训结束后，每人要交一份实习记录。"]],
    fine: ["这个按钮在屏幕右边，不在左边。"],
  },
  {
    id: "zh-stock-opening", strength: 3,
    why: "An opening that would fit any article on any topic.", fix: "Start with the first sentence that could only be in this text.",
    find: /(?:在当今|在当下|在这个)(?:快速|瞬息万变|竞争激烈|信息爆炸|日新月异|不断变化)[^。，\n]{0,12}(?:时代|世界|社会|环境)|随着[^。！？\n]{1,30}的(?:不断|快速|迅猛|持续)?(?:发展|进步|普及|兴起|变化)|在[^。！？\n]{1,20}的(?:大背景|背景下|浪潮下)/gu,
    examples: [["在当今快速发展的时代，数字化转型已成为企业的必然选择。", "三月起，我们把仓库盘点从两天压到四小时。"], ["随着人工智能技术的不断发展，越来越多的公司开始使用自动化工具。", "去年公司开始用自动对账工具，财务每月少加两天班。"]],
    fine: ["随着雨季到来，河水上涨了半米。"],
  },
  {
    id: "zh-staged-reveal", strength: 2,
    why: "A signpost announces that something important is coming.", fix: "Delete it and give the fact.",
    find: /值得注意的是|需要指出的是|值得一提的是|需要强调的是|不难发现|毋庸置疑|众所周知|显而易见|不可否认/gu,
    examples: [["值得注意的是，用户留存率在第二周明显提升。", "第二周留存率从 28% 升到 35%。"], ["众所周知，好的沟通能提高效率。", "我们试过每天早上开十分钟站会，项目延期少了一半。"]],
    fine: ["这份报告引用了三份公开数据源。"],
  },
  {
    id: "zh-filler", strength: 2,
    why: "A filler phrase delays the point.", fix: "Go straight to the fact or the decision.",
    find: /深入探讨|让我们(?:一起来)?(?:探讨|了解|看看|走进|回顾)|下面(?:就)?让我们(?:来)?(?:看|了解|分析)|本文将(?:从|围绕|探讨|介绍)|综上所述|总而言之|总的来说|由此可见|一言以蔽之/gu,
    examples: [["下面让我们一起深入探讨一下这个问题。", "先看 3 月的退款记录。"], ["综上所述，团队协作是项目成功的关键。", "周五前需要确认三件事：预算、负责人和上线日期。"]],
    fine: ["这个月只多花了 200 元。"],
  },
  {
    id: "zh-report-words", strength: 2,
    why: "Report words promise importance without saying what happened.", fix: "Name who does what, for whom, how much and when.",
    find: /赋能|助力|打造(?=[^。\n]{0,12}(?:生态|平台|闭环|标杆|体系))|全方位|无缝(?:衔接|体验|连接|协同)|深度融合|全面提升|持续深化|生态闭环|重要抓手|核心竞争力/gu,
    examples: [["我们致力于赋能中小企业，打造全方位的数字化生态闭环。", "我们帮 12 家小店主把进货表搬到线上，平均每周省 3 小时。"]],
    fine: ["这个接口支持批量导出和分页。"],
  },
  {
    id: "zh-importance-claim", strength: 2,
    why: "It claims importance or a bright future instead of giving the result.", fix: "Give the number, date or consequence.",
    find: /具有(?:重要|深远|重大|战略)意义|至关重要|发挥着?(?:不可替代|重要|关键)的作用|具有(?:广阔|巨大)的(?:发展)?前景|为[^。！？\n]{1,20}奠定(?:了)?坚实基础/gu,
    examples: [["本次合作具有深远意义，将为行业发展奠定坚实基础。", "两家公司签了三年供货合同，第一批货五月发出。"]],
    fine: ["这份合同覆盖三个仓库。"],
  },
  {
    id: "zh-hope-ending", strength: 2,
    why: "The text ends on a hope or a slogan for everyone.", fix: "End on the last fact, or what happens next and when.",
    measure: (doc) => { const s = doc.sentences.at(-1); return s && /希望[^。！？\n]{0,30}(?:能够|可以|能)|祝愿?[^。！？\n]{0,30}|相信[^。！？\n]{0,30}(?:一定|必将|将会)|让我们携手|未来可期|共创[^。！？\n]{0,15}/u.test(s.text) ? [{ index: s.index, quote: s.text }] : []; },
    examples: [["下次培训在 4 月 12 日。希望本次培训能够为大家带来启发，让我们携手共创美好未来！", "下次培训在 4 月 12 日，报名截止 4 月 8 日。"]],
    fine: ["我希望明天不要下雨。"],
  },
  {
    id: "zh-empty-cta", strength: 2, onlyIn: ["general", "content", "product"],
    why: "A comment or follow prompt that fits any post.", fix: "Stop at the last real point, or ask for one thing you really need.",
    find: /欢迎(?:在)?评论区(?:留言|分享|讨论)|点赞(?:关注|收藏)|转发给(?:更多|需要)的朋友|关注我们[，,]?(?:获取更多|了解更多|获取最新)|你怎么看[？?]|你学会了吗[？?]|评论区见/gu,
    examples: [["你怎么看？欢迎在评论区留言，点赞关注不迷路！", "表格填好后发到群里，我周三统一提交。"]],
    fine: ["请把表格填好发到群里。"],
  },
  {
    id: "zh-self-answer", strength: 3,
    why: "It asks a question only to answer it in the next breath.", fix: "Give the answer as a statement.",
    find: /(?:那么|那)[^。！？\n]{1,20}[？?]\s*(?:答案|原因|结果)(?:其实|通常|往往|就)?(?:很简单|是|就是|在于)|(?:为什么|为何)[^。！？\n]{1,25}[？?]\s*(?:答案|原因|这是因为|因为)|结果呢?[？?]/gu,
    examples: [["为什么团队效率低？答案很简单：沟通不畅。", "上个月有三单因为审批卡了四天才发出。"], ["那么问题出在哪里？原因就在于分工不清。", "三单里有两单卡在财务审批。"]],
    fine: ["为什么退货率上升？我们还没有查清。"],
  },
  {
    id: "zh-translationese", strength: 1,
    why: "A translated or report-style phrase where Chinese has a plainer verb.", fix: "Use the verb a person would say aloud.",
    find: /对[^。！？\n]{1,20}进行(?:了)?[^。！？\n]{1,8}|进行(?:了)?(?:深入|全面|系统|有效)的(?:探讨|分析|研究|评估|优化|梳理)|在[^。！？\n]{1,15}的背景下|被认为(?:是|具有)[^。！？\n]{0,20}|被视为[^。！？\n]{0,20}/gu,
    examples: [["我们对系统进行了全面的评估，并在团队的共同努力下完成了优化。", "我们查了接口日志，把超时从 3 秒降到 800 毫秒。"]],
    fine: ["客服今天处理了 14 张工单。"],
  },
];
export default rules.map((r) => ({ lang: "zh", ...r }));
