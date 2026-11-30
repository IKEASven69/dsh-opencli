# 功能调研:awesome-dsh-plugin 生态功能面 × 竞品对比 × 上游未接能力 → 功能候选

- 日期:2026-11-30
- 调研对象:本插件(`@cold777/dsh-opencli`,本仓 package.json 版本 0.2.0)与 dsh 生态头部插件、上游 OpenCLI CLI
- 数据口径与来源(全部当日实取,2026-11-30):
  - 市场全量 JSON:https://awesome-dsh-plugin.com/index.json(5.9MB,7,246 条插件记录;比任务给的 6.6MB plugins.json 小,信息等价:插件名/描述/分类/仓库/版本史)
  - 竞品 README:统一经 `https://raw.githubusercontent.com/<owner>/<repo>/{main|master}/README.md` 抓取(逐仓标注见下文)
  - 上游 releases:GitHub API `https://api.github.com/repos/jackwener/OpenCLI/releases`(近 12 条)
- 诚实声明:该市场 JSON **不含 star 数与下载量**(`metadata.sortKeys` 全量为空对象,逐条核过),故"头部"判定改用两个代理口径:①任务点名的 5 个竞品;②按主题关键词全库扫描后的功能密度。所有数字为一次性脚本实取,方法在本节,可复现。

---

## ① 生态功能面扫描摘要(带数据)

### 1. 总量与分类

全市场 **7,246 个插件,23 个官方分类**(来源:index.json `metadata.categories` 与逐条统计,2026-11-30):

| 分类 | 数量 | 分类 | 数量 |
|---|---|---|---|
| ui | 1,353 | skill | 217 |
| tools | 1,169 | notify | **217** |
| session | 563 | vision | 122 |
| workflow | **488** | git | 119 |
| dev | 415 | voice | 105 |
| model | 383 | identity | 88 |
| usage | 360 | market | 82 |
| memory | 312 | docs | 165 |
| remote | 230 | fun | 203 |
| theme | 228 | security | 189 |
| **browser** | **158** | agi | 67 |
| | | wsl | 13 |

与本次调研直接相关的四个分类:browser 158、tools 1,169、workflow 488、notify 217,合计 2,033(占全市场 28%)。

### 2. 主题关键词扫描(跨全部 23 类,名称+描述匹配,一次性脚本实取)

| 主题 | 命中插件数 | 说明 |
|---|---|---|
| 登录态/凭据/账号 | 407 | 含凭据库、cookie 管理、多账号、订阅额度类;竞争最密的地带之一 |
| 定时/监控/采集/抓取/爬取 | 282 | 与本插件"定时采集"直接同题 |
| 工作流/编排/流水线 | 113 | 多数是多智能体编排,与浏览器自动化交集小 |
| RSS/订阅源 | 89 | "定时拉源→去重→日报→推送"是成熟模式 |
| 热榜/热搜/榜单/趋势 | 63 | 热榜聚合是本插件 171 站命令的直接邻近带 |

### 3. 四个相关分类的功能模式归纳(逐类全量读过名称+描述)

**browser(158)**:可再分五个亚类——
1. **真实浏览器接管类**(最大亚类,约 40+):扩展桥/CDP attach 驱动用户已开浏览器(dsh-chrome-bridge、dsh-chrome-use、dsh-site-bridge、@shallbay/dsh-bridge-browser、dsh-doyourweb 等),共同卖点"登录态 + 你看着"。
2. **自管浏览器运行时类**(约 25+):Playwright/无头 Chromium/ego-lite/Tabbit/Lightpanda 后端自管(dsh-browser-cdp、dsh-ego-browser、dsh-browser-service、dsh-dual-browser、dsh-websift、dsh-yunpa 等)。
3. **搜索后端 provider 类**(约 45+):替换 dsh 内置 web_search/web_fetch 后端(Tavily/Exa/Firecrawl/SearXNG/Bing/豆包/GLM…),红海,互不构成壁垒。
4. **页面批注/元素拾取类**(约 15+):侧栏浏览器内点选元素→选择器+截图进对话(dsh-browser-annotation、dsh-element-ref、dsh-webkit 等),面向"改组件"的开发流。
5. **垂直产品类**(少量但完成度高):dsh-douyin-agent(自主刷抖音)、dsh-checkin-all(签到)、web-forager/envoy-dsh(内容蒸馏)。

**tools(1,169)**:以桌面自动化(Windows-MCP 桥、UIA+OCR sidecar)、本地服务桥(DB/Molio/串口)、文件/剪贴板/进程为主。与浏览器相关的关键模式:**把外部 MCP 服务器以"载体包"方式挂进 dsh 内置 MCP 客户端**(dsh-windows-mcp 是范本,零自研协议层)。

**workflow(488)**:多智能体编排(DAG/preset/主脑)占绝对多数;与本插件同题的是"定时任务+推送"型(dsh-helper 的 cron 定时、dsh-task-dispatcher 滴答清单派发、dsh-rss-daily 日报)。

**notify(217)**:三个清晰模式——
1. **会话事件提醒**(约 120+,高度同质):回合完成/审批/提问→桌面通知+提示音+角标;
2. **IM 双向渠道桥**(约 50+):微信(iLink)/QQ(OneBot)/飞书(Lark WebSocket)/钉钉(Stream)/Telegram/Discord/Slack,每聊天绑一个会话,卡片流式回复;
3. **手机远程审批/远程控制**(约 25+,价值密度最高):dsh-pocket-console(审批+提问推飞书卡片,GUI 优先、120 秒无人应答才走手机)、dsh-telegram-duty(值守模式全局审批转发,内联同意/拒绝按钮)、dsh-notifier(28 出站+6 入站通道)、dsh-overdrive(轨迹回放+一键审批)。
**含义:生态已经把"人不在电脑前也能放行/作答"做成了标准能力,而本插件的写审批门目前只在面板弹窗。**

---

## ② 竞品逐个对比表

"我们"列指 dsh-opencli 0.2.0(README/CHANGELOG/SKILL.md/src 实核)。README 均于 2026-11-30 经 raw.githubusercontent.com 实取。

| 插件(仓库) | 定位 | 它有、我们没有 | 我们有、它没有 |
|---|---|---|---|
| **billion-context**(ranxianglei/billion-context,master) | 上下文压缩代理(会话层) | ①模型自调的 compress/decompress/search_context/acp_status 四工具;②多宿主(20+ CLI)统一接入;③增量分层摘要+前缀缓存友好;④开源论文+第三方基准 | 整个浏览器数据引擎:171 站结构化命令、定时采集、审批门、真实性判定(两者不同层,互补不冲突) |
| **dsh-windows-mcp**(helloHub1212/dsh-windows-mcp,main) | 桥接 CursorTouch/Windows-MCP 桌面自动化 | ①"载体包"模式:复用 dsh 内置 MCP 客户端,零自研协议;②**会话级 Computer Use 开关**(硬件式,关=下一轮工具从模型工具表消失+派发拒收,不持久);③依赖安装器(镜像探测/流式输出/写回 cordis 前 timestamped 备份);④windows_mcp_doctor 缺工具时自解释 | 站点语义层(桌面 UIA 无站点概念);写审批门;定时采集(UIA 类工具均无无人值守产品层) |
| **dsh-desktop-sidecar**(111xjyuan/dsh-desktop-sidecar,master) | Windows 原生桌面控制(UIA+离线 OCR),21 工具 | ①UIA 控件树/OCR 双路自动择路;②点击后**像素+控件树双校验**,没变就重试或说原因;③合成输入记账识别"用户正在打字"→blocked:user-typing;④锁屏/UAC 安全桌面一律拒绝;⑤Esc 中止+屏幕状态条+操作日志;⑥网课自动播放垂直场景 | 站点语义层与登录态(桌面控制无账号概念);审批门(它靠 Esc+日志兜底);定时任务 |
| **dsh-browser-cdp**(drscrewdriver/dsh-browser-cdp,main) | CDP 接入的"看得见的 Agent 浏览器"(多后端) | ①**实时观察窗**:SSE 推流(CDP JPEG/FFmpeg H.264 双后端)+标签条+历史抽屉;②**监控窗直接接管**(点击/拖拽/滚动回传 CDP);③**点选元素→`@"picks/*.json"` 引用进输入框**(人指认目标);④`bcdp_captcha` 人机验证探测工具;⑤多后端(egolite/Tabbit/Chrome/Edge/Brave/Lightpanda)连接优先级表;⑥token 经济:常驻仅 504 字符 `bcdp_help`,其余 34 工具按活动批次解锁 | 站点语义层(171 站命令 vs 它的 35 个通用工具);审批门;定时采集+推送;真实性判定;带出处报告;它驱动的是自管/无头浏览器,无"你日常浏览器"登录态前提 |
| **dsh-ego-browser**(omdsh-dev/dsh-ego-browser,master) | 同上一血统的 ego-lite 接入(35 个 ego_* 工具) | ①同上观察窗/接管/captcha/download 捕获;②**扩展桥接登录态导入**:6 位配对码,Chrome 保持打开,兼容 Chrome 127+ App-Bound Encryption(不复制 profile、不离线解密);③**常驻执行器**:ego_* 调用 ~1-2ms(一次性 spawn ~340ms,默认关);④self-observation(agent 操作 dsh 界面本身也可见可接手)。注:该仓在 awesome-dsh-plugin index.json 中未见收录(待核验是否未收录/下架) | 同上:站点语义层/审批门/定时采集/真实性判定/报告 |
| **dsh-yunpa**(binskyz/dsh-yunpa,main) | 本地加密凭据库+无头浏览器登录态抓取 | ①DPAPI 包裹主密钥+AES-256-GCM 凭据库,明文不落盘不进对话;②`auth_login` form/browser 双路、`auth_capture`、`auth_vault` 密码库;③Edge 密码库迁移(v10 可解/v20 App-Bound 识别,用完即焚);④34 个 auth_*/browser_* 工具 | 站点语义层;审批门;定时采集;authProfile 限域登录(我们有域级约束,它有密码级保险库——互补) |
| **dsh-web-scout**(tang-123-1/dsh-web-scout,main) | 46 平台联网检索(免 API key) | ①**话题追踪**(v1.25):盯一个查询词按间隔后台重跑,每轮只回"没见过"的新链接;②证据包+研究模式(打分取前 N+摘录+覆盖与缺口,多轮带时间预算与质量门槛);③**可插拔 provider 目录**(丢文件进目录热加载);④平台级熔断(连续失败跳过+冷却恢复);⑤查询词重排可插外部重排器;⑥MCP 服务+5 资源+3 提示词 | 站点命令深度(它按平台搜索泛化,我们按站结构化);审批门;真实性判定;watch 的增减位移 diff(它只做"未见链接") |
| **dsh-checkin-all**(AIcivilization/dsh-checkin-all,main) | 12 平台每日自动签到 | ①**DIY 签到服务**:面板加 JSON(单请求+状态查询)即成卡片,AI 代查接口;②**每服务多账号**逐个签逐个记账,单账号失败只重试该账号;③refresh token 过期自动续期并**写回 App 原位置**;④补签(睡过后补)+失败退避 1→32 分钟、6 次停手;⑤统一北京时间防时区重复签 | 通用性(它只覆盖"一个 POST+一个 GET"形态;我们覆盖 171 站全部形态);审批门;watch 推送;快照 diff |
| **dsh-web-recorder**(kakajun/dsh-web-recorder,main) | 网页操作录制器→接口级 skill 原料 | ①UI 事件线(点击/输入/提交,含元素与值)与网络线(method/URL/请求响应体)**按时间交错写入同一 events.jsonl**——"这步调了哪个接口"天然对齐;②report.md 把业务步骤×接口调用整理成一张表;③定位是"不逆向,留操作依据",给模型做接口级 skill | 结构化站点命令(我们预制;它产原料);审批门;定时采集;轨迹回放(它是录制器,我们是执行回放器——互补) |
| **dsh-frontend-replay**(zhan1024/dsh-frontend-replay,main) | 前端验修台(录制→断言→重放验收) | ①**7 类验收断言**(元素可见/文本/URL/请求状态/无页面错误/无 console 错误/无失败请求);②baseline/verification 双基线,改了步骤会提示对比;③每次 run 独立快照,改用例不重写旧证据;④导出 Playwright 测试/自包含 HTML;⑤密码输入自动变 `${ENV}` 占位+截图打码 | 站点语义层;定时采集;推送;真实性判定(它面向开发验收,我们面向采集——断言思想可借) |
| **dsh-chrome-use**(tao1020/dsh-chrome-use,main) | 真实 Chrome 读取/操作/调试(38 工具,市场站口径) | ①**`@` 菜单引用 Chrome 标签页**进输入框(带 tabId/标题/URL,免猜哪个标签);②**多 Harness 分租标签页**(tab 租约,`TAB_OWNED_BY_ANOTHER_HARNESS`);③Harness 间异步留言板;④`DSH_CHROME_USE_ALLOWED_ACTIONS` fail-closed 裁剪工具面;⑤应用商店扩展+8 位配对码自动重连 | 站点语义层;审批门;定时采集;推送;真实性判定;多渠道推送 |
| **dsh-site-bridge**(kesha4/dsh-site-bridge,main) | 站点取证:DOM+BFF 流量落文件 | ①`site_capture` 产物包(dom.html/dom.json 含盒子与可见性/styles.json/**selectors.md 候选按稳定性排序并逐一验唯一性**/network.jsonl/**api.md 按 method+path 归组含请求响应契约**/screenshot.png);②CDP `Input.*` 真实输入(页面无法与真人区分)+虚拟光标兜底;③`host >>> inner` 深选择器(开放 shadow root/同源 iframe) | 站点语义层;审批门;定时采集(它的捕获是为"写某站扩展"服务;我们的捕获可直接服务于"建站命令") |
| **dsh-pilot**(Viger1/dsh-pilot,main) | 无障碍 ref 浏览器操控 | ①**权限策略读 dsh 会话审批姿态**(不发明第二套权限)+**网络层请求拦截强制执行**(重定向/页内链接/前进后退都过闸,popup 到达即关);②密码字段默认拒输;③ref 来自 playwright ariaSnapshot,过期拒绝并要求重照 | 站点语义层;审批门(我们是工具层 fail-closed+审计,它是导航层围栏——层次互补);定时采集;推送 |
| **dsh-notifier**(THEWOLFWALKER/dsh-notifier,main) | 通知+远程操作控制面 | ①**28 出站 + 6 入站通道**;②手机上审批/回答 ask_user/续聊/切任务;③`notify()` 单 API 统一接入;④2011 条通道契约测试;⑤入站不安全动作 fail-closed | 站点语义层;定时采集;审批门(它的审批是转发 dsh 原生请求;我们要做的是把**自家审批门**延伸到手机) |
| **dsh-plugin-cookie-whitelist**(wth373737/dsh-plugin-cookie-whitelist,main) | 白名单域名的登录态最小交付 | ①cookie **在浏览器内按白名单过滤后才离场**;②token 门禁回环接收器+**内存 vault+TTL(零落盘)**;③一次性隐身浏览器,构造上只读(拦 form submit/非 GET/`window.open`,无 fill 工具) | 站点语义层;审批门;定时采集;写能力(我们支持写+审批,它是纯只读——定位不同) |
| **dsh-websift**(KNLCXY/dsh-websift,main) | 省token网页阅读+检索净化 | ①**抽取式压缩 80-98% 不调模型**(按字数分档预算 1200/3000/4000,带账本);②搜索前清洗(去壳/拆别名)+URL+正文指纹去重+相关性闸门(不命中明说);③三档代理按域名自动探测,实时生效 | 站点语义层;审批门;定时采集;真实性判定(它的"相关性闸门"与我们真实性判定同思想,不同对象) |
| **dsh-browserpaw**(GoldenLoaf24h/browserpaw,main) | 跨宿主 CLI+技能的浏览器控制 | ①**配方(recipe)体系**:内置只读配方+**用户自学习配方**(`~/.browserpaw`,candidate→patch 单步修复→validate→activate 入自动路由);②四宿主客户端插件(DSH/Hermes/Claude/Codex)同步同一技能;③`browserpaw doctor/status` 体检 | 站点语义层(171 站预制 vs 它的可学习配方——两条路线);审批门;定时采集;推送 |
| **dsh-douyin-agent**(dafeiyu1314520/dsh-douyin-agent,main) | 自主刷抖音(垂直消费 agent) | ①6 帧采样决定看不看→按秒抽帧拼故事板;②弹幕高赞+10 秒切段转写;③每项外发功能独立开关+每日额度+时段窗;④磁盘自动清理;⑤观看日报 | 站点语义层(它深耕一站的消费体验);审批门;多站采集;通用推送 |

**对比结论(一句话版)**:竞品的共性优势落在四点——**实时可见与人工接管**、**手机/IM 远程审批**、**取证式建站原料**(DOM+网络对齐)、**断言式验收**;我们的共性优势是**站点语义层+审批门+真实性判定+定时推送闭环**,这条产品闭环全生态没有第二家做得同样完整。

---

## ③ 上游新能力未接清单(OpenCLI 2.0.x)

上游版本线:v2.0.0(2026-10-17,含扩展 1.0.25)→ v2.0.1(10-19,扩展 1.0.26)→ v2.0.2(10-20)→ v2.0.3(11-07,扩展 1.0.27)。来源:GitHub API releases 2026-11-30 实取;README https://raw.githubusercontent.com/jackwener/OpenCLI/main/README.md。

**已接(本仓 src 实核,避免虚报)**:
- `browser chrome call` 族:已有 `chrome_tabs`/`chrome_groups`/`chrome_raw` 三工具,method 白名单+高危逃生口走审批门(src/index.ts:1086 起);
- daemon 直连层:`open/state/click/scroll/screenshot/tabs/close-window` 组合直连 + `network-capture-start` 会话捕获(src/direct-compose.ts);
- `--site-session ephemeral`(CDP 匿名通道 argv 尾,src/index.ts:107)与 `OPENCLI_CLOSE_OWNED_TAB` 感知的会话释放(src/direct-compose.ts:171);
- `opencli_do` 白名单透传已含 `network/tab/find/keys/select/hover/upload/verify` 与 adapter `init/verify`(src/index.ts:78、859);
- `state --diagnostics`:direct 层不覆盖、CLI 慢路径可达(src/index.ts:3840);
- whoami 登录预检 + `--profile` 多账号别名(ctl/SKILL);
- `OPENCLI_CDP_ENDPOINT` 注入(通道 B 匿名 CDP,src/index.ts:2202)。

**未接/未产品化(按价值排序)**:

| # | 上游能力 | 出处 | 现状 | 对我们的意义 |
|---|---|---|---|---|
| 1 | `opencli browser network --static`:捕获请求 + **AST 静态端点证据**合并输出 | v2.0.0 Features;README "Agent command contract" | `network` 仅在 opencli_do 白名单裸透传,无结构化产物 | 功能候选 B(取证式建站)的原料:适配器创作从"读页面猜接口"升级为"端点证据" |
| 2 | 逐站 slot 池 `OPENCLI_SITE_SLOTS=site:poolSize[:minMs-maxMs]`:并发适配器运行各占独占热 tab+运行级抖动间隔 | v2.0.0 Features;README 配置表 | 仅注释提及互斥关系,未使用 | site_batch/多任务并发的风控与 tab 泄漏解法;我们现有 usagePolicy(并发 2/minDelay 750ms)是全局限速,slot 池是按站隔离 |
| 3 | `OPENCLI_WINDOW=foreground|background` 与逐命令 `--window` | README 配置表 | src 无引用 | 定时任务夜间跑不应把自动化窗口顶到前台(上游 browser-backed adapter 命令默认后台窗口,但 opencli_* 原语默认前台) |
| 4 | sysexits 语义退出码(66 空结果/69 扩展断连/75 超时/77 需登录/78 配置错) | README Exit Codes;docs/guide/exit-codes.md | 我们有 EXIT_FAIL 分类与 auth_wall,但未见按语义码逐项映射(待核验:真实性判定规则表是否已覆盖全部语义) | 真实性判定的失败归因更细:66=空结果(疑似静默失败)、77=登录墙、69=环境问题,重试策略应不同 |
| 5 | `opencli profile list/rename/use` 多 profile 清单管理 | README §4 | ctl 有 `--profile <别名>`,面板无已连接 profile 清单视图 | 面板"安全与设置"页列已连接 profile+别名,多账号任务不盲选 |
| 6 | 适配器创作流水线 `browser recon analyze → adapter init → adapter check/test`(2.0 起统一命令面) | v2.0.0 Breaking changes;README "Writing a new adapter" | opencli_do 可透传 init/verify,但无产品化流程与产物落位 | 与功能候选 B 同一条线:插件内闭环"发现→生成→验证→入目录" |
| 7 | 下载体系(10 平台媒体下载,视频依赖 yt-dlp) | README Download Support | site 命令被动包含,无产品化 | "定时媒体归档"配方(订阅 UP 主视频落盘等)——低优先 |
| 8 | 扩展版本下限跟踪(2.0.0 需扩展 ≥1.0.25,2.0.3 需 ≥1.0.27;旧扩展对 cleanup 动作静默拒绝) | v2.0.0/v2.0.3/v2.0.1 release notes | doctor 有环境诊断,未见扩展版本下限检查(待核验) | 2.0 行为依赖新扩展;版本不足时部分动作静默降级,应显式报"请升级扩展" |

---

## ④ 功能候选清单

工作量口径:小 ≤3 人日、中 3-10 人日、大 >10 人日(单人含测试)。

### A.【P0|中】IM 远程审批:把审批门延伸到手机
- **做什么**:写命令审批请求出现时,同步推送已配通道的**可交互卡片**(飞书/钉钉机器人卡片按钮、Telegram 内联按钮),点"放行/拒绝"回调执行;回调带一次性 token+命令指纹,超时(默认 120s,可配)不响应=维持拒绝(fail-closed);面板仍优先,手机只是延伸。放行/拒绝前后截图照旧入证据包。
- **为什么**:本插件核心卖点之一是"写操作先经人工审批",但审批窗只在面板——人不在电脑前,无人值守写流就死锁。生态已证明该需求:dsh-pocket-console、dsh-telegram-duty、dsh-notifier(6 入站通道)与 notify 类 25+ 远程审批插件(来源:notify 分类全量描述,2026-11-30)。我们已有多渠道出站(飞书/钉钉/企微/Telegram/Bark/ntfy/Pushover/webhook,ctl notify set),补的是**回程一步**。
- **工作量**:中。复用 notify 通道;新增审批回调端点(回环+token+幂等)、卡片模板、超时状态机;审批门不变量测试需补"IM 放行 ⟹ 只读意图"等价攻击行。
- **风险**:回调鉴权与重放;飞书卡片回调需公网可达或用长连接方案(飞书 WebSocket 模式生态已验证可行,如 dsh-lark-channel/dsh-feishu-chat)。

### B.【P0|中大】取证式现场建站:DOM+网络证据包 → 适配器 → 入目录
- **做什么**:一个工具(暂名 `site_recon`)对未覆盖站点产出取证包到工作区:`dom.json`(元素树+选择器候选按稳定性排序并验唯一)+ `network.jsonl`(xhr/fetch 含请求响应体)+ `api.md`(按 method+path 归组的端点契约)+ `selectors.md`;然后引导 agent 走上游 `adapter init → adapter check/test`,通过后进入本插件蒸馏目录与知识卡。上游 `network --static` 的 AST 端点证据作为可选源。
- **为什么**:171 站目录是本插件护城河,但站点扩展目前靠人工/会话试错。生态三个插件(web-recorder、site-bridge、上游 network --static)都收敛到同一形态:**UI 事件与网络事件按时间对齐的原始依据**。我们把"采集执行回放"能力反过来用在建站上,护城河从"人工维护的 171 站"变成"agent 可自助扩的目录"。
- **工作量**:中大。direct 层已能起捕获与注入拦截器(direct-compose.ts composeOpen 已做);补:产物整形落盘、选择器唯一性校验、与 `opencli_do` init/check 的衔接、建站产物进 MCP Resources。
- **来源**:site-bridge README(site_capture 包结构)、web-recorder README(events.jsonl 双线对齐)、上游 v2.0.0 release notes(network --static)。

### C.【P1|中】定时任务运行实况(轻量 live view)
- **做什么**:面板"自动化"页任务行内嵌"实况"入口:运行中周期性快照(复用现有页变自动截图机制)+ 当前步骤卡,失败步放大到证据;不做 CDP 视频流。
- **为什么**:browser-cdp/ego-browser 生态位证明"看得见"是一等需求(实时推流+人工接管是它们的核心卖点,来源见各自 README);本插件有 trace_replay 但纯事后。定时任务无人值守场景下,"现在跑到哪一步了"是最自然的追问。轻量版避开自管浏览器的二进制分发负担。
- **工作量**:中。快照已存在,补:运行中 RPC 推送、面板卡片、频率与留存上限。

### D.【P1|中】断言式验收:任务级用户断言进真实性判定
- **做什么**:定时任务可挂 2-5 条断言(元素/选择器可见、指定文本存在、某接口返回状态、输出行数下限),未满足=该次运行判失败(区别于 watch 关键词命中);断言结果进快照与早报。
- **为什么**:真实性判定目前是内置规则(空结果/风控页/登录墙),用户无法表达"这个任务怎样才算成功"。frontend-replay 证明断言+基线重放是可靠形态(7 类断言、双基线,来源其 README);watch 的内容 diff 只回答"变了什么",断言回答"对不对"。
- **工作量**:中。断言 DSL(只读判定器)+真实性判定接线+快照字段;注意与"exit 0 不等于有效数据"原则一致:断言失败也是失败,如实报告。

### E.【P1|小中】接入 slot 池:site_batch 与多任务并发的按站隔离
- **做什么**:site_batch 与并发定时任务可选注入 `OPENCLI_SITE_SLOTS`(站点:池大小:间隔区间),同站运行互斥借用热 tab,面板限流卡可开/关。
- **为什么**:现有 usagePolicy 是全局限速,同站多任务并发仍会各开新 tab(风控+资源);上游 slot 池为此设计(v2.0.0 Features,README 配置表)。接入成本低(env+flag 注入路径已有先例:CDP 匿名通道 argv 尾)。
- **工作量**:小中。注意与上游文档一致的坑:池 >1 时后台槽位可能卡渲染依赖命令——默认池大小 1,文档如实写明。

### F.【P2|中】验证码人工接管:检测→通知→续跑
- **做什么**:真实性判定识别到人机验证页时,推送"任务卡在验证码"通知(附站点与快照),用户人工处理后任务从断点续跑(有界);不做自动过码。
- **为什么**:browser-cdp/ego-browser 把 `*_captcha` 探测做成独立工具(README 对比表);本插件真实性判定已能识别风控页但止于"判失败重试",重试对验证码无意义。无人值守定时任务的死法里"卡验证码"最常见。
- **工作量**:中。检测已有基础(风控页识别),补:续跑状态机+通知文案;诚实边界:绝不自动过码,写进安全不变量。

### G.【P2|小】跨站关键词追踪(话题订阅配方)
- **做什么**:面板/ctl 一键建"话题任务":选 N 站的 search 命令+关键词,按 cron 重跑,输出"没见过的新链接"列表推送。
- **为什么**:web-scout v1.25 的话题追踪(README 功能速览)证明该形态有需求;我们的 watch 已有 diff 能力(新增/消失/位移),缺的只是"跨站 search+只报新链接"这一层配方封装。近零新机制。
- **工作量**:小。site_batch search 配方+未见链接台账(复用快照 diff)。

### H.【P2|中】自定义采集定义(DIY JSON 命令)
- **做什么**:用户在面板贴一份 JSON(单 HTTP 请求:method/url/headers/successPath/字段提取路径),校验后注册为只读自定义命令,进 schedule/watch/推送全管线;AI 可代生成。
- **为什么**:checkin-all 的 DIY 服务(README"三个重点能力")把长尾站点需求用 20 行 JSON 接住,且要求 agent"查好接口给一段 JSON";本插件长尾站点(171 站之外)目前只能走 opencli_* 原语,无定时语义。边界:仅只读、单请求形态,写与多步流程仍走适配器+审批门。
- **工作量**:中。定义 schema+校验器+注册进蒸馏目录+审批门把"自定义命令"默认按只读意图白名单外的安全处理。

### I.【P3|中】多账号矩阵(同站多 profile 任务)
- **为什么**:checkin-all 每服务多账号(README)、web-scout 登录态管理均指向"主号/小号"场景;本插件 `--profile` 已支持单任务绑 profile,缺"同站多账号并行任务+分账号台账"的产品化。
- **工作量**:中。调度层允许多任务同站不同 profile(slot 池互斥配合)+任务行账号徽章+分账号快照路径。

### J.【P3|小】面板 profile 清单与扩展版本下限
- **做什么**:面板"安全与设置"页列出已连接浏览器 profile(上游 `opencli profile list`)与扩展版本,低于上游 2.0 要求(≥1.0.25,建议 1.0.27,来源 release notes)时显式提示升级;同时把上游语义退出码(66/69/75/77)接入真实性判定归因表。
- **为什么**:上游 2.0 行为依赖新扩展,旧扩展对部分动作"静默拒绝/降级"(v2.0.0/v2.0.3 notes);失败归因从"EXIT_FAIL"细化到"登录墙/环境断连/空结果",重试策略才能分对。
- **工作量**:小。

---

## ⑤ 明确不建议做的与原因

| 不做 | 原因 |
|---|---|
| **桌面自动化**(UIA/OCR/键鼠,对标 windows-mcp/desktop-sidecar) | 不同领域:桌面控制无站点语义、无登录态数据价值;两者已充分覆盖该需求且各自成熟。本插件定位是"登录态浏览器数据引擎",分散即失焦。需要桌面时用户直接装那两个插件,与我们共存无冲突 |
| **IM 双向会话渠道桥全量产品**(微信/QQ/飞书/钉钉聊天→会话,对标 dsh-lark-channel/dsh-im-hub 等 50+ 插件) | 极度拥挤(notify 类 217 个,IM 桥约 50+),先发者已把长连接/卡片/权限做透,后进无差异;只取其中**远程审批回程**一片(候选 A),不做整桥 |
| **web_search/web_fetch 后端 provider**(对标 browser 类约 45 个搜索插件) | dsh 内置检索已覆盖匿名检索,本插件 README 定位已声明分工;红海零壁垒,且与登录态无关 |
| **上下文压缩/记忆**(对标 billion-context 及 memory 类 312 个) | 会话层产品,与浏览器数据引擎不同层;billion-context 有论文级投入与第三方基准,追赶无意义 |
| **自管浏览器运行时**(内置 ego/Chromium 二进制、多后端管理,对标 browser-cdp/ego-browser/dsh-browser-service) | 与本插件核心前提冲突:"登录态=你日常使用的真实浏览器"。自管无头浏览器意味着重新做登录态导入/凭据安全/二进制分发三座山,而那正是竞品已做完的部分;我们的差异化在语义层与产品闭环,不在运行时 |
| **录制→Playwright 测试导出整条开发验收产品**(对标 frontend-replay 全量) | 面向前端开发者的测试工装,偏离数据引擎定位;只借其**断言式验收**思想(候选 D) |
| **无限画布/3D/娱乐类** | 与定位无关 |
| **自动过验证码/风控对抗** | 与"真实性判定失败说真话"原则直接冲突,法律与账号风险不可接受;只做"检测+人工接管"(候选 F) |

---

## 附:方法与可复现性

1. 市场 JSON:`curl -sL https://awesome-dsh-plugin.com/index.json` → Node 脚本统计分类计数与主题关键词命中(关键词表:定时|cron|监控|采集|抓取|爬|schedule|monitor|crawl|scrape;登录态|凭据|账号|cookie|credential|auth;rss|订阅;workflow|编排|pipeline;热榜|热搜|榜单|trend)。分类计数与总和方法一致(23 类合计 7,246)。
2. 竞品 README:19 个仓库经 raw.githubusercontent.com 实取(上表逐行列出仓库名与分支),GitHub 网页直连未使用。
3. 上游 releases:GitHub API `releases?per_page=12`,v2.0.0 全文逐条读过。
4. 本仓能力核对:src/direct-compose.ts、src/index.ts(chrome_*族/CDP_ARGV_TAIL/SITE_SLOTS 注释)、SKILL.md、CHANGELOG.md、package.json 逐项 grep,已接/未接结论均给出文件行号或"无命中"。
5. 已知局限:市场 JSON 无 star/下载数,"头部"口径为任务点名+主题密度代理;插件功能面以 README 自述为准,未逐仓读源码验证(各 README 均声明能力与代码可对照,风险可控;涉及对外引用时按"待核验"标注)。
