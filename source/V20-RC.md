# 工厂攻防战 RC1 · AGO-FD-003 审核版

基于 42ad43b1043ea1356ba17f9675bdeaaae23104e5，仅向 candidate/v20-rc1 提交。没有改动发布流程、日报工具、正式数据和 main。

## 评分和复盘

恢复 b5d935519a569cc2ab5eff9bc88188f0c53e5e4b 的 evaluate。按原始潜在流量及岗位重要性计算目标分，人员分按逐人撤减的冗余结果，出货分按满编出货比例封顶。原权重原样使用，满编出货为零时按原式给出货项满分。未设目标时仍保留基线内部 confirmedTargetsOnly 逻辑，但页面不将未配置岗位判为达标。满编差额只作诊断，不豁免扣分。

历史按人员、评分版本、任务指纹分组，新记录为 v1-baseline-fd003，不与 v2-rc1 或旧存档混排。原总分的附加标签 S/A/B/C 下限为 95/85/70/55，其余 D，不参与判定。无考核目标也可有原始分数，页面明确说明无目标。

同一诊断源按已设目标、实际期末及同设备状态和工位时长的满编参考分类。未设目标 NOT_ASSESSED，实际达标 MET，未达标且满编仍超目标 OBJECTIVE_CAPACITY_SHORTAGE，其余未达标 ACTIONABLE_GAP。OUT 为独立考核项，明细附于主末检行。满编参考不是数学最优。整点趋势以十小时任务为准。

## 交接

本班任务中按岗位编号选择 4、8、10 小时，从班初起算。到点释放未完成工件，按剩余秒数等待同岗位当班人员。停机位不接单，自动脱泡不受人工时长限制，OUT 与对应 VI 共用工时。跨班在同一 BU 切换班别，进入沙盘选择交接推演，接入上一次结算的剩余批次，包括原决策身份、路径位置和剩余时间。只替换沙盘期初，不覆盖日报或写正式存档。刷新后不保留沙盘。无跨日排班自动持久化。

## 复现与结果

在 source 目录使用 Node 24、已安装依赖及 Playwright Chromium。可用 PLAYWRIGHT_CHROMIUM_EXECUTABLE 指定浏览器。可选 node tools-compact.mjs 生成 WebP，未生成时使用 PNG。

- TypeScript --noEmit、Vite build 通过。Phaser 大包提示仍在。
- node tests/v10-engine.cjs 通过 28 例。node tests/v10-bu.cjs 和 node tests/v10-presentation.cjs 通过，覆盖 BU、型号路由、五种 VI 布阵、百万件批次上界。
- node tests/v20-score.cjs 通过。默认使用 git show 读取上述基线，浅克隆可追加该提交的 engine.ts 文件路径。本轮直接读取该 SHA 的源码。TV/MNT × 白夜 × 四阵型 × 两组配置共 32 组原始分项、总分、权重、台账、冗余、出货相同。另用测试专用 6 小时 BD 节拍验证 4/8/10 小时、有无接班、停机、同班与跨班续做。真实节拍验证末检共用出货及 8+1 脱泡批次。生产节拍未改。
- node tests/v10-data-center.mjs 通过合并日报、INK、重导、回滚、四班别确认开战结算。
- node tests/v20-browser.mjs 通过岗位时长、布阵、暂停、倍速、快速下班、沙盘交接、挑战隔离、历史刷新重开，四类结论均有浏览器断言和截图。首轮 Chrome Canvas 合成 TV，BD-1 设 4 小时，127 出货，期末 8，98.7 分。五种播放方式结果一致。四态测试使用 QA 接口设置合成输入后实际点击开战和快速下班。
- Windows 10 19045 / i5-12400F / Chromium 131.0.6778.33 / 1366×768 Canvas，以上浏览器脚本一次完整回归，首场采样 28.05 FPS，帧间隔 P95 44.8 ms。单场记录不作性能提升结论。未实测 Win7、Chrome 109、公司 Excel COM 和低配长时间运行。
