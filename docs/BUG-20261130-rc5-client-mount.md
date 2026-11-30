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

## 期间可用性

- 老标签页(11-25 加载)面板完整可用,但**不可刷新**——刷新即失。
- 0.2.1 面板 UIUX 审计可在此僵尸 tab 上进行(不刷新),与本 bug 互不阻塞。
