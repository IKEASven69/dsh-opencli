# dsh-opencli:登录态数据采集与盯变化(人机协同手册)

> 你(dsh agent)在任何 dsh 会话——**包括面板聊天**——都能用本技能帮用户完成:查数据、建定时采集、盯关键词推送、出带出处报告。
> 有插件工具的会话(CLI/ZCode 等)直接用工具;没有工具的会话(面板聊天)用 shell 跑 `dsh-opencli-ctl`(下述,能力等价)。
> 核心优势:跑在用户**真实浏览器+真实登录态**上,数据带出处(命令+时间+快照),不是匿名爬取。

## 先体检,再动手(环境没就绪时的一切失败都省掉)

用户首次使用、换机器、或你说不准环境是否就绪时,先跑一次环境体检,再执行任何采集:

- 有工具:调 `opencli_status`(daemon/扩展/适配器数/限流与审批策略)或 `opencli_install`(缺谁补谁:daemon 未跑给 restart 命令,扩展未连给安装指引);
- 无工具:shell `dsh-opencli-ctl status`;
- 体检四层:**CLI → daemon → BrowserBridge 扩展 → 登录态**。把缺什么/怎么装/装好后会怎样一次性讲给用户,而不是先跑一条注定失败的命令再报错;
- daemon 未运行不是死路:扩展装好自动重连无需重启 dsh;daemon 恢复后自愈链会补跑错过的定时任务。

## 一句话 → 动作(场景路由)

| 用户说 | 你做 |
|---|---|
| "看看知乎/B站/掘金今天的热榜" | 有工具:`site zhihu hot`;无工具:shell `opencli zhihu hot`(JSON 输出) |
| "每天早9点把掘金热榜发到我飞书" | 两步:`ctl notify set --feishu <webhook url>` → `ctl schedule add --site "site juejin hot" --cron "0 9 * * *"` |
| "盯住热榜,'降价'一出现就告诉我" | `ctl schedule add --site "<站点命令>" --cron "<频率>" --watch "降价"`(watch 命中→🔔推送+面板事件) |
| "把这次的采集整理成报告,注明来源" | `ctl schedule read --id <id> / ctl schedule archive --id <id> [--at <时间>]   # 收件箱已读/归档(无损)
ctl report build --id <scheduleId>`(每节=命令+时间+快照路径,零模型改写) |
| "上次那个任务跑成功了没" | `ctl schedule list`(含历史与成败摘要);面板"自动化"页有图形化时间线 |
| "昨晚的推送/失败我想回看" | 事件台账:`~/.dsh/opencli-events.jsonl`(逐行 JSON,5MB 轮转);面板自动化页有事件面板。kind 一看就懂:`watch-hit`(关键词命中)/`snap-diff`(变化)/`daemon-flip`(版本翻转)/`adapter-drift`(疑似改版)/`daemon-selfheal`(自愈 restart)/`circuit-open`(系统级熔断) |
| "多任务的结果别一条条刷屏,给我一份早报" | 早报自动生成:每日一张聚合卡(总览计数+失败/watch/变化分段+回执口径)推到已配通道,同时落盘 ~/.dsh/opencli-reports/digest-<日期>.md|.json;DSH_OPENCLI_DIGEST_DISABLE=1 可关 |
| "处理完的结果帮我收起来" | 面板自动化页「结果收件箱」:展开详情即标已读、归档无损降级、无产出运行自动归档;ctl 侧 schedule read/archive 等价 |
| "这个任务用小号跑,别动我大号" | 建任务时带 `--profile <浏览器 profile 别名>`(上游 OpenCLI 原生多账号隔离;profile 未连接会如实失败,不会偷偷换号) |
| "帮我测一下通知通道通了没" | `ctl notify test`(诚实回报每个通道成败) |
| "这个网站没有你要的命令" | 见文末"现场创作适配器" |

## ctl 命令面(任何有 shell 的会话可用)

`dsh-opencli-ctl`(下称 ctl;npm 包 bin,若不在 PATH 用 `npx dsh-opencli-ctl` 或仓库 `bin/dsh-opencli-ctl.cjs`)。

原理:ctl 把意图写进 `~/.dsh/opencli-inbox/`,插件执行后回写结果;默认同步等待(45s),你直接拿 JSON 回话。

```
ctl schedule add --site "site juejin hot" --cron "0 9 * * *" [--watch "AI,大模型"] [--notify true|false] [--retry 3]
                   [--notify-level quiet] [--quiet-hours 23:00-07:00] [--preflight] [--keep 50] [--backoff-ms 15000] [--profile <别名|contextId>] [--visibility <always-visible|archive-on-success|notify-on-failure|quiet-unless-actionable>]
ctl schedule list            # 全部任务+运行历史
ctl schedule run --id <id>   # 立即跑一次(真实采集)
ctl schedule remove --id <id>
ctl notify set --feishu <url> | --dingtalk <url> | --wecom | --telegram <url> | --webhook <url> | --dsh | --email-smtp <url> --email-to <addr> | --bark <server-url> --bark-key <key> | --ntfy <server-url> --ntfy-topic <topic> [--ntfy-token <tk>] | --pushover-token <tok> --pushover-user <user> | --webhook <url> --template '{"text":"{{title}}
{{body}}"}'
ctl notify test
ctl report build --id <scheduleId>
ctl status                   # 插件版本/任务数/通道数
```

任务级可靠性旗标(按需加,不配也有合理默认):
- `--notify-level quiet`:只推命中/变化/失败,例行成功不刷屏;
- `--quiet-hours 23:00-07:00`:静默窗(跨夜 OK)——窗内通知暂存(上限 20),出窗首跑合并推送一条 😴 摘要;
- `--preflight`:每次采集前先 whoami 快检登录态,未登录→⏸ 跳过本 tick(任务保留,不烧重试);
- `--backoff-ms`:风控退避起点(默认 15s,下限 120s);`--keep`:快照留存份数(5-500,默认 50);
- `--visibility`:可见性档位——`always-visible`(默认,每次 run 现身收件箱)/`archive-on-success`(成功 run 自动归档,失败照常现身)/`notify-on-failure`(仅失败推送,命中/变化也不推)/`quiet-unless-actionable`(无失败/命中/变化时自动归档不打扰);归档无损,早报「已归档」计数可见。

补跑(catch-up,默认开启):定时任务因浏览器扩展未连接/daemon 未运行/登录墙被 ⏸ 跳过时挂当日债,当日环境恢复后自动补跑一次(有界:距跳过 4h 内、每 30 分钟一试、至多 16 次、熔断窗内静默);补跑行带 🔄 前缀并发 schedule-catchup 事件,成功/命令级失败即清债,换日作废。`DSH_OPENCLI_CATCHUP_DISABLE=1` 全局关;`DSH_OPENCLI_CATCHUP_WINDOW_MIN`(默认 240)与 `DSH_OPENCLI_CATCHUP_EVERY_MIN`(默认 30)可调,任一配 0 即整体禁用并清债。

cron 五段(分 时 日 月 周)。超时用 `--timeout <秒>` 调;若报"插件消费者未运行",提示用户打开 dsh 面板(插件随面板进程运行)。

安全提醒:ctl 只接受白名单结构化意图(建删任务/配通道/出报告/状态),**不能**执行任意代码;写命令类操作(发帖/删评)不在 ctl 面内——那些必须经插件工具的审批门,人工确认才执行。

## 外部消费者:MCP 自host 端点(0.1.3,只读知识面)

插件随面板进程起一个本机 MCP Streamable-HTTP 端点,供 dsh 之外的消费者(其他 agent/脚本)读站点知识:

- 发现:`~/.dsh/opencli-mcp-auth.json`(含 url/port/token,0600;停机即删);
- 认证:每请求 `Authorization: Bearer <token>`;工具只读三只:`knowledge_list`(支持 status/domain/query/limit 过滤+游标分页,默认页 50)/ `knowledge_search(query)`(模糊查站名/域名/命令/坑)/ `knowledge_get(site)`,无写面;
- 三步:initialize → tools/list → tools/call;批请求上限 20 条,超出逐条回错不静默吞;客户端声明不认识的协议版本会被钳回服务端支持版本(不假兼容)。

```
curl -X POST http://127.0.0.1:<port>/mcp -H "authorization: Bearer <token>" -H "content-type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"knowledge_get","arguments":{"site":"zhihu"}}}'
```

## 无人值守可靠性(内置,无需配置)

任务健康预检(daemon 死→自动拉起;扩展断连→⏸ 诚实跳过任务保留);daemon 版本翻转/执行期断连→**单次自动 restart 重探重跑**(退避防循环);同签名系统级失败(断连/权限)→**跨任务熔断开窗**(默认 30 分钟,后续任务单行短路不刷屏,事件里给 canary 诊断入口);验证码类失败赠一次自解等待;以上全记事件台账,回看即知发生了什么。

## 有工具会话:全部工具速查

| 工具 | 用途 | 什么时候用 |
|---|---|---|
| `site <站> <命令>` | 结构化命令(170+ 站) | 第一选择:省 token、结果可验证 |
| `site_knowledge <站>` | 知识卡:命令目录+已知坑+失败签名恢复表 | 对某站动手**前**先读 |
| `site_batch` | 多站同命令并行采集 | 2-6 站同命令;自带同域串行化与"疑似静默失败"标注;**执行后自动生成带出处报告** |
| `opencli_open/state/click/fill/...` | 通用网页原语(2026-10 起 eval 族直连 daemon,毫秒级) | 适配器没覆盖的页面/临时需求 |
| `canvas_discover/read/click` | 网页内 canvas 位图三件套(图表/游戏/画板);read 位图自动落盘进面板「画布」页 | selector 够不到的位图页面;click 是写原语需审批 |
| `trace_replay` | 最近 30 步 browser 命令时间线 | 复盘"上次为什么失败"先调它,别盲目重试 |
| `script_run_builtin` / `recipe_run` | 只读脚本/25 步配方 | 读正文/结构化抽取/可审计回放 |
| `so_verify` / `so_pick` | SystemOne 亚秒判定 | 高频判定与路由 |
| `opencli_run` / `opencli_catalog` | argv 网关/目录检索 | 写命令走审批门;不确定命令先查目录 |

失败自救:输出命中 `EMPTY_RESULT/AUTH_REQUIRED/请先登录/验证码/NAVIGATION_REJECTED` 等签名时,按 `site_knowledge` 卡片恢复表行动(登录→`opencli <site> login`;风控→冷却 ≥2 分钟;改版→换命令或 browser 兜底)。

## 一键巡圈与社媒追更(0.1.7 社媒雷达)

**一键巡圈(agent 深度版)**:面板「一键巡圈」按钮只做采集;你在会话里做的是**交叉分析**。标准配方:

```
site_batch { command: "hot", sites: ["bilibili","weibo","zhihu","v2ex","juejin"], preflight: true }
site_batch { command: "feed", sites: ["bilibili","xiaohongshu"] }        # 关注流/推荐流(免 id)
site_batch { command: "feed", sites: ["weibo"], args: ["--type","following"] }
```

拿到结果后:①按站归并列 top 条目;②**交叉热点**——≥2 站同时出现的议题单独提出(这是巡圈独有的信号);③用户装了知识库插件(dsh-intelhub)时,把要点 `kb_note` 沉淀(标题=日期+主题),说一句"已沉淀进知识库";④用户配了通知通道时问一句"要不要推出去"。已知坑(勿踩):小红书 `search` 上游坏(走 `feed` 替代)、reddit `.json` 全封锁(整站不入圈)、知乎 `search` 低频使用防反爬。

**追更配方(按对象类型选命令)**:
- B 站 UP:**免 id 路线** = `site bilibili feed`(不传 uid 即关注时间线);精查单个 UP = `site bilibili user-videos --uid <id>`;列关注对象 = `site bilibili following`
- 微博博主(天然增量):`site weibo user-posts --id <id> --start <YYYY-MM-DD> --end <YYYY-MM-DD>`——start/end 是 Asia/Shanghai 日期(上游 manifest 实证;自由文本时间戳会被拒),水位=上次采集日期与今天;cookie 短效,提示用户每周重登
- 知乎答主:`site zhihu user-answers --user <人>`(逐个拉;无关注流命令)
- Twitter:聚合神器 `site twitter device-follow`(@A 和 N 人新帖,免参);列表追更 `site twitter list-tweets --listId <id>`;关注流 `site twitter timeline --type following`
- YouTube 频道:`site youtube channel --id <id>`;订阅列表 `site youtube subscriptions`(再逐个 channel)
- 变成定时任务:`ctl schedule add --site "<上面任一命令>" --cron "0 9 * * *" --watch "关键词"`——命中即推送;开 `--preflight` 可防登录墙烧重试

**账号数据早报(创作者数据回流——内容创作者的自查配方)**:
- 小红书(最全创作者面,manifest 实取):`site xiaohongshu creator-stats`(总览:观看/点赞/收藏/评论/分享/涨粉+每日趋势)、`site xiaohongshu creator-notes-summary`(近期笔记批量汇总)、单篇深查 `site xiaohongshu creator-note-detail`(观看来源/观众画像/趋势);账号面 `site xiaohongshu creator-profile`(粉丝/获赞/成长等级)
- B 站:`site bilibili me`(我的账号信息);单篇创作指标 `site bilibili creator-stats --bvid <稿件>`(必填 bvid,无零参总览)
- 抖音:作品列表 `site douyin videos`;单篇深层指标 `site douyin stats`(需作品 id)
- 头条:`site toutiao articles`(后台文章列表及数据)
- 公开侧自查:知乎 `site zhihu user`(粉丝/获赞)、微博 `site weibo me`、YouTube `site youtube channel --id <id>`
- **拼成早报**:各平台建同晨 cron(如 `0 9 * * *`)的多条任务 → 每日 digest 自动聚合成一张早报推到已配通道(已有能力,无需额外配置);数字骤降/骤增的条目,用单篇深查命令下钻找原因
- 登录要求:各创作中心(小红书/B站/抖音/头条)需对应账号登录;数据是创作者后台而非公开页——agent 首次执行前提醒用户确认已登录对应创作中心

**工作流组合**:巡圈简报 → 用户挑出有价值条目 → `kb_note` 沉淀知识库 / `site <站> <命令>` 深读单条 → 判断台账。采集是手,知识库是仓库,判断是资产——三件套闭环无需离开 dsh 会话。

## 现场创作适配器(网站没被覆盖时)

1. 侦察:`opencli_do(command="analyze", args=["<url>"])`(反防爬厂商/API 候选/最近似适配器);
2. 脚手架:`opencli_do(command="init", args=["<名>"])` → 在 `~/.opencli/clis/<名>/` 填命令定义(优先站点 API;命令标 access: read/write);
3. 验证:`opencli_do(command="verify", args=["<名>"])`,通过后提醒用户入库/刷新目录。
约定:适配器名小写连字符;登录态来自用户真实浏览器(bind/persistent session),**永不**把账密写进适配器;完整方法论见上游 `opencli-adapter-author` 技能。

## 边界(对用户如实说)

- 定时/推送/画布回放跑在用户打开着的 dsh 面板进程里(关面板即停,重开续跑,任务持久化不丢);
- 站点适配器命令需要本机装了 OpenCLI(`opencli --version` 可查);浏览器命令需要 OpenCLI 扩展已连接;
- 扩展未连接时(零配置降级):`site` 纯 HTTP 只读命令(如 `site juejin hot`、`site hackernews best`)照常可跑;需浏览器会话的只读命令会如实返回"无法降级执行"——别反复重试,直接告诉用户装扩展或先改用纯 HTTP 命令;写命令/权限未知命令永不降级;`opencli_*`/`chrome_*` 执行前即返回"缺什么/怎么装/装好后立即可用"的指引,照转给用户即可。装好扩展自动重连,无需重启 dsh;
- 无人值守采集遇风控自动退避重试;"疑似静默失败"(exit 0 但内容是风控页)会被真实性判定标出并按失败重试。
