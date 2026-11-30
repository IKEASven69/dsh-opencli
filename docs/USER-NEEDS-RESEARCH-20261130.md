# dsh-opencli 用户侧调研(2026-11-30)

> 数据源与采集时间(全部为 2026-11-30 当场实取,标注在每节):
> ① 我方 GitHub issues:`api.github.com/repos/IKEASven69/dsh-opencli/issues?state=all&per_page=50`(实取 **1** 条);
> ② 竞品 issues 四仓 `state=all` 第一页(样本量逐仓标注);
> ③ awesome-dsh-plugin.com 首页按下载排序前 24 + 分类插件数(全站 13,927 个插件);
> ④ npm registry / downloads API / GitHub releases API 当场复现;
> ⑤ 中文生态公开文章 9 篇(WebSearch 实取);
> ⑥ 内部基线:`docs/USER-NEEDS-RESEARCH-20260925.md`(上轮上游调研,仅作趋势对照)。
> 写作纪律:**实证**(当场 API/页面复现)与**推断**(由信号外推)分开标注;样本小的如实说样本小;同一数字多来源取更保守者并说明分歧。

---

## ① 用户画像与规模信号

### 1.1 规模信号(实证,2026-11-30 复现)

| 指标 | 数值 | 来源与口径 |
|---|---|---|
| npm 近 30 天下载 | **1,749**(2026-10-30 ~ 11-28) | `api.npmjs.org/downloads/point/last-month/@cold777/dsh-opencli`,当场复现 |
| npm 周下载 | 242 | npmjs.com 包页,当日快照 |
| GitHub stars / forks / watchers | **6 / 0 / 0** | `api.github.com/repos/IKEASven69/dsh-opencli`,当场复现 |
| 累计 issue | **1**(open,0 评论) | issues API state=all,当场复现 |
| npm 在架版本 | 4 个,latest **0.1.3**(2026-11-11 发布) | `registry.npmjs.org/@cold777/dsh-opencli`,当场复现 |
| GitHub latest release | **v0.1.4**(2026-11-15) | `api.github.com/repos/IKEASven69/dsh-opencli/releases/latest`,当场复现 |
| 仓库 HEAD 版本 | **0.2.0**(package.json;CHANGELOG 0.2.0 发布于 2026-11-24,0.2.1 未发布) | 本地 `package.json` / `CHANGELOG.md` |
| 生态全站插件数 | 13,927 | awesome-dsh-plugin.com 首页,当日快照 |

> 分歧说明:任务简报给"30 天约 1.6K",当场复现为 **1,749**,同量级、以可复现 API 值为准。无矛盾。

### 1.2 用户是谁(实证 + 推断分层)

**实证的用户画像信号:**

- 唯一 issue 提交者 DustyXo(2026-10-21):macOS 15.8.1 + **mise 版本管理器**装 Node + dsh 2.0.19-next,能读懂插件源码并给出 shim 补丁方案——**当前已发声用户是"开发者型 power user"**,不是小白([issue #1](https://github.com/IKEASven69/dsh-opencli/issues/1),n=1,样本极小,只代表早期采用者形态)。
- 生态文章读者面(9 篇,中文为主):百度智能云/百度开发者/CSDN/博客园/知乎的 DSH 教程与对比文,读者是中文开发者;知乎对比文结论"DSH 更像可拆装的 Agent 底板,多数人选稳定的成品"([DSH vs ZCode](https://zhuanlan.zhihu.com/p/2084970808108136303))——即 **DSH 用户天然是愿意折腾的 tinkerer,但后悔成本敏感**。
- 生态热度:带 `dsh-plugin` 标签的仓库 5 天破千([jxxy.net 报道](https://www.jxxy.net/ai/paths/deepseek-harness/dsh-30-dsh-plugin-1000));DSH 桌面版 0.2 提供开箱即用安装包([知乎问题](https://www.zhihu.com/question/2088368253169034470))——生态在从 CLI 极客向桌面版大众用户扩散,**"开箱即用"正在成为生态新用户的默认预期**。

**推断(证据外推,未直接访谈):**

- 照 README 一句话样例("每天早 9 点把知乎热榜发到飞书")设计的核心场景是**中文内容工作者/舆情关注者**:要的是"登录态采集 + 变化推送"的无人值守管线,不是写自动化脚本。这与上轮内部调研一致(dsh-market 8,643 插件中"中文多平台内容→报告"被 1,813★ 验证,见 `docs/USER-NEEDS-RESEARCH-20260925.md` §6.2,内部基线非新证据)。
- 1,749 月下载 vs 6 stars vs 1 issue:**绝大多数下载者沉默**——装完即走或装完即弃,愿意反馈的只有环境受限的 power user。6/1749 ≈ 0.3% 的 star 转化率,说明价值传达或首次成功率有明显损耗(推断,无直接漏斗数据)。

### 1.3 品类坐标(实证,awesome-dsh-plugin.com 当日快照)

- 全站 13,927 个插件,**按下载排序的前 24 名里没有任何浏览器类插件**;浏览器相关头部为 dsh-free-search 170,993、dsh-browser-cdp 126,731,约为头部第一名 billion-context(3,614,357)的 **1/21**。
- 下载最大的品类(由头部插件归类归纳):Sessions & Messages(3.6M)、Plugin Markets(1.2M)、Tools & Capabilities(948K)、Usage & Billing(531K)、**Remote & Mobile(483K + 345K + 127K 三个进前 24)**。Browser & Web 分类插件数 271,属中腰部。
- 判读(推断):浏览器自动化赛道**总量大但单体下载天花板低**;用户钱包投票最多的三件事是**上下文管理、桌面/远程控制、移动访问**。我们的"登录态数据产品"定位没有头部占位者,但也没有被大下载验证过。

---

## ② 我方 issue 归因表(逐条)

仓库全部 issue **n=1**(state=all 实取,2026-11-30)。样本极小,以下表格穷举。

| # | 标题(摘) | 主题 | 根因层级 | 已修未修 |
|---|---|---|---|---|
| [#1](https://github.com/IKEASven69/dsh-opencli/issues/1)(open,2026-10-21,DustyXo,0 评论) | `cliMajor()` 探测失败后永久粘死 v1 → 站目录恒为 0;`resolveBin()` 不认 mise/fnm/asdf/volta,回落裸名后报"opencli 不可用"误导排错 | 环境探测 / 状态缓存 / 报错文案 | **插件自研层**(非上游 daemon、非扩展):①失败版本探测结果被缓存且不失效;②响应包络解析依赖版本猜测;③版本管理器安装路径不在扫描集;④裸名回落的报错不包含可执行修复指令 | **未修**(open,仓库零回复)。部分缓解:0.2.0 起 daemon 探测加 15s TTL 且预检保持真探(CHANGELOG 0.2.0 性能节),但"失败不缓存""扫版本管理器路径"两点在 CHANGELOG 无对应条目 |

**两条元结论(实证):**

1. 唯一 issue 暴露的三个 bug 全部属于"**探测层诚实性**"——与插件自己宣传的"失败说真话"主张直接冲突:版本探测失败后返回的是**缓存的错误状态**(站目录恒 0),报错文案是**误导性的**("opencli 不可用",而实际终端里 opencli 可用)。
2. issue 停留 40 天 0 评论 0 修复。唯一发声用户提交了高质量根因分析+补丁方案,却没有得到任何回应——这是可观测到的最直接的用户流失信号。

---

## ③ 竞品 issue 高频需求主题排行

四仓实取样本(2026-11-30,均为 `state=all` 第一页,**不含 PR 后计数**):

| 仓库 | 实取 | 其中 issue | 仓库体量(API 当日) |
|---|---|---|---|
| [helloHub1212/dsh-windows-mcp](https://api.github.com/repos/helloHub1212/dsh-windows-mcp/issues?state=all&per_page=50) | #5–#20 共 16 条 | 12 | 2,919★,市场下载 948K,**0 个 open issue** |
| [111xjyuan/dsh-desktop-sidecar](https://api.github.com/repos/111xjyuan/dsh-desktop-sidecar/issues?state=all&per_page=50) | #1–#12 共 12 条 | 11 | 3★ |
| [ranxianglei/billion-context](https://api.github.com/repos/ranxianglei/billion-context/issues?state=all&per_page=50) | #7976–#7993 共 18 条 | 13 | 8,731★,1,627 open issues(样本=最新一页,占全部比例极小) |
| [omdsh-dev/dsh-ego-browser](https://api.github.com/repos/omdsh-dev/dsh-ego-browser/issues?state=all&per_page=50) | #99–#117 共 19 条 | 13 | 592★ |

合计约 **49 条 issue**(样本为各仓最新一页,非全量;billion-context 尤甚)。排行按出现次数:

| 排名 | 主题 | 次数 | 代表证据(逐条可点) |
|---|---|---|---|
| 1 | **结果失真/假成功/"说真话"**(过期状态、假成功、误报、回执丢失、空白无提示) | ~13 | sidecar [#10](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/10)/[#11](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/11)/[#6](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/6)/[#9](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/9)/[#4](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/4)、ego-browser [#109](https://github.com/omdsh-dev/dsh-ego-browser/issues/109)/[#103](https://github.com/omdsh-dev/dsh-ego-browser/issues/103)/[#112](https://github.com/omdsh-dev/dsh-ego-browser/issues/112)、windows-mcp [#8](https://github.com/helloHub1212/dsh-windows-mcp/issues/8)(上游 UIA 坏了全部工具仍报成功) |
| 2 | **安装/升级/依赖链可靠性**(静默失败、锁文件、硬编码路径) | ~6 | windows-mcp [#9](https://github.com/helloHub1212/dsh-windows-mcp/issues/9)(uv 缺失时"下载安装"静默无反应)、[#11](https://github.com/helloHub1212/dsh-windows-mcp/issues/11)(重装因 exe 被锁失败且误报镜像问题)、sidecar [#1](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/1)(koffi import 路径写死作者用户名) |
| 3 | **上下文占用/工具瘦身** | ~5(显式)+ 品类级 | ego-browser [#111](https://github.com/omdsh-dev/dsh-ego-browser/issues/111)(35 个工具请求精简档)→ 已合并 [#113](https://github.com/omdsh-dev/dsh-ego-browser/issues/113);windows-mcp [#14](https://github.com/helloHub1212/dsh-windows-mcp/issues/14)("上下文爆了");**品类级证明:billion-context 单仓 3.6M 下载/8,731★,整个产品就是上下文管理** |
| 4 | **环境适配**(版本管理器/反代子路径/新宿主认证/DPI) | ~4 | 我方 [#1](https://github.com/IKEASven69/dsh-opencli/issues/1)(mise)、ego-browser [#100](https://github.com/omdsh-dev/dsh-ego-browser/issues/100)(反代子路径硬编码根路径)、[#115](https://github.com/omdsh-dev/dsh-ego-browser/issues/115)(DSH Desktop 新凭据机制 401)、sidecar [#4](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/4)(DPI 自检恒误报) |
| 5 | **跨插件共存/配置完整性**(不破坏宿主与他人配置) | ~3 | windows-mcp [#20](https://github.com/helloHub1212/dsh-windows-mcp/issues/20)(patch 重写时**删掉其他插件的配置段**)、[#19](https://github.com/helloHub1212/dsh-windows-mcp/issues/19)(禁用后路由未注销)、[#10](https://github.com/helloHub1212/dsh-windows-mcp/issues/10)(pre-step 监听否决整个瀑布,全场报错) |
| 6 | **安全开关/权限最小化** | ~2(+2 PR) | windows-mcp [#15](https://github.com/helloHub1212/dsh-windows-mcp/issues/15)("AI 控制电脑"状态文件明文可篡改)、[#13](https://github.com/helloHub1212/dsh-windows-mcp/issues/13) 相关 PR #5/#13(开关收窄为会话级注入) |
| 7 | **移动端/窄面板适配** | 2 + 品类级 | ego-browser [#102](https://github.com/omdsh-dev/dsh-ego-browser/issues/102)(手机端截图交付卡空白)、[#101](https://github.com/omdsh-dev/dsh-ego-browser/issues/101)(窄面板 CSS 压扁);品类级:Remote & Mobile 三插件进全站下载前 24(483K/345K/127K) |
| 8 | **隐私与清理**(临时文件、明文状态) | ~2 | sidecar [#2](https://github.com/111xjyuan/dsh-desktop-sidecar/issues/2)(%TEMP% 残留全屏截图)、windows-mcp #15(兼安全) |

**需求主题 → 我方对位(判读,实证来源如上):**

- 主题 1(说真话):我们已有真实性判定/连败真值/回放失败即停(README 功能矩阵 + CHANGELOG 0.1.8/0.2.0),**是四仓中对位最强的**;但 issue #1 显示我方自己的探测层还没做到自己宣传的标准——"对用户说真话"先从自家状态面开始。
- 主题 2(安装链):竞品两个头部已给方向——windows-mcp 仓库描述明确"**in-app dependency installer**"(面板内装依赖),ego-browser"**built-in runtime**"。我们仍要求用户手动下载 zip + 开发者模式加载扩展(README 快速开始 ②),是四仓里人工摩擦最大的一条。
- 主题 3(上下文):我们的 170+ 站蒸馏目录注入 systemPrompt,token 成本从未在 README 给出数字,也没有瘦身档——竞品已实装 toolProfile lite(ego-browser PR #113)。市场用 3.6M 下载给这个主题投了票。
- 主题 5(共存):我们发布 `cordis.patch.yml` 且 README 自己警告"0.2 对引用未装 bundle 静默退出"——windows-mcp #20 的"patch 重写抹掉别人配置"是同类风险面,值得自查我方 patch 的幂等与保留逻辑。

---

## ④ Onboarding 漏斗流失点分析

依据:README 快速开始三步 + AGENT_INSTALL.md(本地实读,2026-11-30)+ 各分发通道 API 当日复现。每步标流失风险等级(推断,依据如括号内实证)。

| 步 | 内容 | 流失风险 | 依据 |
|---|---|---|---|
| S0 发现 | npm 搜索 / 市场列表 | **中** | 无作用域 `dsh-opencli` 被无关低层工具占用,README 需要专门一段教用户分辨([README](https://github.com/IKEASven69/dsh-opencli) "npm 包为 @cold777/dsh-opencli" 节)——搜索即混淆是结构性损耗 |
| S1 装 OpenCLI CLI | `npm i -g @jackwener/opencli` | **中高** | ①要求 Node≥18 与全局 npm(AGENT_INSTALL 前置检测);②**版本管理器(mise/fnm/asdf/volta)用户直接踩 #1**:GUI 宿主 PATH 找不到 opencli,报错误导(issue #1 实证);③opencli ≤1.8.8 在插件目录 npm install 会静默替换宿主链接(README 安装注意引用 [上游 #2555](https://github.com/jackwener/opencli/issues/2555)) |
| S2 装扩展+登录 | 下载 zip → 开发者模式加载 → 登录站点 | **最高** | AGENT_INSTALL 自己标注"🔴 需要用户本人操作,agent 无法代办";Chrome/Edge 开发者模式+加载解压目录是四仓对比中唯一保留纯手动的重活(windows-mcp 用 in-app installer,ego-browser 内置 runtime,见 §3 主题 2 证据)。缓解项已有:零配置降级(纯 HTTP 命令照常跑,README"未装扩展时"节)、doctor、首启向导——但**降级模式下产品的核心卖点(登录态)恰恰是不可用的**,用户在"能跑"与"能用"之间容易停在半程(推断) |
| S3 装插件本体 | README 第一命令 `npm i -g @cold777/dsh-opencli`,第二 `dsh plugin add` | **最高(实证)** | **三条分发通道版本撕裂**:npm latest=0.1.3(11-11)→ GitHub latest release=0.1.4(11-15)→ 仓库 HEAD=0.2.0(11-24,含追更卡/插件页直达/45 条 UX 修复/12 项性能修复)。**照 README 第一个命令安装的用户拿到的是缺 0.2.0 全部新功能的旧版**;且 README 主打样例(一句话配追更)依赖 0.2.0 的追更卡,新用户在已发布通道上复现不出 README 的承诺。另:版本号从 0.4.6(10-31)跳回 0.1.2(11-06),更新工具与老用户视角是"降级"(releases API 当日复现) |
| S4 重启 dsh | 长驻进程不热加载 | **中** | AGENT_INSTALL 明确"必须重启";README 安装注意:cordis.patch.yml 引用未装 bundle 时 dsh 0.2 **静默退出**——用户视角是"装了插件 dsh 起不来",归因困难 |
| S5 首次成功 | 对 agent 说一句话(定时+推送样例) | **中** | 样例含"发到飞书"——需先配推送通道(推断:未配 IM 的用户首跑多一步配置);冒烟命令 `site v2ex hot` 免登录可验证全链路(AGENT_INSTALL 第 5 节,好设计);**面板聊天会话不注册 agent 工具**(dsh 预设作用域架构,README"面向 agent"节)——从面板直接说一句话的用户可能发现工具不在,文档有说明但放在第 129 行,新手未必读到(推断) |

漏斗小结(推断):最陡的两级是 **S2 的手动扩展加载**与 **S3 的通道版本撕裂**;前者决定"能不能用上核心卖点",后者决定"装到的版本配不配得上 README"。0.3% 的 star 转化率与这两级一致。

---

## ⑤ 改进建议(每条附证据)

### 展示层

1. **修仓库 description 的"180 站点"**:GitHub repo description 写"180 站点结构化命令",README 实测口径为 **171 站 / 1,225 命令**(2026-11-27 实取)——同一产品两个公开面数字不一致,正是 awesome-dsh-plugin #8007 事故教训的复刻风险。证据:[repo API description](https://api.github.com/repos/IKEASven69/dsh-opencli) vs 本地 README.md 硬数字表。
2. **三通道版本对齐 + 版本线说明**:发布 npm ≥0.2.0、补打 v0.2.0 GitHub release;README 快速开始把 `dsh plugin add` 提为首选通道或标注 npm 滞后;CHANGELOG 注明 0.4.x→0.1.x 版本线重置原因。证据:§1.1 三个 API 当日复现。
3. **回复并处置 issue #1**(0 评论 40 天):哪怕先回"已复现、排期",也是从 0 到 1 的维护活性信号;竞品 windows-mcp 以 0 open issue 呈现"全关闭"状态(仓库 API 当日)。证据:[issue #1](https://github.com/IKEASven69/dsh-opencli/issues/1)。
4. **README 硬数字表补一行"分发通道版本"**(npm / GitHub release / 仓库 HEAD 三列),让用户装前就知道拿到什么版本。证据:§④ S3。

### 功能层

5. **采纳 issue #1 全部三点**:resolveBin 扫 mise/fnm/asdf/volta、探测失败不缓存、裸名回落报错附修复命令(`npm i -g` / `DSH_OPENCLI_BIN`)。证据:[issue #1](https://github.com/IKEASven69/dsh-opencli/issues/1)(用户已给出方案与 shim)。
6. **扩展安装面板化**:参照 windows-mcp "in-app dependency installer"(仓库描述,[repo](https://github.com/helloHub1212/dsh-windows-mcp))与 ego-browser 内置 runtime([repo](https://github.com/omdsh-dev/dsh-ego-browser)),首启向导里给出 zip 直链、`edge://extensions` 深链与"加载后自动检测"闭环;短期至少 doctor 输出按平台给精确指引(AGENT_INSTALL 已有文案可复用)。
7. **工具瘦身档 + token 成本披露**:对齐 ego-browser toolProfile lite([#111](https://github.com/omdsh-dev/dsh-ego-browser/issues/111)/[PR #113](https://github.com/omdsh-dev/dsh-ego-browser/issues/113)),给 170+ 站蒸馏目录注入 systemPrompt 的实测 token 数与 lite/full 开关——windows-mcp #14"上下文爆了"与 billion-context 3.6M 下载证明该主题的市场权重。
8. **patch 共存自查**:对照 windows-mcp [#20](https://github.com/helloHub1212/dsh-windows-mcp/issues/20)(patch 重写抹掉他插件配置),审查我方 cordis.patch.yml 的写入是否幂等、是否保留他人段落,并加回归测试。
9. **远程/移动轻入口**(推断,需验证):利用 `dsh-opencli-ctl` 收件箱机制支持从远程会话触发定时任务/查询;依据是 Remote & Mobile 三插件进全站下载前 24 的品类信号(§1.3)。

### 文档层

10. **快速开始每步加"验证命令 + 预期输出"**:`opencli --version` 预期、`opencli doctor` 期待 `[OK] Extension: connected`——AGENT_INSTALL.md 已是现成底子,回填主 README;生态头部内容正是"实战与排错"型([百度开发者:DeepSeek Harness 插件实战与排错](https://developer.baidu.com/article/details/9946511))。
11. **常见卡点表补三行**:版本管理器 PATH(证据 #1)、npm 同名包混淆(证据 README 分辨段)、通道版本差异(证据 §1.1)。
12. **外发一篇踩坑实录**(知乎/博客园,对齐生态内容消费习惯,参考 [博客园生态全景文](https://www.cnblogs.com/bbqq1314/p/22589098) 与 [知乎对比文](https://zhuanlan.zhihu.com/p/2084970808108136303) 的流量位),覆盖"装 CLI→扩展→登录→定时推送"四步真实卡点;**发布前按对外提交纪律走用户审批**。

---

## 样本量与局限(如实)

- 我方 issue n=1:所有"用户是谁/痛什么"的直接证据只有一条,画像结论主要靠竞品与生态侧信号外推,已标"推断"。
- 竞品样本为各仓最新一页(49 条),billion-context 1,627 个 open issue 中仅抽样 18 条,排行对老 issue 覆盖不足。
- awesome-dsh-plugin.com 只给插件级下载、无品类级下载合计,§1.3 品类排名由头部插件归类归纳(推断)。
- 无任何一手访谈/问卷;漏斗流失点为文档走查+API 复现的推断,无埋点数据。
