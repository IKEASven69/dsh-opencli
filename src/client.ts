/**
 * dsh-opencli 浏览器半 v0.4:设置页「浏览器代理」——按 2026-09 施工图重排。
 * 五 tab(总览/命令/自动化/安全与设置/画布)+ 状态机四态 + 真数据真 RPC(零 emoji)。
 * 视觉:冷灰深色 + #4A9EFF 界面强调,品牌鲸标(DS 鲸 × CLI 提示符),统一线性图标 sprite。
 * 施工注记(详见 .design/06-状态机规格):基宽 800 自适应;响应式按容器;host v0.4 新增
 * audit-list / logs-tail / schedule-run-now / sha256 / 定时重试通知均已接线。
 * @module dsh-opencli/client
 */

import { createElement, useEffect, useRef, useState } from 'react'
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type {
  AdapterDetailResult, AdapterDisableResult, AdapterInfo, AdaptersResult, ApprovalSetResult,
  AuditListResult, CoexistenceInfo, DaemonStartResult, EventsGetResult, EvidenceGetItem, IngestEvent, LoginCheckItem, LoginCheckResult, LogsTailResult, OpencliStatus, RunInboxEntry, RunInboxListResult, SettingsResult,
  TraceLine, TraceListResult,
} from './types.ts'

/** status RPC 的面板侧形态(含可选共存信息与冲突名单——与宿主返回类型同构)。 */
type PanelStatus = OpencliStatus & { conflicts?: string[]; coexist?: CoexistenceInfo }
import { siteIconOf } from './site-icons.ts'
import { healthOf } from './knowledge.ts'
// #59 装饰步识别与宿主侧同一口径(纯函数单一来源;只引此函数,打包按需摇树)
import { isDecorativeStep } from './parsers.ts'
// 回显脱敏(通知配置面):面板与服务端同一口径(redact 纯函数,凭据只出遮蔽段)
import { describeNotifyChannel } from './redact.ts'
// 版本单一来源(version.ts):「版本与更新」卡不再把写入当时的当前版本写死——
// 曾有 v0.4.1 字面量残留,与同屏自检卡(version.ts 常量)互相矛盾
import { PLUGIN_VERSION } from './version.ts'
// 画布数据层(纯函数):聚合/合并/分页全在这——client 只管取数与投影
import { buildCanvasData, CANVAS_PAGE_DEFAULT, type CanvasCard, type SnapshotMeta } from './canvas.ts'

export const inject = ['slots']

const DSH_URL = 'http://127.0.0.1:3080'
const RELEASES_URL = 'https://github.com/IKEASven69/dsh-opencli/releases'

type Lang = 'zh' | 'en'

/* desc 的站点数落成字面量 180:旧模板串引用了未声明变量 status——浏览器里偶然解析成
   window.status(字符串,恒回退 180),Node 一 import 即 ReferenceError;首启向导纯函数
   要随本模块进 vitest(tests/onboarding.test.ts),模块级求值必须纯净。 */
const STR = {
  zh: {
    title: 'OpenCLI 浏览器代理',
    desc: '用你已登录的浏览器账号采集网站数据 · 171 站 / 1,225 命令(cli-manifest 实取)',
    tabOverview: '总览', tabCommands: '命令', tabAuto: '自动化', tabSec: '安全与设置', tabCanvas: '画布',
    daemonRunning: '运行中', daemonDown: '未运行', daemonStale: '失联', bridgeOn: '已连接', bridgeOff: '未连接',
    recheck: '重新巡检', checking: '巡检中…', diagAll: '一切正常', detail: '详情',
    tryT: '试试看', trySub: '在对话里直接说,或先在这里跑一条 · 点右侧快捷/命令徽章 → 填入输入框',
    nlT: '自然语言指挥台', nlSub: '一句话描述你想做的事,确认后由插件执行(用你当前的模型,一次调用)',
    nlPh: '例:每天早9点把掘金热榜存档,AI 相关的推送给我', nlGo: '映射', nlMapping: '映射中…',
    nlApply: '确认执行', nlDiscard: '放弃', nlNoExpl: '(模型未给说明)', nlErrNoLlm: '宿主未提供 llm 服务(需要 dsh web 宿主)', nlApplied: '✓ 已执行', nfUrlPh: 'webhook URL(钉钉加签可带 &secret=…)', nfSave: '保存通道', nfTest: '测试', nfSaved: '✓ 通道已保存', nfTestOk: '✓ 测试消息已送达', nfTestFail: '✗ 测试失败',
    // 推送通道(0.1.4 候选 1):Bark/ntfy/Pushover 预设——凭据独立字段或写在服务器 URL path
    // (归一层拆出,URL 以无凭据形态落盘);回显走遮蔽摘要,完整凭据不回显
    nfPushSel: '推送通道…', nfEcho: '已配通道', nfEchoNone: '未配置',
    nfServerPh: (t: string) => t === 'bark' ? 'Bark 服务器,如 https://api.day.app(可带 /<key>)' : t === 'ntfy' ? 'ntfy 服务器,如 https://ntfy.sh(可带 /<topic>)' : '官方端点固定,留空即可',
    nfCredPh: (t: string) => t === 'bark' ? 'device_key(或写在服务器 URL path)' : t === 'ntfy' ? 'topic(或写在服务器 URL path)' : '应用 token(app token)',
    nfExtraPh: (t: string) => t === 'bark' ? '声音/分组/加密走意图文件/state.json(可选)' : t === 'ntfy' ? 'access token tk_…(可选)' : 'user key(用户键)',
    nfNeedCred: '凭据未填:填在凭据框,或写在服务器 URL path', nfPushoverNeed: 'pushover 需要 token 与 user key 成对填写',
    nfTplPh: 'JSON 模板(可选,{{title}}/{{body}} 值级注入)', nfTplTip: '占位符 {{title}}/{{body}}/{{at}}/{{ok}}/{{site}}/{{source}}/{{watchHits}} 按值做 JSON 转义注入;渲染结果非法 JSON 会如实报错不回退;仅「通用」平台生效',

    diffT: '📊 变化', diffEmpty: '还没有两次采集的对比——再跑一次就有了', diffNone: '无变化',
    csvT: '导出', csvDone: (n: number) => `✓ 已复制 CSV(${n} 行)到剪贴板`, nfQuiet: '安静', nfQuietTip: '只推变化/命中/失败,不推例行成功', nfSrcTip: (s: string) => `这个任务是 ${s} 创建的`, nfLevel: '级别', nfLevelAll: '全部', nfLevelQuiet: '仅变化', nfLevelTip: 'quiet=只推命中/变化/失败;all=例行也推', diffWeek: '近 7 天', diffAdded: '新增', diffGone: '消失', diffMoved: '位移', scTitle: '插件自检', scSub: '工具注册点名 + 入口在线 + 宿主匹配——“装上没效果”3 秒可见', scOk: '全部正常', scTools: (n: number) => `${n} 个工具已注册`, scConflict: (n: number) => `${n} 个工具撞名让位`, scDaemon: 'daemon', scCtl: 'ctl 收件箱', scPanel: '面板 RPC', scUpdate: (v: string) => `有新版本 v${v}`, scUpgradeTip: '复制升级命令到剪贴板(不自动执行——升级是你的显式决策)', scCurrent: (v: string) => `当前 v${v}`, qhLabel: '静默', qhOff: '关', qhTip: '窗内通知暂存,出窗合并推送', qhSetFail: '静默时段格式:HH:MM-HH:MM', qhPh: '😴 静默 23:00-07:00', qhTitle: '跨夜如 23:00-07:00;窗内暂存出窗合并',
    visLabel: '可见', visDefault: '默认', visArchiveOk: '成功归档', visNofFail: '仅失败推', visQuietAct: '有事才现身', visTip: '可见性档位:默认=每次 run 都现身收件箱;成功归档=成功的 run 自动沉归档区(可回看),失败照常现身;仅失败推=只有失败才推送通知(命中/变化也不推);有事才现身=无失败/命中/变化时自动归档不打扰。归档无损,早报「已归档」计数可见',
    coT: '检测到两个 CLI 在互抢 daemon', coDescF: (c: number, d: number, n: number) => `插件用的 CLI 是 v${c}.x,daemon 却跑着 v${d}.x——大概率同时装着 OpenCLIApp 内置 CLI 与全局 CLI,二者互杀(#2761),daemon 近 7 天已翻转 ${n} 次;留一个,断连与熔断就会少`, coDescFlipF: (n: number) => `daemon 近 7 天翻转 ${n} 次(同版本重启或互杀前兆——App 内置守护与全局 CLI 二选一更稳)`, coA1: '退出或升级 OpenCLIApp(内置 CLI 与全局 CLI 二选一)', coA2: '或把本插件钉定到当前 CLI(系统环境变量,只复制不执行):', coCopy: '复制钉定命令',
    okRate: '成功率', statsSince: '统计自 ', failStreak: '连败', failStreakTip: '最近几次连续失败(跳过不计)——打开浏览器/检查登录态,或考虑暂停这个任务',
    billT: '效率账单', billLine: (n: number, m: number, t: string) => `${n} 个定时任务 · 累计成功采集 ${m} 次 · 按人工逐一刷新约 3 分钟/次估算,已为你省下约 ${t}(估算口径)`, billFail: (n: number) => `失败 ${n} 次(失败行可查原因)`, billStuck: (n: number) => `${n} 个任务连败中(建议检查登录态或暂停)`,
    sweepT: '一键巡圈', sweepSub: '采一轮默认社媒面(B站/微博/知乎/小红书/V2EX/掘金:热榜+关注流,8 条只读命令,已避开已知坏点)——同域串行跨域并行,结果就地成简报,可复制给 agent 做交叉热点分析或沉淀进知识库', sweepGo: '🔍 一键巡圈', sweepRunning: '巡圈中', sweepStop: '停止', sweepDone: (ok: number, n: number) => `巡圈完成:${ok}/${n} 站成功`,
    followT: '追更(关注流配方)', followSub: '一键填入下方创建表单——变化检测自动 diff:新增/消失/位移即推送;watch 关键词与可见性可在表单再调', followBili: 'B站关注流(免 id)', followWeibo: '微博关注流', followTwitter: 'Twitter 设备关注流',
    acctT: '我的账号数据(创作者早报)', acctSub: '一键填入创建表单——每天早上自动采你的创作者后台,增量经快照 diff 汇进每日早报', acctXhs: '小红书 · 创作数据总览', acctXhsSum: '小红书 · 近期笔记汇总', acctBili: 'B站 · 我的账号', acctToutiao: '头条 · 后台文章数据',
    cronBad: 'cron 格式不对(5 段:分 时 日 月 周)', cronNext: '下次执行:',
    run: '运行', running: '跑这', copy: '复制', rerun: '重跑', copied: '已复制',
    hintT: '你是不是想用这些?点击直接跑:',
    quickT: '实用快捷', quickSub: '点击 → 填入输入框;Ctrl+Enter 直接跑', quickMore: '↑ 每次刷新从你的站点目录抽 6 个——170+ 站都能这么用',
    // 0.2.0 A 包:删除二次确认/异步触发如实文案/回放进度与失败即停/登录态未巡检/webhook 凭据显隐
    delConfirm: '确认删?', runOk: '已触发,后台执行中', replayDone: (n: number) => `回放完成:${n} 步`, replayFail: (i: number, n: number) => `第 ${i}/${n} 步失败,已停止`, notChecked: '未巡检', notCheckedTip: '尚未巡检登录态——点此发起', nfShow: '显示', nfHide: '隐藏',
    disConfirm: '再点一次确认禁用', heroSites: '站点', heroSiteUnit: '站', heroExt: 'Chrome 扩展', heroAudit: '拦截(7d)', heroAuditUnit: '次', heroMode: '自动化模式', recSteps: (n: number) => `${n} 步`,
    selCleared: '已切换来源,勾选已清',
    loginT: '登录态巡检', loginSub: '绿=已登 黄=超时 红=未登 · 状态条只亮灯,操作在这里',
    online: '在线', expired: '失效', unknown: '未知', timeout: '超时', openLogin: '打开登录',
    secT: '安全中心', secSub: '写操作全部经过你批准', lastBlocked: '最近拦截',
    gateOn: '开启', gateOff: '关闭', gateLabel: '写审批门', gateDesc: '写命令(发帖/点赞/下单)先弹审批,你点「允许」才执行;权限不明的命令一律按写处理',
    gateOnLabel: '已开启', gateOffLabel: '已关闭',
    modeReadOnly: '所有写命令直接拒绝,零打扰', modeStandard: '写命令逐条审批(推荐)',
    modeAuto: '白名单站点自动放行,其余审批', modeUnres: '全部放行(不建议)',
    auditT: '拦截审计', auditEmpty: '近 7 天没有拦截记录', auditN: (n: number) => `近 7 天拦截 ${n} 次`,
    proofT: '供应链自证', proofSub: '本插件的安全边界,可核查',
    proofNoTelemetry: '无遥测上传', proofNoCurl: '无 curl | sh', proofFailClosed: '写命令 fail-closed',
    proofClip: '输出截断防注入', proofRel: '来源 GitHub Releases', verified: '已核验',
    rateT: '限流与限域', rateSub: '保护你的账号不被风控',
    shaLine: 'sha256(本构建)', verT: '版本与更新', verNow: '当前', channel: '渠道 stable',
    checkUpd: '检查更新', upToDate: '已是最新', updAvail: '可更新到', updMarket: '经 dsh-market Update API',
    updFallback: '未装市场插件 → GitHub Releases 检查', updNoMarket: '未装 dsh-market 插件——无法经市场查更新', updNetFail: '网络不可达,更新检查失败', updating: '检查中…',
    cmdT: '命令', cmdSearch: '搜索站点或命令,如:热榜 / search / bilibili',
    cmdFmt: '点命令行 → 复制调用格式;禁用适配器会即时从 systemPrompt 收缩目录(需确认)',
    knowExp: '导出知识卡', knowExpDo: '导出中…',
    timeline: '时间线', reportBtn: '生成报告', tlT: '采集快照趋势', tlSub: '每根柱 = 一次成功采集(体积=快照落盘大小)', tlEmpty: '暂无快照——到点采集后这里会长出来', tlN: (n: number) => `${n} 份快照`, tlTotal: '累计', tlFlow: '画布卡片流(本站近 24h,替代运行史文本)',
    // 画布:全活动卡片流;文案与色调口径见 canvasCardTone/CANVAS_SUSPECT_P
    canvasT: '活动画布', canvasSub: '轨迹 / 写操作 / 定时采集聚合为卡片 · 点卡片展开步骤回放 · 拖拽平移,滚轮缩放 · canvas_read 读到的网页画布位图会以图片步骤出现在卡片里',
    canvasEmpty: '暂无活动——跑一条命令或到点采集后,这里会长出卡片',
    canvasZoomIn: '放大', canvasZoomOut: '缩小', canvasReplay: '步骤回放', canvasMore: '加载更多',
    canvasCardsN: (n: number) => `${n} 张卡`, canvasNoShot: '无截图', canvasSuspect: '低分通过',
    canvasSuspectTip: '判定分低(0.7≤P<0.8),建议复核', cvTypeSite: '写操作', cvTypeBrowser: '浏览器', cvTypeSchedule: '定时采集',
    // 证据卡:写操作证据包卡——verdict 徽标 + before/after 双图 + 免责行
    cvTypeEvidence: '证据', evdOk: '执行成功', evdFail: '执行失败', evdBlocked: '审批拒绝', evdBefore: '前', evdAfter: '后',
    healthDegraded: '已知受损', healthNotice: '注意', healthIssueT: (d: string) => `上游 issue 实测(${d});点击行展开命令,受损命令优先用 opencli_* 兜底`,
    disable: '禁用', enable: '启用', commandsN: (n: number) => `${n} 命令`,
    autoT: '定时任务', autoNew: '新建', autoSub: '持久化到 dsh.schedule,重启不丢 · 失败按策略重试并通知',
    depDaemon: 'daemon 未运行——定时任务暂停执行,恢复后自动补跑', fix: '一键修复',
    last: '上次', next: '下次', retryN: (n: number) => `重试 ×${n}`, notifyOn: '通知 开', notifyOff: '通知 关',
    runNow: '立即跑', running2: '执行中…', del: '删', create: '创建', batchSelect: '全选/取消全选', batchEnable: '启用所选', batchDisable: '停用所选', batchFilter: '来源',
    recT: '录制回放', recSub: '录制 site / opencli 步骤,一键回放', recStart: '开始录制', recStop: '停止录制',
    recName: '录制名,如:每日知识采集', recStep: '一条步骤,如:site zhihu hot', recAdd: '+ 加步骤', replay: '回放',
    traceT: '运行轨迹', traceSub: '每条 browser 命令逐步落盘(~/.dsh/opencli-traces),复盘"上次为什么失败"', traceEmpty: '暂无轨迹——跑一条 browser 命令后这里会长出来',
    // 事件历史:ingest 事件追加落盘 ~/.dsh/opencli-events.jsonl,events-get 读回;重启不丢
    evT: '事件历史', evSub: '通知事件跨会话可回看(~/.dsh/opencli-events.jsonl):watch 命中 / 漂移与兜底 / daemon 翻转 / 熔断 / 自愈,重启不丢', evEmpty: '暂无历史事件——定时任务跑起来后,命中/失败/漂移会记在这里',
    // 运行级收件箱(0.1.4 候选 5):一次执行一条,runHistory 查询时合成;展开详情即标已读,
    // 归档=无损降级(沉底仍可点开只读);无产出的 run 已自动归档不占未读
    ibT: '结果收件箱', ibSub: '定时任务一次执行一条 · 点开详情即标已读 · 归档沉底仍可看(只读);无产出的 run 已自动归档不打扰',
    ibEmpty: '暂无执行记录——定时任务跑起来后,这里会一条一条长出来',
    ibMarkAll: '全部标已读', ibArchiveRead: '归档已读', ibArchive: '归档', ibArchived: '已归档', ibAuto: '自动', ibUnread: '未读',
    ibTrace: '执行轨迹', ibNoTrace: '该日无轨迹记录', ibDigest: (d: string) => `当日早报:digest-${d}.md(~/.dsh/opencli-reports)`,
    ibStOk: '成功', ibStFail: '失败', ibStSkip: '跳过', ibStEmpty: '空产出',
    // 多账号登录态隔离:上游 OpenCLI 2.0.3 原生 --profile/contextId 路由(CLI 2.0.3 dist 读源与 doctor 探针核实)
    profPh: '👤 profile(可选)', profTitle: '浏览器 profile 别名或 contextId(opencli profile list 可查)——多账号登录态隔离:经上游 OpenCLI 原生 --profile 路由,不同 profile 即不同 Chrome 档案,cookie/存储各自独立;须先打开该 Chrome 档案并启用 OpenCLI 扩展,未连接时任务如实失败,不回落到别的账号', profTip: (p: string) => `本任务经 OPENCLI_PROFILE=${p} 路由到该浏览器 profile(上游原生隔离)`,
    advT: '高级', advTip: 'watch 关键词 / 静默窗 / profile 多账号——不常用项收在这里', profShort: '多账号登录态隔离(可用 opencli profile list 查)', nlChBad: 'channels 需要合法 JSON(数组)', rateNote: '以上为默认配置值;运行时以服务端实际为准',
    // #59 补完:装饰步(只改视觉的 scroll/hover)回放可跳过
    skipDecor: '跳过装饰步', skipDecorTip: '回放时跳过只改视觉的 scroll/hover 步骤;数据读写步骤照常执行', decoTag: '装饰',
    assetT: '资产库', assetSub: '脚本 / 配方 / 规则包', assetSearch: '搜资产(如:arxiv)', assetSearchBtn: '搜索',
    builtinT: '内置脚本', recipes: '配方', rulepacks: '规则包', browse: '浏览全部',
    v4host: 'v4 host 新增;v0.3.8 已有增删/开关/立即跑',
    diagT: '诊断', diagSub: '最近一次 shell/解析失败原文,给修复与反馈用', copyDiag: '复制诊断', viewLog: '查看日志',
    noLog: 'opencli 未暴露日志文件;以下为最近诊断快照',
    more: '更多', guide: '安装引导', guideD: '装 BrowserBridge 扩展 / 启动 daemon',
    profileT: 'profile 说明', profileD: '登录态来自你日常浏览器,与 dsh 内置浏览器无关',
    jump: '跳转 dsh 设置', jumpD: '在对话里管理插件', open: '打开',
    setupT: '未检测到 opencli —— 三步接入', loading: '检测中…',
    step1: '安装 opencli CLI', step1c: 'npm i -g @jackwener/opencli(官方一等公民路径)',
    step2: '启动 daemon,装 Chrome 扩展', step2c: 'opencli daemon restart',
    step3: '回到这里点「刷新/诊断」',
    obT: '首启向导', obSub: '四层自检:CLI → daemon → BrowserBridge → 登录态;逐层修复,全绿后本卡自动隐藏',
    obCliOk: 'opencli CLI 已就绪', obCliBad: '未检测到 opencli CLI', obCliFix: '复制安装命令',
    obBridgeHint: '从 GitHub Releases 下载 BrowserBridge 扩展,到 Chrome 扩展页开发者模式加载,再回面板重巡检',
    obRelBtn: '打开 Releases',
    // 零配置降级可用面:无扩展时的黄色状态行——向导不再只有"装扩展"一种结局
    obZeroCfgN: (n: number) => `降级可用面:${n} 个站的只读命令无扩展也能跑(匿名);opencli_*/chrome_* 暂不可用`,
    obZeroCfgNa: '降级可用面:部分只读命令无扩展也能跑(匿名);opencli_*/chrome_* 暂不可用',
    obLoginOk: '登录态正常', obLoginPart: '登录态部分失效', obLoginBad: '登录巡检全红', obLoginNa: '尚未巡检登录态',
    siteEmpty: '适配器返回空(可能未登录或无数据)。请先在真实 Chrome 登录后重试。',
    guideS1: '安装 opencli CLI:npm i -g @jackwener/opencli',
    guideS2: '启动 daemon(opencli daemon restart),Chrome 装 BrowserBridge 扩展并登录常用站',
    guideS3: '回到本面板看健康区全绿,即可在对话里用 site / opencli_* 命令',
    profileBody1: '登录态来自你日常使用的 Chrome:插件经 OpenCLI daemon + BrowserBridge 扩展驱动「你已登录」的真实浏览器,',
    profileBody2: '与 dsh 内置浏览器无关;Cookie/会话留在本机,不经过任何第三方。',
    bridgeT: '登录态桥(Browser Use)',
    bridgeSub: '把 dsh 官方 Browser Use 接到你登录态的 Chrome:探测 opencli daemon Chrome 的 CDP 端点,填入 Chrome DevTools MCP 的 endpoint(mode: attach)即可。',
    bridgeEp: 'CDP 端点',
    bridgeNone: '未探测到 CDP —— 先启动一次浏览器会话(面板「启动 daemon」后跑一条 browser 命令)',
    bridgeCopyEp: '复制端点',
    bridgeCopyCfg: '复制桥接配置',
    bridgeWarn: '⚠ 官方自动化不经过 opencli 审批门;CDP 开放 = 本机进程可控该浏览器',
    needLogin: 'daemon 未运行或浏览器桥未连接——点「启动 daemon」后重试',
    errReq: '请求失败', confirmDisable: (n: string) => `禁用 ${n}?目录将即时从 systemPrompt 收缩。`,
    enNote: '双语:i18n key 施工(zh 默认)', statesNote: '四态:检测中/正常/依赖缺失/RPC错误 —— 详见 .design/06 状态机规格',
  },
  en: {
    title: 'OpenCLI Browser Proxy',
    desc: 'Collect web data with your logged-in browser account · 171 sites / 1,225 commands (manifest-verified)',
    tabOverview: 'Overview', tabCommands: 'Commands', tabAuto: 'Automation', tabSec: 'Security', tabCanvas: 'Canvas',
    daemonRunning: 'running', daemonDown: 'not running', daemonStale: 'stale', bridgeOn: 'connected', bridgeOff: 'not connected',
    recheck: 'Re-check', checking: 'checking…', diagAll: 'All good', detail: 'detail',
    tryT: 'Try it', trySub: 'Say it in chat, or run one here · click a quick pick/command badge to fill the input',
    nlT: 'Natural-language console', nlSub: 'Describe what you want in one line, review the mapped intent, then apply (uses your current model, one call)',
    nlPh: 'e.g. archive juejin hot every day at 9am and ping me on AI news', nlGo: 'Map', nlMapping: 'Mapping…',
    nlApply: 'Apply', nlDiscard: 'Discard', nlNoExpl: '(no explanation from model)', nlErrNoLlm: 'Host provides no llm service (dsh web host required)', nlApplied: '✓ applied', nfUrlPh: 'webhook URL (dingtalk secret via &secret=…)', nfSave: 'Save', nfTest: 'Test', nfSaved: '✓ channel saved', nfTestOk: '✓ test delivered', nfTestFail: '✗ test failed',
    // Push-channel presets (0.1.4 candidate 1): Bark/ntfy/Pushover — credentials as separate
    // fields or embedded in the server URL path (split server-side); echo is masked, never full
    nfPushSel: 'push channel…', nfEcho: 'channels', nfEchoNone: 'none configured',
    nfServerPh: (t: string) => t === 'bark' ? 'Bark server, e.g. https://api.day.app (may include /<key>)' : t === 'ntfy' ? 'ntfy server, e.g. https://ntfy.sh (may include /<topic>)' : 'official endpoint fixed, leave empty',
    nfCredPh: (t: string) => t === 'bark' ? 'device_key (or in server URL path)' : t === 'ntfy' ? 'topic (or in server URL path)' : 'application token',
    nfExtraPh: (t: string) => t === 'bark' ? 'sound/group/encryption via intent file/state.json (optional)' : t === 'ntfy' ? 'access token tk_… (optional)' : 'user key',
    nfNeedCred: 'credential missing: fill the field, or embed it in the server URL path', nfPushoverNeed: 'pushover needs token and user key together',
    nfTplPh: 'JSON template (optional, {{title}}/{{body}} value-level)', nfTplTip: 'Placeholders {{title}}/{{body}}/{{at}}/{{ok}}/{{site}}/{{source}}/{{watchHits}} are injected JSON-safe; invalid rendered JSON fails honestly (no silent fallback); generic platform only',

    diffT: 'Diff', diffEmpty: 'No pairs yet — run one more collection', diffNone: 'no change',
    csvT: 'Export', csvDone: (n: number) => `✓ CSV (${n} rows) copied to clipboard`, nfQuiet: 'quiet', nfQuietTip: 'only push changes/hits/failures', nfSrcTip: (s: string) => `created by ${s}`, nfLevel: 'level', nfLevelAll: 'all', nfLevelQuiet: 'changes', nfLevelTip: 'quiet=hits/changes/failures only; all=routine too', diffWeek: 'last 7 days', diffAdded: 'added', diffGone: 'gone', diffMoved: 'moved', scTitle: 'Plugin self-check', scSub: 'Tool registration roll-call + entries online + host match — "installed but no effect" visible in 3s', scOk: 'All good', scTools: (n: number) => `${n} tools registered`, scConflict: (n: number) => `${n} name conflicts yielded`, scDaemon: 'daemon', scCtl: 'ctl inbox', scPanel: 'panel RPC', scUpdate: (v: string) => `new version v${v} available`, scUpgradeTip: 'copy upgrade command to clipboard (never auto-runs — upgrading is your explicit call)', scCurrent: (v: string) => `current v${v}`, qhLabel: 'quiet', qhOff: 'off', qhTip: 'notifications during the window are merged and sent after it ends', qhSetFail: 'quiet hours format: HH:MM-HH:MM', qhPh: '😴 quiet 23:00-07:00', qhTitle: 'overnight ok e.g. 23:00-07:00; merged after window',
    visLabel: 'vis', visDefault: 'default', visArchiveOk: 'archive on success', visNofFail: 'failures only', visQuietAct: 'quiet unless actionable', visTip: 'Visibility level: default=every run shows up in the inbox; archive on success=successful runs sink to the archive automatically (still readable), failures stay visible; failures only=push notifications on failures exclusively (hits/changes included, no pushes); quiet unless actionable=routine runs auto-archive until a failure/hit/change shows up. Archiving is lossless — the digest counts archived runs',
    coT: 'Two CLIs are fighting over one daemon', coDescF: (c: number, d: number, n: number) => `This plugin runs CLI v${c}.x but the daemon is v${d}.x — likely both OpenCLIApp's bundled CLI and the global CLI are installed, killing each other (#2761); ${n} daemon flips in the last 7 days. Keep one and the disconnects/meltdowns drop`, coDescFlipF: (n: number) => `daemon flipped ${n} times in the last 7 days (same-version restarts or a coexistence precursor — keeping one of the two daemons is steadier)`, coA1: 'Quit or upgrade OpenCLIApp (keep one of the two CLIs)', coA2: 'Or pin this plugin to the current CLI (system env var — copy only, never auto-runs):', coCopy: 'Copy pin command',

    billT: 'Efficiency ledger', billLine: (n: number, m: number, t: string) => `${n} schedules · ${m} successful collections so far · at ~3 min per manual sweep, that is roughly ${t} of your time saved (estimate)`, billFail: (n: number) => `${n} failures (see failure rows for causes)`, billStuck: (n: number) => `${n} task(s) on a losing streak (check login or pause)`,
    sweepT: 'One-tap sweep', sweepSub: 'Collect the default social surface (Bilibili/Weibo/Zhihu/XHS/V2EX/Juejin: hot lists + follow feeds, 8 read-only commands, known broken spots avoided) — same-site serial, cross-site parallel; results render in place, copy for agent-level analysis or sink into the knowledge base', sweepGo: '🔍 Sweep now', sweepRunning: 'Sweeping', sweepStop: 'Stop', sweepDone: (ok: number, n: number) => `Sweep done: ${ok}/${n} sites ok`,
    followT: 'Follow recipes', followSub: 'One click fills the create form below — change detection diffs each run: additions/removals/moves push automatically; watch keywords and visibility adjustable in the form', followBili: 'Bilibili following feed (no id needed)', followWeibo: 'Weibo following feed', followTwitter: 'Twitter device-follow stream',
    acctT: 'My account data (creator morning report)', acctSub: 'One click fills the create form — your creator dashboards get collected every morning; increments flow into the daily digest via snapshot diff', acctXhs: 'Xiaohongshu · creator overview', acctXhsSum: 'Xiaohongshu · recent notes summary', acctBili: 'Bilibili · my account', acctToutiao: 'Toutiao · backend articles',
    cronBad: 'Bad cron (5 fields: min hour dom mon dow)', cronNext: 'Next run:',
    run: 'Run', running: 'Run', copy: 'Copy', rerun: 'Re-run', copied: 'Copied',
    hintT: 'Did you mean? Click to run:',
    quickT: 'Quick picks', quickSub: 'Click → fill the input; Ctrl+Enter to run', quickMore: '↑ 6 picked from your catalog on each refresh — 170+ sites work like this',
    delConfirm: 'Sure?', runOk: 'Triggered — running in background', replayDone: (n: number) => `Replay done: ${n} steps`, replayFail: (i: number, n: number) => `Step ${i}/${n} failed — stopped`, notChecked: 'Not checked', notCheckedTip: 'Login state not checked yet — click to run', nfShow: 'Show', nfHide: 'Hide',
    disConfirm: 'Click again to disable', heroSites: 'sites', heroSiteUnit: 'adapters', heroExt: 'Chrome extension', heroAudit: 'Blocks (7d)', heroAuditUnit: '×', heroMode: 'Automation mode', recSteps: (n: number) => `${n} steps`,
    selCleared: 'Source switched — selection cleared',
    loginT: 'Login check', loginSub: 'green=logged-in yellow=timeout red=expired · status bar shows dots, actions live here',
    online: 'online', expired: 'expired', unknown: 'unknown', timeout: 'timeout', openLogin: 'Open login',
    secT: 'Security center', secSub: 'Every write goes through your approval', lastBlocked: 'Blocked (7d)',
    gateOn: 'On', gateOff: 'Off', gateLabel: 'Write approval gate', gateDesc: 'Writes (post/like/order) ask first — nothing runs until you allow; unknown-access commands are treated as writes',
    gateOnLabel: 'On', gateOffLabel: 'Off',
    modeReadOnly: 'All writes rejected, zero interruptions', modeStandard: 'Each write asks (recommended)',
    modeAuto: 'Whitelisted sites auto-run, rest ask', modeUnres: 'Allow all (not recommended)',
    auditT: 'Interception audit', auditEmpty: 'No interceptions in 7 days', auditN: (n: number) => `${n} blocked in 7 days`,
    proofT: 'Supply-chain self-attestation', proofSub: 'This plugin\u2019s security boundary, verifiable',
    proofNoTelemetry: 'no telemetry', proofNoCurl: 'no curl | sh', proofFailClosed: 'writes fail-closed',
    proofClip: 'output clipped anti-injection', proofRel: 'from GitHub Releases', verified: 'verified',
    rateT: 'Rate limit & domain fence', rateSub: 'Protects your accounts from bot controls',
    shaLine: 'sha256 (this build)', verT: 'Version & updates', verNow: 'current', channel: 'channel stable',
    checkUpd: 'Check updates', upToDate: 'up to date', updAvail: 'update available:', updMarket: 'via dsh-market Update API',
    updFallback: 'market plugin absent → check GitHub Releases', updNoMarket: 'dsh-market plugin absent — cannot check via market', updNetFail: 'network unreachable — update check failed', updating: 'checking…',
    cmdT: 'Commands', cmdSearch: 'Search sites or commands, e.g. trending / search / bilibili',
    cmdFmt: 'Click a command row → copy call format; disabling a adapter shrinks the systemPrompt catalog (confirm first)',
    knowExp: 'Export knowledge cards', knowExpDo: 'Exporting…',
    timeline: 'Timeline', reportBtn: 'Build report', tlT: 'Collection snapshot trend', tlSub: 'Each bar = one successful collection (size = snapshot file size)', tlEmpty: 'No snapshots yet — they grow after scheduled runs', tlN: (n: number) => `${n} snapshots`, tlTotal: 'total', tlFlow: 'Canvas card flow (this site, last 24h — replaces text history)',
    canvasT: 'Activity canvas', canvasSub: 'Traces, write evidence and scheduled runs as cards · click a card to replay its steps · drag to pan, wheel to zoom · canvas_read bitmaps show up as image steps',
    canvasEmpty: 'No activity yet — cards appear after your first command or scheduled run',
    canvasZoomIn: 'Zoom in', canvasZoomOut: 'Zoom out', canvasReplay: 'Step replay', canvasMore: 'Load more',
    canvasCardsN: (n: number) => `${n} cards`, canvasNoShot: 'no screenshot', canvasSuspect: 'weak pass',
    canvasSuspectTip: 'low verification score (0.7≤P<0.8), worth a review', cvTypeSite: 'write', cvTypeBrowser: 'browser', cvTypeSchedule: 'schedule',
    // Evidence cards: write-evidence pack cards — verdict badge + before/after shots + caveat row
    cvTypeEvidence: 'evidence', evdOk: 'ran ok', evdFail: 'failed', evdBlocked: 'blocked', evdBefore: 'before', evdAfter: 'after',
    healthDegraded: 'degraded', healthNotice: 'notice', healthIssueT: (d: string) => `confirmed upstream issues (${d}); expand the row, prefer opencli_* fallback for broken commands`,
    disable: 'Disable', enable: 'Enable', commandsN: (n: number) => `${n} cmds`,
    autoT: 'Schedules', autoNew: 'New', autoSub: 'Persisted to dsh.schedule, survives restart · retries then notifies on failure',
    depDaemon: 'daemon not running — schedules paused, will catch up when it returns', fix: 'Fix',
    last: 'last', next: 'next', retryN: (n: number) => `retry ×${n}`, notifyOn: 'notify on', notifyOff: 'notify off',
    runNow: 'Run now', running2: 'running…', del: 'Del', create: 'Create', batchSelect: 'Select all / none', batchEnable: 'Enable selected', batchDisable: 'Disable selected', batchFilter: 'source',
    recT: 'Record & replay', recSub: 'Record site / opencli steps, replay in one click', recStart: 'Record', recStop: 'Stop',
    recName: 'name, e.g. daily knowledge', recStep: 'one step, e.g. site zhihu hot', recAdd: '+ add step', replay: 'Replay',
    traceT: 'Run trace', traceSub: 'every browser command logged to ~/.dsh/opencli-traces — replay why the last run failed', traceEmpty: 'No traces yet — they appear after the first browser command',
    // Event history : ingest events appended to ~/.dsh/opencli-events.jsonl, read back via events-get; survives restarts
    evT: 'Event history', evSub: 'Notification events kept across sessions (~/.dsh/opencli-events.jsonl): watch hits / drift & fallback / daemon flips / circuit breaks / self-heal — survives restarts', evEmpty: 'No events yet — hits, failures and drift are logged here once schedules run',
    // Run-level inbox (0.1.4 candidate 5): one entry per scheduled run, synthesized from runHistory;
    // expanding the detail marks it read, archive = lossless demotion (sunk rows stay openable, read-only);
    // no-output runs are auto-archived and never count as unread
    ibT: 'Results inbox', ibSub: 'One entry per scheduled run · opening the detail marks it read · archived rows sink to the bottom and stay readable (read-only); no-output runs are auto-archived',
    ibEmpty: 'No runs yet — entries appear here once schedules run',
    ibMarkAll: 'Mark all read', ibArchiveRead: 'Archive read', ibArchive: 'Archive', ibArchived: 'Archived', ibAuto: 'auto', ibUnread: 'unread',
    ibTrace: 'Run trace', ibNoTrace: 'No trace recorded for that day', ibDigest: (d: string) => `Daily digest: digest-${d}.md (~/.dsh/opencli-reports)`,
    ibStOk: 'ok', ibStFail: 'fail', ibStSkip: 'skip', ibStEmpty: 'empty',
    // Multi-account login isolation: native upstream OpenCLI 2.0.3 --profile/contextId routing
    profPh: '👤 profile (optional)', profTitle: 'Browser profile alias or contextId (see opencli profile list) — multi-account login isolation via native upstream OpenCLI --profile routing: each profile is a separate Chrome profile with its own cookies/storage; open that Chrome profile with the OpenCLI extension enabled first — if it is not connected the run fails honestly instead of falling back to another account', profTip: (p: string) => `Routed to browser profile via OPENCLI_PROFILE=${p} (native upstream isolation)`,
    advT: 'Advanced', advTip: 'watch keywords / quiet window / profile isolation — less-common options live here', profShort: 'multi-account login isolation (see opencli profile list)', nlChBad: 'channels must be valid JSON (array)', rateNote: 'defaults shown; the server-side values apply at runtime',
    // #59 completion: decorative (visual-only scroll/hover) steps can be skipped on replay
    skipDecor: 'Skip decorative', skipDecorTip: 'Skip visual-only scroll/hover steps on replay; data read/write steps still run', decoTag: 'decorative',
    assetT: 'Assets', assetSub: 'scripts / recipes / rulepacks', assetSearch: 'search assets (e.g. arxiv)', assetSearchBtn: 'Search',
    builtinT: 'Builtin scripts', recipes: 'recipes', rulepacks: 'rulepacks', browse: 'Browse all',
    v4host: 'v4 host additions; add/toggle/run-now RPCs shipped in v0.3.8',
    diagT: 'Diagnostics', diagSub: 'raw last shell/parse failure, for fixes and bug reports', copyDiag: 'Copy diagnostics', viewLog: 'View log',
    noLog: 'opencli exposes no log file; latest diagnostic snapshot below',
    more: 'More', guide: 'Setup guide', guideD: 'Install BrowserBridge extension / start daemon',
    profileT: 'profile note', profileD: 'Logins come from your everyday browser, unrelated to the built-in dsh browser',
    jump: 'Open dsh settings', jumpD: 'Manage plugins from chat', open: 'Open',
    setupT: 'opencli not detected — 3 steps to connect', loading: 'detecting…',
    step1: 'Install opencli CLI', step1c: 'npm i -g @jackwener/opencli',
    step2: 'Start daemon, install Chrome extension', step2c: 'opencli daemon restart',
    step3: 'Come back and hit Refresh',
    obT: 'Onboarding wizard', obSub: 'Four-layer self-check: CLI → daemon → BrowserBridge → logins; fix layer by layer, this card hides itself once all green',
    obCliOk: 'opencli CLI ready', obCliBad: 'opencli CLI not detected', obCliFix: 'Copy install command',
    obBridgeHint: 'Download the BrowserBridge extension from GitHub Releases, load it on the Chrome extensions page in developer mode, then re-check here',
    obRelBtn: 'Open Releases',
    obZeroCfgN: (n: number) => `Degraded mode: read-only commands on ${n} sites still run without the extension (anonymous); opencli_*/chrome_* unavailable`,
    obZeroCfgNa: 'Degraded mode: some read-only commands still run without the extension (anonymous); opencli_*/chrome_* unavailable',
    obLoginOk: 'Logins healthy', obLoginPart: 'Some logins failed', obLoginBad: 'All login checks failed', obLoginNa: 'Login check not run yet',
    siteEmpty: 'Adapter returned empty (not logged in?). Log in on real Chrome first.',
    guideS1: 'Install opencli CLI: npm i -g @jackwener/opencli',
    guideS2: 'Start the daemon (opencli daemon restart), install the BrowserBridge Chrome extension and log in to your sites',
    guideS3: 'Back here — when the health card is all green, use site / opencli_* commands in chat',
    profileBody1: 'Logins come from your everyday Chrome: the plugin drives your already-logged-in browser via the OpenCLI daemon + BrowserBridge extension,',
    profileBody2: 'unrelated to the built-in dsh browser; cookies stay on this machine and never touch third parties.',
    bridgeT: 'Login-state bridge (Browser Use)',
    bridgeSub: 'Attach official Browser Use to your logged-in Chrome: probe the daemon Chrome CDP endpoint and fill it into the Chrome DevTools MCP endpoint (mode: attach).',
    bridgeEp: 'CDP endpoint',
    bridgeNone: 'No CDP found — start a browser session first (run Start daemon, then a browser command)',
    bridgeCopyEp: 'Copy endpoint',
    bridgeCopyCfg: 'Copy bridge config',
    bridgeWarn: '⚠ Official automation bypasses the opencli approval gate; an open CDP lets local processes control this browser',
    needLogin: 'daemon down or browser bridge not connected — click Start daemon and retry',
    errReq: 'request failed', confirmDisable: (n: string) => `Disable ${n}? The catalog shrinks from systemPrompt immediately.`,
    enNote: 'i18n keys throughout (zh default)', statesNote: 'four states: loading/ok/dependency/error — see .design/06',
  },
} as const

type StrKey = keyof typeof STR.zh

interface SchedItem { id: string; site: string; cron: string; createdAt: string; enabled: boolean; retry?: number; notify?: boolean; watch?: string; source?: string; notifyLevel?: string; quietHours?: string; profile?: string; keep?: number; backoffMs?: number; visibility?: string; history?: Array<{ at: string; ok: boolean; summary: string; skip?: boolean }>; stats?: { ok: number; fail: number; since: string }; failRunStreak?: number; healthNote?: string }
interface AssetHit { id: string; name: string }
interface BuiltinScript { name: string; sha256: string; description: string }
interface ToastMsg { msg: string; ok: boolean }
interface Recording { id: string; name: string; steps: string[]; createdAt: string }

async function rpc<T>(method: string, args: Record<string, unknown> = {}): Promise<{ ok: boolean; value?: T; error?: { message: string } }> {
  try {
    const res = await fetch(`/api/opencli/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'client-request',
        rpcId: (globalThis.crypto?.randomUUID?.() ?? String(Date.now() + Math.random())),
        method: `opencli/${method}`,
        payload: { args },
      }),
    })
    const msg = await res.json() as { result?: { ok: boolean; value?: T; error?: { message?: string } } }
    if (msg.result !== undefined && msg.result.ok) return { ok: true, value: msg.result.value }
    return { ok: false, error: { message: msg.result?.error?.message ?? `HTTP ${res.status}` } }
  } catch (e) {
    return { ok: false, error: { message: e instanceof Error ? e.message : String(e) } }
  }
}

// 0.2.0 D-H8:div 交互行的键盘可达——onClick div 处补 role='button'/tabIndex=0/onKeyDown=keyActivate
function keyActivate(e: { key: string; preventDefault: () => void; currentTarget: EventTarget & Element }): void {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (e.currentTarget as HTMLElement).click() }
}

// 0.2.0 C-H7: cron 校验/预览抽至 ./cron-utils.ts (纯模块可测; * 通配符误判修在彼处)
import { cronValid, nextCronFire } from './cron-utils.ts'
// 0.2.0 D-M9: 自动化模式档位本地化键名映射 (hero 卡此前显示英文原枚举)
const MODE_LABEL_KEYS = { 'read-only': 'modeReadOnly', standard: 'modeStandard', autonomous: 'modeAuto', unrestricted: 'modeUnres' }

// 0.2.0 A-M18:从站点目录随机抽 6 条命令(禁用适配器跳过;Fisher-Yates 后取头)——快捷区
// 「每次刷新抽 6 个」文案的实现;常驻 4 条精选保留其上,抽选行紧随其后
function sampleQuick(ads: AdapterInfo[]): Array<{ label: string; cmd: string }> {
  const pool: Array<{ label: string; cmd: string }> = []
  for (const a of ads) {
    if (a.disabled === true) continue
    for (const c of a.commands ?? []) pool.push({ label: a.name, cmd: `site ${a.name} ${c}` })
  }
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = pool[i]!; pool[i] = pool[j]!; pool[j] = tmp }
  return pool.slice(0, 6)
}

async function copyText(text: string): Promise<boolean> {
  try {
    const clip = (globalThis as { navigator?: { clipboard?: { writeText?: (t: string) => Promise<void> } } }).navigator?.clipboard
    if (clip?.writeText !== undefined) { await clip.writeText(text); return true }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch { return false }
}

/* ── 统一线性图标 sprite(1.8 描边圆角)+ 品牌鲸标 ── */
const SPRITE = `<svg width="0" height="0" style="position:absolute">
<symbol id="i4-play" viewBox="0 0 24 24"><polygon points="6 3 20 12 6 21 6 3" /></symbol>
<symbol id="i4-sparkles" viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/></symbol>
<symbol id="i4-zap" viewBox="0 0 24 24"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" /></symbol>
<symbol id="i4-activity" viewBox="0 0 24 24"><path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" /></symbol>
<symbol id="i4-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" />
  <polyline points="12 6 12 12 16 14" /></symbol>
<symbol id="i4-rec" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" />
  <circle cx="12" cy="12" r="1" /></symbol>
<symbol id="i4-layers" viewBox="0 0 24 24"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z" />
  <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
  <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" /></symbol>
<symbol id="i4-shield" viewBox="0 0 24 24"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
  <path d="m9 12 2 2 4-4" /></symbol>
<symbol id="i4-sliders" viewBox="0 0 24 24"><line x1="21" x2="14" y1="4" y2="4" />
  <line x1="10" x2="3" y1="4" y2="4" />
  <line x1="21" x2="12" y1="12" y2="12" />
  <line x1="8" x2="3" y1="12" y2="12" />
  <line x1="21" x2="16" y1="20" y2="20" />
  <line x1="12" x2="3" y1="20" y2="20" />
  <line x1="14" x2="14" y1="2" y2="6" />
  <line x1="8" x2="8" y1="10" y2="14" />
  <line x1="16" x2="16" y1="18" y2="22" /></symbol>
<symbol id="i4-plus" viewBox="0 0 24 24"><path d="M5 12h14" />
  <path d="M12 5v14" /></symbol>
<symbol id="i4-refresh" viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
  <path d="M21 3v5h-5" />
  <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
  <path d="M8 16H3v5" /></symbol>
<symbol id="i4-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" />
  <path d="m21 21-4.3-4.3" /></symbol>
<symbol id="i4-chev-r" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6" /></symbol>
<symbol id="i4-chev-d" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></symbol>
<symbol id="i4-alert" viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
  <path d="M12 9v4" />
  <path d="M12 17h.01" /></symbol>
<symbol id="i4-check-c" viewBox="0 0 24 24"><path d="M21.801 10A10 10 0 1 1 17 3.335" />
  <path d="m9 11 3 3L22 4" /></symbol>
<symbol id="i4-ext" viewBox="0 0 24 24"><path d="M15 3h6v6" />
  <path d="M10 14 21 3" />
  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /></symbol>
<symbol id="i4-info" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" />
  <path d="M12 16v-4" />
  <path d="M12 8h.01" /></symbol>
<symbol id="i4-monitor" viewBox="0 0 24 24"><rect x="2" y="3" rx="2" />
  <line x1="8" x2="16" y1="21" y2="21" />
  <line x1="12" x2="12" y1="17" y2="21" /></symbol>
<symbol id="i4-copy" viewBox="0 0 24 24"><rect x="8" y="8" rx="2" ry="2" />
  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" /></symbol>
<symbol id="i4-book" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" /></symbol>
</svg>`

type IconName = 'play' | 'zap' | 'activity' | 'clock' | 'rec' | 'layers' | 'shield' | 'sliders' | 'plus' | 'refresh' | 'search' | 'chev-r' | 'chev-d' | 'alert' | 'check-c' | 'ext' | 'info' | 'monitor' | 'copy' | 'brand' | 'book' | 'sparkles'


const ava = (site: string, px = 26): ReturnType<typeof createElement> => {
  const b = siteIconOf(site)
  const inner = b !== null
    ? createElement('svg', { viewBox: '0 0 24 24', width: px - 12, height: px - 12, dangerouslySetInnerHTML: { __html: `<path fill="#fff" d="${b.p}"/>` } })
    : createElement('span', { style: { fontSize: String(px * 0.4) + 'px' } }, site.replace('site ', '').slice(0, 2))
  const style = b !== null ? { background: b.c } : { background: '#313845' }
  return createElement('span', { className: 'o4-ava', style }, inner)
}

const ic = (name: IconName, sm = false): ReturnType<typeof createElement> =>
  createElement('svg', { className: sm ? 'o4ic o4ic-s' : 'o4ic', dangerouslySetInnerHTML: { __html: `<use href="#i4-${name}"/>` } })

/* ── v0.4 样式:基宽 800 自适应;冷灰深色 + #4A9EFF ── */
const CSS = `
/* ── 设计 token 层(0.4.6 B3):色板/字阶/间距/圆角/阴影/动效时长,全面板唯一出处 ── */
.o4 {
  --c-bg: rgba(255,255,255,.03);
  --c-bg-2: rgba(255,255,255,.055);
  --c-line: rgba(255,255,255,.07);
  --c-line-2: rgba(255,255,255,.13);
  --c-fg: #F9FAFB;
  --c-fg-dim: rgba(249,250,251,.62);
  --c-fg-faint: rgba(249,250,251,.38);
  --c-accent: #5B8DEF;
  --c-accent-soft: rgba(91,141,239,.14);
  --c-ok: #34C77B;
  --c-ok-soft: rgba(52,199,123,.13);
  --c-warn: #E8A13C;
  --c-warn-soft: rgba(232,161,60,.14);
  --c-err: #E5534B;
  --c-err-soft: rgba(229,83,75,.14);
  --r-sm: 8px; --r-md: 12px; --r-lg: 16px;
  --sh-1: 0 1px 2px rgba(0,0,0,.4);
  --sh-2: 0 4px 16px rgba(0,0,0,.35);
  --sh-pop: 0 12px 40px rgba(0,0,0,.5);
  --t-fast: 120ms; --t-med: 220ms; --t-slow: 420ms;
  --ease: cubic-bezier(.32,.72,.28,1);
  --ease-spring: cubic-bezier(.34,1.4,.5,1);
}
/* 动效基建:入场 stagger(卡片依次浮起)/浮起反馈/骨架屏呼吸;reduced-motion 全关 */
@keyframes o4-rise { from { opacity:0; transform:translateY(10px) scale(.985) } to { opacity:1; transform:none } }
@keyframes o4-skeleton { 0%,100% { opacity:.35 } 50% { opacity:.75 } }
@keyframes o4-breath { 0%,100% { box-shadow:0 0 0 0 var(--c-accent-soft) } 50% { box-shadow:0 0 0 6px transparent } }
.o4 [data-anim] { animation:o4-rise var(--t-slow) var(--ease) both; }
.o4 [data-anim] > * { animation:inherit; }
.o4 .o4-skel { background:var(--c-bg-2); border-radius:var(--r-sm); animation:o4-skeleton 1.4s ease-in-out infinite; }
.o4 .o4-running { animation:o4-breath 2s var(--ease) infinite; }
@media (prefers-reduced-motion: reduce) {
  .o4 [data-anim], .o4 [data-anim] > *, .o4 .o4-skel, .o4 .o4-running { animation:none !important; }
  .o4 * { transition-duration:0ms !important; }
}
.o4-nlprev { margin-top:9px; background:var(--c-accent-soft); border:1px solid var(--c-accent); border-radius:var(--r-md); padding:12px 14px; display:flex; flex-direction:column; gap:8px; box-shadow:var(--sh-2); }
.o4-card { transition:transform var(--t-fast) var(--ease), box-shadow var(--t-med) var(--ease), border-color var(--t-med) var(--ease); }
.o4-card:hover { transform:translateY(-1px); box-shadow:var(--sh-2); border-color:var(--c-line-2); }
.o4 { width:100%; max-width:640px; margin:0 auto; display:flex; flex-direction:column; gap:11px; font-family:-apple-system,'Segoe UI','Microsoft YaHei',system-ui,sans-serif; color:var(--c-fg); position:relative; }
.o4 ::-webkit-scrollbar { width:7px; height:7px; }
.o4 ::-webkit-scrollbar-thumb { background:rgba(255,255,255,.12); border-radius:4px; }
.o4 ::-webkit-scrollbar-thumb:hover { background:rgba(255,255,255,.2); }
.o4 ::-webkit-scrollbar-track { background:transparent; }

.o4ic { width:15px; height:15px; stroke:currentColor; fill:none; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; flex:none; }
.o4ic-s { width:13px; height:13px; }
.o4-head { display:flex; align-items:center; gap:12px; padding:15px 17px; background:rgba(255,255,255,.03); border:1px solid rgba(255,255,255,.07); border-radius:14px; flex-wrap:wrap; box-shadow:0 1px 2px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.04); backdrop-filter:blur(10px); }
.o4-logo { width:44px; height:44px; border-radius:13px; display:flex; align-items:center; justify-content:center; flex:none; box-shadow:0 0 0 1px rgba(255,255,255,.08), 0 6px 20px -6px rgba(0,149,255,.35); }
.o4-h1 { font-size:17px; font-weight:700; white-space:nowrap; letter-spacing:.2px; background:#F9FAFB; -webkit-background-clip:text; background-clip:text; -webkit-text-fill-color:transparent; }
.o4-desc { font-size:11px; color:rgba(249,250,251,.55); margin-top:3px; line-height:1.55; }
.o4-hr { margin-left:auto; display:flex; align-items:center; gap:7px; flex:none; }
.o4-vchip { font-size:11px; color:rgba(249,250,251,.38); border:1px solid rgba(255,255,255,.07); border-radius:999px; padding:3px 9px; }
.o4-seg { display:flex; background:rgba(15,17,21,.7); border:1px solid rgba(255,255,255,.08); border-radius:9px; padding:2px; }
.o4-seg button { border:0; background:transparent; color:rgba(249,250,251,.55); font-size:11.5px; padding:4px 11px; border-radius:7px; cursor:pointer; white-space:nowrap; transition:all .18s ease; }
.o4-seg button.on { background:linear-gradient(135deg,#4D6BFE,#4D6BFE); color:#fff; box-shadow:0 2px 8px -2px rgba(77,107,254,.5); }
.o4-seg button:not(.on):hover { color:#F9FAFB; }
.o4-tabs { display:flex; gap:3px; background:rgba(0,0,0,.18); border:1px solid rgba(255,255,255,.06); border-radius:11px; padding:3px; backdrop-filter:blur(10px); box-shadow:inset 0 1px 3px rgba(0,0,0,.28); }
.o4-tabs button { flex:1; border:0; background:transparent; color:rgba(249,250,251,.5); font-size:12.5px; padding:7.5px 0; border-radius:8px; cursor:pointer; transition:color .15s ease, background-color .15s ease, box-shadow .15s ease; }
.o4-tabs button:hover { color:#F9FAFB; background:rgba(255,255,255,.045); }
.o4-tabs button.on { background:linear-gradient(180deg,rgba(77,107,254,.22),rgba(77,107,254,.13)); color:#fff; font-weight:600; box-shadow:inset 0 0 0 1px rgba(77,107,254,.4), inset 0 1px 0 rgba(255,255,255,.07), 0 2px 8px -3px rgba(0,0,0,.5); }
.o4-status { display:flex; align-items:center; gap:6px; flex-wrap:wrap; padding:8px 12px; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.06); border-radius:12px; backdrop-filter:blur(10px); }
.o4-chip { display:inline-flex; align-items:center; gap:5px; font-size:11px; color:rgba(249,250,251,.55); background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.05); border-radius:999px; padding:3px 9px; transition:border-color .18s ease; }
.o4-chip:hover { border-color:rgba(255,255,255,.14); }
.o4-chip img { width:12px; height:12px; border-radius:3px; }
.o4-chip .o4ic { width:12px; height:12px; }
.o4-dot { width:7px; height:7px; border-radius:50%; flex:none; }
.o4-dot.g { background:#34C759; box-shadow:0 0 6px rgba(52,199,89,.8); }
.o4-dot.r { background:#FF453A; box-shadow:0 0 6px rgba(255,69,58,.6); }
.o4-dot.y { background:#FF9F0A; } .o4-dot.n { background:rgba(255,255,255,.14); }
.o4-sep { width:1px; height:14px; background:rgba(255,255,255,.08); }
.o4-diag { display:flex; align-items:center; gap:9px; padding:9px 13px; border-radius:12px; font-size:12px; cursor:pointer; transition:filter .18s ease; }
.o4-diag:hover { filter:brightness(1.12); }
.o4-diag.ok { background:rgba(52,199,89,.07); border:1px solid rgba(52,199,89,.25); color:#7FD89A; }
.o4-diag.bad { background:rgba(255,69,58,.07); border:1px solid rgba(255,69,58,.3); color:#FF8D85; }
.o4-diag .o4arr { margin-left:auto; color:rgba(249,250,251,.38); display:flex; align-items:center; gap:4px; }
.o4-card { position:relative; background:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.035)); border:1px solid rgba(255,255,255,.07); border-radius:13px; padding:13px 15px; box-shadow:0 1px 2px rgba(0,0,0,.25), inset 0 1px 0 rgba(255,255,255,.045); transition:border-color .16s ease, box-shadow .16s ease; }
.o4-card:hover { border-color:rgba(255,255,255,.13); box-shadow:0 3px 12px -2px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.06); }
.o4-card + .o4-card { margin-top:11px; }
.o4-h3 { font-size:13.5px; font-weight:600; display:flex; align-items:center; gap:8px; letter-spacing:.2px; }
.o4-h3 .rt { margin-left:auto; display:flex; align-items:center; gap:8px; }
.o4-sub { font-size:11.5px; color:rgba(249,250,251,.58); margin:4px 0 10px; line-height:1.55; }
.o4-miniico { width:24px; height:24px; border-radius:8px; background:rgba(77,107,254,.14); border:1px solid rgba(77,107,254,.35); color:#8B9AFF; display:inline-flex; align-items:center; justify-content:center; flex:none; }
.o4-btn { border:0; border-radius:9px; background:linear-gradient(135deg,#4D6BFE,#4263D9); color:#fff; font-size:12px; padding:6px 14px; cursor:pointer; font-weight:600; display:inline-flex; align-items:center; gap:6px; transition:background-color .15s ease, box-shadow .15s ease, transform .15s ease; box-shadow:0 2px 10px -3px rgba(77,107,254,.45), inset 0 1px 0 rgba(255,255,255,.18); }
.o4-btn:hover { background:linear-gradient(135deg,#5E7BF0,#4D6BFE); transform:translateY(-1px); box-shadow:0 4px 14px -3px rgba(77,107,254,.5); }
.o4-btn:active { transform:translateY(0); }
.o4-btn.ghost { background:rgba(255,255,255,.045); border:1px solid rgba(255,255,255,.09); color:rgba(249,250,251,.75); font-weight:500; box-shadow:none; }
.o4-btn.ghost:hover { background:rgba(255,255,255,.08); border-color:rgba(255,255,255,.16); color:#F9FAFB; transform:translateY(-1px); }
.o4-btn.sm { padding:4px 10px; font-size:11.5px; }
.o4-btn:disabled { opacity:.5; cursor:default; transform:none; }
.o4-in { flex:1; min-width:0; background:rgba(0,0,0,.24); border:1px solid rgba(255,255,255,.1); color:#F9FAFB; border-radius:9px; padding:7px 11px; font-size:12.5px; transition:border-color .15s ease, box-shadow .15s ease; }
.o4-in:focus { outline:none; border-color:rgba(77,107,254,.6); box-shadow:0 0 0 3px rgba(77,107,254,.16); }
.o4-in.mono { font-family:ui-monospace,Consolas,monospace; }
.o4-in::placeholder { color:rgba(249,250,251,.3); }
.o4-tryout { margin-top:9px; background:rgba(0,0,0,.24); border:1px solid rgba(255,255,255,.06); border-radius:10px; padding:10px 12px; font:11.5px/1.7 ui-monospace,Consolas,monospace; color:rgba(249,250,251,.72); white-space:pre-wrap; word-break:break-word; max-height:200px; overflow:auto; box-shadow:inset 0 2px 8px rgba(0,0,0,.4); }
.o4-tryout::-webkit-scrollbar { width:6px; }
.o4-tryout::-webkit-scrollbar-thumb { background:rgba(255,255,255,.1); border-radius:3px; }
.o4-tryout .k { color:rgba(249,250,251,.38); }
.o4-tryout .lnk { color:#4D6BFE; cursor:pointer; }
.o4-tryout .lnk:hover { text-decoration:underline; }
.o4-qrow { display:flex; align-items:center; gap:8px; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.05); border-radius:9px; padding:8px 11px; font-size:12px; cursor:pointer; transition:all .16s ease; }
.o4-qrow:hover { border-color:rgba(77,107,254,.4); background:rgba(77,107,254,.07); transform:translateX(2px); }
.o4-qrow .mono { font-family:ui-monospace,Consolas,monospace; color:rgba(249,250,251,.6); font-size:10.5px; margin-left:auto; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:55%; }
.o4-sites { display:flex; flex-wrap:wrap; gap:7px; }
.o4-site { display:flex; align-items:center; gap:7px; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.05); border-radius:10px; padding:5px 10px 5px 5px; font-size:12px; transition:border-color .16s ease; }
.o4-site:hover { border-color:rgba(255,255,255,.14); }
.o4-ava { width:26px; height:26px; border-radius:8px; display:flex; align-items:center; justify-content:center; flex:none; box-shadow:inset 0 0 0 1px rgba(255,255,255,.12); }
.o4-ava img { width:15px; height:15px; }
.o4-st { font-size:10.5px; }
.o4-off { opacity:.55; }
.o4-sec { border:1px solid rgba(74,158,255,.3); background:linear-gradient(160deg,rgba(77,107,254,.1),rgba(74,158,255,.02) 55%); border-radius:14px; padding:14px 15px; box-shadow:0 8px 30px -14px rgba(77,107,254,.22); }
.o4-shield { width:44px; height:44px; border-radius:13px; background:rgba(52,199,89,.1); border:1px solid rgba(52,199,89,.35); color:#4DDB7A; display:flex; align-items:center; justify-content:center; flex:none;  }
.o4-shield .o4ic { width:21px; height:21px; }
.o4-cells { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:9px; }
.o4-cell { background:rgba(0,0,0,.18); border:1px solid rgba(255,255,255,.05); border-radius:10px; padding:8px 11px; transition:border-color .16s ease; }
.o4-cell:hover { border-color:rgba(255,255,255,.12); }
.o4-cell .l { font-size:10.5px; color:rgba(249,250,251,.38); margin-bottom:2px; }
.o4-cell .v { font-size:12.5px; font-weight:600; }
.o4-cell .v.on { color:#4DDB7A; }
.o4-cell .v.mut { color:rgba(249,250,251,.55); font-weight:400; font-size:11px; }
.o4-proof { display:flex; gap:6px; margin-top:10px; flex-wrap:wrap; }
.o4-proof span { display:inline-flex; align-items:center; gap:4px; font-size:10.5px; color:#7FD89A; background:rgba(52,199,89,.08); border:1px solid rgba(52,199,89,.2); border-radius:999px; padding:2.5px 9px; transition:all .16s ease; }
.o4-proof span:hover { background:rgba(52,199,89,.14); }
.o4-proof .o4ic { width:10px; height:10px; stroke-width:2.5; }
.o4-modes { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:8px; }
.o4-mode { position:relative; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.06); border-radius:10px; padding:9px 11px; cursor:pointer; transition:all .18s ease; }
.o4-mode:hover { border-color:rgba(255,255,255,.16); }
.o4-mode.on { border-color:rgba(77,107,254,.45); background:linear-gradient(160deg,rgba(77,107,254,.14),rgba(77,107,254,.05));  }
.o4-mode .mi { display:flex; align-items:center; gap:6px; margin-bottom:2px; color:rgba(249,250,251,.55); }
.o4-mode.on .mi { color:#8B9AFF; }
.o4-mode b { font-size:12px; }
.o4-mode span { font-size:10px; color:rgba(249,250,251,.52); line-height:1.45; display:block; margin-top:2px; }
.o4-mode .o4-mchk { position:absolute; top:7px; right:7px; width:15px; height:15px; border-radius:50%; background:linear-gradient(135deg,#4D6BFE,#4263D9); color:#fff; display:none; align-items:center; justify-content:center; box-shadow:0 2px 6px -1px rgba(77,107,254,.5); font-size:0; line-height:0; margin-top:0; }
.o4-mode.on .o4-mchk { display:flex; }
.o4-sw { width:36px; height:20px; border-radius:999px; background:rgba(255,255,255,.14); position:relative; flex:none; cursor:pointer; border:0; padding:0; transition:background .2s ease; }
.o4-sw::after { content:""; position:absolute; width:16px; height:16px; border-radius:50%; background:#fff; top:2px; left:2px; transition:left .2s cubic-bezier(.4,0,.2,1); box-shadow:0 1px 3px rgba(0,0,0,.4); }
.o4-sw.on { background:#34C759; }
.o4-sw.on::after { left:18px; }
.o4-row { display:flex; align-items:center; gap:8px; flex-wrap:wrap; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.05); border-radius:11px; padding:8px 11px; transition:all .16s ease; }
.o4-row:hover { border-color:rgba(255,255,255,.13); background:rgba(255,255,255,.05); }
.o4-row .grow { flex:1; min-width:0; }
.o4-tt { font-size:12.5px; font-weight:600; display:flex; align-items:center; gap:5px; flex-wrap:wrap; }
.o4-dd { font-size:11px; color:rgba(249,250,251,.38); margin-top:1px; }
.o4-hpts { display:flex; gap:3px; align-items:center; }
.o4-hp { width:7px; height:7px; border-radius:50%; background:#34C759; }
.o4-hp.f { background:#FF453A; }
.o4-hp.w { background:#FFB340; }
.o4-hp.n { background:rgba(255,255,255,.1); }
.o4-bdg { display:inline-flex; align-items:center; gap:4px; font-size:10px; border-radius:6px; padding:2px 7px; border:1px solid rgba(255,255,255,.08); color:rgba(249,250,251,.55); background:rgba(31,36,45,.8); }
.o4-bdg.w { color:#FFB340; border-color:rgba(255,179,64,.3); background:rgba(255,179,64,.07); }
.o4-bdg.r { color:#FF8D85; border-color:rgba(255,69,58,.3); background:rgba(255,69,58,.07); }
.o4-bdg.b { color:#8B9AFF; border-color:rgba(77,107,254,.35); background:rgba(77,107,254,.12); }
.o4-bdg.b:hover { background:rgba(77,107,254,.2); }
.o4-bdg .hn2 { font-style:normal; font-size:8.5px; color:#C58AF9; margin-left:4px; font-family:ui-monospace,monospace; }
.o4-cron { font:10.5px ui-monospace,Consolas,monospace; color:rgba(249,250,251,.55); background:rgba(0,0,0,.22); border:1px solid rgba(255,255,255,.07); border-radius:6px; padding:2px 7px; }
.o4-stat { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:7.5px 0; border-bottom:1px solid rgba(255,255,255,.05); font-size:12px; }
.o4-stat:last-child { border-bottom:0; padding-bottom:2px; }
.o4-stat span { color:rgba(249,250,251,.55); }
.o4-stat b { font:500 11.5px ui-monospace,Consolas,monospace; color:rgba(249,250,251,.85); }
.o4-vrow { display:flex; align-items:center; gap:8px; padding:6px 0; border-bottom:1px solid rgba(255,255,255,.05); font-size:12px; }
.o4-vrow:last-child { border-bottom:0; padding-bottom:2px; }
.o4-vrow .o4ic { color:#4DDB7A; width:12px; height:12px; }
.o4-vrow em { margin-left:auto; font-style:normal; font-size:9.5px; color:#4DDB7A; border:1px solid rgba(52,199,89,.28); border-radius:999px; padding:1px 7px; flex:none; }
.o4-hash { display:inline-block; font:10.5px ui-monospace,Consolas,monospace; color:rgba(249,250,251,.38); background:rgba(0,0,0,.2); border:1px solid rgba(255,255,255,.06); border-radius:7px; padding:3px 9px; margin-top:8px; }
.o4-audit { display:flex; align-items:center; gap:8px; margin-top:11px; background:rgba(0,0,0,.18); border:1px solid rgba(255,255,255,.06); border-radius:10px; padding:8px 12px; font-size:11.5px; color:rgba(249,250,251,.55); flex-wrap:wrap; }
.o4-audit .lnk { margin-left:auto; color:#8B9AFF; display:flex; align-items:center; gap:4px; cursor:pointer; font-size:11.5px; }
.o4-acc { display:flex; align-items:center; gap:9px; padding:10px 13px; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.05); border-radius:11px; margin-bottom:8px; font-size:12.5px; color:rgba(249,250,251,.55); cursor:pointer; transition:all .16s ease; }
.o4-acc:hover { border-color:rgba(255,255,255,.13); color:#F9FAFB; }
.o4-acc b { color:#F9FAFB; font-weight:600; }
.o4-acc .o4arr { margin-left:auto; color:rgba(249,250,251,.38); display:flex; align-items:center; gap:5px; font-size:11.5px; }
.o4-diagopen { background:rgba(255,255,255,.045); border:1px solid rgba(255,69,58,.35); border-radius:13px; overflow:hidden;  }
.o4-diagopen .bar { display:flex; align-items:center; gap:8px; padding:10px 13px; background:rgba(255,69,58,.08); font-size:12px; color:#FF8D85; }
.o4-diagopen .bar .o4arr { margin-left:auto; color:rgba(249,250,251,.38); display:flex; align-items:center; gap:4px; }
.o4-diagopen .body { padding:11px 13px; font-size:11.5px; color:rgba(249,250,251,.55); }
.o4-kv { display:grid; grid-template-columns:105px 1fr; gap:3px 11px; font:11px/1.7 ui-monospace,Consolas,monospace; }
.o4-kv .k { color:rgba(249,250,251,.38); }
.o4-kv .v { color:rgba(249,250,251,.85); word-break:break-all; }
.o4-fixrow { display:flex; gap:8px; margin-top:9px; }
.o4-load { color:rgba(249,250,251,.58); font-size:12px; padding:10px 0; }
.o4-skel { height:11px; border-radius:5px; background:linear-gradient(90deg,#1F242D,#262C37,#1F242D); background-size:200% 100%; animation:o4shimmer 1.4s linear infinite; margin:7px 0; }
@keyframes o4shimmer { from { background-position:200% 0; } to { background-position:-200% 0; } }
.o4-note { font-size:10.5px; color:rgba(249,250,251,.38); margin-top:8px; line-height:1.6; }
/* premium 3:审美精修 */
.o4 button:focus-visible, .o4 [role='button']:focus-visible { outline:2px solid rgba(77,107,254,.55); outline-offset:2px; border-radius:8px; }
.o4-h3::after { content:""; flex:1; height:1px; margin-left:10px; background:linear-gradient(90deg,rgba(255,255,255,.09),transparent); }
.o4-h3 .rt::after { content:""; flex:none; }
.o4-cell { border-left:2px solid transparent; transition:border-left-color .18s ease, background .18s ease; }
.o4-cell:hover { border-left-color:#4D6BFE; background:rgba(255,255,255,.03); }
.o4-sub { letter-spacing:.1px; }
.o4-note::before { content:"※ "; }

/* premium 2:入场动画(阶梯式) */
.o4 > * { animation: o4in .5s cubic-bezier(.22,1,.36,1) backwards; }
.o4 > *:nth-child(1) { animation-delay: .03s; }
.o4 > *:nth-child(2) { animation-delay: .09s; }
.o4 > *:nth-child(3) { animation-delay: .15s; }
.o4 > *:nth-child(4) { animation-delay: .21s; }
.o4 > *:nth-child(5) { animation-delay: .27s; }
.o4 > *:nth-child(n+6) { animation-delay: .33s; }
@keyframes o4in { from { opacity: 0; transform: translateY(12px) scale(.995); } }
/* 卡片顶部高光(光落在上边缘) */
.o4-card, .o4-sec { position: relative; overflow: hidden; }
.o4-card::before, .o4-sec::before { content:""; position:absolute; top:0; left:12%; right:12%; height:1px;
  background:linear-gradient(90deg, transparent, rgba(255,255,255,.16), transparent); pointer-events:none; }
/* hero 健康卡:渐变网格底 + 大状态 */
.o4-hero { background:
  radial-gradient(ellipse at 85% -20%, rgba(77,107,254,.2), transparent 55%),
  radial-gradient(ellipse at 0% 120%, rgba(52,199,89,.10), transparent 50%),
  linear-gradient(180deg,#1D222B,#181C23);
  border:1px solid rgba(74,158,255,.28); border-radius:14px; padding:16px 17px;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.05); }
.o4-hero .o4-big { font-size:26px; font-weight:700; letter-spacing:.3px; display:flex; align-items:center; gap:10px; line-height:1.1; }
.o4-hero .o4-big .o4-vchip { font-size:11px; }
.o4-pulse { width:12px; height:12px; border-radius:50%; background:#34C759; position:relative; flex:none; box-shadow:0 0 8px rgba(52,199,89,.55); }
.o4-pulse::after { content:""; position:absolute; inset:-5px; border-radius:50%; border:2px solid rgba(52,199,89,.45); animation:o4ping 1.8s ease-out infinite; }
@keyframes o4ping { from { transform:scale(.55); opacity:1; } to { transform:scale(1.7); opacity:0; } }
.o4-hero .o4-cell .v.big { font-size:21px; font-weight:700; display:flex; align-items:baseline; gap:5px; }
.o4-hero .o4-cell .v.big small { font-size:11px; font-weight:500; color:rgba(249,250,251,.38); }
.o4-cell .v.dim { color:rgba(249,250,251,.38); font-weight:500; }

/* 画布(任务 H+I+J):viewport 滚动平移(不走 transform——逐帧重排所有卡片,性能差)+ zoom state 控卡宽 */
.o4-cvwrap { position:relative; overflow:auto; border:1px solid rgba(255,255,255,.06); border-radius:11px; background:rgba(0,0,0,.22); cursor:grab; box-shadow:inset 0 2px 8px rgba(0,0,0,.35); }
.o4-cvwrap.drag { cursor:grabbing; }
.o4-cvflow { display:flex; flex-wrap:wrap; gap:8px; padding:10px; width:max-content; min-width:100%; min-height:100%; align-content:flex-start; }
.o4-cvcard { display:flex; flex-direction:column; gap:6px; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.08); border-radius:10px; padding:8px 9px; position:relative; cursor:pointer; transition:border-color .16s ease, box-shadow .16s ease, background .16s ease; }
.o4-cvcard:hover { background:rgba(255,255,255,.06); box-shadow:0 4px 14px -6px rgba(0,0,0,.5); }
.o4-cvcard.open { background:rgba(18,21,27,.97); box-shadow:0 12px 32px -10px rgba(0,0,0,.7); }
.o4-cvsteps { display:flex; flex-direction:column; gap:5px; border-top:1px solid rgba(255,255,255,.08); padding-top:6px; }

.o4-toast { position:fixed; right:16px; bottom:16px; background:#34C759; color:#06210D; font-size:12px; font-weight:600; border-radius:10px; padding:9px 15px; z-index:50; box-shadow:0 8px 24px -6px rgba(52,199,89,.5); animation:o4toast .25s ease; }
@keyframes o4toast { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
`

function Panel(): ReturnType<typeof createElement> {
  // 0.2.0 D-L1:语言持久化(localStorage,重开面板不再恒回中文)
  const [lang, setLang] = useState<Lang>(() => { try { return localStorage.getItem('o4lang') === 'en' ? 'en' : 'zh' } catch { return 'zh' } })
  const switchLang = (l: Lang): void => { setLang(l); try { localStorage.setItem('o4lang', l) } catch { /* 隐私模式忽略 */ } }
  const t = (k: StrKey): string => (STR[lang][k] ?? STR.zh[k]) as string
  type SelfCheckResult4 = SelfCheckResult
  type SelfCheckResult = {
    ok: boolean; activated: boolean
    tools: Array<{ name: string; registered: boolean }>
    conflicts: string[]
    entries: Array<{ name: string; ok: boolean }>
    currentVersion: string
    latestVersion?: string
    updateAvailable?: boolean
    upgradeCmd?: string
    error?: string
  }
  // 0.2.0 D-L10:tab 记忆(高频 tab 是自动化,重开面板不再恒回总览;坏值回落总览)
  const [tab, setTab] = useState<'ov' | 'cmd' | 'auto' | 'sec' | 'cv'>(() => { try { const t = localStorage.getItem('o4tab'); return t === 'cmd' || t === 'auto' || t === 'sec' || t === 'cv' ? t : 'ov' } catch { return 'ov' } })
  useEffect(() => { try { localStorage.setItem('o4tab', tab) } catch { /* 隐私模式忽略 */ } }, [tab])
  const [phase, setPhase] = useState<'loading' | 'ready'>('loading')
  const [status, setStatus] = useState<PanelStatus | null>(null)
  const [settings, setSettings] = useState<SettingsResult | null>(null)
  const [adapters, setAdapters] = useState<AdapterInfo[] | null>(null)
  // 0.2.0 A-M18:快捷区抽选——quickMore 文案称「每次刷新从站点目录抽 6 个」,实现此前写死 4 条
  // 与文案不符;现在每次 adapters 加载随机抽 6 条只读命令(禁用适配器跳过),常驻 4 条保留其上
  const [quickSample, setQuickSample] = useState<Array<{ label: string; cmd: string }>>([])
  const [schedules, setSchedules] = useState<SchedItem[]>([])
  const [autoMode, setAutoMode] = useState('standard')
  const [audit, setAudit] = useState<AuditListResult | null>(null)
  const [ingest, setIngest] = useState<IngestEvent[] | null>(null)
  const [login, setLogin] = useState<LoginCheckResult | null>(null)
  const [checking, setChecking] = useState(false)
  // 插件自检(工具点名/入口在线/更新检查)
  const [selfCheck, setSelfCheck] = useState<SelfCheckResult | null>(null)
  const [toast, setToast] = useState<ToastMsg | null>(null)
  // 试试看
  const [runInput, setRunInput] = useState('') // 0.2.0 D-L13:默认留空靠 placeholder 示例,默认值与 placeholder 同文像死输入框
  const [running, setRunning] = useState(false)
  const [runOut, setRunOut] = useState<{ cmd: string; text: string; ok: boolean } | null>(null)
  const [runHints, setRunHints] = useState<Array<[string, string]>>([])
  // NL 指挥台(B1):输入→nl-intent→预览卡(逐字段可改)→确认投递 inbox 消费
  const [nlInput, setNlInput] = useState('')
  const [nlBusy, setNlBusy] = useState(false)
  const [nlErr, setNlErr] = useState('')
  const [nlPreview, setNlPreview] = useState<{ explanation: string; intent: Record<string, unknown> } | null>(null)
  const [nlDone, setNlDone] = useState('')
  // 命令
  const [query, setQuery] = useState('')
  const [details, setDetails] = useState<Record<string, AdapterDetailResult>>({})
  const [copied, setCopied] = useState<string | null>(null)
  // 自动化
  // 通知通道(D):平台下拉+URL+测试按钮(ctl notify set/test 的面板同款)
  const [nfPlatform, setNfPlatform] = useState('feishu')
  const [nfShow, setNfShow] = useState(false) // 0.2.0 A-M15:webhook URL 可含加签 secret,默认遮蔽
  const [nfUrl, setNfUrl] = useState('')
  const [nfBusy, setNfBusy] = useState(false)
  // 推送通道(0.1.4 候选 1):Bark/ntfy/Pushover 预设 + 凭据两格(凭据框/附加框)——
  // 服务器 URL 可带凭据 path 段(归一层拆出,落盘无凭据形态)
  const [nfPushType, setNfPushType] = useState('')
  const [nfPushServer, setNfPushServer] = useState('')
  const [nfPushCred, setNfPushCred] = useState('')
  const [nfPushExtra, setNfPushExtra] = useState('')
  // webhook generic JSON 模板(值级注入;仅通用平台生效)
  const [nfTpl, setNfTpl] = useState('')
  // 已配通道回显(遮蔽摘要;describeNotifyChannel,完整凭据不回显)
  const [nfEcho, setNfEcho] = useState<string[] | null>(null)
  const [schedSite, setSchedSite] = useState('')
  const [schedCron, setSchedCron] = useState('0 9 * * *')
  const [schedWatch, setSchedWatch] = useState('')
  const [schedQuiet, setSchedQuiet] = useState('')
  // 多账号隔离:任务级浏览器 profile(别名/contextId),空=不指定(CLI 默认档案)
  const [schedProfile, setSchedProfile] = useState('')
  // 可见性档位(C5,§九.7⑤ 四态):默认 always-visible=现行为零变化
  const [schedVis, setSchedVis] = useState('always-visible')
  const [schedBusy, setSchedBusy] = useState(false)
  // 批量管理:选中任务 id 集 + 来源过滤 + 批量操作进行中
  const [schedSel, setSchedSel] = useState<Set<string>>(new Set())
  const [schedSrc, setSchedSrc] = useState<'all' | 'agent' | 'chat' | 'panel' | 'ctl'>('all')
  // 一键巡圈(0.1.7 社媒雷达):串行 try-run 默认清单,逐站落状态;结果就地渲染简报卡
  const [sweep, setSweep] = useState<{ busy: boolean; done: number; total: number; rows: Array<{ line: string; ok: boolean | null; text: string }> }>({ busy: false, done: 0, total: 0, rows: [] })
  // 0.2.0 C-H12/M12:巡圈单站简报展开(默认截 420 字防瀑布,点击行展开全量)
  const [sweepOpen, setSweepOpen] = useState<number | null>(null)
  // 0.2.0 D-H6:建任务表单高级项(watch/静默/profile)默认收起,常用项单行
  const [advOpen, setAdvOpen] = useState(false)
  const [schedBatchBusy, setSchedBatchBusy] = useState(false)
  const [recordings, setRecordings] = useState<Recording[]>(() => {
    try { return JSON.parse(localStorage.getItem('dsh-opencli-recordings') ?? '[]') as Recording[] } catch { return [] }
  })
  const [isRec, setIsRec] = useState(false)
  const [recName, setRecName] = useState('')
  const [recSteps, setRecSteps] = useState<string[]>([])
  // #59 补完:回放时跳过装饰步(只改视觉的 scroll/hover),默认不跳——跳过是用户显式选择
  const [skipDecor, setSkipDecor] = useState(false)
  const [assetHits, setAssetHits] = useState<AssetHit[] | null>(null)
  const [assetBusy, setAssetBusy] = useState(false)
  const assetDebounceRef = useRef<number | undefined>(undefined) // 0.2.0 D-L11
  const [scripts, setScripts] = useState<BuiltinScript[] | null>(null)
  const [diagOpen, setDiagOpen] = useState(false)
  const [logTail, setLogTail] = useState<LogsTailResult | null>(null)
  const [starting, setStarting] = useState(false)
  const [updState, setUpdState] = useState<'idle' | 'checking' | 'latest' | string>('idle')
  const [msgInput, setMsgInput] = useState('')
  const [cdp, setCdp] = useState<{ found: boolean; endpoint: string | null; hint?: string } | null>(null)
  const [accOpen, setAccOpen] = useState<string | null>(null)
  const [toastQ, setToastQ] = useState(0)
  // 0.2.1 #310 修复:hooks 必须无条件顶层调用——noteId/sweepCancelRef 此前分别
  // 藏在 renderAutomation 的 map 回调与 renderCommands 体内,tab 切换时调用次数
  // 变化 → React #310 → slot entry crashed → 整个面板空白(真机 console.error 实抓)
  const [noteId, setNoteId] = useState<string | null>(null)
  const sweepCancelRef = useRef(false)

  const t2 = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string

  const showToast = (msg: string, ok: boolean): void => {
    setToast({ msg, ok })
    setToastQ((q) => q + 1)
    window.setTimeout(() => { setToast((cur) => (cur !== null && cur.msg === msg ? null : cur)) }, 1800)
  }

  // SWR v2:面板数据 localStorage 暂存——重开面板秒显上次数据,后台 RPC 刷新覆盖。
  // v1 回滚教训:损坏缓存曾致空白面板,这里 try/catch 全包 + 结构校验 + 版本键,任何异常静默丢弃走正常加载。
  const SWR_KEY = 'o4swr.v2'
  const swrHydrate = (): void => {
    try {
      const raw = localStorage.getItem(SWR_KEY)
      if (raw === null) return
      const j = JSON.parse(raw) as { status?: PanelStatus; adapters?: AdapterInfo[]; schedules?: SchedItem[]; auditCount?: number; at?: number }
      if (typeof j.at === 'number' && Date.now() - j.at < 12 * 3600_000) {
        if (j.status !== null && typeof j.status === 'object') setStatus(j.status)
        if (Array.isArray(j.adapters) && j.adapters.length > 0) setAdapters(j.adapters)
        // 0.2.0 D-L16:首屏闪变收口——任务列表/审计计数也进 SWR(后台 RPC 刷新覆盖)
        if (Array.isArray(j.schedules)) setSchedules(j.schedules)
        if (typeof j.auditCount === 'number') setAudit({ ok: true, count7d: j.auditCount, items: [] })
      }
    } catch { /* 损坏缓存:丢弃 */ }
  }
  const swrPersist = (st: OpencliStatus | null, ad: AdapterInfo[] | null): void => {
    try {
      if (st === null || ad === null || ad.length === 0) return
      localStorage.setItem(SWR_KEY, JSON.stringify({ status: st, adapters: ad, schedules, auditCount: audit?.count7d, at: Date.now() }))
    } catch { /* 配额/隐私模式:忽略 */ }
  }

  const reload = async (): Promise<void> => {
    const [st, se, ad, mode, sch, au] = await Promise.all([
      rpc<OpencliStatus>('status'),
      rpc<SettingsResult>('settings'),
      rpc<AdaptersResult>('adapters'),
      rpc<{ mode: string }>('automation-mode-get'),
      rpc<{ schedules: SchedItem[] }>('schedule-list'),
      rpc<AuditListResult>('audit-list'),
    ])
    if (st.ok && st.value !== undefined) setStatus(st.value)
    if (se.ok && se.value !== undefined) setSettings(se.value)
    if (ad.ok && ad.value !== undefined && ad.value.ok) { setAdapters(ad.value.adapters); setQuickSample(sampleQuick(ad.value.adapters)) }
    if (mode.ok && mode.value !== undefined) setAutoMode(mode.value.mode)
    if (sch.ok && sch.value !== undefined) setSchedules(sch.value.schedules)
    if (au.ok && au.value !== undefined) setAudit(au.value)
    setPhase('ready')
    // SWR:新鲜数据落缓存(status/adapters 是最慢的两块——目录 8MB)
    swrPersist(st.ok && st.value !== undefined ? st.value : null, ad.ok && ad.value !== undefined && ad.value.ok ? ad.value.adapters : null)
  }

  useEffect(() => { swrHydrate(); void reload() }, [])
  // 0.2.0 A-H5:面板卸载时清掉「立即跑」的刷新定时器(此前组件卸载后仍盲刷至 240s)
  useEffect(() => () => { runTimersRef.current.forEach((t) => window.clearTimeout(t)) }, [])
  // watch 命中可见性:挂载时拉一次 ingest-events(总览健康区下 🔔 徽章行的数据源);
  // 拉取失败静默保持 null → 不渲染该行,绝不占错误位
  useEffect(() => {
    void rpc<{ ok: boolean; events: IngestEvent[] }>('ingest-events').then((r) => {
      if (r.ok && r.value !== undefined && Array.isArray(r.value.events)) setIngest(r.value.events)
    })
  }, [])
  // 进入自动化 tab 即拉任务列表:此前仅在增删改后拉取,面板重开/刷新后已有任务不显示(真机复现)
  useEffect(() => { if (tab === 'auto') { void loadSchedules(); void loadNotifyEcho() } }, [tab])
  useEffect(() => { if (tab === 'sec' && cdp === null) { void rpc<{ found: boolean; endpoint: string | null; hint?: string }>('browser-cdp').then((r) => { if (r.ok && r.value !== undefined) setCdp(r.value) }) } }, [tab, cdp])
  useEffect(() => { if (tab === 'sec' && selfCheck === null) { void rpc<SelfCheckResult>('self-check').then((r) => { if (r.ok && r.value !== undefined) setSelfCheck(r.value) }) } }, [tab, selfCheck])

  const runLoginCheck = async (): Promise<void> => {
    if (checking) return
    setChecking(true)
    const r = await rpc<LoginCheckResult>('login-check')
    setLogin(r.ok && r.value !== undefined ? r.value : { ok: false, checkedAt: null, results: [], error: r.error?.message ?? t2('errReq') })
    setChecking(false)
  }

  const startDaemon = async (): Promise<void> => {
    if (starting) return
    setStarting(true)
    const r = await rpc<DaemonStartResult>('daemon-start')
    setStarting(false)
    showToast(r.ok && r.value?.ok ? (r.value.message ?? 'ok') : (r.ok ? (r.value?.message ?? t2('errReq')) : (r.error?.message ?? t2('errReq'))), r.ok && r.value?.ok === true)
    await reload()
  }

  const setApproval = async (enabled: boolean): Promise<void> => {
    const r = await rpc<ApprovalSetResult>('approval-set', { request: { enabled } })
    if (r.ok && r.value !== undefined && r.value.ok) setSettings((s) => (s === null ? null : { ...s, approvalOn: enabled }))
    else showToast(r.error?.message ?? t2('errReq'), false) // 0.2.0 A-H14:失败不再静默保持旧值
  }

  const setMode = async (mode: string): Promise<void> => {
    const r = await rpc('automation-mode-set', { request: { mode } } as unknown as Record<string, unknown>)
    const v = r.value as { ok?: boolean; error?: string } | undefined
    // 0.2.0 A-M14:payload ok:false 与 transport 失败都如实提示,不更新视觉态(回滚由 React 重渲染完成)
    if (r.ok && v?.ok !== false) setAutoMode(mode)
    else showToast(v?.error ?? r.error?.message ?? t2('errReq'), false)
  }

  const a2includes = (guess: string, name: string): boolean => guess.length >= 3 && (name.includes(guess) || guess.includes(name))
  const runDemo = async (cmd?: string): Promise<void> => {
    const line = (cmd ?? runInput).trim()
    if (line.length === 0 || running) return
    setRunning(true)
    const r = await rpc<{ text?: string; error?: string }>('try-run', { request: { line } } as unknown as Record<string, unknown>)
    setRunning(false)
    if (r.ok && r.value !== undefined && r.value.ok) { setRunOut({ cmd: line, text: r.value.text ?? '', ok: true }); setRunHints([]) }
    else {
      const msg = r.ok ? (r.value?.error ?? '') : (r.error?.message ?? t2('errReq'))
      setRunOut({ cmd: line, text: msg, ok: false })
      // ①新手引导:站名拼错/命令不存在的失败,从目录带 3 条最接近的真实命令让用户点选
      const guessSite = line.replace(/^site\s+/, '').split(/\s+/)[0]?.toLowerCase() ?? ''
      const near = (a: string, b: string): number => { const d: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0)); for (let i = 0; i <= a.length; i++) d[i]![0] = i; for (let j = 0; j <= b.length; j++) d[0]![j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length]![b.length]! }
      const hints: Array<[string, string]> = (adapters ?? [])
        .filter((a) => !a.disabled && a.sample.length > 0)
        .map((a) => ({ a, dist: guessSite.length > 0 ? near(guessSite, a.name.toLowerCase()) : 99 }))
        .filter((x) => x.dist <= 2 || a2includes(guessSite, x.a.name.toLowerCase()))
        .sort((x, y) => x.dist - y.dist).slice(0, 3)
        .map((x) => [x.a.name, 'site ' + x.a.sample] as [string, string])
      setRunHints(hints)
    }
  }

  const fillInput = (cmd: string): void => { setRunInput(cmd); setTab('ov') }
  // NL 指挥台(B1):映射→预览→确认(投递 inbox 消费——与 ctl 完全同一条可信/审计链)
  const INT_FIELDS: Array<[string, string]> = [
    ['kind', '类型'], ['site', '站点命令'], ['cron', '频率(cron)'], ['watch', '盯的关键词'],
    ['notify', '通知'], ['retry', '重试'], ['id', '任务 id'], ['channels', '通道'],
  ]
  const nlFieldRows = (intent: Record<string, unknown>, set: (k: string, v: unknown) => void): ReturnType<typeof createElement>[] =>
    INT_FIELDS.filter(([k]) => intent[k] !== undefined).map(([k, label]) => {
      const v = intent[k]
      const text = typeof v === 'object' ? JSON.stringify(v) : String(v)
      return createElement('div', { key: k, style: { display: 'flex', gap: '8px', alignItems: 'center' } },
        createElement('span', { style: { flex: 'none', width: '86px', fontSize: '11.5px', color: 'var(--c-fg-dim)' } }, label),
        typeof v === 'object' || text.length > 42
          ? createElement('textarea', { className: 'o4-in mono', style: { flex: '1', minHeight: '30px', fontSize: '11.5px' }, value: text, onChange: (e: { target: { value: string } }) => set(k, e.target.value) })
          : createElement('input', { className: 'o4-in mono', style: { flex: '1' }, value: text, onChange: (e: { target: { value: string } }) => set(k, e.target.value) }),
      )
    })
  const runNl = async (): Promise<void> => {
    const text = nlInput.trim()
    if (text.length === 0 || nlBusy) return
    setNlBusy(true); setNlErr(''); setNlPreview(null); setNlDone('')
    const r = await rpc<{ ok: boolean; explanation?: string; intent?: Record<string, unknown>; error?: string }>('nl-intent', { request: { text } } as unknown as Record<string, unknown>)
    setNlBusy(false)
    const v = r.value
    if (!r.ok || v === undefined || v.ok !== true || v.intent === undefined) {
      setNlErr(v?.error ?? r.error?.message ?? t2('nlErrNoLlm'))
      return
    }
    setNlPreview({ explanation: v.explanation ?? '', intent: v.intent })
  }
  const applyNl = async (): Promise<void> => {
    if (nlPreview === null || nlBusy) return
    // 0.2.0 D-M11:channels 文本框保持自由输入(此前 JSON 未写完时打字被静默吞,像输入框坏了)
    // ——apply 时才解析:字符串→JSON,解析失败如实报错不发送
    const intent = nlPreview.intent as { channels?: unknown } & Record<string, unknown>
    if (typeof intent.channels === 'string') {
      try { intent.channels = JSON.parse(intent.channels) } catch { setNlErr(t2('nlChBad')); return }
    }
    setNlBusy(true); setNlErr('')
    const r = await rpc<{ ok: boolean; error?: string }>('inbox-intent', { request: { intent } } as unknown as Record<string, unknown>)
    setNlBusy(false)
    if (r.ok && r.value?.ok !== false) {
      setNlDone(t2('nlApplied')); setNlPreview(null); setNlInput('')
    } else {
      setNlErr(r.value?.error ?? r.error?.message ?? t2('errReq'))
    }
  }

  // 0.2.0 D-M1:禁用确认改面板内联两步(原生 window.confirm 与双语面板脱节)——首点武装(3s
  // 自动还原+提示),再点才执行;启用方向无破坏性,直接执行
  const [disArm, setDisArm] = useState<string | null>(null)
  const toggleDisable = async (name: string, disabled: boolean): Promise<void> => {
    if (disabled === true && disArm !== name) {
      setDisArm(name)
      showToast(t2('confirmDisable')(name) + ' ' + t2('disConfirm'), false)
      window.setTimeout(() => setDisArm((cur) => (cur === name ? null : cur)), 3000)
      return
    }
    setDisArm(null)
    const r = await rpc<AdapterDisableResult>('adapter-disable', { request: { name, disabled } })
    if (r.ok && r.value !== undefined && r.value.ok) setAdapters((prev) => (prev === null ? prev : prev.map((a) => (a.name === name ? { ...a, disabled } : a))))
    else showToast(r.error?.message ?? t2('errReq'), false)
  }

  const copyCmd = async (key: string, text: string): Promise<void> => {
    const ok = await copyText(text)
    if (ok) { setCopied(key); window.setTimeout(() => setCopied((c) => (c === key ? null : c)), 1400) }
  }

  const expandDetail = async (name: string): Promise<void> => {
    if (details[name] !== undefined) return
    const r = await rpc<AdapterDetailResult>('adapter-detail', { request: { name } })
    if (r.ok && r.value !== undefined) setDetails((d) => ({ ...d, [name]: r.value as AdapterDetailResult }))
  }

  const loadSchedules = async (): Promise<void> => {
    const r = await rpc<{ schedules: SchedItem[] }>('schedule-list')
    if (r.ok && r.value !== undefined) setSchedules(r.value.schedules)
  }
  const addSchedule = async (): Promise<void> => {
    if (schedSite.trim().length === 0 || schedBusy) return
    // 0.2.0 D-M10:静默窗本地校验(此前任意文本直接提交,服务端静默忽略坏格式,qhSetFail 文案已备未接线)
    const qhProbe = schedQuiet.trim()
    if (qhProbe.length > 0 && !/^\d{2}:\d{2}-\d{2}:\d{2}$/.test(qhProbe)) { showToast(t2('qhSetFail'), false); return }
    setSchedBusy(true)
    const watch = schedWatch.trim()
    const qh = schedQuiet.trim()
    const prof = schedProfile.trim()
    // 可见性档位(C5):默认档不发键(省键=服务端天然落默认,与可选字段纪律一致)
    const vis = schedVis
    const r = await rpc<{ id?: string; error?: string; warning?: string }>('schedule-add', { request: { site: schedSite.trim(), cron: schedCron, retry: 3, notify: true, source: 'panel', ...(watch.length > 0 ? { watch } : {}), ...(qh.length > 0 ? { quietHours: qh } : {}), ...(prof.length > 0 ? { profile: prof } : {}), ...(vis !== 'always-visible' ? { visibility: vis } : {}) } } as unknown as Record<string, unknown>)
    setSchedBusy(false)
    if (r.ok) {
      setSchedSite(''); setSchedWatch(''); setSchedQuiet(''); setSchedProfile(''); setSchedVis('always-visible'); void loadSchedules()
      // 任务健康面(0.1.7 C1):建任务当场告知站点已知坑(任务行另有常驻 ⚠ 徽章)
      if (r.warning !== undefined) showToast(`⚠ ${r.warning}`, false)
    } else showToast(r.error?.message ?? t2('errReq'), false)
  }
  // 通知通道(D):保存当前所选平台通道;测试按钮发一条真实测试消息(用户配置的通道)。
  // dingtalk secret 支持钉在 URL query(secret=...)——保存原样,发送时由适配层处理。
  const saveNotify = async (): Promise<void> => {
    if (nfBusy || nfUrl.trim().length === 0) return
    setNfBusy(true)
    const cfg = await rpc<{ config?: { channels: Array<Record<string, unknown>> } }>('notify-config')
    // 0.2.0 A-H9(真 bug 修复):此前 filter(type !== 'webhook') 把飞书/钉钉/企微/TG/通用五个
    // webhook 系平台全部静默清掉再写当前一条——配多平台的用户保存即丢配置。改为只替换同
    // platform 的 webhook 通道,其余平台与非 webhook 系(Bark/ntfy/Pushover/dsh)原样保留。
    const channels = (cfg.value?.config?.channels ?? []).filter((c) => !(c.type === 'webhook' && (c as { platform?: unknown }).platform === nfPlatform))
    const tpl = nfTpl.trim()
    channels.push({ type: 'webhook', url: nfUrl.trim(), enabled: true, platform: nfPlatform, ...(tpl.length > 0 ? { template: tpl } : {}) })
    const r = await rpc<{ ok: boolean; error?: string }>('notify-config', { request: { channels } } as unknown as Record<string, unknown>)
    setNfBusy(false)
    if (r.ok && r.value?.ok !== false) { setNfTpl(''); void loadNotifyEcho() }
    showToast(r.ok && (r.value?.ok !== false) ? t2('nfSaved') : (r.value?.error ?? t2('errReq')), r.ok)
  }
  // 已配通道回显(遮蔽摘要):进入自动化 tab 拉一次,保存后刷新;拉取失败静默保持 null
  const loadNotifyEcho = async (): Promise<void> => {
    const r = await rpc<{ config?: { channels: Array<Record<string, unknown>> } }>('notify-config')
    const list = r.value?.config?.channels
    if (Array.isArray(list)) setNfEcho(list.map((c) => describeNotifyChannel(c as Parameters<typeof describeNotifyChannel>[0])))
  }
  // 推送通道(Bark/ntfy/Pushover):同类型单条替换。凭据独立字段或写在服务器 URL path
  // (归一层拆出,URL 以无凭据形态落盘);面板侧先做能本判的必填校验,拆解语义在服务端
  const savePushNotify = async (): Promise<void> => {
    if (nfBusy || nfPushType === '') return
    const cred = nfPushCred.trim()
    const extra = nfPushExtra.trim()
    const server = nfPushServer.trim()
    const urlHasPath = (u: string): boolean => { try { return new URL(u).pathname.replace(/\/+/g, '').length > 0 } catch { return false } }
    if ((nfPushType === 'bark' || nfPushType === 'ntfy') && (server.length === 0 || (cred.length === 0 && !urlHasPath(server)))) { showToast(t2('nfNeedCred'), false); return }
    if (nfPushType === 'pushover' && (cred.length === 0 || extra.length === 0)) { showToast(t2('nfPushoverNeed'), false); return }
    setNfBusy(true)
    const cfg = await rpc<{ config?: { channels: Array<Record<string, unknown>> } }>('notify-config')
    const channels = (cfg.value?.config?.channels ?? []).filter((c) => c.type !== nfPushType)
    if (nfPushType === 'bark') channels.push({ type: 'bark', url: server, ...(cred.length > 0 ? { deviceKey: cred } : {}), enabled: true })
    else if (nfPushType === 'ntfy') channels.push({ type: 'ntfy', url: server, ...(cred.length > 0 ? { topic: cred } : {}), ...(extra.length > 0 ? { token: extra } : {}), enabled: true })
    else channels.push({ type: 'pushover', token: cred, user: extra, enabled: true })
    const r = await rpc<{ ok: boolean; error?: string }>('notify-config', { request: { channels } } as unknown as Record<string, unknown>)
    setNfBusy(false)
    const okAll = r.ok && r.value?.ok !== false
    if (okAll) { setNfPushCred(''); setNfPushExtra(''); void loadNotifyEcho() }
    showToast(okAll ? t2('nfSaved') : (r.value?.error ?? t2('errReq')), okAll)
  }
  const testNotify = async (): Promise<void> => {
    if (nfBusy) return
    setNfBusy(true)
    const r = await rpc<{ ok: boolean; error?: string }>('notify-test')
    setNfBusy(false)
    showToast(r.ok && (r.value?.ok !== false) ? t2('nfTestOk') : (r.value?.error ?? t2('nfTestFail')), r.ok && (r.value?.ok !== false))
  }
  // ⑦CSV 导出:snap-export RPC → 复制到剪贴板(toast 提示行数)
  const exportSnapshotsUi = async (id: string): Promise<void> => {
    const r = await rpc<{ text?: string; rows?: number; error?: string }>('snap-export', { p: { id } } as unknown as Record<string, unknown>)
    if (r.ok && r.value?.text !== undefined) {
      await copyText(r.value.text)
      showToast(t2('csvDone')(r.value.rows ?? 0), true)
    } else showToast(r.value?.error ?? r.error?.message ?? t2('errReq'), false)
  }
  const toggleSchedule = async (id: string, enabled: boolean): Promise<void> => {
    const r = await rpc('schedule-toggle', { request: { id, enabled } } as unknown as Record<string, unknown>)
    if (r.ok) void loadSchedules()
  }
  // 任务级补丁(0.4.7 B2/B3):走 schedule-add 幂等去重(同 site+cron 复用),只改级别/静默窗
  const patchSchedule = async (s: SchedItem, patch: Record<string, unknown>): Promise<void> => {
    const r = await rpc<{ id?: string; error?: string }>('schedule-add', { request: { site: s.site, cron: s.cron, ...patch } } as unknown as Record<string, unknown>)
    if (r.ok) void loadSchedules()
    else showToast(r.error?.message ?? t2('errReq'), false)
  }
  const QH_PRESETS = ['23:00-07:00', '22:00-08:00', '00:00-06:00', '01:00-09:00']
  // 可见性档位(C5,§九.7⑤ 四态)下拉选项:创建表单与任务行两处共用同一份(与服务端四值闭集一字不差)
  const VIS_OPTIONS: Array<[string, string]> = [
    ['always-visible', t2('visDefault')],
    ['archive-on-success', t2('visArchiveOk')],
    ['notify-on-failure', t2('visNofFail')],
    ['quiet-unless-actionable', t2('visQuietAct')],
  ]
  const visSelect = (value: string, onChange: (v: string) => void, style: Record<string, string>): ReturnType<typeof createElement> =>
    createElement('select', { className: 'o4-in', style, title: t2('visTip'), value, onChange: (e: { target: { value: string } }) => onChange(e.target.value) },
      ...VIS_OPTIONS.map(([v, label]) => createElement('option', { key: v, value: v }, `${t2('visLabel')}:${label}`)))
  // 0.2.0 A-H3:删除二次确认(点一次变「确认删?」,3s 不点自动还原;再点才真删)
  const [delArm, setDelArm] = useState<string | null>(null)
  // 0.2.0 A-H5:立即跑行内执行态 + 受控刷新定时器(卸载/换任务时清理,不再盲撒 9 个到 240s)
  const [runNowId, setRunNowId] = useState<string | null>(null)
  const runTimersRef = useRef<number[]>([])
  const removeSchedule = async (id: string): Promise<void> => {
    const r = await rpc('schedule-remove', { request: { id } } as unknown as Record<string, unknown>)
    if (r.ok) { setDelArm(null); void loadSchedules() } else showToast(r.error?.message ?? t2('errReq'), false)
  }
  // 批量启停:循环既有 schedule-toggle,不新增 RPC;全部完成后一次刷新(单条 toggle 每次都刷,n 条会刷 n 遍)
  const batchToggle = async (enabled: boolean): Promise<void> => {
    if (schedBatchBusy || schedSel.size === 0) return
    setSchedBatchBusy(true)
    let fail = 0
    for (const id of schedSel) {
      // r.ok 是网关信封(恒 true);业务失败要看 value.ok(如 toggle 不存在的 id 返回 {ok:false,error})
      const r = await rpc<{ ok?: boolean; value?: { ok?: boolean } }>('schedule-toggle', { request: { id, enabled } } as unknown as Record<string, unknown>)
      if (!r.ok || r.value?.ok === false) fail += 1
    }
    setSchedBatchBusy(false)
    setSchedSel(new Set())
    void loadSchedules()
    if (fail > 0) showToast(t2('errReq'), false)
  }
  const toggleSel = (id: string): void => {
    setSchedSel((prev) => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }
  const exportKnowledge = async (): Promise<void> => {
    showToast(t2('knowExpDo'), true)
    const r = await rpc<{ paths?: string[] }>('knowledge-export', {} as unknown as Record<string, unknown>)
    const n = r.value?.paths?.length ?? 0
    showToast(r.ok && n > 0 ? `✓ ${n} 张知识卡 → ~/.dsh/opencli-knowledge/` : (r.error?.message ?? t2('errReq')), r.ok && n > 0)
  }
  const [timelineFor, setTimelineFor] = useState<string | null>(null)
  const toggleTimeline = (id: string): void => setTimelineFor(timelineFor === id ? null : id)
  const runScheduleNow = async (id: string): Promise<void> => {
    const r = await rpc('schedule-run-now', { p: { id } } as unknown as Record<string, unknown>)
    // 0.2.0 A-H5 + M4:文案如实化(schedule-run-now 只是入队,异步执行——此前 'run now ✓' 恒报成功)
    showToast(r.ok ? t2('runOk') : (r.error?.message ?? t2('errReq')), r.ok)
    // 重试链路(默认 3 次 × 15s 退避,风控墙 2min)远长于单次刷新窗口——此前只在 +2.5s 刷一次,
    // 行内"上次/计数"整个周期停在旧值,与时间线的失败记录自相矛盾(GUI 走查 2026-10-08)。
    // 0.2.0 A-H5:定时器收进 ref 受控(换任务/重触发先清旧),行内执行态徽章替代无感知盲刷。
    runTimersRef.current.forEach((t) => window.clearTimeout(t))
    runTimersRef.current = [2_500, 20_000, 40_000, 70_000, 100_000, 130_000, 160_000, 200_000, 240_000].map((ms) =>
      window.setTimeout(() => { void loadSchedules() }, ms))
    if (r.ok) {
      setRunNowId(id)
      runTimersRef.current.push(window.setTimeout(() => setRunNowId((cur) => (cur === id ? null : cur)), 242_000))
    }
  }

  const persistRecordings = (next: Recording[]): void => {
    setRecordings(next)
    try { localStorage.setItem('dsh-opencli-recordings', JSON.stringify(next)) } catch { /* ignore */ }
  }
  // 0.2.0 A-H4:回放带 n/m 进度、单步失败即停并如实汇报(此前跑完全部、失败不中断、结束恒报 ✓)
  const [replayState, setReplayState] = useState<{ id: string; done: number; total: number } | null>(null)
  const replayRecording = async (id: string): Promise<void> => {
    const rec = recordings.find((x) => x.id === id)
    if (rec === undefined) return
    const steps = rec.steps.map((s) => s.trim()).filter((s) => s.length > 0)
    setReplayState({ id, done: 0, total: steps.length })
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i]!
      // 命名空间迁移(2026-10):步骤头 opencli_* 是正主;browser_* 旧头继续收——localStorage
      // 里的历史录制不随迁移改写,旧步骤必须仍然可回放
      const r = await (s.startsWith('opencli_') || s.startsWith('browser_')
        ? rpc<{ ok?: boolean; error?: string }>('replay', { request: { step: s, ...(skipDecor ? { skipDecorative: true } : {}) } } as unknown as Record<string, unknown>)
        : rpc<{ ok?: boolean; error?: string }>('try-run', { request: { line: s } } as unknown as Record<string, unknown>))
      const v = r.value
      if (!(r.ok && v?.ok !== false)) {
        setReplayState(null)
        showToast(`${(t2('replayFail') as unknown as (i: number, n: number) => string)(i + 1, steps.length)}:${v?.error ?? r.error?.message ?? s}`, false)
        return
      }
      setReplayState({ id, done: i + 1, total: steps.length })
    }
    setReplayState(null)
    showToast((t2('replayDone') as unknown as (n: number) => string)(steps.length), true)
  }
  const promoteRecording = async (id: string): Promise<void> => {
    const rec = recordings.find((x) => x.id === id)
    if (rec === undefined) return
    await rpc('promote-recording', { request: { name: rec.name, steps: rec.steps } } as unknown as Record<string, unknown>)
    void searchAssets('')
  }

  const searchAssets = async (q: string): Promise<void> => {
    if (assetBusy) return
    setAssetBusy(true)
    const r = await rpc<{ hits: AssetHit[] }>('automation-search', { request: { query: q } } as unknown as Record<string, unknown>)
    setAssetBusy(false)
    if (r.ok && r.value !== undefined) setAssetHits(r.value.hits)
  }
  const loadScripts = async (): Promise<void> => {
    if (scripts !== null) return
    const r = await rpc<{ scripts: BuiltinScript[] }>('script-catalog')
    if (r.ok && r.value !== undefined) setScripts(r.value.scripts)
  }

  // 0.2.0 D-L12:展开态用 ref 镜像(openDiag 此前读陈旧闭包 diagOpen 判断是否拉日志,时序错时漏拉/多拉)
  const diagOpenRef = useRef(false)
  const openDiag = async (): Promise<void> => {
    const next = !diagOpenRef.current
    diagOpenRef.current = next
    setDiagOpen(next)
    if (next && logTail === null) {
      const r = await rpc<LogsTailResult>('logs-tail')
      if (r.ok && r.value !== undefined) setLogTail(r.value)
    }
  }

  const checkUpdate = async (): Promise<void> => {
    setUpdState('checking')
    try {
      const cap = await fetch('/dsh-market/api/v1/capabilities')
      // 0.2.0 D-L4:两种失败如实区分(此前网络失败与「未装市场插件」共用同一降级文案)
      if (!cap.ok) { setUpdState(t2('updNoMarket')); return }
      const upd = await fetch('/dsh-market/api/v1/updates?name=dsh-opencli')
      if (!upd.ok) { setUpdState(t2('updNoMarket')); return }
      const j = JSON.parse(await upd.text()) as { result?: { value?: { targetVersion?: string; isForwardUpdate?: boolean } } }
      const target = j.result?.value?.targetVersion
      setUpdState(target !== undefined && target !== '' ? `${t2('updAvail')} ${target}` : t2('upToDate'))
      return
    } catch { /* 网络不可达(与「未装市场插件」不同因) */ }
    setUpdState(t2('updNetFail'))
  }

  const loginResults = login?.results ?? []
  const daemonUp = status?.daemon?.running === true
  const binOk = status?.ok === true && status.bin !== null
  const loading = phase === 'loading'

  const chip = (icon: string | null, label: string, state: 'g' | 'r' | 'y' | 'n', tip?: string): ReturnType<typeof createElement> =>
    createElement('span', { className: 'o4-chip', title: tip },
      icon !== null ? createElement('img', { src: icon, alt: '' }) : null,
      label,
      createElement('span', { className: `o4-dot ${state}` }),
    )

  /* ── 总览 ── */
  const renderOverview = (): ReturnType<typeof createElement> => {
    const daemonOff = !daemonUp
    // 最近一条 watch 命中(ingest-events,倒序取首个 kind=watch-hit;无命中不渲染)
    const watchHit = (ingest ?? []).find((e) => e.kind === 'watch-hit') ?? null
    return createElement('div', null,
      // 首启向导(置顶):任一层未就绪才渲染,门槛判定在纯函数里(全绿不占位)
      shouldShowOnboarding({ status, loginResults })
        ? createElement(OnboardingWizard, {
            lang, status, adapters, loginResults, starting, running,
            onFixDaemon: () => { void startDaemon() },
            onOpenLogin: (site) => { void runDemo(`site ${site} login`) },
            onCopyCliInstall: () => { void copyText('npm i -g @jackwener/opencli').then((ok) => showToast(ok ? t2('copied') : t2('errReq'), ok)) },
          })
        : null,
      // 0.2.0 D-L17:健康 hero 置顶——首屏先回答「现在能不能用」,指挥台随后(原顺序 hero 压第 5 位)
      // 健康卡 → hero(daemon 离线时降级为修复态)
      createElement('div', { className: 'o4-hero' },
        createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '13px' } },
          status === null
            ? createElement('span', { className: 'o4-dot n' })
            : (daemonUp ? createElement('span', { className: 'o4-pulse' }) : createElement('span', { className: 'o4-dot r', style: { width: '12px', height: '12px' } })),
          createElement('div', { className: 'o4-big' },
            status === null ? t2('loading') : (daemonUp ? 'daemon ' + t2('daemonRunning') : 'daemon ' + t2('daemonDown')),
            status?.version ? createElement('span', { className: 'o4-vchip' }, 'v' + String(status.version).replace(/^v/, '')) : null,
          ),
          createElement('button', { className: 'o4-btn ghost sm', style: { marginLeft: 'auto' }, disabled: starting, onClick: () => { void startDaemon() } },
            ic('refresh', true), starting ? '…' : t2('fix')),
        ),
          createElement('div', { className: 'o4-cells' },
          // 0.2.0 D-L2/M17:hero 单元标签入双语表;审计保留 7d 计数(明细列表落安全 tab,批次 3)
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('heroSites')), createElement('div', { className: 'v big' }, status === null ? '…' : String(adapters?.length ?? 0), createElement('small', null, t2('heroSiteUnit')))),
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('heroExt')), createElement('div', { className: `v big${status?.daemon?.extension === 'connected' ? ' on' : ''}` , style: status?.daemon?.extension === 'connected' ? { fontSize: '15px' } : { fontSize: '13px', color: '#5F6873', fontWeight: 500 } }, status === null ? '…' : (status.daemon?.extension === undefined ? t2('unknown') : (status.daemon.extension === 'connected' ? t2('bridgeOn') : t2('bridgeOff'))))),
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('heroAudit')), createElement('div', { className: 'v big' }, String(audit?.count7d ?? 0), createElement('small', null, t2('heroAuditUnit')))),
          // 0.2.0 D-M9:档位本地化(此前显示英文原枚举)
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('heroMode')), createElement('div', { className: 'v', style: { fontSize: '14px' } }, MODE_LABEL_KEYS[autoMode] !== undefined ? t2(MODE_LABEL_KEYS[autoMode] as keyof typeof STR.zh) : autoMode)),
        ),
        status?.ok === false && status.error !== undefined
          ? createElement('div', { className: 'o4-tryout', style: { marginTop: '9px' } }, status.error)
          : null,
        daemonOff || !binOk
          ? createElement('div', { style: { marginTop: '10px' } }, createElement('button', { className: 'o4-btn', disabled: starting, onClick: () => { void startDaemon() } }, ic('refresh', true), starting ? '…' : t2('fix')))
          : null,
      ),
      // NL 指挥台(0.4.6 B1,总览主行动):一句话 → 意图预览卡(逐字段可改)→ 确认执行
      createElement('div', { className: 'o4-card', 'data-anim': '' },
        createElement('div', { className: 'o4-h3' },
          createElement('span', { className: 'o4-miniico' }, ic('sparkles', true)),
          t2('nlT'),
          nlDone !== '' ? createElement('span', { className: 'rt', style: { color: 'var(--c-ok)', fontSize: '12px' } }, nlDone) : null,
        ),
        createElement('div', { className: 'o4-sub' }, t2('nlSub')),
        createElement('div', { style: { display: 'flex', gap: '8px' } },
          createElement('input', {
            className: 'o4-in', value: nlInput,
            placeholder: t2('nlPh'),
            onChange: (e: { target: { value: string } }) => { setNlInput(e.target.value); setNlErr(''); setNlDone('') },
            onKeyDown: (e: { key: string }) => { if (e.key === 'Enter' && !nlBusy) void runNl() },
          }),
          createElement('button', { className: 'o4-btn', disabled: nlBusy || nlInput.trim().length === 0, onClick: () => { void runNl() } }, nlBusy ? t2('nlMapping') : t2('nlGo')),
        ),
        nlErr !== '' ? createElement('div', { className: 'o4-sub', style: { color: 'var(--c-err)' } }, nlErr) : null,
        nlPreview !== null
          ? createElement('div', { className: 'o4-nlprev', 'data-anim': '' },
              createElement('div', { className: 'o4-sub' }, nlPreview.explanation || t2('nlNoExpl')),
              ...nlFieldRows(nlPreview.intent, (k, v) => {
                setNlPreview((p) => (p === null ? p : { ...p, intent: { ...p.intent, [k]: v } }))
              }),
              createElement('div', { style: { display: 'flex', gap: '8px', marginTop: '4px' } },
                createElement('button', { className: 'o4-btn', disabled: nlBusy, onClick: () => { void applyNl() } }, t2('nlApply')),
                createElement('button', { className: 'o4-btn ghost sm', onClick: () => { setNlPreview(null); setNlInput('') } }, t2('nlDiscard')),
              ),
            )
          : null,
      ),
      // 试试看(通栏)
      createElement('div', { className: 'o4-card' },
        createElement('div', { className: 'o4-h3' },
          createElement('span', { className: 'o4-miniico' }, ic('play', true)),
          t2('tryT'),
          createElement('span', { className: 'rt' },
            createElement('button', { className: 'o4-btn', disabled: running || !binOk, onClick: () => { void runDemo() } }, running ? t2('running2') : t2('run')),
          ),
        ),
        createElement('div', { className: 'o4-sub' }, t2('trySub')),
        createElement('div', { style: { display: 'flex', gap: '8px' } },
          createElement('input', { className: 'o4-in mono', value: runInput, placeholder: 'site zhihu hot', onChange: (e: { target: { value: string } }) => setRunInput(e.target.value), onKeyDown: (e: { key: string }) => { if (e.key === 'Enter') void runDemo() } }),
          createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void copyText(runInput).then((ok) => showToast(ok ? t2('copied') : t2('errReq'), ok)) } }, t2('copy')),
          createElement('button', { className: 'o4-btn ghost sm', disabled: running, onClick: () => { void runDemo() } }, t2('rerun')),
        ),
        runOut !== null
          ? createElement('div', { className: 'o4-tryout' },
              createElement('span', { className: 'k' }, `$ ${runOut.cmd}\n`),
              runOut.text.length > 0 ? runOut.text : (runOut.ok ? '—' : t2('siteEmpty')),
              createElement('div', null,
                createElement('span', { className: 'lnk', onClick: () => { void copyText(`${runOut.cmd}\n${runOut.text}`) } }, t2('copy')), ' ',
                createElement('span', { className: 'lnk', onClick: () => { void runDemo(runOut.cmd) } }, t2('rerun')),
              ),
            )
          : null,
        !runOut?.ok && runHints.length > 0
          ? createElement('div', { style: { marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' } },
              createElement('div', { className: 'o4-sub' }, t2('hintT')),
              ...runHints.map(([label, cmd]) =>
                createElement('div', { key: cmd, className: 'o4-qrow', onClick: () => { setRunInput(cmd); setRunHints([]); void runDemo(cmd) } },
                  label, createElement('span', { className: 'mono' }, cmd), createElement('span', { className: 'o4arr', style: { color: '#5F6873', display: 'flex' } }, ic('chev-r', true)),
                )),
            )
          : null,
      ),
      // 快捷 + 巡检
      createElement('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: '12px' } },
        createElement('div', { className: 'o4-card' },
          createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('zap', true)), t2('quickT')),
          createElement('div', { className: 'o4-sub' }, t2('quickSub')),
          createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '7px' } },
            ...[['知乎热榜', 'site zhihu hot'], ['B站搜索', 'site bilibili search'], ['GitHub 通知', 'site github notifications'], ['三站热榜', 'site_batch hot']].map(([label, cmd]) =>
              createElement('div', { key: cmd, className: 'o4-qrow', onClick: () => fillInput(cmd) },
                label, createElement('span', { className: 'mono' }, cmd), createElement('span', { className: 'o4arr', style: { color: '#5F6873', display: 'flex' } }, ic('chev-r', true)),
              )),
            ...quickSample.map(({ label, cmd }) =>
              createElement('div', { key: cmd, className: 'o4-qrow', onClick: () => fillInput(cmd) },
                label, createElement('span', { className: 'mono' }, cmd), createElement('span', { className: 'o4arr', style: { color: '#5F6873', display: 'flex' } }, ic('chev-r', true)),
              )),
          ),
        ),
        createElement('div', { className: 'o4-card' },
          createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('activity', true)), t2('loginT')),
          createElement('div', { className: 'o4-sub' }, t2('loginSub')),
          createElement('div', { className: 'o4-sites' },
            loginResults.length === 0
              ? createElement('span', { className: 'o4-chip' }, createElement('span', { className: 'o4-dot n' }), t2('unknown'))
              : loginResults.map((r) => createElement('span', { key: r.site, className: `o4-site${r.ok ? '' : ' o4-off'}` },
                  ava(r.site, 24),
                  r.site,
                  createElement('span', { className: 'o4-st', style: { color: r.ok ? '#34C759' : (r.timedOut ? '#FF9F0A' : '#FF453A') } }, r.ok ? t2('online') : (r.timedOut ? t2('timeout') : t2('expired'))),
                )),
          ),
          createElement('div', { style: { marginTop: '10px', display: 'flex', gap: '8px' } },
            createElement('button', { className: 'o4-btn ghost sm', disabled: checking, onClick: () => { void runLoginCheck() } }, ic('refresh', true), checking ? t2('checking') : t2('recheck')),
          ),
        ),
      ),
      // watch 命中可见性:健康区下最近一条 🔔 徽章行(事件文本自带 🔔 前缀,点击跳自动化 tab)
      watchHit !== null
        ? createElement('div', { className: 'o4-bdg w', style: { display: 'flex', width: 'fit-content', maxWidth: '100%', fontSize: '11px', padding: '5px 11px', borderRadius: '9px', cursor: 'pointer', gap: '6px' }, title: watchHit.text, onClick: () => setTab('auto'), role: 'button', tabIndex: 0, onKeyDown: keyActivate },
            createElement('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
              `${traceClock(watchHit.at)} · ${watchHit.text.length > 96 ? `${watchHit.text.slice(0, 96)}…` : watchHit.text}`),
            createElement('span', { style: { display: 'flex', flex: 'none' } }, ic('chev-r', true)),
          )
        : null,
      // 安全中心摘要
      createElement('div', { className: 'o4-sec' },
        createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px' } },
          createElement('div', { className: 'o4-shield' }, ic('shield')),
          createElement('div', { style: { flex: '1' } },
            createElement('div', { style: { fontSize: '14px', fontWeight: '600' } }, t2('secT')),
            createElement('div', { className: 'o4-sub', style: { margin: '2px 0 0' } }, t2('secSub'),
              audit !== null && audit.count7d > 0 ? ` · ${t2('lastBlocked')} ${audit.count7d}` : ''),
          ),
          createElement('button', { className: 'o4-btn ghost sm', onClick: () => setTab('sec') }, t2('tabSec'), ic('chev-r', true)),
        ),
        createElement('div', { className: 'o4-cells' },
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('gateLabel')), createElement('div', { className: `v${settings?.approvalOn === true ? ' on' : ''}` }, settings?.approvalOn === true ? t2('gateOn') : t2('gateOff'))),
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('tabAuto')), createElement('div', { className: 'v' }, autoMode)),
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('rateT')), createElement('div', { className: 'v mut' }, '750ms · ×2 · 30s')),
          createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('lastBlocked')), createElement('div', { className: 'v' }, String(audit?.count7d ?? 0))),
        ),
        createElement('div', { className: 'o4-proof' },
          ...[t2('proofNoTelemetry'), t2('proofNoCurl'), t2('proofFailClosed'), t2('proofClip'), t2('proofRel')].map((p) =>
            createElement('span', { key: p }, ic('check-c'), p)),
        ),
      ),
      // 更多(手风琴全部可用)
      createElement('div', null,
        createElement('div', { style: { fontSize: '12px', color: '#5F6873', margin: '2px 2px 8px' } }, t2('more')),
        accOpen === 'guide' ? createElement('div', { className: 'o4-card', style: { marginBottom: '8px' } },
          createElement('div', { className: 'o4-stat' }, createElement('span', null, '1 · ', t2('guideS1')), createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void copyText('npm i -g @jackwener/opencli').then((ok) => showToast(ok ? t2('copied') : t2('errReq'), ok)) } }, t2('copy'))),
          createElement('div', { className: 'o4-stat' }, createElement('span', null, '2 · ', t2('guideS2')), createElement('button', { className: 'o4-btn sm', disabled: starting, onClick: () => { void startDaemon() } }, starting ? '…' : t2('run'))),
          createElement('div', { className: 'o4-stat' }, createElement('span', null, '3 · ', t2('guideS3'))),
          createElement('div', { className: 'o4-note' }, 'DSH_OPENCLI_BIN / opencli.cmd(Windows pwsh)'),
        ) : null,
        accOpen === 'profile' ? createElement('div', { className: 'o4-card', style: { marginBottom: '8px' } },
          createElement('div', { style: { fontSize: '12px', color: '#9AA3AD', lineHeight: '1.8' } },
            t2('profileBody1'), createElement('br'), t2('profileBody2')),
        ) : null,
        createElement('div', { className: 'o4-acc', onClick: () => setAccOpen(accOpen === 'guide' ? null : 'guide') },
          createElement('b', null, t2('guide')), `—— ${t2('guideD')}`,
          createElement('span', { className: 'o4arr' }, accOpen === 'guide' ? t2('gateOff') : t2('detail'), accOpen === 'guide' ? ic('chev-d', true) : ic('chev-r', true))),
        createElement('div', { className: 'o4-acc', onClick: () => setAccOpen(accOpen === 'profile' ? null : 'profile') },
          createElement('b', null, t2('profileT')), `—— ${t2('profileD')}`,
          createElement('span', { className: 'o4arr' }, accOpen === 'profile' ? t2('gateOff') : t2('detail'), accOpen === 'profile' ? ic('chev-d', true) : ic('chev-r', true))),
        createElement('div', { className: 'o4-acc', onClick: () => { window.open(DSH_URL, '_blank') } },
          createElement('b', null, t2('jump')), `—— ${t2('jumpD')}`,
          createElement('span', { className: 'o4arr' }, t2('open'), ic('ext', true))),
      ),
      daemonOff && !loading
        ? createElement('div', { className: 'o4-diag bad', onClick: () => { void startDaemon() } },
            ic('alert', true), t2('depDaemon'),
            createElement('span', { className: 'o4arr' }, t2('fix'), ic('chev-r', true)),
          )
        : null,
    )
  }

  /* ── 命令 ── */
  const renderCommands = (): ReturnType<typeof createElement> => {
    const q = query.trim().toLowerCase()
    const filtered = (adapters ?? []).filter((a) => q.length === 0 || a.name.toLowerCase().includes(q) || a.commands.some((c) => c.toLowerCase().includes(q)) || (a.sample ?? '').toLowerCase().includes(q))
    return createElement('div', null,
      createElement('div', { style: { display: 'flex', gap: '9px', alignItems: 'center', marginBottom: '6px' } },
        createElement('div', { style: { flex: '1', display: 'flex', alignItems: 'center', gap: '8px', background: '#14171C', border: '1px solid #313845', borderRadius: '9px', padding: '0 12px' } },
          createElement('span', { style: { color: '#5F6873', display: 'flex' } }, ic('search', true)),
          createElement('input', { className: 'o4-in', style: { border: '0', padding: '8px 0' }, placeholder: t2('cmdSearch'), value: query, onChange: (e: { target: { value: string } }) => setQuery(e.target.value) }),
        ),
        createElement('span', { style: { fontSize: '11.5px', color: '#5F6873' } }, `${adapters?.length ?? 0} · ${(adapters ?? []).filter((a) => a.disabled !== true).length}`),
        createElement('button', { className: 'o4-btn ghost sm', title: t2('knowExp'), onClick: () => { void exportKnowledge() } }, ic('book', true), t2('knowExp')),
      ),
      createElement('div', { className: 'o4-note', style: { margin: '0 0 10px' } }, t2('cmdFmt')),
      createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        loading ? createElement('div', { className: 'o4-load' }, t2('loading')) : null,
        !loading && filtered.map((a) => {
          const detail = details[a.name]
          // 站点健康度徽章:degraded=琥珀"已知受损"(title 列 issues),notice=灰"注意";
          // unsupported 不渲染(本就不在目录);正常站不入表也不占位——不给"没有消息"付 UI 成本
          const h = healthOf(a.name)
          const hBadge = h !== null && h.status === 'degraded'
            ? createElement('span', { className: 'o4-bdg w', title: `${t2('healthIssueT')(h.updated)}\n${h.issues.join('\n')}` }, `⚠ ${t2('healthDegraded')}`)
            : h !== null && h.status === 'notice'
              ? createElement('span', { className: 'o4-bdg', title: `${t2('healthIssueT')(h.updated)}\n${h.issues.join('\n')}` }, t2('healthNotice'))
              : null
          return createElement('div', { key: a.name },
            createElement('div', { className: `o4-row${a.disabled === true ? ' o4-off' : ''}`, onClick: () => { void expandDetail(a.name) }, role: 'button', tabIndex: 0, onKeyDown: keyActivate },
              ava(a.name),
              createElement('div', { className: 'grow' },
                createElement('div', { className: 'o4-tt' }, a.name, ' ', a.commands.slice(0, 3).map((c) => createElement('span', { key: c, className: 'o4-bdg b', title: `site ${a.name} ${c} — 点击复制`, onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); fillInput(`site ${a.name} ${c}`) } }, c))),
                createElement('div', { className: 'o4-dd' }, t2('commandsN')(a.commandCount), a.disabled === true ? ' · disabled' : ''),
              ),
              hBadge,
              a.disabled === true ? null : createElement('span', { className: 'o4-bdg w' }, `write ${a.kinds.filter((k) => k === 'write').length}`),
              createElement('button', { className: 'o4-btn ghost sm', onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); void toggleDisable(a.name, a.disabled !== true) } }, a.disabled === true ? t2('enable') : t2('disable')),
            ),
            details[a.name] !== undefined
              ? createElement('div', { className: 'o4-card', style: { marginTop: '6px', padding: '8px 12px' } },
                  detail === undefined
                    ? createElement('div', { className: 'o4-load' }, t2('loading'))
                    : detail.ok
                      ? detail.commands.map((c) => {
                          const cmdText = `site ${a.name} ${c.name}`
                          const key = `${a.name}:${c.name}`
                          return createElement('div', { key: c.name, className: 'o4-qrow', title: `${cmdText}\n${c.description}`, onClick: () => { void copyCmd(key, cmdText) } },
                            createElement('span', null, c.name),
                            createElement('span', { className: 'o4-bdg', style: { marginLeft: '6px' } }, c.access),
                            createElement('span', { style: { color: '#5F6873', fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1' } }, c.description),
                            copied === key ? createElement('span', { className: 'o4-bdg b' }, t2('copied')) : createElement('span', { style: { color: '#5F6873', display: 'flex' } }, ic('copy', true)),
                          )
                        })
                      : createElement('div', { className: 'o4-load' }, detail.error ?? t2('errReq')),
                )
              : null,
          )
        }),
        !loading && filtered.length === 0 ? createElement('div', { className: 'o4-load' }, '—') : null,
      ),
    )
  }

  /* ── 自动化 ── */
  /** 一键巡圈(0.1.7 社媒雷达):默认清单串行 try-run(同域/登录态互踩最小化),逐站落状态。
   *  清单依据勘察:避开已知坏点(xhs search #2786/#2791、reddit 封锁 #2798/#2801)、优先免登录
   *  兜底(v2ex/juejin)+ 登录态主力(bilibili/weibo/zhihu/xhs feed);改清单=改这一个数组。 */
  // 0.2.0 C-H1+PF5:巡圈 2 泳道并行(同域必须串行:bilibili×2 在泳道 1、weibo×2 在泳道 2,
  // 跨域并行;governor maxConcurrency=2 约束下收益上限 ~2×);行按清单顺序先挂占位(ok=null
  // =跑中),完成就地回填;运行中按钮变「停止」,再点置取消标志——在途条完成即止,已完成部分保留
  const runSweep = async (): Promise<void> => {
    if (sweep.busy) { sweepCancelRef.current = true; return }
    sweepCancelRef.current = false
    const lines = [
      'site bilibili hot',
      'site bilibili feed',
      'site weibo hot',
      'site weibo feed --type following',
      'site zhihu hot',
      'site xiaohongshu feed',
      'site v2ex hot',
      'site juejin hot',
    ]
    const rows: Array<{ line: string; ok: boolean | null; text: string }> = lines.map((line) => ({ line, ok: null, text: '' }))
    setSweep({ busy: true, done: 0, total: lines.length, rows: [...rows] })
    const runOne = async (line: string): Promise<void> => {
      if (sweepCancelRef.current) { const i = rows.findIndex((x) => x.line === line); if (i >= 0) rows[i] = { line, ok: false, text: t2('sweepStop') }; return }
      const r = await rpc<{ ok?: boolean; text?: string; error?: string }>('try-run', { request: { line } } as unknown as Record<string, unknown>)
      // 信封解包(0.1.7 真机走查实抓):rpc 返回 {ok, value?} 信封——payload.ok 才是命令真伪;
      // 仅 transport 失败(信封 ok:false)才看信封 error。
      const v = r.value
      const ok = r.ok && v?.ok === true
      const i = rows.findIndex((x) => x.line === line)
      if (i >= 0) rows[i] = { line, ok, text: ok ? (v?.text ?? '').slice(0, 1200) : (v?.error ?? r.error?.message ?? '失败') }
      setSweep((prev) => ({ busy: true, done: prev.done + 1, total: lines.length, rows: [...rows] }))
    }
    const lane = (items: string[]): Promise<void> => items.reduce((p, line) => p.then(() => runOne(line)), Promise.resolve())
    await Promise.all([lane([lines[0]!, lines[1]!, lines[4]!, lines[6]!]), lane([lines[2]!, lines[3]!, lines[5]!, lines[7]!])])
    const cancelled = sweepCancelRef.current
    setSweep({ busy: false, done: lines.length, total: lines.length, rows })
    showToast(cancelled ? t2('sweepStop') : `${t2('sweepDone')(rows.filter((r) => r.ok === true).length, rows.length)}`, !cancelled)
  }

  const renderAutomation = (): ReturnType<typeof createElement> => {
    // 批量管理:来源过滤只作用于显示(列表与全选范围),不动选中集本身
    const filteredSchedules = schedSrc === 'all' ? schedules : schedules.filter((s) => s.source === schedSrc)
    // 效率账单(0.1.7 情绪价值):stats 聚合——成功采集折算省时(口径:人工逐一刷新约 3 分钟/次,
    // 估算值如实标注,不虚报精确性);连败任务计数来自 history 头部连续失败
    const agg = schedules.reduce((acc, s) => {
      if (s.stats !== undefined) { acc.ok += s.stats.ok; acc.fail += s.stats.fail }
      // 连败任务计数:优先 failRunStreak 真值(0.1.8 ②),旧数据回退 history 头部(窗口顶死 3)
      let streak: number
      if (s.failRunStreak !== undefined) streak = s.failRunStreak
      else { streak = 0; for (const r of s.history ?? []) { if (r.ok === true) break; if (r.skip === true) continue; streak += 1 } }
      if (streak >= 2) acc.stuck += 1
      return acc
    }, { ok: 0, fail: 0, stuck: 0 })
    const savedMin = agg.ok * 3
    const savedText = savedMin >= 60 ? `${Math.floor(savedMin / 60)} 小时 ${savedMin % 60} 分钟` : `${savedMin} 分钟`
    const allSel = filteredSchedules.length > 0 && filteredSchedules.every((s) => schedSel.has(s.id))
    // 全选/反选:未全中→全选可见项;已全中→整组反选(清空)
    const toggleSelAll = (): void => {
      setSchedSel((prev) => {
        const next = new Set(prev)
        for (const s of filteredSchedules) { if (allSel) { next.delete(s.id) } else { next.add(s.id) } }
        return next
      })
    }
    return createElement('div', null,
      // 效率账单卡(0.1.7 情绪价值):stats 聚合 + 省时折算(估算口径如实标注)——
      // 「你让 agent 跑了多少采集、省了多少刷站时间」第一次有处可见
      (agg.ok + agg.fail) > 0 ? createElement('div', { className: 'o4-card', style: { marginBottom: '10px', borderColor: 'rgba(74,159,255,.35)' } },
        createElement('div', { className: 'o4-h3' }, ic('activity', true), t2('billT')),
        createElement('div', { className: 'o4-sub' }, (t2('billLine') as unknown as (n: number, m: number, t: string) => string)(schedules.length, agg.ok, savedText),
          agg.fail > 0 ? ` · ${t2('billFail')(agg.fail)}` : '', agg.stuck > 0 ? ` · ${t2('billStuck')(agg.stuck)}` : ''),
      ) : null,
      // 一键巡圈卡(0.1.7 社媒雷达):默认清单 8 条 read-only 串行 try-run(避开已知坑:
      // xhs search 坏走 feed、reddit 封锁不入列),逐站落状态就地渲染简报;深度交叉分析
      // 走 agent(SKILL.md「一键巡圈」配方)+ 可选 kb_note 沉淀/notify 推送
      createElement('div', { className: 'o4-card', style: { marginBottom: '10px' } },
        createElement('div', { className: 'o4-h3' },
          createElement('span', { className: 'o4-miniico' }, ic('search', true)), t2('sweepT'),
          createElement('span', { className: 'rt' }, createElement('button', { className: 'o4-btn sm', onClick: () => { void runSweep() } }, sweep.busy ? `${t2('sweepStop')} ${sweep.done}/${sweep.total}` : t2('sweepGo'))),
        ),
        createElement('div', { className: 'o4-sub' }, t2('sweepSub')),
        sweep.rows.length > 0 ? createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' } },
          ...sweep.rows.map((row, i) => createElement('div', { key: i, onClick: () => setSweepOpen(sweepOpen === i ? null : i), style: { cursor: row.text.length > 0 ? 'pointer' : 'default' }, role: row.text.length > 0 ? 'button' : undefined, tabIndex: row.text.length > 0 ? 0 : undefined, onKeyDown: row.text.length > 0 ? keyActivate : undefined },
            createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
              createElement('span', { className: `o4-bdg${row.ok === null ? '' : (row.ok ? ' b' : ' w')}` }, row.ok === null ? '…' : (row.ok ? '✓' : '✗')),
              createElement('span', { style: { fontFamily: 'ui-monospace,Consolas,monospace', fontSize: '11px', color: '#79B7FF' } }, row.line),
            ),
            row.text.length > 0 ? createElement('div', { style: { fontFamily: 'ui-monospace,Consolas,monospace', fontSize: '10.5px', color: 'rgba(249,250,251,.65)', whiteSpace: 'pre-wrap', maxHeight: sweepOpen === i ? 'none' : '110px', overflow: 'hidden', marginTop: '2px', padding: '4px 8px', background: '#14171C', borderRadius: '8px' } }, row.text.slice(0, sweepOpen === i ? 1200 : 420)) : null,
          )),
          createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void copyText(sweep.rows.map((r) => `## ${r.line}\n${r.text}`).join('\n\n')).then((ok) => showToast(ok ? t2('copied') : t2('errReq'), ok)) } }, t2('copy')),
        ) : null,
      ),
      // 追更一等公民(0.2.0 G):SKILL.md 追更配方的面板化——三条免参数关注流配方
      // (manifest 实取核实:bilibili feed 不传 uid=关注时间线/weibo feed --type following/
      // twitter device-follow),点击填入下方创建表单,watch/可见性/静默在表单再调;
      // 知乎逐人拉参数形态逐站不同,保持 SKILL.md agent 配方路径(不对产品 UI 猜参数名)
      createElement('div', { className: 'o4-card', style: { marginBottom: '10px' } },
        createElement('div', { className: 'o4-h3' },
          createElement('span', { className: 'o4-miniico' }, ic('alert', true)), t2('followT')),
        createElement('div', { className: 'o4-sub' }, t2('followSub')),
        createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' } },
          ...([
            [t2('followBili'), 'site bilibili feed'],
            [t2('followWeibo'), 'site weibo feed --type following'],
            [t2('followTwitter'), 'site twitter device-follow'],
          ] as Array<[string, string]>).map(([label, cmd]) =>
            createElement('div', { key: cmd, className: 'o4-qrow', role: 'button', tabIndex: 0, onKeyDown: keyActivate, onClick: () => { setSchedSite(cmd); setSchedCron('0 9,13,19 * * *'); showToast(t2('followSub'), true) } },
              label, createElement('span', { className: 'mono' }, cmd), createElement('span', { className: 'o4arr', style: { color: '#5F6873', display: 'flex' } }, ic('chev-r', true)),
            )),
        ),
      ),
      // 账号数据早报(0.2.1 P0,12月爆发点1:内容变现浪潮的数据回流半边)——创作者后台
      // 零参命令面板化(manifest 实取:xiaohongshu creator-stats/creator-notes-summary、
      // bilibili me、toutiao articles 均无必填参数;bilibili creator-stats 需 bvid*、
      // douyin stats 需作品 id,保持 SKILL.md agent 配方路径,不对产品 UI 猜参数)。
      // cron 每日一次早间,增量经快照 diff 自动汇进每日 digest 聚合早报
      createElement('div', { className: 'o4-card', style: { marginBottom: '10px' } },
        createElement('div', { className: 'o4-h3' },
          createElement('span', { className: 'o4-miniico' }, ic('alert', true)), t2('acctT')),
        createElement('div', { className: 'o4-sub' }, t2('acctSub')),
        createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '8px' } },
          ...([
            [t2('acctXhs'), 'site xiaohongshu creator-stats'],
            [t2('acctXhsSum'), 'site xiaohongshu creator-notes-summary'],
            [t2('acctBili'), 'site bilibili me'],
            [t2('acctToutiao'), 'site toutiao articles'],
          ] as Array<[string, string]>).map(([label, cmd]) =>
            createElement('div', { key: cmd, className: 'o4-qrow', role: 'button', tabIndex: 0, onKeyDown: keyActivate, onClick: () => { setSchedSite(cmd); setSchedCron('0 9 * * *'); showToast(t2('acctSub'), true) } },
              label, createElement('span', { className: 'mono' }, cmd), createElement('span', { className: 'o4arr', style: { color: '#5F6873', display: 'flex' } }, ic('chev-r', true)),
            )),
        ),
      ),
      createElement('div', { className: 'o4-card' },
        createElement('div', { className: 'o4-h3' },
          createElement('span', { className: 'o4-miniico' }, ic('clock', true)), t2('autoT'),
          createElement('span', { className: 'rt' }, createElement('button', { className: 'o4-btn sm', onClick: () => fillInput('') }, ic('plus', true), t2('autoNew'))),
        ),
        createElement('div', { className: 'o4-sub' }, t2('autoSub')),
        !daemonUp ? createElement('div', { className: 'o4-diag bad', style: { marginBottom: '9px' }, onClick: () => { void startDaemon() } }, ic('alert', true), t2('depDaemon'), createElement('span', { className: 'o4arr' }, t2('fix'), ic('chev-r', true))) : null,
        // 0.2.0 D-H6:常用项单行(命令/cron/可见性/创建),高级项(watch/静默/profile)默认收起;
        // profile 长说明改短文案(0.2.0 D-L7,原文 200+ 字塞 title 触屏不可见)
        createElement('div', { style: { display: 'flex', gap: '8px', marginBottom: advOpen ? '6px' : '10px', flexWrap: 'wrap' } },
          createElement('input', { className: 'o4-in', placeholder: 'site zhihu hot', value: schedSite, onChange: (e: { target: { value: string } }) => setSchedSite(e.target.value) }),
          createElement('input', { className: 'o4-in mono', style: { maxWidth: '110px' }, placeholder: 'cron', value: schedCron, onChange: (e: { target: { value: string } }) => setSchedCron(e.target.value) }),
          visSelect(schedVis, (v) => setSchedVis(v), { maxWidth: '150px' }),
          createElement('button', { className: 'o4-btn sm', disabled: schedBusy, onClick: () => { void addSchedule() } }, t2('create')),
          createElement('button', { className: 'o4-btn ghost sm', title: t2('advTip'), onClick: () => setAdvOpen(!advOpen) }, (advOpen ? '▾ ' : '▸ ') + t2('advT')),
        ),
        advOpen ? createElement('div', { style: { display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' } },
          createElement('input', { className: 'o4-in', style: { maxWidth: '172px' }, placeholder: '🔔 watch 关键词', title: '逗号分隔,命中即通知', value: schedWatch, onChange: (e: { target: { value: string } }) => setSchedWatch(e.target.value) }),
          createElement('input', { className: 'o4-in mono', style: { maxWidth: '150px' }, placeholder: t2('qhPh'), title: t2('qhTitle'), value: schedQuiet, onChange: (e: { target: { value: string } }) => setSchedQuiet(e.target.value) }),
          createElement('input', { className: 'o4-in mono', style: { maxWidth: '140px' }, placeholder: t2('profPh'), title: t2('profShort'), value: schedProfile, onChange: (e: { target: { value: string } }) => setSchedProfile(e.target.value) }),
        ) : null,
        // 0.2.0 C-H7:cron 本地校验 + 下次执行实时预览(提交前提示,服务端仍是权威)
        schedCron.trim().length > 0 && !cronValid(schedCron)
          ? createElement('div', { className: 'o4-note', style: { color: '#FF6B63', marginTop: '4px' } }, t2('cronBad'))
          : (schedCron.trim().length > 0 && (() => { const nf = nextCronFire(schedCron); return nf === null ? null : createElement('div', { className: 'o4-note', style: { marginTop: '4px' } }, `${t2('cronNext')} ${nf.toLocaleString(lang === 'en' ? 'en-US' : 'zh-CN')}`) })()),
        // 通知通道节(D):平台下拉+URL+保存+测试(与 ctl notify set/test 同链);模板输入
        // 仅通用平台生效(平台预设请求形状固定,模板被忽略——占位符值级 JSON 注入)
        createElement('div', { style: { display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'center' } },
          createElement('select', { className: 'o4-in', style: { maxWidth: '108px' }, value: nfPlatform, onChange: (e: { target: { value: string } }) => setNfPlatform(e.target.value) },
            ...([['feishu', '飞书'], ['dingtalk', '钉钉'], ['wecom', '企业微信'], ['telegram', 'Telegram'], ['generic', '通用']] as Array<[string, string]>).map(([v, label]) => createElement('option', { key: v, value: v }, label))),
          // 0.2.0 A-M15:URL 可含钉钉加签 secret 等凭据——password 型默认遮蔽,显隐切换
          createElement('input', { className: 'o4-in mono', style: { flex: '1', minWidth: '160px' }, type: nfShow ? 'text' : 'password', placeholder: t2('nfUrlPh'), value: nfUrl, onChange: (e: { target: { value: string } }) => setNfUrl(e.target.value) }),
          createElement('button', { className: 'o4-btn ghost sm', title: nfShow ? t2('nfHide') : t2('nfShow'), onClick: () => setNfShow(!nfShow) }, nfShow ? t2('nfHide') : t2('nfShow')),
          createElement('input', { className: 'o4-in mono', style: { flex: '1', minWidth: '180px' }, placeholder: t2('nfTplPh'), title: t2('nfTplTip'), value: nfTpl, onChange: (e: { target: { value: string } }) => setNfTpl(e.target.value) }),
          createElement('button', { className: 'o4-btn sm', disabled: nfBusy || nfUrl.trim().length === 0, onClick: () => { void saveNotify() } }, t2('nfSave')),
          createElement('button', { className: 'o4-btn ghost sm', disabled: nfBusy, onClick: () => { void testNotify() } }, t2('nfTest')),
        ),
        // 推送通道节(0.1.4 候选 1):Bark/ntfy/Pushover——凭据独立字段或写在服务器 URL path
        // (保存后由归一层拆出,URL 以无凭据形态落盘);保存后回显遮蔽摘要,完整凭据不回显
        createElement('div', { style: { display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap', alignItems: 'center' } },
          createElement('select', { className: 'o4-in', style: { maxWidth: '108px' }, value: nfPushType, onChange: (e: { target: { value: string } }) => setNfPushType(e.target.value) },
            createElement('option', { value: '' }, t2('nfPushSel')),
            createElement('option', { value: 'bark' }, 'Bark'),
            createElement('option', { value: 'ntfy' }, 'ntfy'),
            createElement('option', { value: 'pushover' }, 'Pushover')),
          ...(nfPushType === '' ? [] : [
            createElement('input', { key: 'srv', className: 'o4-in mono', style: { flex: '1', minWidth: '150px' }, placeholder: (t2('nfServerPh') as unknown as (t: string) => string)(nfPushType), value: nfPushServer, onChange: (e: { target: { value: string } }) => setNfPushServer(e.target.value) }),
            createElement('input', { key: 'cred', className: 'o4-in mono', style: { flex: '1', minWidth: '150px' }, placeholder: (t2('nfCredPh') as unknown as (t: string) => string)(nfPushType), value: nfPushCred, onChange: (e: { target: { value: string } }) => setNfPushCred(e.target.value) }),
            createElement('input', { key: 'extra', className: 'o4-in mono', style: { flex: '1', minWidth: '130px' }, placeholder: (t2('nfExtraPh') as unknown as (t: string) => string)(nfPushType), value: nfPushExtra, onChange: (e: { target: { value: string } }) => setNfPushExtra(e.target.value) }),
            createElement('button', { key: 'save', className: 'o4-btn sm', disabled: nfBusy, onClick: () => { void savePushNotify() } }, t2('nfSave')),
          ]),
        ),
        // 已配通道回显(遮蔽摘要):凭据只出尾 4 位,完整凭据/URL path 不回显
        createElement('div', { className: 'o4-sub', style: { marginBottom: '10px' } },
          `${t2('nfEcho')}:${nfEcho === null ? '…' : nfEcho.length > 0 ? ` ${nfEcho.join(' · ')}` : ` ${t2('nfEchoNone')}`}`),
        // 批量操作条:全选/反选 + 来源过滤常驻;批量启用/停用仅在有选中(>0)时出现
        createElement('div', { style: { display: 'flex', gap: '8px', marginBottom: '10px', alignItems: 'center', flexWrap: 'wrap' } },
          createElement('input', { type: 'checkbox', title: t2('batchSelect'), checked: allSel, onChange: toggleSelAll, style: { accentColor: '#4A9EFF', cursor: 'pointer', margin: '0', flex: 'none' } }),
          createElement('select', { className: 'o4-in', style: { maxWidth: '132px', flex: 'none', padding: '4px 8px', fontSize: '11.5px' }, title: t2('batchFilter'), value: schedSrc, onChange: (e: { target: { value: string } }) => { setSchedSrc(e.target.value as typeof schedSrc); if (schedSel.size > 0) { setSchedSel(new Set()); showToast(t2('selCleared'), true) } } },
            createElement('option', { value: 'all' }, `${t2('batchFilter')}:${t2('nfLevelAll')}`),
            ...(['agent', 'chat', 'panel', 'ctl'] as const).map((src) => createElement('option', { key: src, value: src }, `${t2('batchFilter')}:${src}`))),
          schedSel.size > 0 ? createElement('span', { className: 'o4-bdg b' }, String(schedSel.size)) : null,
          // 0.2.0 D-L8:批量按钮常驻(选中为 0 时 disabled)——条件插入导致布局跳变
          createElement('button', { className: 'o4-btn ghost sm', disabled: schedBatchBusy || schedSel.size === 0, onClick: () => { void batchToggle(true) } }, t2('batchEnable')),
          createElement('button', { className: 'o4-btn ghost sm', disabled: schedBatchBusy || schedSel.size === 0, onClick: () => { void batchToggle(false) } }, t2('batchDisable')),
        ),
        createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
          filteredSchedules.length === 0 ? createElement('div', { className: 'o4-load' }, '—') : null,
          filteredSchedules.map((s) => {
            const hist = s.history ?? []
            const dots = [0, 1, 2, 3, 4].map((i) => {
              const h = hist[i]
              // 静默失败(真实性判定拦截,exit 0 但内容无效)用琥珀区分硬失败(红)
              const cls = h === undefined ? ' n' : h.ok ? '' : h.summary.includes('静默失败') || h.summary.includes('⚠') ? ' w' : ' f'
              return createElement('span', { key: i, className: `o4-hp${cls}`, title: h?.summary ?? '' })
            })
            const okN = hist.filter((h) => h.ok).length
            return createElement('div', { key: s.id, className: 'o4-row' },
              createElement('input', { type: 'checkbox', checked: schedSel.has(s.id), onChange: () => toggleSel(s.id), style: { accentColor: '#4A9EFF', cursor: 'pointer', margin: '0', flex: 'none' } }),
              ava(s.site.replace('site ', '').split(/\s+/)[0]),
              createElement('div', { className: 'grow', style: { minWidth: '140px' } },
                createElement('div', { className: 'o4-tt' }, s.site),
                s.watch !== undefined ? createElement('div', { className: 'o4-bdg w', style: { marginTop: '3px', display: 'inline-flex' } }, `🔔 ${s.watch}`) : null,
              ),
              createElement('span', { className: 'o4-hpts' }, dots),
              createElement('button', { className: 'o4-sw' + (s.enabled ? ' on' : ''), title: s.enabled ? 'enabled' : 'disabled', onClick: () => { void toggleSchedule(s.id, !s.enabled) } }),
              createElement('div', { className: 'meta' },
                createElement('span', { className: 'o4-cron' }, s.cron),
                // 任务健康面(0.1.7 C1):累计成功率(stats,≥3 次才显示——样本太小不虚报)+
                // 连败 chip(history 头部连续失败≥2,跳过行不计入连败但会打断计数链)+
                // 坏站徽章(实时 healthOf,degraded 才亮——与命令页同款口径)
                s.stats !== undefined && s.stats.ok + s.stats.fail >= 3
                  ? createElement('span', { className: 'o4-bdg', title: `${t2('statsSince')}${s.stats.since}` }, `${t2('okRate')} ${Math.round((s.stats.ok / (s.stats.ok + s.stats.fail)) * 100)}% (${s.stats.ok}/${s.stats.ok + s.stats.fail})`)
                  : null,
                (() => {
                  // 连败真值(0.1.8 ②):failRunStreak 持久字段不受 history 窗口(3 条)顶死;
                  // 旧数据无字段回退 history 头部计算(跳过不计入连败但会打断计数链)
                  let streak: number
                  if (s.failRunStreak !== undefined) streak = s.failRunStreak
                  else { streak = 0; for (const r of hist) { if (r.ok === true) break; if (r.skip === true) continue; streak += 1 } }
                  // 0.2.0 D-M13:任务行诊断注记展开开关(徽章可点,注记行内可见——title 悬停触屏/键盘不可见)
                })(),
                (() => {
                  const siteName = s.site.replace(/^\s*site\s+/i, '').trim().split(/\s+/)[0] ?? ''
                  const hh = healthOf(siteName)
                  return hh !== null && hh.status === 'degraded'
                    ? createElement('span', { className: 'o4-bdg w', title: `${t2('healthIssueT')(hh.updated)}\n${hh.issues.join('\n')}`, style: { cursor: 'pointer' }, onClick: () => setNoteId(noteId === s.id ? null : s.id) }, `⚠ ${t2('healthDegraded')}`)
                    : null
                })(),
                createElement('span', null, `${t2('last')} ${hist[0]?.at?.slice(5, 16) ?? '—'}`,
                  // verdict 真实着色:空史不挂符号;有失败全红 ✗;有成功绿 ✓——此前恒亮 ✓,
                  // 与时间线红失败行同屏自相矛盾(2026-10-08 界面逐项检查发现)
                  createElement('span', { style: { color: hist.length === 0 ? 'inherit' : (okN > 0 ? '#34C759' : '#FF6B63') } },
                    ` · ${okN}/${hist.length || 0}${hist.length === 0 ? '' : (okN > 0 ? ' ✓' : ' ✗')}`)),
                createElement('span', { className: 'o4-bdg b' }, t2('retryN')(s.retry ?? 3)),
                createElement('span', { className: 'o4-bdg' }, s.notify === false ? t2('notifyOff') : t2('notifyOn')),
                // 0.4.7 B3:通知级别下拉(quiet=只推命中/变化/失败;all=例行也推)——同一幂等链改档
                createElement('select', { className: 'o4-in', style: { maxWidth: '86px', padding: '1px 4px', fontSize: '11px' }, title: t2('nfLevelTip'), value: s.notifyLevel ?? 'all', onChange: (e: { target: { value: string } }) => { void patchSchedule(s, { notifyLevel: e.target.value }) } },
                  createElement('option', { value: 'all' }, `${t2('nfLevel')}:${t2('nfLevelAll')}`),
                  createElement('option', { value: 'quiet' }, `${t2('nfLevel')}:${t2('nfLevelQuiet')}`)),
                // 0.4.7 B2:静默窗下拉(预设+自定义现值+关;窗内暂存出窗合并)
                createElement('select', { className: 'o4-in', style: { maxWidth: '132px', padding: '1px 4px', fontSize: '11px' }, title: t2('qhTip'), value: s.quietHours ?? '', onChange: (e: { target: { value: string } }) => { void patchSchedule(s, { quietHours: e.target.value === '' ? 'off' : e.target.value }) } },
                  createElement('option', { value: '' }, `${t2('qhLabel')}:${t2('qhOff')}`),
                  ...[...new Set([...QH_PRESETS, ...(s.quietHours !== undefined ? [s.quietHours] : [])])].map((q) => createElement('option', { key: q, value: q }, `${t2('qhLabel')} ${q}`))),
                // C5 可见性档位下拉(同一幂等链改档;默认=既有行为零变化)
                visSelect(s.visibility ?? 'always-visible', (v) => { void patchSchedule(s, { visibility: v }) }, { maxWidth: '150px', padding: '1px 4px', fontSize: '11px' }),
                ...(s.source !== undefined ? [createElement('span', { className: 'o4-bdg', title: t2('nfSrcTip')(s.source) }, s.source)] : []),
                ...(s.profile !== undefined ? [createElement('span', { className: 'o4-bdg b', title: t2('profTip')(s.profile) }, `👤 ${s.profile}`)] : []),
                createElement('span', { style: { flex: '1' } }),
                createElement('button', { className: 'o4-btn ghost sm', disabled: runNowId === s.id, onClick: () => { void runScheduleNow(s.id) } }, runNowId === s.id ? t2('running2') : t2('runNow')),
                createElement(DiffToggle, { id: s.id, lang, label: t2('diffT') }),
                createElement(TimelineToggle, { id: s.id, lang, label: t2('timeline'), site: s.site }),
                createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void exportSnapshotsUi(s.id) } }, t2('csvT')),
                // 0.2.0 A-H3:两步删除——首点武装(3s 自动还原),再点才执行
                createElement('button', { className: 'o4-btn ghost sm', style: delArm === s.id ? { borderColor: '#FF6B63', color: '#FF6B63' } : undefined, onClick: () => { if (delArm === s.id) { void removeSchedule(s.id) } else { setDelArm(s.id); window.setTimeout(() => setDelArm((cur) => (cur === s.id ? null : cur)), 3000) } } }, delArm === s.id ? t2('delConfirm') : t2('del')),
              ),
              // 0.2.0 D-M13:诊断从 title 悬停升级为可点开的行内注记(触屏/键盘不可见问题;
              // 连败说明 + 受损原因两处 title 的内容在此展开,再点徽章收起)
              noteId === s.id ? createElement('div', { className: 'o4-note', style: { marginTop: '2px', whiteSpace: 'pre-wrap' } }, (() => {
                const siteName = s.site.replace(/^\s*site\s+/i, '').trim().split(/\s+/)[0] ?? ''
                const hh = healthOf(siteName)
                const parts: string[] = [t2('failStreakTip')]
                if (hh !== null && hh.status === 'degraded') parts.unshift(`${t2('healthIssueT')(hh.updated)}\n${hh.issues.map((x) => `· ${x}`).join('\n')}`)
                return parts.join('\n')
              })()) : null,
                          )
          }),
        ),
        createElement('div', { className: 'o4-note' }, t2('v4host')),
      ),
      // 运行轨迹:browser 命令全量 JSONL 落盘的时间线(轨迹回放,模块级组件经 props 拿 lang)
      createElement(TracePanel, { lang }),
      // 结果收件箱(0.1.4 候选 5):run 级条目+已读/归档(点开详情即标已读;归档沉底可回看)
      createElement(InboxPanel, { lang }),
      // 事件历史:events-get 跨会话历史面——内存 30 条 ingest 之外,重启后仍可回看
      createElement(EventsPanel, { lang }),
      createElement('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: '12px' } },
        createElement('div', { className: 'o4-card' },
          createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('rec', true)), t2('recT')),
          createElement('div', { className: 'o4-sub' }, t2('recSub')),
          createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
            recordings.map((rec) => createElement('div', { key: rec.id, className: 'o4-row' },
              createElement('div', { className: 'grow' },
                createElement('div', { className: 'o4-tt' }, rec.name),
                createElement('div', { className: 'o4-dd' }, (t2('recSteps') as unknown as (n: number) => string)(rec.steps.length) + ' · ' + (rec.steps[0] ?? '')),
              ),
              createElement('label', { title: t2('skipDecorTip'), style: { display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#5F6873', flex: 'none', cursor: 'pointer' } },
                createElement('input', { type: 'checkbox', checked: skipDecor, onChange: () => setSkipDecor(!skipDecor), style: { accentColor: '#4A9EFF', margin: '0' } }), t2('skipDecor')),
              createElement('button', { className: 'o4-btn ghost sm', disabled: replayState?.id === rec.id, onClick: () => { void replayRecording(rec.id) } }, replayState?.id === rec.id ? `${t2('replay')} ${replayState.done}/${replayState.total}` : t2('replay')),
              createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void promoteRecording(rec.id) } }, '→'),
            )),
          ),
          isRec
            ? createElement('div', { style: { marginTop: '9px', display: 'flex', gap: '6px', flexWrap: 'wrap' } },
                createElement('input', { className: 'o4-in', style: { maxWidth: '150px' }, placeholder: t2('recName'), value: recName, onChange: (e: { target: { value: string } }) => setRecName(e.target.value) }),
                createElement('input', { className: 'o4-in', style: { maxWidth: '190px' }, placeholder: t2('recStep'), value: recSteps[recSteps.length - 1] ?? '', onChange: (e: { target: { value: string } }) => setRecSteps([...recSteps.slice(0, -1), e.target.value]) }),
                createElement('button', { className: 'o4-btn ghost sm', onClick: () => setRecSteps([...recSteps, '']) }, t2('recAdd')),
                createElement('button', { className: 'o4-btn sm', onClick: () => { setIsRec(false) } }, t2('recStop')),
              )
            : createElement('div', { style: { marginTop: '9px' } }, createElement('button', { className: 'o4-btn ghost sm', onClick: () => { setIsRec(true); setRecSteps([]) } }, ic('rec', true), t2('recStart'))),
        ),
        createElement('div', { className: 'o4-card' },
          createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('layers', true)), t2('assetT')),
          createElement('div', { className: 'o4-sub' }, t2('assetSub')),
          createElement('div', { style: { display: 'flex', gap: '7px', marginBottom: '9px' } },
            // 0.2.0 D-L11:300ms 防抖(此前 ≥2 字符逐键发 RPC)
            createElement('input', { className: 'o4-in', placeholder: t2('assetSearch'), onChange: (e: { target: { value: string } }) => { const q = e.target.value; if (assetDebounceRef.current !== undefined) window.clearTimeout(assetDebounceRef.current); assetDebounceRef.current = window.setTimeout(() => { if (q.length >= 2) void searchAssets(q) }, 300) } }),
            createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void loadScripts() } }, t2('browse')),
          ),
          createElement('div', { className: 'o4-cells', style: { gridTemplateColumns: 'repeat(3,1fr)' } },
            createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('builtinT')), createElement('div', { className: 'v' }, String(scripts?.length ?? '—'))),
            createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('recipes')), createElement('div', { className: 'v' }, String(assetHits?.length ?? '—'))),
            createElement('div', { className: 'o4-cell' }, createElement('div', { className: 'l' }, t2('rulepacks')), createElement('div', { className: 'v' }, '—')),
          ),
        ),
      ),
    )
  }

  /* ── 安全与设置 ── */
/** 插件自检卡:工具点名/入口在线/更新检查——'装上没效果'3 秒可见。 */
function SelfCheckCard(props: { sc: SelfCheckResult4; lang: Lang }): ReturnType<typeof createElement> {
  const { sc, lang } = props
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  const entryLabel: Record<string, string> = { 'panel-rpc': tt('scPanel'), 'ctl-inbox': tt('scCtl'), daemon: tt('scDaemon') }
  const toolOk = sc.tools.filter((t) => t.registered).length
  const updColor = sc.updateAvailable === true ? '#FF9F0A' : '#34C759'
  // 0.2.0 D-M2:复制升级命令此前 .then(() => {}) 零反馈(违背全面板「复制必有 copied」模式)
  const [upCopied, setUpCopied] = useState(false)
  return createElement('div', { className: 'o4-card', style: { marginBottom: '12px' } },
    createElement('div', { className: 'o4-h3' },
      createElement('span', { className: 'o4-miniico' }, ic('shield', true)), tt('scTitle'),
      createElement('span', { style: { marginLeft: 'auto', fontSize: '11px', color: updColor } },
        sc.updateAvailable === true ? tt('scUpdate')(sc.latestVersion ?? '') : tt('scCurrent')(sc.currentVersion))),
    createElement('div', { className: 'o4-sub' }, tt('scSub')),
    // 工具点名:全部注册=绿一行;有让位=琥珀列名
    createElement('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '8px 0' } },
      sc.conflicts.length > 0
        ? createElement('span', { className: 'o4-bdg', style: { color: '#FF9F0A' } }, tt('scConflict')(sc.conflicts.length) + ': ' + sc.conflicts.join(', '))
        : createElement('span', { className: 'o4-bdg', style: { color: '#34C759' } }, '✓ ' + tt('scTools')(toolOk)),
      ...sc.entries.map((e) => createElement('span', { key: e.name, className: 'o4-bdg', style: { color: e.ok ? '#34C759' : '#FF6B63' } },
        `${e.ok ? '✓' : '✗'} ${entryLabel[e.name] ?? e.name}`)),
    ),
    // 更新绕行(#10869):一键复制升级命令——绝不自动执行
    sc.updateAvailable === true && sc.upgradeCmd !== undefined
      ? createElement('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', marginTop: '6px' } },
          createElement('code', { style: { flex: '1', fontSize: '11px', color: '#8E8E93', wordBreak: 'break-all' } }, sc.upgradeCmd),
          createElement('button', { className: 'o4-btn ghost sm', title: tt('scUpgradeTip'), onClick: () => { void navigator.clipboard.writeText(sc.upgradeCmd ?? '').then(() => { setUpCopied(true); window.setTimeout(() => setUpCopied(false), 1400) }).catch(() => {}) } }, ic('copy', true), upCopied ? tt('copied') : tt('csvT')),
        )
      : null,
  )
}

  const renderSecurity = (): ReturnType<typeof createElement> => {
    const modes: Array<[string, string, IconName]> = [
      ['read-only', t2('modeReadOnly'), 'activity'],
      ['standard', t2('modeStandard'), 'shield'],
      ['autonomous', t2('modeAuto'), 'zap'],
      ['unrestricted', t2('modeUnres'), 'alert'],
    ]
    const diagText = `bin: ${status?.bin ?? '—'} | version: ${status?.version ?? '—'} | mode: ${autoMode} | approval: ${settings?.approvalOn === true ? 'on' : 'off'} | daemon: ${daemonUp ? 'running' : 'down'}`
    return createElement('div', null,
      selfCheck !== null ? createElement(SelfCheckCard, { sc: selfCheck as unknown as SelfCheckResult4, lang }) : null,
      // 0.2.0 D-L15+M17:审计明细落安全 tab(此前 auditT/auditEmpty/auditN 文案已备但从未渲染,
      // hero 只有 7d 计数且安全侧「最近拦截」名不符实)——明细在此,名符其实
      createElement('div', { className: 'o4-card' },
        createElement('div', { className: 'o4-h3' }, ic('shield', true), t2('auditT')),
        audit === null
          ? createElement('div', { className: 'o4-sub' }, t2('loading'))
          : (audit.items ?? []).length === 0
            ? createElement('div', { className: 'o4-sub' }, t2('auditEmpty'))
            : createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px' } },
                ...(audit.items ?? []).slice(0, 20).map((it, i) => createElement('div', { key: `${it.at}-${i}`, style: { display: 'flex', gap: '8px', alignItems: 'baseline', fontSize: '11.5px', minWidth: 0 } },
                  createElement('span', { className: 'mono', style: { color: '#5F6873', flex: 'none' } }, it.at.slice(5, 16).replace('T', ' ')),
                  createElement('span', { className: 'mono', style: { color: '#79B7FF', flex: 'none' } }, it.command.length > 40 ? `${it.command.slice(0, 40)}…` : it.command),
                  createElement('span', { style: { color: 'rgba(249,250,251,.65)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, it.reason),
                )),
                createElement('div', { className: 'o4-note' }, (t2('auditN') as unknown as (n: number) => string)(audit.count7d)),
              ),
      ),
      createElement('div', { className: 'o4-sec' },
        createElement('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '12px' } },
          createElement('div', { className: 'o4-shield' }, ic('shield')),
          createElement('div', { style: { flex: '1' } },
            createElement('div', { style: { fontSize: '14px', fontWeight: '600' } }, t2('gateLabel')),
            createElement('div', { className: 'o4-sub', style: { margin: '3px 0 0' } }, t2('gateDesc')),
          ),
          createElement('div', { style: { textAlign: 'center' } },
            createElement('button', { className: `o4-sw${settings?.approvalOn === true ? ' on' : ''}`, style: { transform: 'scale(1.12)' }, onClick: () => { void setApproval(!(settings?.approvalOn === true)) } }),
            createElement('div', { style: { fontSize: '10px', color: settings?.approvalOn === true ? '#34C759' : '#5F6873', marginTop: '4px' } }, settings?.approvalOn === true ? t2('gateOnLabel') : t2('gateOffLabel')),
          ),
        ),
        createElement('div', { className: 'o4-modes' },
          modes.map(([m, desc, icon]) => createElement('div', { key: m, className: `o4-mode${autoMode === m ? ' on' : ''}`, onClick: () => { void setMode(m) }, role: 'button', tabIndex: 0, onKeyDown: keyActivate },
            createElement('span', { className: 'mi' }, ic(icon as IconName, true), createElement('b', null, m)),
            createElement('span', null, desc),
            createElement('span', { className: 'o4-mchk' }, ic('check-c', true)),
          )),
        ),
      ),
      createElement('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: '12px', marginBottom: '12px' } },
        createElement('div', { className: 'o4-card' },
          createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('sliders', true)), t2('rateT')),
          createElement('div', { className: 'o4-sub' }, t2('rateSub')),
          createElement('div', { className: 'o4-stat' }, createElement('span', null, 'minDelay'), createElement('b', null, '750 ms')),
          createElement('div', { className: 'o4-stat' }, createElement('span', null, 'maxConcurrency'), createElement('b', null, '2')),
          createElement('div', { className: 'o4-stat' }, createElement('span', null, 'burst / cooldown'), createElement('b', null, '3 / 30 s')),
          createElement('div', { className: 'o4-stat' }, createElement('span', null, 'maxPagesPerRun'), createElement('b', null, '20')),
          createElement('div', { className: 'o4-stat' }, createElement('span', null, 'authProfiles'), createElement('b', null, 'allowedDomains ✓')),
          // 0.2.0 D-M7:如实标注这些是默认配置值(此前 UI 硬编码与服务端脱钩后 UI 撒谎)
          createElement('div', { className: 'o4-note', style: { marginTop: '6px' } }, t2('rateNote')),
        ),
        createElement('div', { className: 'o4-card' },
          createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('check-c', true)), t2('proofT')),
          createElement('div', { className: 'o4-sub' }, t2('proofSub')),
          ...[t2('proofNoTelemetry'), t2('proofNoCurl'), t2('proofFailClosed'), t2('proofClip'), t2('proofRel')].map((p) =>
            createElement('div', { key: p, className: 'o4-vrow' }, ic('check-c'), createElement('span', null, p), createElement('em', null, t2('verified')))),
          createElement('span', { className: 'o4-hash' }, `${t2('shaLine')}: ${settings?.sha256 ?? '—'}`),
        ),
      ),
      createElement('div', { className: 'o4-card', style: { marginBottom: '11px' } },
        createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('ext', true)), t2('bridgeT')),
        createElement('div', { className: 'o4-sub' }, t2('bridgeSub')),
        createElement('div', { className: 'o4-kv' },
          createElement('span', { className: 'k' }, t2('bridgeEp')),
          createElement('span', { className: 'v' }, cdp && cdp.found ? cdp.endpoint : t2('bridgeNone')),
        ),
        cdp && cdp.found ? createElement('div', { className: 'o4-fixrow' },
          createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void copyText(String(cdp.endpoint)).then((ok) => showToast(ok ? t2('copied') : t2('errReq'), ok)) } }, t2('bridgeCopyEp')),
          createElement('button', { className: 'o4-btn ghost sm', onClick: () => {
            const nl = String.fromCharCode(10);
            const cfg = "- name: '@deepseek-ai/dsh-browser-use'" + nl + "- name: '@deepseek-ai/dsh-experimental-browser-use-chrome-devtools-mcp'" + nl + "  config:" + nl + "    mode: attach" + nl + "    endpoint: " + String(cdp.endpoint);
            void copyText(cfg).then((ok) => showToast(ok ? t2('copied') : t2('errReq'), ok));
          } }, t2('bridgeCopyCfg')),
        ) : null,
        createElement('div', { className: 'o4-note' }, t2('bridgeWarn')),
      ),
            createElement('div', { className: 'o4-card', style: { display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '12px' } },
        createElement('span', { className: 'o4-miniico' }, ic('refresh', true)),
        createElement('div', { style: { flex: '1' } },
          createElement('div', { style: { fontSize: '12.5px', fontWeight: '600' } }, t2('verT')),
          createElement('div', { style: { fontSize: '11px', color: '#5F6873' } }, `${t2('verNow')} v${PLUGIN_VERSION} · ${t2('channel')} · ${t2('updMarket')}`),
        ),
        createElement('span', { className: 'o4-bdg' }, typeof updState === 'string' && updState !== 'idle' && updState !== 'checking' ? updState : t2('upToDate')),
        createElement('button', { className: 'o4-btn ghost sm', disabled: updState === 'checking', onClick: () => { void checkUpdate() } }, updState === 'checking' ? t2('updating') : t2('checkUpd')),
        createElement('button', { className: 'o4-btn ghost sm', onClick: () => { window.open(RELEASES_URL, '_blank') } }, ic('ext', true)),
      ),
      diagOpen
        ? createElement('div', { className: 'o4-diagopen' },
            createElement('div', { className: 'bar' }, ic('alert', true), t2('diagT'), createElement('span', { className: 'o4arr', onClick: () => { void openDiag() } }, t2('detail'), ic('chev-d', true))),
            createElement('div', { className: 'body' },
              createElement('div', { className: 'o4-kv' },
                createElement('span', { className: 'k' }, t2('diagSub')),
                createElement('span', { className: 'v' }, logTail?.hint ?? t2('noLog')),
              ),
              createElement('div', { className: 'o4-tryout', style: { marginTop: '8px' } }, (logTail?.lines ?? []).join('\n') || diagText),
              createElement('div', { className: 'o4-fixrow' },
                createElement('button', { className: 'o4-btn sm', onClick: () => { void startDaemon() } }, t2('fix')),
                createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void copyText(diagText + '\n' + (logTail?.lines ?? []).join('\n')) } }, t2('copyDiag')),
              ),
            ),
          )
        : createElement('div', { className: 'o4-diag ok', onClick: () => { void openDiag() } }, ic('check-c', true), t2('diagAll'), createElement('span', { className: 'o4arr' }, t2('detail'), ic('chev-d', true))),
      createElement('div', null,
        createElement('div', { className: 'o4-acc', onClick: () => { void openDiag() } }, createElement('b', null, t2('guide')), `—— ${t2('guideD')}`, createElement('span', { className: 'o4arr' }, t2('detail'), ic('chev-r', true))),
        createElement('div', { className: 'o4-acc' }, createElement('b', null, t2('profileT')), `—— ${t2('profileD')}`, createElement('span', { className: 'o4arr' }, t2('detail'), ic('chev-r', true))),
      ),
    )
  }

  const loadingBlock = (): ReturnType<typeof createElement> =>
    createElement('div', { className: 'o4-card' },
      createElement('div', { className: 'o4-load' }, t2('loading')),
      createElement('div', { className: 'o4-skel' }), createElement('div', { className: 'o4-skel', style: { width: '70%' } }), createElement('div', { className: 'o4-skel', style: { width: '85%' } }),
    )

  return createElement('div', null,
    createElement('div', { style: { display: 'none' }, dangerouslySetInnerHTML: { __html: SPRITE } }),
    createElement('style', null, CSS),
    createElement('div', { className: 'o4' },
      // 页头(品牌鲸标)
      createElement('div', { className: 'o4-head' },
        createElement('div', { className: 'o4-logo', title: 'OpenCLI × DeepSeek', dangerouslySetInnerHTML: { __html:
          '<svg viewBox="0 0 64 64" width="46" height="46"><rect width="64" height="64" rx="14" fill="#0a0a0f"/><defs><linearGradient id="o4gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00e5a0"/><stop offset=".5" stop-color="#00b4d8"/><stop offset="1" stop-color="#7b61ff"/></linearGradient></defs>' +
          '<path fill="#fff" fill-rule="evenodd" transform="translate(14,23) scale(1.5)" d="M23.748 4.651c-.254-.124-.364.113-.512.233-.051.04-.094.09-.137.137-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.155-.708-.311-.955-.65-.172-.24-.219-.509-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.094.172.187.129.323-.082.28-.18.553-.266.833-.055.179-.137.218-.328.14a5.5 5.5 0 0 1-1.737-1.179c-.857-.828-1.631-1.743-2.597-2.46a12 12 0 0 0-.689-.47c-.985-.957.13-1.743.387-1.836.27-.098.094-.433-.778-.428-.872.003-1.67.295-2.687.685a3 3 0 0 1-.465.136 9.6 9.6 0 0 0-2.883-.101c-1.885.21-3.39 1.1-4.497 2.622C.082 8.776-.231 10.854.152 13.02c.403 2.284 1.568 4.175 3.36 5.653 1.857 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.132-.284 4.994-1.86.47.234.962.328 1.78.398.629.058 1.235-.031 1.705-.129.735-.155.684-.836.418-.961-2.155-1.004-1.682-.595-2.112-.926 1.095-1.295 2.768-3.598 3.284-6.733.05-.346.115-.834.108-1.114-.004-.171.035-.238.23-.257a4.2 4.2 0 0 0 1.545-.475c1.397-.763 1.96-2.016 2.093-3.517.02-.23-.004-.467-.247-.588M11.58 18.168c-2.088-1.642-3.101-2.183-3.52-2.16-.39.024-.32.472-.234.763.09.288.207.487.371.74.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.168-1.361-.801-2.5-1.86-3.301-3.306-.775-1.393-1.225-2.888-1.299-4.482-.02-.385.094-.522.477-.592a4.7 4.7 0 0 1 1.53-.038c2.131.311 3.946 1.264 5.467 2.774.868.86 1.525 1.887 2.202 2.89.72 1.066 1.494 2.082 2.48 2.915.348.291.626.513.892.677-.802.09-2.14.109-3.055-.615zm1.001-6.44a.306.306 0 0 1 .415-.287.3.3 0 0 1 .113.074.3.3 0 0 1 .086.214c0 .17-.136.307-.308.307a.303.303 0 0 1-.306-.307m3.11 1.596c-.2.081-.4.151-.591.16a1.25 1.25 0 0 1-.798-.254c-.274-.23-.47-.358-.551-.758a1.7 1.7 0 0 1 .015-.588c.07-.327-.007-.537-.238-.727-.188-.156-.426-.199-.689-.199a.6.6 0 0 1-.254-.078.253.253 0 0 1-.114-.358 1 1 0 0 1 .192-.21c.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.392.451.462.576.685.915.176.264.336.536.446.848.066.194-.02.353-.25.45"/>' +
          '<path d="M9 10.5 L15.5 15 L9 19.5" fill="none" stroke="url(#o4gl)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="18.5" y="10.5" width="3.6" height="9" rx="1.1" fill="url(#o4gl)"/></svg>' } }),
        createElement('div', null,
          createElement('div', { className: 'o4-h1' }, t2('title')),
          createElement('div', { className: 'o4-desc' }, t2('desc')),
        ),
        createElement('div', { className: 'o4-hr' },
          createElement('div', { className: 'o4-seg' },
            createElement('button', { className: lang === 'zh' ? 'on' : '', onClick: () => switchLang('zh') }, '中文'),
            createElement('button', { className: lang === 'en' ? 'on' : '', onClick: () => switchLang('en') }, 'EN'),
          ),
        ),
      ),
      // Tabs(第五个 tab「画布」:全活动卡片流)
      createElement('div', { className: 'o4-tabs' },
        ...([['ov', t2('tabOverview')], ['cmd', t2('tabCommands')], ['auto', t2('tabAuto')], ['sec', t2('tabSec')], ['cv', t2('tabCanvas')]] as Array<[string, string]>).map(([k, label]) =>
          createElement('button', { key: k, className: tab === k ? 'on' : '', onClick: () => setTab(k as typeof tab) }, label)),
      ),
      // 状态条(指示灯)
      createElement('div', { className: 'o4-status' },
        createElement('span', { className: 'o4-chip', title: `daemon ${status === null ? t2('loading') : (daemonUp ? t2('daemonRunning') : t2('daemonDown'))}` }, createElement('span', { className: `o4-dot ${status === null ? 'n' : (daemonUp ? 'g' : 'r')}` }), 'daemon'),
        createElement('span', { className: 'o4-chip', title: `BrowserBridge ${status?.daemon?.extension ?? t2('unknown')}` }, createElement('span', { className: `o4-dot ${status?.daemon?.extension === 'connected' ? 'g' : 'n'}` }), 'Bridge'),
        createElement('span', { className: 'o4-chip', title: 'Chrome' }, ic('monitor', true)),
        createElement('span', { className: 'o4-sep' }),
        ...(loginResults.length > 0
          ? loginResults.map((r) => chip(null, r.site, r.ok ? 'g' : (r.timedOut ? 'y' : 'r'), `${r.site}: ${r.ok ? t2('online') : (r.timedOut ? t2('timeout') : t2('expired'))}${r.detail !== null ? ` · ${r.detail}` : ''}`))
          // 0.2.0 A-M6:此前无巡检结果时硬编码 zhihu/bilibili/github 三个灰 chip,易误读为默认监控面——改单个「未巡检」可点 chip
          : [createElement('span', { className: 'o4-chip', style: { cursor: 'pointer' }, onClick: () => { void runLoginCheck() }, title: t2('notCheckedTip') }, `○ ${t2('notChecked')}`)]),
        createElement('span', { className: 'o4-chip', style: { marginLeft: 'auto', cursor: 'pointer', boxSizing: 'border-box', height: '23px', justifyContent: 'center' }, onClick: () => { void runLoginCheck() }, title: t2('recheck') }, ic('refresh', true)),
      ),
      // 诊断条
      createElement('div', { className: `o4-diag ${status === null ? 'ok' : (daemonUp && binOk ? 'ok' : 'bad')}`, onClick: () => { void openDiag() } },
        ic(status === null ? 'refresh' : (daemonUp && binOk ? 'check-c' : 'alert'), true),
        status === null ? t2('loading') : (daemonUp && binOk ? t2('diagAll') : t2('depDaemon')),
        createElement('span', { className: 'o4arr' }, t2('detail'), ic('chev-d', true)),
      ),
      // CLI 共存卡(0.1.6 C2,#2761):status.coexist 只在 major 不一致或近 7 天有 daemon 翻转时
      // 才由宿主携带(零噪音)——建议只复制不执行(升级/退出是你的显式决策,与自检升级卡同纪律)。
      // 0.2.1 排版重做(impeccable 口径):建议行成列表、钉定命令独立深底代码卡、按钮右对齐
      status?.coexist !== undefined ? createElement('div', { className: 'o4-card', style: { borderColor: 'rgba(255,171,64,.4)', marginBottom: '12px', padding: '16px 18px' } },
        createElement('div', { className: 'o4-h3', style: { marginBottom: '10px' } }, ic('alert', true), t2('coT')),
        createElement('div', { className: 'o4-sub', style: { margin: '0 0 14px', lineHeight: 1.75, fontSize: '13px' } },
          status.coexist.cliMajor !== null && status.coexist.daemonMajor !== null && status.coexist.cliMajor !== status.coexist.daemonMajor
            ? (t2('coDescF') as unknown as (c: number, d: number, n: number) => string)(status.coexist.cliMajor, status.coexist.daemonMajor, status.coexist.flips7d)
            : (t2('coDescFlipF') as unknown as (n: number) => string)(status.coexist.flips7d)),
        createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', margin: '0 0 14px' } },
          ...[t2('coA1'), t2('coA2')].map((line) => createElement('div', { style: { display: 'flex', gap: '10px', alignItems: 'baseline', fontSize: '13px', lineHeight: 1.7, color: 'var(--c-fg)' } },
            createElement('span', { style: { color: '#FF9F0A', flex: 'none', fontWeight: 600 } }, '·'),
            createElement('span', null, line)))),
        createElement('div', { style: { background: '#101114', border: '1px solid #2e323a', borderRadius: '10px', padding: '12px 14px', marginBottom: '14px' } },
          createElement('div', { style: { fontFamily: 'ui-monospace,Consolas,monospace', fontSize: '12px', color: '#8aa4ff', lineHeight: 1.8, wordBreak: 'break-all' } }, `setx DSH_OPENCLI_BIN "${status.coexist.binPath}"`)),
        createElement('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
          createElement('button', { className: 'o4-btn ghost sm', style: { padding: '7px 16px', borderRadius: '9px' }, onClick: () => { void copyText(`setx DSH_OPENCLI_BIN "${status!.coexist!.binPath}"`).then((ok) => showToast(ok ? t2('copied') : t2('errReq'), ok)) } }, t2('coCopy'))),
      ) : null,
      // 内容
      loading
        ? loadingBlock()
        : tab === 'ov' ? renderOverview() : tab === 'cmd' ? renderCommands() : tab === 'auto' ? renderAutomation() : tab === 'cv' ? createElement(CanvasPanel, { lang }) : renderSecurity(),
    ),
    toast !== null ? createElement('div', { className: 'o4-toast', style: { background: toast.ok ? '#4DDB7A' : '#FF453A' } }, toast.msg) : null,
  )
}

export function apply(ctx: ClientContext): void {
  ctx.slots.inject('settings.section', () => ctx.slots.register(
    { name: 'settings.section', id: 'opencli-proxy', order: 41, label: '浏览器代理' },
    () => createElement(Panel),
  ))
  // 0.2.0 H⑤:插件页 tab 槽(host settings 契约实有 settings.plugins.tab,list 槽,
  // id/order/label 三键)——面板直达入口。此前四层深:账号菜单→设置→浏览器代理;
  // 现在插件页顶部 tab 一击直达(同一 Panel 组件,两处挂载零新状态)
  ctx.slots.inject('settings.plugins.tab', () => ctx.slots.register(
    { name: 'settings.plugins.tab', id: 'opencli-proxy', order: 50, label: '浏览器代理' },
    () => createElement(Panel),
  ))
}

/* ── 步骤截图墙(轨迹行/时间线行共用):trace-shot RPC 直取 base64 缩略图 ── */

/** 轨迹行 + 可选步骤截图绝对路径(types.ts 的 TraceLine 不含 shot——宿主读侧原样透传,
 *  老行无此字段;与 src/index.ts 的 ShotTraceLine 同款可选约定,types.ts 不动)。 */
type ShotTraceLine = TraceLine & { shot?: string }

/** trace-shot 结果的模块级缓存:path → Promise(成功 {data,mime} / 失败 null)。
 *  缓存 Promise 而非结果:并发挂载同路径缩略图时共享同一在途请求,绝无二次 RPC。
 *  时间线 15s 轮询会重挂行组件(key 含序号,新行插入即整体移位),组件级 state 兜不住
 *  "同一行只加载一次";失败也缓存——面板会话内文件不会凭空长出来,重试只是白撞通道。 */
const shotCache = new Map<string, Promise<{ data: string; mime: string } | null>>()

function fetchShot(path: string): Promise<{ data: string; mime: string } | null> {
  const hit = shotCache.get(path)
  if (hit !== undefined) return hit
  // mime 兜底 image/png:宿主 trace-shot 落的就是 PNG(screenshot 命令 .png 扩展名),缺省防御
  const p = rpc<{ ok: boolean; data?: string; mime?: string }>('trace-shot', { request: { path } }).then((r) =>
    r.ok && r.value?.ok === true && typeof r.value.data === 'string' && r.value.data.length > 0
      ? { data: r.value.data, mime: typeof r.value.mime === 'string' && r.value.mime.length > 0 ? r.value.mime : 'image/png' }
      : null)
  shotCache.set(path, p)
  // 封顶淘汰(评审发现:模块级缓存无上界,长驻面板持续累积 base64 大串):插入序近似 LRU,
  // 单条约可达 ~10MB(8MB 文件 base64),40 条已远超一次时间线的可视需要
  if (shotCache.size > 40) {
    const oldest = shotCache.keys().next().value
    if (oldest !== undefined) shotCache.delete(oldest)
  }
  return p
}

/**
 * 步骤截图缩略图:默认 48px 圆角小图(画布缩放经 px 传放大/缩小的边长);失败静默占位色块
 * (绝不占错误位——截图只是复盘增强);点击切全尺寸(height auto / maxHeight 420px)再点收起,
 * 纯前端状态不发请求。onClick stopPropagation:轨迹行点击是展开输出摘录,放大缩略图不该误触。
 */
function ShotThumb(props: { path: string; px?: number }): ReturnType<typeof createElement> {
  const { path, px = 48 } = props
  // undefined=加载中 / null=失败占位 / 对象=可渲染
  const [shot, setShot] = useState<{ data: string; mime: string } | null | undefined>(undefined)
  const [zoom, setZoom] = useState(false)
  // 0.2.0 PF12:懒加载——占位 ref 进视口(IntersectionObserver)才开始拉 base64(单张
  // 130-660KB,轨迹墙 50 行全可见时首屏可能拉几十 MB);不可用则一次性拉(行为零变化)
  const holderRef = useRef<HTMLElement | null>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = holderRef.current
    if (el === null || typeof IntersectionObserver !== 'function') { setVisible(true); return }
    const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { setVisible(true); io.disconnect() } }, { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!visible) return
    let alive = true
    void fetchShot(path).then((s) => { if (alive) setShot(s) })
    return () => { alive = false }
  }, [path, visible])
  if (shot === null) {
    return createElement('span', { title: '截图不可用', style: { width: `${px}px`, height: `${px}px`, borderRadius: '6px', background: 'rgba(255,255,255,.08)', flex: 'none' } })
  }
  if (shot === undefined || !visible) {
    return createElement('span', { ref: holderRef as never, style: { width: `${px}px`, height: `${px}px`, borderRadius: '6px', background: 'rgba(255,255,255,.05)', flex: 'none', display: 'inline-block' } })
  }
  return createElement('img', {
    src: `data:${shot.mime};base64,${shot.data}`,
    alt: '',
    title: zoom ? '收起' : '放大',
    onClick: (e: { stopPropagation: () => void }) => { e.stopPropagation(); setZoom(!zoom) },
    style: zoom
      ? { height: 'auto', maxHeight: '420px', maxWidth: '100%', borderRadius: '8px', cursor: 'zoom-out', flex: 'none', objectFit: 'contain' }
      : { height: `${px}px`, borderRadius: '6px', cursor: 'zoom-in', flex: 'none' },
  })
}

/** 时间线历史行:宿主 schedule-history 契约为 {at,ok,summary}(评审清理:曾有可选 shot
 *  字段但宿主从不发送——site 命令在 daemon 浏览器执行,插件侧截图只会拍到无关页面,死代码已删)。 */
interface HistRow { at: string; ok: boolean; summary: string }

/** 时间线面板:某定时任务的快照趋势(体积=采集规模的粗代理)+ 画布卡片流(时间线融合,任务 I)。
 *  数据源 schedule-history;卡片流来自画布页装配(fetchCanvasPage 复用)按站点过滤——
 *  旧时间线是画布的一个"趋势视角":柱状图看规模走势,卡片流看每步现场。 */
/** 行内时间线开关:按钮+面板自带局部状态(不依赖父组件 state,杜绝跨实例展开失效)。 */
/** 变化时间线开关(0.4.6 补强③):snap-diff-history 拉取按天聚合的 diff,展开态列表。 */
/** 七日聚合:优先服务端 week;旧响应无 week 时按 day 前缀本地聚合(兜底兼容)。 */
function weekOf(days: Array<{ day: string; added: number; removed: number; moved: number; week?: unknown }>): Array<{ day: string; added: number; removed: number; moved: number }> {
  const w = (days as Array<{ week?: Array<{ day: string; added: number; removed: number; moved: number }> }>).week
  if (Array.isArray(w) && w.length > 0) return w
  const byDay = new Map<string, { day: string; added: number; removed: number; moved: number }>()
  for (const d of days) {
    const day = d.day.slice(0, 10)
    const cur = byDay.get(day) ?? { day, added: 0, removed: 0, moved: 0 }
    cur.added += d.added; cur.removed += d.removed; cur.moved += d.moved
    byDay.set(day, cur)
  }
  return [...byDay.values()].slice(0, 7)
}

function DiffToggle(props: { id: string; lang: Lang; label: string }): ReturnType<typeof createElement> {
  const { id, lang, label } = props
  const [open, setOpen] = useState(false)
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  return createElement('div', { style: { display: 'contents' } },
    createElement('button', { className: 'o4-btn ghost sm', onClick: () => setOpen(!open) }, label),
    open ? createElement(DiffDaysPanel, { id, tt }) : null,
  )
}

function DiffDaysPanel(props: { id: string; tt: (k: keyof typeof STR.zh) => string }): ReturnType<typeof createElement> {
  const { id, tt } = props
  const [days, setDays] = useState<Array<{ day: string; added: number; removed: number; moved: number; summary: string; week?: Array<{ day: string; added: number; removed: number; moved: number }> }> | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let alive = true
    void (async () => {
      const r = await rpc<{ days?: Array<{ day: string; added: number; removed: number; moved: number; summary: string }> }>('snap-diff-history', { p: { id } } as unknown as Record<string, unknown>)
      if (!alive) return
      if (r.ok && r.value?.days !== undefined) setDays(r.value.days)
      else setErr(r.value && (r.value as { error?: string }).error || r.error?.message || tt('errReq'))
    })()
    return () => { alive = false }
  }, [id, tt])
  if (err !== '') return createElement('div', { className: 'o4-sub', style: { color: 'var(--c-err)' } }, err)
  if (days === null) return createElement('div', { className: 'o4-load' }, '…')
  if (days.length === 0) return createElement('div', { className: 'o4-sub' }, tt('diffEmpty'))
  // 七天聚合(B1):每日一行 新增/消失/位移——盯一周看趋势;明细行保持逐次采集粒度
  const week = weekOf(days)
  const weekRows = week.map((w) => createElement('div', { key: w.day, className: 'o4-qrow', style: { flexWrap: 'wrap' } },
    createElement('span', { className: 'mono', style: { flex: 'none', fontSize: '11px', color: '#5F6873' } }, w.day),
    createElement('span', { style: { fontSize: '12px', fontWeight: 600 } },
      w.added + w.removed + w.moved === 0
        ? tt('diffNone')
        : `📈 +${w.added} / -${w.removed} / ⇅${w.moved}`)))
  const weekBox = createElement('div', { className: 'o4-card', style: { padding: '8px 10px', margin: '8px 0', display: 'flex', flexDirection: 'column', gap: '4px' } },
    createElement('div', { className: 'o4-h3', style: { fontSize: '12px', margin: 0 } }, tt('diffWeek')),
    ...weekRows)
  return createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '5px', margin: '8px 0' } },
    weekBox,
    ...days.slice(0, 14).map((d) => createElement('div', { key: d.day, className: 'o4-qrow', style: { flexWrap: 'wrap' } },
      createElement('span', { className: 'mono', style: { flex: 'none', fontSize: '11px', color: '#5F6873' } }, d.day),
      createElement('span', { style: { fontSize: '12px' } },
        d.added + d.removed + d.moved === 0
          ? tt('diffNone')
          : `📈 +${d.added} / -${d.removed} / ⇅${d.moved}`),
      createElement('span', { style: { fontSize: '11px', color: '#5F6873', flex: '1', minWidth: '160px' } }, d.summary.slice(0, 90)),
    )))
}

function TimelineToggle(props: { id: string; lang: Lang; label: string; site: string }): ReturnType<typeof createElement> {
  const { id, lang, label, site } = props
  const [open, setOpen] = useState(false)
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  return createElement('div', { style: { display: 'contents' } },
    createElement('button', { className: 'o4-btn ghost sm', onClick: () => setOpen(!open) }, label),
    open ? createElement(TimelinePanel, { id, lang, site }) : null,
  )
}

function TimelinePanel(props: { id: string; lang: Lang; site: string }): ReturnType<typeof createElement> {
  const { id, lang, site } = props
  // 模块级组件拿不到 Panel 内部的 t2/lang——经 props 自建同款查表
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  const [snaps, setSnaps] = useState<Array<{ at: string; bytes: number; file: string }> | null>(null)
  const [hist, setHist] = useState<HistRow[]>([])
  const [err, setErr] = useState('')
  // 画布卡片流(时间线融合):本站近 24h 活动卡。挂载取一次——卡流是历史快照,15s 轮询
  // 刷的是运行史/趋势柱;轨迹文件在运行中追加,重开面板即见,不值得为此每 15s 重拉全量源
  const [flow, setFlow] = useState<CanvasCard[] | null>(null)
  useEffect(() => {
    let alive = true
    void fetchCanvasPage(0).then((cards) => { if (alive) setFlow(cards) })
    return () => { alive = false }
  }, [])
  useEffect(() => {
    let alive = true
    const load = async (): Promise<void> => {
      const r = await rpc<{ history: HistRow[]; snapshots?: Array<{ at: string; bytes: number; file: string }> }>('schedule-history', { p: { id } } as unknown as Record<string, unknown>)
      if (!alive) return
      if (r.ok) { setHist(r.value?.history ?? []); setSnaps(r.value?.snapshots ?? []) } else setErr(r.error?.message ?? 'err')
    }
    void load()
    // 展开期间 15s 轮询:立即跑的重试链路最长 ~2.5min,不轮询则面板停在打开瞬间的旧史
    const timer = window.setInterval(() => { void load() }, 15_000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [id])
  if (err.length > 0) return createElement('div', { className: 'o4-card', style: { padding: '8px 12px', margin: '4px 0 8px', borderRadius: '10px', flex: '1 1 100%' } }, createElement('div', { className: 'o4-load' }, err))
  const bars = snaps ?? []
  const maxB = Math.max(1, ...bars.map((b) => b.bytes))
  // 卡片流:有本站卡(近 24h)→ 替代纯文本历史行;无 → 保留文本史兜底(轨迹轮转/为空时
  // 不空窗——快照可以比轨迹活得久,时间线不能因此断流)
  const flowCards = cardsForSite(flow, site).slice(0, 6)
  // 0.2.0 D-M3:报告生成只把路径写剪贴板且无反馈——补按钮态反馈(✓ 已复制)
  const [repDone, setRepDone] = useState(false)
  // flex:'1 1 100%' 独占整行——toggle 用 display:contents 把本卡塞进 .o4-row flex 行,
  // 不占满则被挤到行右侧溢出对话框裁切(GUI 走查 2026-10-08)
  return createElement('div', { className: 'o4-card', style: { padding: '10px 12px', margin: '4px 0 8px', borderRadius: '10px', flex: '1 1 100%' } },
    createElement('div', { className: 'o4-h3', style: { fontSize: '12px' } }, ic('activity', true), tt('tlT'),
      createElement('span', { style: { marginLeft: 'auto' } },
        createElement('button', { className: 'o4-btn ghost sm', onClick: () => { void (async () => { const r = await rpc<{ path?: string }>('report-build', { request: { id } } as unknown as Record<string, unknown>); const ok = await navigator.clipboard?.writeText(String(r.value?.path ?? '')).then(() => true).catch(() => false); setRepDone(ok === true); if (ok === true) window.setTimeout(() => setRepDone(false), 1600) })() } }, tt('reportBtn') + (repDone ? ` · ${tt('copied')}` : '')))),
    createElement('div', { className: 'o4-sub', style: { margin: '3px 0 8px' } }, tt('tlSub')),
    createElement('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '3px', height: '46px', marginBottom: '6px' } },
      bars.length === 0 ? createElement('div', { className: 'o4-load' }, tt('tlEmpty')) : null,
      bars.slice(-30).map((b, i) => createElement('div', {
        key: b.file, title: `${b.at.slice(0, 19).replace('T', ' ')} · ${(b.bytes / 1024).toFixed(1)} KB`,
        style: { flex: '1', minWidth: '4px', height: `${Math.max(6, Math.round((b.bytes / maxB) * 44))}px`, background: 'linear-gradient(180deg,#4D6BFE,#4263D9)', borderRadius: '2px 2px 0 0', opacity: 0.55 + (i % 5) * 0.09 },
      })),
    ),
    createElement('div', { style: { fontSize: '10px', color: '#5F6873' } }, bars.length > 0 ? `${tt('tlN')(bars.length)} · ${(bars.reduce((s, b) => s + b.bytes, 0) / 1024).toFixed(0)} KB ${tt('tlTotal')}` : ''),
    flowCards.length > 0
      ? createElement('div', { style: { marginTop: '8px' } },
          createElement('div', { style: { fontSize: '10px', color: '#5F6873', margin: '0 0 4px' } }, tt('tlFlow')),
          createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } },
            ...flowCards.map((c) => {
              const tone = canvasCardTone(c)
              return createElement('div', { key: c.id, title: `${c.command ?? c.id}\n${c.at}`, style: { display: 'flex', gap: '6px', alignItems: 'center', background: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.05)', borderRadius: '8px', padding: '4px 7px' } },
                createElement('span', { className: `o4-dot ${tone === 'ok' ? 'g' : (tone === 'fail' ? 'r' : 'y')}`, style: { flex: 'none' } }),
                createElement('span', { style: { flex: 'none', fontSize: '10px', color: '#5F6873', fontFamily: 'ui-monospace,Consolas,monospace' } }, canvasStamp(c.at)),
                c.shot !== undefined && c.shot.length > 0 ? createElement(ShotThumb, { path: c.shot, px: 28 }) : null,
                createElement('span', { style: { flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '10.5px', fontFamily: 'ui-monospace,Consolas,monospace', color: 'rgba(249,250,251,.72)' } }, c.command ?? c.id),
                c.ms > 0 ? createElement('span', { style: { flex: 'none', fontSize: '10px', color: '#5F6873' } }, `${c.ms}ms`) : null,
              )
            }),
          ),
        )
      : createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '8px' } },
          ...hist.slice(0, 5).map((h, i) => createElement('div', { key: i, style: { fontSize: '10.5px', color: 'rgba(249,250,251,.6)', display: 'flex', gap: '6px', alignItems: 'center' } },
            createElement('span', null, h.at.slice(5, 16).replace('T', ' ')),
            createElement('span', { style: { color: h.ok ? '#34C759' : '#FF8D85', flex: '1', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, h.summary || (h.ok ? 'ok' : 'fail')),
          )),
        ),
  )
}

/** 运行轨迹卡:browser 命令逐步 JSONL 落盘的时间线(时间/命令/exit 色点/耗时),点行展开输出摘录。数据源 trace-list。 */
/** at 是 UTC ISO:直接 slice 会与本地时钟错位(东八区差 8h),显示前转本地 HH:MM:SS(非法时间原样回退)。 */
const traceClock = (iso: string): string => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(11, 19)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

function TracePanel(props: { lang: Lang }): ReturnType<typeof createElement> {
  const { lang } = props
  // 模块级组件拿不到 Panel 内部的 t2/lang——经 props 自建同款查表(TimelinePanel 先例)
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  const [rows, setRows] = useState<ShotTraceLine[] | null>(null)
  const [err, setErr] = useState('')
  const [openIdx, setOpenIdx] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const load = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const r = await rpc<TraceListResult>('trace-list', { request: { limit: 50 } })
    setBusy(false)
    if (r.ok && r.value !== undefined && r.value.ok) { setRows(r.value.traces); setErr('') }
    else setErr(r.ok ? (r.value?.error ?? tt('errReq')) : (r.error?.message ?? tt('errReq')))
  }
  useEffect(() => {
    let alive = true
    void (async () => {
      const r = await rpc<TraceListResult>('trace-list', { request: { limit: 50 } })
      if (!alive) return
      if (r.ok && r.value !== undefined && r.value.ok) setRows(r.value.traces)
      else setErr(r.ok ? (r.value?.error ?? tt('errReq')) : (r.error?.message ?? tt('errReq')))
    })()
    return () => { alive = false }
  }, [])
  return createElement('div', { className: 'o4-card' },
    createElement('div', { className: 'o4-h3' },
      createElement('span', { className: 'o4-miniico' }, ic('activity', true)), tt('traceT'),
      createElement('span', { className: 'rt' }, createElement('button', { className: 'o4-btn ghost sm', disabled: busy, onClick: () => { void load() } }, ic('refresh', true), busy ? tt('checking') : tt('recheck'))),
    ),
    createElement('div', { className: 'o4-sub' }, tt('traceSub')),
    err.length > 0 ? createElement('div', { className: 'o4-load' }, err) : null,
    rows !== null && rows.length === 0 && err.length === 0 ? createElement('div', { className: 'o4-load' }, tt('traceEmpty')) : null,
    rows === null && err.length === 0 ? createElement('div', { className: 'o4-load' }, tt('loading')) : null,
    createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
      ...(rows ?? []).slice(0, 50).map((r, i) => {
        // 步骤截图:轨迹行的可选 shot 绝对路径;标记用文字 [图](零 emoji 规则),缩略图点击可放大
        const shot = typeof r.shot === 'string' && r.shot.length > 0 ? r.shot : null
        return createElement('div', { key: `${r.at}-${i}`, style: { display: 'contents' } },
        createElement('div', { className: 'o4-qrow', style: { alignItems: 'center' }, title: `${r.cmd}\n${r.at}`, onClick: () => { setOpenIdx(openIdx === i ? null : i) } },
          createElement('span', { className: `o4-dot ${r.exitCode === 0 ? 'g' : 'r'}`, style: { flex: 'none' } }),
          createElement('span', { style: { flex: 'none', fontSize: '10.5px', color: '#5F6873', fontFamily: 'ui-monospace,Consolas,monospace' } }, traceClock(r.at)),
          shot !== null ? createElement('span', { title: '本步自动截图', style: { flex: 'none', fontSize: '10.5px', color: '#8B9AFF', fontFamily: 'ui-monospace,Consolas,monospace' } }, '[图]') : null,
          shot !== null ? createElement(ShotThumb, { path: shot }) : null,
          // #59:装饰步(只改视觉的 scroll/hover)标注,与 trace_replay 时间线〔装饰〕同一口径
          isDecorativeStep(r.cmd) ? createElement('span', { className: 'o4-bdg', title: tt('skipDecorTip'), style: { flex: 'none' } }, tt('decoTag')) : null,
          createElement('span', { style: { flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '11px', fontFamily: 'ui-monospace,Consolas,monospace', color: 'rgba(249,250,251,.75)' } }, r.cmd),
          createElement('span', { className: 'o4-bdg', style: { flex: 'none' } }, `exit ${r.exitCode}`),
          createElement('span', { style: { flex: 'none', fontSize: '10.5px', color: '#5F6873' } }, `${r.ms}ms`),
          createElement('span', { style: { color: '#5F6873', display: 'flex', flex: 'none' } }, ic(openIdx === i ? 'chev-d' : 'chev-r', true)),
        ),
        openIdx === i ? createElement('div', { className: 'o4-tryout', style: { marginTop: '-2px', marginBottom: '4px' } },
          r.outHead.length > 0 ? r.outHead : '—') : null,
      ) })
    ),
  )
}

/**
 * 事件历史卡:events-get 读 ~/.dsh/opencli-events.jsonl(+轮转档),新→旧展示最近 50 条。
 * 与总览 watch 命中行(ingest-events 内存 30 条)分工:这里是跨会话历史——重启 dsh 后仍可
 * 回看昨晚的命中/漂移/兜底/翻转/熔断。模块级组件经 props 拿 lang(TracePanel 同款)。
 * 事件文本是宿主侧已组装好的中文事实串(与推送卡同源),不做二次翻译——英文面板只翻译卡头。
 */
function EventsPanel(props: { lang: Lang }): ReturnType<typeof createElement> {
  const { lang } = props
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  const [rows, setRows] = useState<IngestEvent[] | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const load = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const r = await rpc<EventsGetResult>('events-get', { request: { limit: 50 } })
    setBusy(false)
    if (r.ok && r.value !== undefined && r.value.ok && Array.isArray(r.value.events)) { setRows(r.value.events); setErr('') }
    else setErr(r.ok ? (r.value?.error ?? tt('errReq')) : (r.error?.message ?? tt('errReq')))
  }
  useEffect(() => {
    let alive = true
    void (async () => {
      const r = await rpc<EventsGetResult>('events-get', { request: { limit: 50 } })
      if (!alive) return
      if (r.ok && r.value !== undefined && r.value.ok && Array.isArray(r.value.events)) setRows(r.value.events)
      else setErr(r.ok ? (r.value?.error ?? tt('errReq')) : (r.error?.message ?? tt('errReq')))
    })()
    return () => { alive = false }
  }, [])
  // 事件类别色:失败/熔断/漂移=红,跳过/翻转/兜底=琥珀,其余(命中/变化/自愈/收件箱)=常规
  const tone = (kind: string): string => (/failed|circuit|drift$/.test(kind) ? ' r' : /skipped|flip|fallback/.test(kind) ? ' w' : '')
  return createElement('div', { className: 'o4-card' },
    createElement('div', { className: 'o4-h3' },
      createElement('span', { className: 'o4-miniico' }, ic('activity', true)), tt('evT'),
      createElement('span', { className: 'rt' }, createElement('button', { className: 'o4-btn ghost sm', disabled: busy, onClick: () => { void load() } }, ic('refresh', true), busy ? tt('checking') : tt('recheck'))),
    ),
    createElement('div', { className: 'o4-sub' }, tt('evSub')),
    err.length > 0 ? createElement('div', { className: 'o4-load' }, err) : null,
    rows !== null && rows.length === 0 && err.length === 0 ? createElement('div', { className: 'o4-load' }, tt('evEmpty')) : null,
    rows === null && err.length === 0 ? createElement('div', { className: 'o4-load' }, tt('loading')) : null,
    createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
      ...(rows ?? []).slice(0, 50).map((e, i) => createElement('div', { key: `${e.at}-${i}`, className: 'o4-qrow', style: { alignItems: 'center' }, title: `${e.kind}\n${e.at}\n${e.text}` },
        createElement('span', { style: { flex: 'none', fontSize: '10.5px', color: '#5F6873', fontFamily: 'ui-monospace,Consolas,monospace' } }, canvasStamp(e.at)),
        createElement('span', { className: `o4-bdg${tone(e.kind)}`, style: { flex: 'none' } }, e.kind),
        createElement('span', { style: { flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '11px', color: 'rgba(249,250,251,.75)' } }, e.text),
      )),
    ),
  )
}

/**
 * 结果收件箱卡(0.1.4 候选 5 ④):定时任务 run 条目(inbox-list 查询时合成),一次执行
 * 一条。交互=#12632 语义:点行展开详情即标已读(再点收起);「全部标已读」「归档已读」
 * 两个入口(#27871 教训:批量入口必须显式存在);单条「归档」按钮。归档=无损降级——
 * 沉入「已归档」区仍可点开只读视图(详情=轨迹深链 trace-get + 回执),数据一个字节不动。
 * 模块级组件经 props 拿 lang(TracePanel 同款);事件文本不二次翻译,只翻卡头。
 */
function InboxPanel(props: { lang: Lang }): ReturnType<typeof createElement> {
  const { lang } = props
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  const [rows, setRows] = useState<RunInboxEntry[] | null>(null)
  const [unread, setUnread] = useState(0)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [openKey, setOpenKey] = useState<string | null>(null)
  const [traces, setTraces] = useState<TraceLine[] | null>(null)
  const [traceErr, setTraceErr] = useState('')
  const load = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    const r = await rpc<RunInboxListResult>('inbox-list')
    setBusy(false)
    if (r.ok && r.value !== undefined && r.value.ok) { setRows(r.value.entries); setUnread(r.value.unread); setErr('') }
    else setErr(r.ok ? (r.value?.error ?? tt('errReq')) : (r.error?.message ?? tt('errReq')))
  }
  useEffect(() => {
    let alive = true
    void (async () => {
      const r = await rpc<RunInboxListResult>('inbox-list')
      if (!alive) return
      if (r.ok && r.value !== undefined && r.value.ok) { setRows(r.value.entries); setUnread(r.value.unread) }
      else if (alive) setErr(r.ok ? (r.value?.error ?? tt('errReq')) : (r.error?.message ?? tt('errReq')))
    })()
    return () => { alive = false }
  }, [])
  // 0.2.0 D-M5:tab 驻留期间 30s 轻刷新——此前仅挂载拉一次,新 run/未读数不自动更新,
  // 必须手动刷新或重开面板
  useEffect(() => {
    const t = window.setInterval(() => {
      if (busy) return
      void rpc<RunInboxListResult>('inbox-list').then((r) => {
        if (r.ok && r.value !== undefined && r.value.ok) { setRows(r.value.entries); setUnread(r.value.unread) }
      })
    }, 30_000)
    return () => window.clearInterval(t)
  }, [busy])
  const markAll = async (): Promise<void> => {
    setBusy(true)
    await rpc<{ ok: boolean; marked: number }>('inbox-read', {})
    setBusy(false)
    await load()
  }
  const archiveRead = async (): Promise<void> => {
    setBusy(true)
    await rpc<{ ok: boolean; archived: number }>('inbox-archive', {})
    setBusy(false)
    setOpenKey(null); setTraces(null)
    await load()
  }
  const archiveOne = async (e: RunInboxEntry): Promise<void> => {
    setBusy(true)
    await rpc<{ ok: boolean; archived: number }>('inbox-archive', { request: { task: e.task, at: e.at } })
    setBusy(false)
    setOpenKey(null); setTraces(null)
    await load()
  }
  // 点行=展开详情即标已读(候选 5 ②);同时取该 run 的执行轨迹(trace 深链,跳过行无)
  const openEntry = async (e: RunInboxEntry): Promise<void> => {
    const key = `${e.task}|${e.at}`
    const closing = openKey === key
    setOpenKey(closing ? null : key)
    setTraces(null); setTraceErr('')
    if (closing) return
    if (e.traceDate !== undefined) {
      const r = await rpc<TraceListResult>('trace-get', { request: { date: e.traceDate } })
      if (r.ok && r.value !== undefined && r.value.ok) {
        // 只投影本 run 的轨迹行:cmd 以 schedule 前缀 + 时间贴近条目 at(±2 分钟),其余行是
        // 同日其他活动,不混入——宁少展示不张冠李戴
        const t0 = new Date(e.at).getTime()
        const near = r.value.traces.filter((l) => Math.abs(new Date(l.at).getTime() - t0) <= 120_000 && l.cmd.includes('schedule'))
        setTraces(near.length > 0 ? near : [])
      } else setTraceErr(tt('ibNoTrace'))
    }
    if (!e.read) {
      await rpc<{ ok: boolean; marked: number }>('inbox-read', { request: { task: e.task, at: e.at } })
      setRows((prev) => prev === null ? prev : prev.map((x) => x.task === e.task && x.at === e.at ? { ...x, read: true } : x))
      setUnread((n) => Math.max(0, n - (e.archived ? 0 : 1)))
    }
  }
  const stBadge = (e: RunInboxEntry): { label: string; cls: string } => {
    const cls = e.status === 'ok' ? '' : e.status === 'empty' ? ' w' : e.status === 'skip' ? ' w' : ' r'
    const label = e.status === 'ok' ? tt('ibStOk') : e.status === 'fail' ? tt('ibStFail') : e.status === 'skip' ? tt('ibStSkip') : tt('ibStEmpty')
    return { label, cls }
  }
  const entryRow = (e: RunInboxEntry, i: number): ReturnType<typeof createElement> => {
    const st = stBadge(e)
    const key = `${e.task}|${e.at}`
    return createElement('div', { key: `${key}-${i}`, style: { display: 'contents' } },
      createElement('div', { className: 'o4-qrow', style: { alignItems: 'center', opacity: e.archived ? 0.72 : 1 }, title: `${e.site}\n${e.at}\n${e.summary}`, onClick: () => { void openEntry(e) }, role: 'button', tabIndex: 0, onKeyDown: keyActivate },
        createElement('span', { className: `o4-dot${e.status === 'ok' ? ' g' : e.status === 'fail' ? ' r' : ' y'}`, style: { flex: 'none' } }),
        e.read !== true && e.archived !== true ? createElement('span', { className: 'o4-bdg b', style: { flex: 'none' } }, tt('ibUnread')) : null,
        createElement('span', { className: `o4-bdg${st.cls}`, style: { flex: 'none' } }, st.label),
        e.archived ? createElement('span', { className: 'o4-bdg', style: { flex: 'none' } }, `${tt('ibArchived')}${e.archivedBy === 'auto' ? ` · ${tt('ibAuto')}` : ''}`) : null,
        createElement('span', { style: { flex: 'none', fontSize: '10.5px', color: '#5F6873', fontFamily: 'ui-monospace,Consolas,monospace' } }, e.at.slice(5, 16)),
        createElement('span', { style: { flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: '11px', color: 'rgba(249,250,251,.75)' } }, `${e.site} — ${e.summary}`),
        !e.archived ? createElement('button', { className: 'o4-btn ghost sm', style: { flex: 'none' }, onClick: (ev: { stopPropagation: () => void }) => { ev.stopPropagation(); void archiveOne(e) } }, tt('ibArchive')) : null,
      ),
      openKey === key ? createElement('div', { className: 'o4-tryout', style: { marginTop: '-2px', marginBottom: '4px' } },
        createElement('div', null, e.summary),
        e.receipt !== undefined ? createElement('div', { style: { color: '#5F6873', fontSize: '10.5px', marginTop: '3px' } },
          `🧾 auth=${e.receipt.auth_state}${e.receipt.items !== undefined ? ` · ${e.receipt.items} 条` : ''} · ${e.receipt.bytes}B${e.receipt.empty === true ? ' · ⚠ 空结果' : ''}${e.receipt.stop_reason != null ? ` · stop=${e.receipt.stop_reason}` : ''}`) : null,
        e.digestDate !== undefined ? createElement('div', { style: { color: '#5F6873', fontSize: '10.5px', marginTop: '3px' } }, (tt('ibDigest') as unknown as (d: string) => string)(e.digestDate)) : null,
        createElement('div', { style: { color: '#8B9AFF', fontSize: '10.5px', marginTop: '4px' } }, tt('ibTrace')),
        traceErr.length > 0 ? createElement('div', { style: { color: '#5F6873', fontSize: '10.5px' } }, traceErr) : null,
        traceErr.length === 0 && traces !== null && traces.length === 0 ? createElement('div', { style: { color: '#5F6873', fontSize: '10.5px' } }, tt('ibNoTrace')) : null, // L15(复核 fe6fdfdc):RPC 成功但 ±2 分钟窗口过滤出 0 行时,表头下不再空洞——空态与失败分支互斥,复用现成文案
        ...(traces ?? []).slice(0, 8).map((l, li) => createElement('div', { key: li, style: { fontSize: '10.5px', fontFamily: 'ui-monospace,Consolas,monospace', color: 'rgba(249,250,251,.7)' } },
          `${l.at.slice(11, 19)} ${l.cmd} · exit ${l.exitCode} · ${l.ms}ms`)),
      ) : null,
    )
  }
  const live = (rows ?? []).filter((e) => !e.archived)
  const archived = (rows ?? []).filter((e) => e.archived)
  return createElement('div', { className: 'o4-card' },
    createElement('div', { className: 'o4-h3' },
      createElement('span', { className: 'o4-miniico' }, ic('activity', true)), tt('ibT'),
      unread > 0 ? createElement('span', { className: 'o4-bdg b', style: { marginLeft: '6px' } }, `${tt('ibUnread')} ${unread}`) : null,
      createElement('span', { className: 'rt' },
        createElement('button', { className: 'o4-btn ghost sm', disabled: busy, onClick: () => { void markAll() } }, tt('ibMarkAll')),
        createElement('button', { className: 'o4-btn ghost sm', disabled: busy, onClick: () => { void archiveRead() } }, tt('ibArchiveRead')),
        createElement('button', { className: 'o4-btn ghost sm', disabled: busy, onClick: () => { void load() } }, ic('refresh', true), busy ? tt('checking') : tt('recheck')),
      ),
    ),
    createElement('div', { className: 'o4-sub' }, tt('ibSub')),
    err.length > 0 ? createElement('div', { className: 'o4-load' }, err) : null,
    rows !== null && rows.length === 0 && err.length === 0 ? createElement('div', { className: 'o4-load' }, tt('ibEmpty')) : null,
    rows === null && err.length === 0 ? createElement('div', { className: 'o4-load' }, tt('loading')) : null,
    createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, ...live.map((e, i) => entryRow(e, i))),
    archived.length > 0 ? createElement('div', { style: { marginTop: '8px' } },
      createElement('div', { className: 'o4-sub', style: { marginBottom: '6px' } }, `${tt('ibArchived')} · ${archived.length}`),
      createElement('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, ...archived.map((e, i) => entryRow(e, live.length + i))),
    ) : null,
  )
}


/* ── 画布纯函数(任务 H+I+J,导出供 tests/canvas.test.ts 直接单测;组件渲染部分留给
       GUI 人工验收——client 侧无组件测试基建,shouldShowOnboarding 先例) ── */

/** 黄档阈值:SystemOne 判定门是 0.7(低于即"内容可疑",canvas.ts 的 P 捕获只认"实测有效"
 *  标注,故画布见到的 p 恒 ≥0.7);0.7~0.8 属"低分飘过"——面板侧黄档提示复核。
 *  纯展示口径,不拦截任何执行(拦截权归宿主判定门)。 */
export const CANVAS_SUSPECT_P = 0.8

/** 卡片状态色档:红 fail(ok=false,任一步失败/被拒)/ 黄 warn(exit 成功但判定分低)/ 绿 ok。
 *  fail 优先:失败卡的 P 值无意义,不许绿灯掩盖失败。 */
export function canvasCardTone(c: CanvasCard): 'ok' | 'fail' | 'warn' {
  if (!c.ok) return 'fail'
  if (c.p !== null && c.p < CANVAS_SUSPECT_P) return 'warn'
  return 'ok'
}

/** 展开回放的步骤序列:合并卡带 steps 逐字用;单步卡(数据层省字段)从卡面字段合成一步——
 *  展开交互对两类卡一致,用户不该关心"这卡是几步合并出来的"。 */
export function stepsOfCard(c: CanvasCard): Array<{ cmd: string; ok: boolean; ms: number; shot?: string }> {
  if (c.steps !== undefined) return c.steps
  return [{ cmd: c.command ?? c.id, ok: c.ok, ms: c.ms, ...(c.shot !== undefined && c.shot.length > 0 ? { shot: c.shot } : {}) }]
}

/** 时间线融合过滤:取属于某站点(定时任务行首词)的卡。schedule/evidence 卡的 site 都是
 *  首词形态(数据层契约),browser 卡无站点天然排除;输入容忍 'site zhihu hot' 前缀与整行命令。 */
export function cardsForSite(cards: ReadonlyArray<CanvasCard> | null | undefined, site: string): CanvasCard[] {
  const key = site.trim().replace(/^site\s+/, '').split(/\s+/)[0] ?? ''
  if (key.length === 0) return []
  return (cards ?? []).filter((c) => c.site === key)
}

/** 画布渲染门槛:有卡才渲染卡片流,空走 canvasEmpty 占位(shouldShowOnboarding 同款纯函数门槛)。 */
export function shouldRenderCanvasFlow(cards: ReadonlyArray<CanvasCard> | null | undefined): boolean {
  return Array.isArray(cards) && cards.length > 0
}

/** 缩放步进:0.5~2.0 闭区间、step 0.1;×10 取整杀浮点漂移(0.7 连 +0.1 三次必须 =1.0,
 *  不然按钮禁用判断(zoom>=2)会因 1.9999… 永不触发)。 */
export function nextZoom(z: number, dir: number): number {
  return Math.round(Math.min(2, Math.max(0.5, z + dir * 0.1)) * 10) / 10
}

/** 卡片时间戳:本地时区 MM-DD HH:MM(at 是 UTC ISO,直接 slice 与本地时钟错位——
 *  traceClock 同款教训,画布带上日期因为卡片跨天)。非法时间原样截断兜底。 */
const canvasStamp = (iso: string): string => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16).replace('T', ' ')
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/**
 * 画布页装配:现有 RPC 拼 buildCanvasData(任务 G 纯数据层)的三源之二——
 * trace-list(轨迹,含步骤截图路径)+ schedule-list × schedule-history(列目录 zip 出
 * SnapshotMeta:目录项给 at/bytes/file,站点命令原文来自任务行,canvas.ts 头注约定的拼法)。
 * 证据源走 evidence-get 单独成卡(fetchEvidenceCards):evidence-list 只有文件元数据,
 * 而 CanvasCard 装不下双截图+免责行(数据层一卡一代表截图),硬塞会丢审计信息——
 * 证据卡在面板侧渲染全字段,不进 buildCanvasData。
 * 全防御:rpc 永不 reject、buildCanvasData 脏输入不抛,本函数恒出数组(空页=翻页到底,非错误)。
 */
async function fetchCanvasPage(offset: number): Promise<CanvasCard[]> {
  const [tr, sch] = await Promise.all([
    rpc<TraceListResult>('trace-list', { request: { limit: 500 } }),
    rpc<{ schedules: SchedItem[] }>('schedule-list'),
  ])
  const traces = tr.ok && tr.value?.ok === true && Array.isArray(tr.value.traces) ? tr.value.traces : []
  const snaps: SnapshotMeta[] = []
  // 快照 zip 封顶 20 个任务:每个任务一发 schedule-history,任务表失控时不让画布拖垮面板
  const schedules = sch.ok && Array.isArray(sch.value?.schedules) ? sch.value.schedules.slice(0, 20) : []
  if (schedules.length > 0) {
    const hs = await Promise.all(schedules.map((s) =>
      rpc<{ snapshots?: Array<{ at: string; bytes: number; file: string }> }>('schedule-history', { p: { id: s.id } } as unknown as Record<string, unknown>)))
    schedules.forEach((s, i) => {
      const siteCmd = s.site.replace(/^site\s+/, '')
      for (const sp of hs[i]?.value?.snapshots ?? []) {
        snaps.push({ at: sp.at, site: siteCmd, bytes: sp.bytes, file: sp.file })
      }
    })
  }
  return buildCanvasData(traces, [], snaps, undefined, { offset, limit: CANVAS_PAGE_DEFAULT })
}

/**
 * 证据包全字段页(evidence-get,画布证据卡数据源):宿主读证据 JSON 全文出结构化投影
 * (command/verdict/before+after 截图/免责行),截图本体仍走 trace-shot 的 data URL 通道
 * (ShotThumb 现成链路,绝不内联 base64)。20 条封顶:写操作频率低,够一次复盘;rpc 永不
 * reject、脏响应恒出空数组(不渲染证据卡,与 fetchCanvasPage 同口径)。
 */
async function fetchEvidenceCards(limit = 20): Promise<EvidenceGetItem[]> {
  const r = await rpc<{ ok: boolean; items?: EvidenceGetItem[] }>('evidence-get', { request: { limit } })
  return r.ok && r.value?.ok === true && Array.isArray(r.value.items) ? r.value.items : []
}

/**
 * 画布面板(第五个 tab):全活动卡片流。
 * 平移:viewport overflow:auto,拖拽改 scrollLeft/scrollTop(不走 transform——每帧重排
 *   全部卡片,卡片多了肉眼可见地卡);
 * 缩放:zoom state 控卡宽/缩略图边长(0.5~2.0,step 0.1),滚轮走 native listener
 *   ({passive:false})——React 根委托把 wheel 注册成 passive,preventDefault 无效会连滚
 *   外层滚动区;
 * 分页:每页 50 张由数据层管(buildCanvasData offset/limit),"加载更多"按页累加(单次
 *   渲染批次恒 ≤50),截图缩略图复用 shotCache(ShotThumb 现成链路);
 * 展开:点卡片展开完整步骤序列(stepsOfCard),再点收起;拖拽位移 >3px 后的 click 视为
 *   拖拽不吃点击(movedRef 判定);展开态 zIndex 提升盖住邻卡。
 * 证据卡:evidence-get 单独拉取(20 条封顶,与画布卡分源不混数据),按时间
 *   倒序与画布卡混排成一条流;before/after 双图并排(ShotThumb 现成 trace-shot 通道)+
 *   shotNote 免责行(o4-note),卡面即全量信息,不参与展开/翻页。
 */
function CanvasPanel(props: { lang: Lang }): ReturnType<typeof createElement> {
  const { lang } = props
  // 模块级组件拿不到 Panel 内部的 t2/lang——经 props 自建同款查表(TimelinePanel 先例)
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  const [cards, setCards] = useState<CanvasCard[] | null>(null)
  // 证据包全字段(null=加载中);与画布卡分源:CanvasCard 装不下双截图+免责行,渲染也各是各的卡
  const [evd, setEvd] = useState<EvidenceGetItem[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [offset, setOffset] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [openId, setOpenId] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const [dragging, setDragging] = useState(false)
  // 拖拽几何进 ref 不进 state:mousemove 每帧 setState 会把整画布重渲染一遍(恰恰是要避免的开销)
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<{ x: number; y: number; sl: number; st: number } | null>(null)
  const movedRef = useRef(false)

  const loadPage = async (off: number, append: boolean): Promise<void> => {
    if (busy) return
    setBusy(true)
    const page = await fetchCanvasPage(off)
    setBusy(false)
    if (append) {
      // 追加页按 id 去重:两次拉取间新运行落盘会让 offset 窗口右移,重卡比丢卡更扎眼
      const seen = new Set((cards ?? []).map((c) => c.id))
      setCards([...(cards ?? []), ...page.filter((c) => !seen.has(c.id))])
    } else {
      setCards(page)
      setOpenId(null)
    }
    // 满页才可能有下一页(offset 作用于过滤后全集,数据层契约)
    setMore(page.length >= CANVAS_PAGE_DEFAULT)
  }

  useEffect(() => { void loadPage(0, false) }, [])
  // 证据源独立拉取:脏响应 fetchEvidenceCards 恒出空数组,失败不拖垮画布卡流
  const loadEvd = async (): Promise<void> => { setEvd(await fetchEvidenceCards()) }
  useEffect(() => { void loadEvd() }, [])
  useEffect(() => {
    const el = wrapRef.current
    if (el === null) return
    const onWheel = (e: WheelEvent): void => {
      if (e.deltaY === 0) return
      e.preventDefault()
      setZoom((z) => nextZoom(z, e.deltaY < 0 ? 1 : -1))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => { el.removeEventListener('wheel', onWheel) }
  }, [])

  // ── 拖拽平移(几何见上注;mouseleave 兜底 mouseup——拖出容器即停,不悬挂 grab 光标) ──
  const onMouseDown = (e: { button: number; clientX: number; clientY: number; preventDefault: () => void }): void => {
    if (e.button !== 0) return
    const el = wrapRef.current
    if (el === null) return
    e.preventDefault()
    movedRef.current = false
    dragRef.current = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop }
    setDragging(true)
  }
  const onMouseMove = (e: { clientX: number; clientY: number }): void => {
    const d = dragRef.current
    const el = wrapRef.current
    if (d === null || el === null) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    // 3px 阈值:手抖不算拖拽,click 照常触发;过阈值的拖拽末尾 click 要吞掉
    if (Math.abs(dx) + Math.abs(dy) > 3) movedRef.current = true
    el.scrollLeft = d.sl - dx
    el.scrollTop = d.st - dy
  }
  const endDrag = (): void => {
    dragRef.current = null
    setDragging(false)
  }

  const zw = Math.round(220 * zoom)
  const zt = Math.max(24, Math.round(48 * zoom))

  const cardEl = (c: CanvasCard): ReturnType<typeof createElement> => {
    const tone = canvasCardTone(c)
    const open = openId === c.id
    return createElement('div', {
      key: c.id,
      className: `o4-cvcard${open ? ' open' : ''}`,
      style: { width: `${zw}px`, borderColor: tone === 'ok' ? 'rgba(52,199,89,.5)' : (tone === 'fail' ? 'rgba(255,69,58,.55)' : 'rgba(255,159,10,.55)'), ...(open ? { zIndex: 3 } : {}) },
      title: `${c.command ?? c.id}\n${c.at}`,
      onClick: () => { if (movedRef.current) return; setOpenId(open ? null : c.id) },
      role: 'button', tabIndex: 0, onKeyDown: keyActivate,
    },
      // 卡头:类型徽章 + 站点(有则)+ 本地时间
      createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '5px' } },
        createElement('span', { className: 'o4-bdg' }, c.type === 'site' ? tt('cvTypeSite') : (c.type === 'schedule' ? tt('cvTypeSchedule') : tt('cvTypeBrowser'))),
        c.site !== undefined ? createElement('span', { style: { fontSize: '10.5px', color: 'rgba(249,250,251,.6)' } }, c.site) : null,
        createElement('span', { style: { marginLeft: 'auto', fontSize: '10px', color: '#5F6873', fontFamily: 'ui-monospace,Consolas,monospace', flex: 'none' } }, canvasStamp(c.at)),
      ),
      // 缩略图(无截图=状态着色占位块)+ 命令(三行截断,全句进 title)
      createElement('div', { style: { display: 'flex', gap: '7px', alignItems: 'flex-start' } },
        c.shot !== undefined && c.shot.length > 0
          ? createElement(ShotThumb, { path: c.shot, px: zt })
          : createElement('span', { title: tt('canvasNoShot'), style: { width: `${zt}px`, height: `${zt}px`, borderRadius: '6px', flex: 'none', background: tone === 'fail' ? 'rgba(255,69,58,.12)' : (tone === 'warn' ? 'rgba(255,159,10,.1)' : 'rgba(77,107,254,.1)') } }),
        createElement('span', { style: { fontSize: '10.5px', fontFamily: 'ui-monospace,Consolas,monospace', color: 'rgba(249,250,251,.78)', wordBreak: 'break-all', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, c.command ?? c.id),
      ),
      // 卡脚:状态点 + 耗时 + P 值(黄档附复核提示)
      createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: '#5F6873', flexWrap: 'wrap' } },
        createElement('span', { className: `o4-dot ${tone === 'ok' ? 'g' : (tone === 'fail' ? 'r' : 'y')}` }),
        c.ms > 0 ? createElement('span', null, `${c.ms}ms`) : null,
        c.p !== null ? createElement('span', { title: tt('canvasSuspectTip') }, `P=${c.p.toFixed(2)}`) : null,
        tone === 'warn' ? createElement('span', { title: tt('canvasSuspectTip'), style: { color: '#FFB340' } }, tt('canvasSuspect')) : null,
      ),
      // 展开回放:完整步骤序列(缩略图+命令+耗时+exit 状态色),再点收起
      open ? createElement('div', { className: 'o4-cvsteps' },
        createElement('div', { style: { fontSize: '10px', color: '#8B9AFF' } }, tt('canvasReplay')),
        ...stepsOfCard(c).map((s, i) => createElement('div', { key: i, style: { display: 'flex', gap: '6px', alignItems: 'center' } },
          createElement('span', { className: `o4-dot ${s.ok ? 'g' : 'r'}`, style: { flex: 'none' } }),
          s.shot !== undefined && s.shot.length > 0
            ? createElement(ShotThumb, { path: s.shot, px: 36 })
            : createElement('span', { title: tt('canvasNoShot'), style: { width: '36px', height: '36px', borderRadius: '6px', background: 'rgba(255,255,255,.05)', flex: 'none' } }),
          createElement('span', { style: { flex: '1', minWidth: '0', fontSize: '10px', fontFamily: 'ui-monospace,Consolas,monospace', color: 'rgba(249,250,251,.72)', wordBreak: 'break-all' } }, s.cmd),
          s.ms > 0 ? createElement('span', { style: { fontSize: '10px', color: '#5F6873', flex: 'none' } }, `${s.ms}ms`) : null,
        )),
      ) : null,
    )
  }

  // ── 证据卡:写操作证据包的卡面投影,复用 o4-cvcard 样式 ──
  // verdict→色调:ok 绿 / fail 红 / blocked 黄(命令从未执行,与"执行了但失败"区分开)
  const evdTone = (v: EvidenceGetItem['verdict']): 'g' | 'r' | 'y' => (v === 'ok' ? 'g' : (v === 'blocked' ? 'y' : 'r'))
  // 双图列:标签 + 缩略图(缺侧占位色块,title 同 canvasNoShot;图片走 ShotThumb 的 trace-shot 通道)
  const evdShotCol = (label: string, path: string | undefined): ReturnType<typeof createElement> =>
    createElement('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', flex: '1', minWidth: '0' } },
      path !== undefined && path.length > 0
        ? createElement(ShotThumb, { path, px: zt })
        : createElement('span', { title: tt('canvasNoShot'), style: { width: `${zt}px`, height: `${zt}px`, borderRadius: '6px', background: 'rgba(255,255,255,.05)', flex: 'none' } }),
      createElement('span', { style: { fontSize: '9.5px', color: '#5F6873', flex: 'none' } }, label),
    )
  const evdCardEl = (e: EvidenceGetItem): ReturnType<typeof createElement> => {
    const tone = evdTone(e.verdict)
    return createElement('div', {
      key: `evd-${e.file}`,
      className: 'o4-cvcard',
      style: { width: `${zw}px`, borderColor: tone === 'g' ? 'rgba(52,199,89,.5)' : (tone === 'r' ? 'rgba(255,69,58,.55)' : 'rgba(255,159,10,.55)'), cursor: 'default' },
      title: `${e.command}\n${e.at}`,
    },
      // 卡头:证据徽章 + 站点 + 本地时间(命令全句进 title,同画布卡)
      createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '5px' } },
        createElement('span', { className: 'o4-bdg' }, tt('cvTypeEvidence')),
        e.adapter.length > 0 ? createElement('span', { style: { fontSize: '10.5px', color: 'rgba(249,250,251,.6)' } }, e.adapter) : null,
        createElement('span', { style: { marginLeft: 'auto', fontSize: '10px', color: '#5F6873', fontFamily: 'ui-monospace,Consolas,monospace', flex: 'none' } }, canvasStamp(e.at)),
      ),
      // before/after 双图并排(被拒包双侧占位:命令从未执行,无截图可言——占位是诚实不是缺席)
      createElement('div', { style: { display: 'flex', gap: '7px', alignItems: 'flex-start' } },
        evdShotCol(tt('evdBefore'), e.beforeShot),
        evdShotCol(tt('evdAfter'), e.afterShot),
      ),
      // 命令(三行截断,全句进 title,与画布卡同款样式)
      createElement('span', { style: { fontSize: '10.5px', fontFamily: 'ui-monospace,Consolas,monospace', color: 'rgba(249,250,251,.78)', wordBreak: 'break-all', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, e.command),
      // shotNote 免责行:近似取证声明原样透出(o4-note 的 ※ 前缀自带)
      e.note !== undefined ? createElement('div', { className: 'o4-note', style: { marginTop: '0' } }, e.note) : null,
      // 卡脚:verdict 点 + 文案(被拒黄点,失败红点,成功绿点)
      createElement('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: '#5F6873' } },
        createElement('span', { className: `o4-dot ${tone}` }),
        tt(e.verdict === 'ok' ? 'evdOk' : (e.verdict === 'blocked' ? 'evdBlocked' : 'evdFail')),
      ),
    )
  }
  // 混排:画布卡(已新→旧)与证据卡(RPC 倒序)二路按起始时间归并,统一一条时间线;
  // at 解析不出的脏行(两源上游都已防御,理论不达)按 0 沉底,绝不炸排序
  const flowEls = (cs: CanvasCard[], es: EvidenceGetItem[]): Array<ReturnType<typeof createElement>> => {
    const msOf = (iso: string): number => { const t = Date.parse(iso); return Number.isNaN(t) ? 0 : t }
    return [
      ...cs.map((c) => ({ t: msOf(c.at), el: cardEl(c) })),
      ...es.map((e) => ({ t: msOf(e.at), el: evdCardEl(e) })),
    ].sort((a, b) => b.t - a.t).map((x) => x.el)
  }

  return createElement('div', { className: 'o4-card' },
    createElement('div', { className: 'o4-h3' },
      createElement('span', { className: 'o4-miniico' }, ic('layers', true)), tt('canvasT'),
      createElement('span', { className: 'rt' },
        createElement('span', { style: { fontSize: '11px', color: '#5F6873', marginRight: '4px' } }, tt('canvasCardsN')((cards?.length ?? 0) + (evd?.length ?? 0))),
        createElement('button', { className: 'o4-btn ghost sm', title: tt('canvasZoomOut'), disabled: zoom <= 0.5, onClick: () => setZoom(nextZoom(zoom, -1)) }, '-'),
        createElement('span', { style: { fontSize: '11px', color: '#5F6873', margin: '0 2px', minWidth: '34px', textAlign: 'center' } }, `${Math.round(zoom * 100)}%`),
        createElement('button', { className: 'o4-btn ghost sm', title: tt('canvasZoomIn'), disabled: zoom >= 2, onClick: () => setZoom(nextZoom(zoom, 1)) }, '+'),
        createElement('button', { className: 'o4-btn ghost sm', disabled: busy, onClick: () => { setOffset(0); void loadPage(0, false); void loadEvd() } }, ic('refresh', true), busy ? tt('checking') : tt('recheck')),
      ),
    ),
    createElement('div', { className: 'o4-sub' }, tt('canvasSub')),
    createElement('div', {
      ref: wrapRef,
      className: `o4-cvwrap${dragging ? ' drag' : ''}`,
      style: { height: '340px', userSelect: 'none' },
      onMouseDown, onMouseMove, onMouseUp: endDrag, onMouseLeave: endDrag,
    },
      cards === null || evd === null
        ? createElement('div', { style: { padding: '12px', width: '70%' } },
            createElement('div', { className: 'o4-load' }, tt('loading')),
            createElement('div', { className: 'o4-skel' }), createElement('div', { className: 'o4-skel', style: { width: '70%' } }),
          )
        : shouldRenderCanvasFlow(cards) || evd.length > 0
          ? createElement('div', { className: 'o4-cvflow' }, ...flowEls(cards, evd))
          : createElement('div', { className: 'o4-load', style: { padding: '14px' } }, tt('canvasEmpty')),
    ),
    more
      ? createElement('div', { style: { display: 'flex', justifyContent: 'center', marginTop: '9px' } },
          createElement('button', { className: 'o4-btn ghost sm', disabled: busy, onClick: () => { const next = offset + CANVAS_PAGE_DEFAULT; setOffset(next); void loadPage(next, true) } }, busy ? tt('checking') : tt('canvasMore')),
        )
      : null,
  )
}

/** 首启向导卡:总览顶部四层 checklist(CLI→daemon→BrowserBridge→登录态),每层一行"状态点+文案+修复动作"。
 *  渲染门槛在调用侧由纯函数 shouldShowOnboarding 判定(全绿不占位);修复动作全部复用现有链路——
 *  daemon 层=daemon-start 一键修复(与 hero 卡同一回调),Bridge 层=装扩展指引(Releases 链接),
 *  CLI 层=复制安装命令(与"安装引导"手风琴同一命令),登录层=对带 login 命令的站跑 `site <站> login`(浏览器开登录页)。
 *  模块级组件拿不到 Panel 内部 state——数据与回调经 props 传入(TimelinePanel 先例)。 */
function OnboardingWizard(props: {
  lang: Lang
  status: OpencliStatus | null
  adapters: AdapterInfo[] | null
  loginResults: LoginCheckItem[]
  starting: boolean
  running: boolean
  onFixDaemon: () => void
  onOpenLogin: (site: string) => void
  onCopyCliInstall: () => void
}): ReturnType<typeof createElement> {
  const { lang, status, adapters, loginResults, starting, running, onFixDaemon, onOpenLogin, onCopyCliInstall } = props
  // 模块级组件拿不到 Panel 内部的 t2/lang——经 props 自建同款查表(TimelinePanel 先例)
  const tt = (k: keyof typeof STR.zh): string => (STR[lang][k] ?? STR.zh[k]) as string
  // 四层判定与状态条/hero 卡同一数据源(status RPC + login-check),不引入第二套口径
  const cliOk = status?.ok === true && status.bin !== null
  const daemonUp = status?.daemon?.running === true
  const bridgeOn = status?.daemon?.extension === 'connected'
  // 零配置降级可用面的显示判据比红点更严:扩展确已连(如多档案未选的 'connected, none selected')
  // 不显示,避免"扩展在却劝降级"的误导;正则口径与 host 侧 doctor 的 extConnected 同源
  const extRaw = status?.daemon?.extension ?? ''
  const extConnected = /^connected/.test(extRaw) || /profiles connected/.test(extRaw)
  const loginOk = loginResults.length > 0 && loginResults.every((r) => r.ok === true)
  const loginAllRed = loginResults.length > 0 && loginResults.every((r) => r.ok !== true)
  const loginDot: 'g' | 'r' | 'y' | 'n' = loginOk ? 'g' : (loginAllRed ? 'r' : (loginResults.length === 0 ? 'n' : 'y'))
  const loginText = loginOk ? tt('obLoginOk') : (loginAllRed ? tt('obLoginBad') : (loginResults.length === 0 ? tt('obLoginNa') : tt('obLoginPart')))
  // 登录层站点:目录里带 login 命令的站(纯函数过滤);封顶 24 防大目录把卡撑爆(输出截断防膨胀同款纪律)
  const loginSitesAll = loginSitesFromAdapters(adapters)
  const loginSites = loginSitesAll.slice(0, 24)
  const loginHidden = loginSitesAll.length - loginSites.length
  const ver = status?.version != null && status.version !== '' ? ' · v' + String(status.version).replace(/^v/, '') : ''
  const row = (key: string, dot: 'g' | 'r' | 'y' | 'n', text: string, action: ReturnType<typeof createElement> | null): ReturnType<typeof createElement> =>
    createElement('div', { key, className: 'o4-row' },
      createElement('span', { className: `o4-dot ${dot}` }),
      createElement('div', { className: 'grow' }, createElement('div', { className: 'o4-tt' }, text)),
      action,
    )
  return createElement('div', { className: 'o4-card' },
    createElement('div', { className: 'o4-h3' }, createElement('span', { className: 'o4-miniico' }, ic('zap', true)), tt('obT')),
    createElement('div', { className: 'o4-sub' }, tt('obSub')),
    row('cli', cliOk ? 'g' : 'r', cliOk ? tt('obCliOk') + ver : tt('obCliBad'),
      cliOk ? null : createElement('button', { className: 'o4-btn ghost sm', onClick: onCopyCliInstall }, tt('obCliFix'))),
    row('daemon', daemonUp ? 'g' : 'r', 'daemon ' + (daemonUp ? tt('daemonRunning') : tt('daemonDown')),
      daemonUp ? null : createElement('button', { className: 'o4-btn sm', disabled: starting, onClick: onFixDaemon }, starting ? '…' : tt('fix'))),
    row('bridge', bridgeOn ? 'g' : 'r', 'BrowserBridge ' + (bridgeOn ? tt('bridgeOn') : tt('bridgeOff')),
      bridgeOn ? null : createElement('button', { className: 'o4-btn ghost sm', onClick: () => { window.open(RELEASES_URL, '_blank') } }, ic('ext', true), tt('obRelBtn'))),
    !bridgeOn ? createElement('div', { className: 'o4-note' }, tt('obBridgeHint')) : null,
    // 降级可用面黄行:bridge 红时声明"现在还能跑什么",向导不再只有"装扩展"一种结局;
    // 目录未载入时用无数字文案,不给猜出来的 N
    !bridgeOn && !extConnected
      ? row('zerocfg', 'y', adapters !== null ? tt('obZeroCfgN')(readonlySiteCount(adapters)) : tt('obZeroCfgNa'), null)
      : null,
    row('login', loginDot, loginText, null),
    // 登录层修复动作:每个可登录站一枚「打开登录」按钮 → try-run 跑 `site <站> login`,浏览器会开登录页
    loginSites.length > 0
      ? createElement('div', { className: 'o4-sites', style: { marginTop: '2px' } },
          ...loginSites.map((s) => createElement('span', { key: s.site, className: 'o4-site' },
            ava(s.site, 24),
            s.site,
            createElement('button', { className: 'o4-btn ghost sm', disabled: running, onClick: () => onOpenLogin(s.site) }, tt('openLogin')),
          )),
          loginHidden > 0 ? createElement('span', { className: 'o4-chip' }, `+${loginHidden}`) : null,
        )
      : null,
  )
}

/* ── 首启向导纯函数:渲染门槛与登录站过滤(导出供 tests/onboarding.test.ts 直接单测;
     组件渲染部分留给 GUI 人工验收——client 侧无组件测试基建) ── */

/** 首启向导渲染门槛:daemon 未运行 / BrowserBridge 未连接 / 登录巡检全红,任一命中即渲染;
 *  全绿(或登录尚未巡检且其余两层绿)不渲染。status 为 null(status RPC 失败)按 daemon 未运行
 *  处理——面板数据失明本身就是需要向导接管的状态。 */
export function shouldShowOnboarding(p: { status: OpencliStatus | null; loginResults: ReadonlyArray<{ ok: boolean }> }): boolean {
  const daemonUp = p.status?.daemon?.running === true
  const bridgeOn = p.status?.daemon?.extension === 'connected'
  const allRed = p.loginResults.length > 0 && p.loginResults.every((r) => r.ok !== true)
  return !daemonUp || !bridgeOn || allRed
}

/** 登录层候选站:adapters 目录里 commands 精确含 'login' 的站(精确匹配——避免 login_qr 之类
 *  衍生命令生成跑不通的 `site <站> login`);返回站名 + 可直接交给 try-run 的命令行。 */
export function loginSitesFromAdapters(adapters: ReadonlyArray<AdapterInfo> | null): Array<{ site: string; line: string }> {
  return (adapters ?? []).filter((a) => a.commands.includes('login')).map((a) => ({ site: a.name, line: `site ${a.name} login` }))
}

/** 零配置降级可用面(纯函数,导出供 tests/zerocfg.test.ts):无扩展时仍有只读命令的站点数。
 *  kinds 是 normalizeAdapterList 聚合的每站 access 集合,含 'read' 即计入——只做正向提示不做门控
 *  (漏标不该挡住一个实际能跑的命令,数字只用于"还能跑什么"的声明)。 */
export function readonlySiteCount(adapters: ReadonlyArray<AdapterInfo> | null): number {
  return (adapters ?? []).filter((a) => (a.kinds ?? []).includes('read')).length
}
