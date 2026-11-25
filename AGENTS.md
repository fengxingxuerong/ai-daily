# AI 日报项目规则

## 项目事实

- 项目根目录：`C:\Users\Admin（无密码）\ai-daily`。
- WorkBuddy 规则镜像：`D:\WorkBuddy\2026-11-24-06-35-56\AGENTS.md`；两边改动需同步。
- 技术栈：Next.js 16 App Router、React 19、TypeScript、Tailwind CSS 4。
- 包管理固定使用 `npm`，不要引入 pnpm/yarn 或额外 UI 框架。
- `data/models.json` 是模型事实源；`data/leaderboard.json` 必须由模型数据重算，不手工改分数。
- 模型矩阵只收录当前旗舰。新增或替换型号时，同步更新 `tests/leaderboard.test.mjs` 的旗舰白名单。
- 未获得明确指令前，不部署、不推送、不创建远端仓库。

## 数据与事实边界

- 基准只接受 Artificial Analysis 独立评测的 `FrontierCode-AA 2.0`、`HLE-Diamond`、`AutomationBench-AA`。
- 分数必须标为 `independent-evaluation`，并保存版本、模式、来源 URL、观测日期和抓取日期。
- 不混用厂商自报、旧型号或不同 harness 分数；`models` 中的型号必须三项齐全，否则移入 `watchlist`。
- 缺失成绩不能按 0 处理，也不能参与综合排名。
- `scripts/check-data.mjs` 是数据门禁：只允许 `artificialanalysis.ai`，模型更新时间必须与 `meta.json` 一致；`insights.json` 与 `source-health.json` 是必需产物。
- pipeline 必须同步生成日报、索引、榜单、逐源健康、insights 和 GitHub Star 快照；`npm run insights:build` 可纯本地重算周报/趋势/事件，`npm run sources:check` 会真实试抓并更新健康快照，`npm run github:refresh` 只刷新 GitHub 快照。
- GitHub Star 的 24h/7d 只允许由足够接近的历史快照精确计算；没有窗口时保留 `null`，显示 `—`，不得估算或补 0。
- 事件必须保留 evidence、context、impact、judgment、nextSignal；判断边界要区分多源、单源和未核实，不得把编辑判断写成事实。
- B 站候选有效时，最终日报至少保留 2 个 B 站条目；不得把空结果伪装成已入选。
- 日报勘误通过条目上的 `correction: { note, correctedAt }` 留痕，保留原摘要与原文链接，不提供免认证编辑接口。
- `scripts/check-freshness.mjs` 是发布门禁：默认要求 30 小时内的当天日报、最多 2 个来源错误且拒绝意外降级；每日工作流必须在提交前运行。
- LLM 不参与模型评分，也不得根据新闻加减分。
- API Key 只放 `.env.local` 或服务端环境变量，不打印、不提交、不复制到其他文件。
- 站内助手支持 `primary` 与 `secondary` 两条服务端线路；客户端只能提交线路 id，不能提交任意 URL、模型或 Key。第二条线路通过 `LLM_API_KEY_2` 启用，可继承默认地址与模型。
- 助手更新指令必须走确定性意图识别和 `/api/assistant/refresh`，不能让 LLM 自称已更新。更新任务每个 IP 10 分钟一次，本地同时只允许一个任务；线上默认走 GitHub Actions。
- 助手聊天和刷新 POST 必须校验同源。本地限流可用内存；Vercel 必须配置 Upstash Redis REST，未配置、配置不完整或存储不可用时失败关闭。
- 助手问题和最近六轮历史会外发所选模型服务商，界面必须保留隐私提示；不得声称服务商不会留存或训练。
- 收藏、已读和阅读历史只能存浏览器 localStorage，并提供导入/导出；不得引入账号或上传用户阅读状态。
- `/api/v1/*`、`/openapi-v1.json`、`/llms.txt`、`/api/mcp` 只读公开数据，不得返回 Key、日志、私有配置或编辑能力。
- 每日通知默认关闭，Token/Webhook/邮件凭证只能进 GitHub Actions Secrets 或本地环境变量；通知脚本不得输出凭证或完整敏感 URL。

## 页面与组件

- 默认遵循 `DESIGN.md` 的深色编辑台视觉，不因一次优化另起视觉世界。
- 使用 WorkBuddy `web-artifacts-builder` 的可复用部分：React + TypeScript + Tailwind 的组件化开发、状态与交互分层、避免模板化的居中卡片堆叠和装饰性渐变。
- 该 skill 的 Vite/shadcn 初始化脚本不适用于当前 Next.js 工程，不要在仓库内运行。
- 保留现有字体、配色、圆角和描边体系；颜色只标记分类、厂商和状态，不承载正文。
- 用户可见改动必须检查桌面与移动布局、键盘焦点、`prefers-reduced-motion` 和浏览器控制台。
- 表格首列保持粘性，窄屏保留横向滚动提示；正文与元信息对比度不得低于 WCAG AA。

## 浏览器与进程纪律

- 浏览器任务先读用户级 `~/.dsh/AGENTS.md`。
- 双通道不可降级：A 为 `windows_computer_use_*` browserLane，B 为 `agent-browser` CLI；A 改状态后两侧都要重读。
- 当前 harness 若未暴露 A 通道，只能声明 B 通道结果，不能声称已完成双通道验证。
- 不主动启动新的常驻服务或沙箱。优先复用已在运行的本地预览；确需启动时，先说明进程与端口。
- 清理进程只杀本任务明确拥有的 PID，不批量杀 `node`。
- WorkBuddy safe-delete 可能阻断 `.next` 清理。构建报错时先试用 `env -u CODEBUDDY_TOOL_CALL_ID -u CODEBUDDY_SAFE_DELETE_BULK_STATE_DIR npm run build`，不要跳过门禁。

## 验证与交付

- 代码或数据改动后运行 `npm run check` 和 `npm run check:e2e`；后者包含生产构建、Chromium 浏览器流程与严重无障碍问题门禁。
- 测试命令保持 `node --test tests/**/*.test.mjs`；不要把 `tests/` 目录直接传给 Node。
- 每日数据更新后在提交前运行 `npm run check:freshness`；旧快照验收可显式设置 `FRESHNESS_DATE`，不得把旧日报冒充当天成功。
- 门禁只看真实退出码，不用管道后的 `$?` 代替。
- 页面改动需保存桌面与移动截图，并记录控制台错误数。
- 交付时区分“代码通过”和“浏览器已验证”；未验证项必须显式写出。

| 规则 | 由什么拦住 |
|---|---|
| 模型分数可追溯、缺项不补零 | `scripts/check-data.mjs` + `tests/dataset.test.mjs` |
| 只保留当前旗舰 | `tests/leaderboard.test.mjs` 旗舰白名单 |
| 榜单与模型数据一致 | `scripts/check-data.mjs` 重算校验 |
| 类型、数据、单测全绿 | `npm run check` |
| 生产构建可产出 | `npm run build` |
| 当天日报与来源健康 | `npm run check:freshness` + `tests/freshness.test.mjs` |
| 逐源健康与 insights 自洽 | `scripts/check-data.mjs` + `tests/intelligence.test.mjs` |
| GitHub Star 精确增速 | `buildGithubTrends` + `tests/intelligence.test.mjs` |
| 事件证据与下一信号 | `buildInsights` + `e2e/site.spec.ts` |
| 通知成功/失败文案 | `scripts/notify.mjs` + `tests/notify.test.mjs` |
| B 站最小配额 | `applySourceMinimums` + `tests/intelligence.test.mjs` |
| 搜索、收藏与公开 API | `e2e/site.spec.ts` + `tests/intelligence.test.mjs` |
| 生产限流不静默降级 | `src/lib/assistant-rate-limit.ts` + `tests/assistant.test.mjs` |
| 页面无回归与严重无障碍问题 | `npm run check:e2e` + `shots/e2e/` |
| 勘误结构合法 | `scripts/check-data.mjs` + `tests/dataset.test.mjs` |
