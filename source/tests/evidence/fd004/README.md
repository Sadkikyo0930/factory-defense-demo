# AGO-FD-004 操作记录

核对基线 `6beff8b27ae5356cb4a08436dc9b08c4adc83b17`。使用合成任务、内存成绩服务和 Chromium 131.0.6778.33 的 Canvas 模式。截图为 1280×720，另检查 MNT 1600×900 控件边界。未在公司 Win7 和 Chrome 109 上复测。

## 布阵

| 修改前 | 逐人选班后 |
| --- | --- |
| ![原布阵](before-tv.jpg) | ![TV 同岗 D、A、0.5](after-tv.jpg) |
| ![任务参数](after-task.jpg) | ![MNT 多人班次](after-mnt.jpg) |

左侧序号对应工位号。D 班 10 小时，A 班 8 小时，0.5 班 4 小时。祛除 2 号撤下再补人默认 D，3 号仍为 0.5。保存任务参数及再战保留设置。开战后控件禁用，强发 change 也不能篡改工时。MNT 的 OC VI 四人分别选 D、A、0.5、D，LCM VI 另选 0.5。自动脱泡无个人工时。

## 结算与明细

| 修改前 | 修改后 |
| --- | --- |
| ![原结算](before-result.jpg) | ![新结算](after-result.jpg) |
| ![原复盘](before-detail.jpg) | ![新复盘](after-detail.jpg) |

同为 TV 祛除 3 人、贴胶 1 人、BD 2 人、UV 1 人。祛除 2 号、BD 1 号选 A，祛除 3 号选 0.5，其余 D。两次总分均为 57.7，WIP 43.3977326304059，人员 14.285714285714286，出货 0。未设置目标不计入未达标数。详细复盘保留岗位台账及工时。

## 本机执行结果

在 source 目录执行。基线先以 `node node_modules/vite/bin/vite.js build --outDir before` 构建，再用 `node tests/fd004.mjs before` 拍摄原版。下列候选验证均通过。

| 命令 | 检查 |
| --- | --- |
| `node node_modules/typescript/bin/tsc --noEmit` | 类型检查 |
| `node node_modules/vite/bin/vite.js build` | 生产构建，保留 Phaser 大分包提示 |
| `node tests/fd004.mjs` | 实际布阵、撤下补人、锁定、复盘、重布阵和控件边界，无页面异常或 HTTP 错误 |
| `node tests/v10-engine.cjs` | 28 个原引擎场景 |
| `node tests/v20-score.cjs ../v20-candidate/before/fd003-base.ts` | 32 组基准评分和台账，四种工区班次、4/8/10 小时、班内与跨班接力、无人、停机、共用 OUT 和批次结转 |
| `node tests/v10-bu.cjs` | 工区、班别、型号与数量守恒 |
| `node tests/v10-presentation.cjs` | 五种末检布阵、动画与结果一致性 |
| `node tests/v20-browser.mjs` | 倍速、暂停、五局一致、沙盘、挑战、交接、历史与四类目标状态 |
| `node tests/v10-data-center.mjs` | 合成日报导入、分班、重导、失败回滚及复盘 |

评分基线文件来自 b5d935519a569cc2ab5eff9bc88188f0c53e5e4b 的 source/src/v10/engine.ts。在包含该提交的 Git 仓库可直接运行 `node tests/v20-score.cjs`。
