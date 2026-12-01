# BUG 档案:rc.5 全新页面加载后插件面板永不挂载(0.2.1 P0)

> 发现:2026-11-30。用户体感 = dsh 设置 → 浏览器代理分区**空白**(「uiux 挺差」的实际主因之一)。
> 影响:rc.5/web020 上每次全新页面加载,插件 client 包被拉取但永不启动;11-25 的一次加载是已知最后一次成功(该 tab 存活至今,SPA 态僵活)。
> rc.1/web(3080)现宿主拒启(sandbox/shell 链,另案),无法对照。

## 证据链(全部当场复现)

1. **症状面**:新 tab 打开 dsh → 设置 → 浏览器代理 = 内容区全空;`[class*="o4-"]` DOM 节点 0;`/api/opencli/*` 请求 0。同一服务器上 11-25 老标签页(o4 节点 180、面板 RPC 持续轮询)照常工作。
2. **非遍历性排除**(逐项证伪):
   - client 包**已下载**:resource timing 三束 `/plugins/??...` 全部含 `@cold777/dsh-opencli/client.js`,与老 tab 同 rev(25627a2563c8);
   - 注册无异常:页内包裹 `__ModuleLoader__.load` 后重放三束,76 个模块全部注册成功(含 `@cold777/dsh-opencli`),零抛错;
   - 启动树**逐字节一致**:新旧两 tab 的 `__DSH_BOOT__` 同 rev(9fa3b96a4209)、同 76 条目、我们的条目同形(`plugins/??@cold777/dsh-opencli/client.js&rev=709f56c974f8` + `inject:[client-runtime, client-ui-slots]`);
   - 非 rev 完整性打架:solo fetch 返回 324KB,但 rev 并非内容 sha256(对照 typert-registry 同样不符)——rev 是另一套口径,所有条目一致;
   - 非模型供应商:11-27 自加的 minimax-cn/zai-coding-cn 已删除(两步确认),全新加载仍不挂载;
   - 非宿主进程态:3099 宿主重启(新 boot)后全新加载仍不挂载;
   - 非临时文件:web020 插件源 `Temp/cold777-dsh-opencli-0.2.0.tgz` 在(11-25 00:20,299,905B);
   - localStorage 两 tab 完全一致(o4swr.v2 状态缓存双方都有)。
3. **精确定位**:同批 bundle 中排在我们前面的 `dsh-client-ui-trajectory`(轨迹视图)在坏 tab 完好可用(12 条请求时间线)→ 打包求值、注册、其它模块启动全部正常,**唯独我们的模块不被 runner import/启动**。
4. **依赖疑点(最强线索)**:我们的树条目声明 `inject:["@deepseek-ai/dsh-client-runtime","@deepseek-ai/dsh-client-ui-slots"]`(宿主把我们源码 `inject=['slots']` 翻译成的提供方包),而**全树 76 条目中无任何模块 id 含 slots/runtime**——两个依赖提供方在树中缺席。但老 tab 的树同样缺席且 11-25 启动成功 → 依赖缺席被某种条件性容忍,判别器在**连接级启动指令流**(client-connection 协议),不在静态树。

## 已定性

- 服务端无害:同一 HTML/树/包/文件;宿主重启重建后依旧 → 判别器随连接/页面运行时分布。
- 客户端无害:同一份字节在老 tab 已启动运行 → 代码可启动。
- 剩余判别器:连接级「谁该启动」指令(client-connection / dynamicCordisRunner 协议)在新鲜连接上不再给我们发 start。

## 下一步探针(按性价比排序)

1. **WebSocket 帧捕获**:CDP 网络层抓 `client-connection` 的 WS 帧,对比老 tab 与新 tab 的启动指令列表(谁被点名启动)。这是判别器的直接观测,一锤定音。
2. 服务端 runner 视角:读 `dsh-cordis-client-runner` 服务端半(lib/index.js)的 start 派发条件——client half 的 run 条件(版本护栏 clientGuard?pluginRun 生命周期?)对"新连接 vs 老连接"的差异。
3. 时间偏置实验:让新 tab 保持打开过夜再查(若数小时后突然挂载 → 服务端慢态传播);或宿主 boot 后立即 vs 30 分钟后的新鲜加载对比。
4. 上游对照:rc.5 干净 profile(cloud-smoke 类)装 0.2.0 tgz 看首加载是否挂载——区分「我们特定」vs「rc.5 通用回归」(若通用,宿主侧 bug,去上游提)。

## 追记(2026-12-01,第二轮排查:再灭四假设)

1. **多连接竞争论:灭**。关闭全部 3099 标签页(5 个,含僵尸)后只开一个全新连接 → 仍不挂载。
2. **首连接论:灭**。干净宿主重启(零浏览器标签状态下 boot)后,首个也是唯一连接 → 仍不挂载(o4=0,opencli RPC=0)。
3. **宿主全局包变更论:灭**。全局 dsh(0.2.2-rc.5)package.json/lib/nested node_modules mtime 全部停在 2026-11-22/23,早于 11-25 的成功加载。
4. **工厂体损坏论:灭(双重反证)**。loader 的重复注册检查报「duplicate factory registration for "@cold777/dsh-opencli"(bundle executed twice without invalidate?)」——工厂在页面启动时就已注册成功;window 上无任何 invalidate/import 入口暴露(全量扫描),物化触发器完全内闭于 vendored cordis loader + client-connection 协议。
5. `syncInspectManifest(providers:[])` 返回 ok/value:null——该接口只是 inspect 通道,不承载挂载清单。
6. 排查副作用:模型供应商为因果验证删除过两轮,zai-coding-cn 已恢复(minimax-cn 未恢复,其 Token Plan 本就 429);宿主 3099 现运行 12-01 干净 boot(PID 见进程表),token 已更换。

## 突破(2026-12-01 深夜):机制定性——按需挂载 + 一次性 run 请求

决定性观测序列(全新页面,装上第二个三方插件 dsh-desktop-sidecar 后):
1. 页面加载后静置 8/30/60/100 秒:o4 恒 0——**挂载不由时间/重试驱动**;
2. 打开 设置 → 点「浏览器代理」:**3 秒内 o4=82、面板完整渲染并稳定**(截图存档:鲸标头/五 tab/daemon v2.0.3/站点 178/扩展已连接);
3. 结论:**client half 的 run 是「首次访问对应 UI 表面时按需创建」的**(runner 的 resolveRequestRun 族),页面加载本身不触发;
4. **追加观测(12-01 更晚)**:挂载成功后点面板内 tab(自动化),内容整体消失(o4→0);再点「浏览器代理」**不会重挂**(o4 恒 0)——run 请求每次页面加载**只发放一次**,失败/丢失后无重试;页面刷新重新武装。同页多 tab 切换丢失内容的竞态与「首次 run 请求失败即永久哑火」是同一机制的两面。
5. 历史观察全部自洽:11-25 成功=首次访问请求成功;11-30 空面板=首次请求失败且无重试;其余「刷新后 o4=0」=未访问分区(本就不触发)。

## 缓解与定责

- **用户侧缓解(当下可用)**:设置分区空白时,**刷新页面再进一次**即恢复(首次请求重新武装);工具/ctl/RPC 全程不受影响。
- **定责**:run 请求无重试、tab 切换可致内容丢失——这两点都在宿主 rc.5 的 dynamic runner/设置宿主侧,不在插件可控面(插件代码未加载,无自修复入口)。建议随 0.2.3 适配评估一并向上游反馈(证据链齐备:本文档)。

## 修正后的行动清单

1. ~~修挂载回归~~ → 降级为「挂载竞态偶发失败」小项:访问分区时抓 run 请求的请求/响应,失败时给出明确重试入口;
2. **UIUX 五 tab 实改解锁**:面板当前可按需挂载,impeccable 版设计语言(mockup)可以逐 tab 移植进 client.ts;
3. 面板文案顺带改口径:header 副题「170+ 站 / 200+ 命令」→「171 站 / 1,225 命令(manifest 口径)」。

## 追加探针记录(2026-12-01 深夜)

- `window.__ModuleLoader__.load` 源码:`registration=>{this.register(registration)}`;原型链无方法;构造器为 Object——门面即全部公开面。

## 期间可用性

- ~~老标签页(11-25 加载)面板完整可用~~ 已于 12-01 实验中关闭(多连接论验证代价;后续全部干净连接均失败,该僵尸态不可再生)。
- 工具面不受影响:site/opencli_* 工具、dsh-opencli-ctl、RPC 层全部正常(服务端健康);受损的只是 rc.5 上**网页面板的可见性**。
- 0.2.1 面板 UIUX 审计改为:在 rc.1/web profile(3080,修复其宿主 shell 链后)或上游干净环境进行。
