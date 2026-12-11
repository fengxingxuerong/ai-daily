# AI 日报 · Daily Intelligence

每天自动抓取中文与英文 AI 资讯，交给 LLM 选稿、翻译、写摘要，并维护一份基于公开基准的「大模型权威矩阵」。

- **今日日报**：B 站、微博、Hacker News、arXiv、GitHub 新项目与日榜、AI 媒体与官方博客
- **九个分类**：模型发布、产品应用、开源项目、研究论文、行业动态、教程观点、硬件算力、智能体、免费资源
- **旗舰矩阵**：只收录三项成绩齐全的当前旗舰，采用 FrontierCode-AA 2.0 代码、HLE-Diamond 推理、AutomationBench-AA 工具调用三项独立评测
- **可追溯**：每项分数保存原始指标、模型版本、评测模式、来源 URL 与日期；缺少同套件成绩的型号进入 watchlist，LLM 不参与评分
- **全自动**：GitHub Actions 每日抓取 → 写 JSON → 提交 → 连接 Vercel 后自动构建
- **搜索与阅读**：全文搜索、⌘K、来源/时间/分类筛选、收藏、已读、历史与本地导入导出
- **B 站频道**：最近七天 AI 视频聚合，每日保留 2 个入选名额
- **GitHub Star 增速**：新项目与热榜总 Star 快照，精确计算 24h/7d 差值，不估算
- **周报与趋势**：每周简报、话题升温、跨来源事件时间线，以及证据/影响/下一信号
- **主动通知**：每日流程成功或失败后推送 Telegram、飞书、Slack、通用 Webhook 或邮件
- **开放数据**：公开 JSON API、OpenAPI、`llms.txt` 与只读 MCP
- **渠道健康**：逐源成功率、AI 含量、连续失败与最近成功时间
- **站内更新**：直接对助手说“更新今天的 AI 日报”，任务完成后页面自动刷新
- **阅读编辑台**：未读/收藏视图、关注与排除词、影响度/时间排序、紧凑/舒适阅读、批量已读与撤销；偏好只存当前浏览器
- **订阅中心**：`/subscribe` 可视化生成逐条 RSS / JSON Feed，下载 OPML、Markdown，预览筛选结果并试用 API

本次与六个开源竞品的能力对照、已落地功能和剩余差距，见 [竞品对照](docs/competitor-review.md)。

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 配置模型 API
cp .env.example .env.local
#    填入 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL

# 3. 生成第一期日报
npm run pipeline

# 4. 本地预览
npm run dev
```

打开 http://localhost:3000 。

站内助手支持两条线路切换。第二条 Key 只需写入 `.env.local` 的 `LLM_API_KEY_2`；如果地址或模型不同，再设置 `LLM_BASE_URL_2`、`LLM_MODEL_2`。密钥不要写进前端或提交到仓库。

首次运行会真实请求所有数据源并调用 3-5 次 LLM，通常 1-3 分钟。如果模型不可用，会自动退化为「自动摘录模式」，仍然能生成页面。

## 常用命令

```bash
npm run pipeline              # 抓取 + LLM 编辑 + 更新榜单 + 写数据
npm run pipeline -- --dry-run # 跑完整流程但不写文件
node scripts/pipeline.mjs --date=2026-11-24  # 指定日期重跑
npm run dev                   # 本地开发
npm run build                 # 生产构建（会自动跑数据校验）
npm run check                 # typecheck + 数据校验 + 单测，提交前跑这个
npm run check:data            # 只校验 data/ 的自洽性
npm run check:freshness       # 校验当天日报、运行时间、来源错误与降级状态
npm run insights:build        # 从现有日报重算周报、话题趋势与事件时间线
npm run github:refresh        # 刷新 GitHub AI 项目总 Star 快照与精确增速
npm run sources:check         # 试抓全部渠道并更新 source-health.json；有失败时退出 1
node scripts/notify.mjs       # 按本地环境变量发送一次通知；未配置则跳过
npm test                      # 只跑单测
npm run check:e2e             # 构建后用真实浏览器跑首页、助手、移动端、接口与无障碍门禁
```

## 质量门禁

五道闸，任意一道不过就阻断构建或 CI：

| 命令 | 拦什么 |
| --- | --- |
| `npm run typecheck` | 类型错误 |
| `npm run check:data` | 数据结构与跨文件一致性（见下） |
| `npm run check:freshness` | 当天日报是否新鲜、是否空稿、来源错误是否超阈值、是否意外降级 |
| `npm test` | 编辑决策与工具函数的单测（`node:test`） |
| `npm run test:e2e` | Chromium 真实浏览器流程、控制台错误、移动端溢出与严重无障碍问题 |

`check-data.mjs` 校验的内容：

- `config` / `models` / `leaderboard` / `meta` / `reports` / `insights` / `source-health` / `github-trends` 的 schema（zod），以及三项权重和为 1、模型 id 不重复、来源字段齐全；
- 每个基准分数必须来自 `artificialanalysis.ai`，并标为 `independent-evaluation`；只接受 FrontierCode-AA 2.0、HLE-Diamond、AutomationBench-AA，且排名模型必须三项齐全；
- `leaderboard.json` 的行数、rank、score、coverage 必须与 `models.json` 重算值一致；
- 日报与索引双向对应，`itemCount` / `headline` / `stats.selected` 对得上，`topStoryIds` 都在 items 里，条目按 importance 降序；
- 源健康计数、成功率、AI 比例自洽；事件条目 `key` 必须等于 `date:id`，证据、影响和下一信号字段齐全；
- GitHub Star 快照历史不超过 30 条，缺失历史窗口时增速为 `null`，不补 0 或估算。

基准结果超过 180 天未更新会报警告但不阻断，页面会保留观测日期。`prebuild` 已挂上 `check:data`，Vercel 构建时坏数据会直接失败而不是静默出空白页。每日工作流在提交前额外运行 `check:freshness`：默认要求 30 小时内生成当天日报、最多 2 个来源错误且不能意外降级到自动摘录；不达标时工作流失败并保留线上旧页面。

`check:freshness` 失败时先看输出的「下一步」提示：当天日报缺失通常是每日工作流（北京时间 07:00 定时）没跑或提交前失败，去 Actions 的 **Daily AI Report** 看最近一次运行；报降级摘录通常是 Actions Secret `LLM_API_KEY` 未配置或上游不可用——无密钥时工作流会自动放行摘录版，配了密钥则必须 LLM 生成成功。本地验收旧快照用 `FRESHNESS_DATE=<日报日期>`，明确接受摘录版再加 `FRESHNESS_ALLOW_FALLBACK=true`，不要用它把旧日报冒充当天成功。

## 环境变量

| 变量 | 用途 | 必需 |
| --- | --- | --- |
| `LLM_BASE_URL` | OpenAI 兼容接口地址，如 `https://api.deepseek.com/v1` | 是 |
| `LLM_API_KEY` | 模型 API Key | 是 |
| `LLM_MODEL` | 模型名，如 `bailu-2.8` / `deepseek-chat` | 是 |
| `LLM_LABEL` | 默认助手线路显示名 | 否 |
| `LLM_BASE_URL_2` | 第二条助手线路地址；留空则继承 `LLM_BASE_URL` | 否 |
| `LLM_API_KEY_2` | 第二条助手线路 Key；填入后助手下拉框自动出现备用线路 | 否 |
| `LLM_MODEL_2` | 第二条助手线路模型；留空则继承 `LLM_MODEL` | 否 |
| `LLM_LABEL_2` | 第二条助手线路显示名 | 否 |
| `NEXT_PUBLIC_SITE_URL` | 站点对外域名，用于 canonical / og:image / RSS / sitemap 的绝对地址 | 部署时建议设 |
| `GITHUB_TOKEN` | 提高 GitHub API 限额；Vercel 刷新接口中作为 PAT | 否 |
| `RSSHUB_BASE` | RSSHub 实例地址，启用知乎 / X 来源 | 否 |
| `CRON_SECRET` | `/api/refresh` 的 Bearer 口令 | 否 |
| `GITHUB_REPO` | `owner/repo`，手动触发 workflow 用 | 否 |
| `GITHUB_WORKFLOW` | workflow 文件名，默认 `daily.yml` | 否 |
| `ALLOW_LOCAL_REFRESH` | 仅在自托管且文件系统可写时允许助手直接运行本地流水线 | 否 |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST 地址；也支持 `KV_REST_API_URL` | Vercel 必填 |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST Token；也支持 `KV_REST_API_TOKEN` | Vercel 必填 |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Telegram 每日结果通知 | 否 |
| `FEISHU_WEBHOOK_URL` | 飞书机器人 Webhook | 否 |
| `SLACK_WEBHOOK_URL` | Slack Incoming Webhook | 否 |
| `GENERIC_WEBHOOK_URL` | 自定义 JSON Webhook | 否 |
| `RESEND_API_KEY` / `NOTIFY_EMAIL_TO` / `NOTIFY_EMAIL_FROM` | Resend 邮件通知 | 否 |

> `NEXT_PUBLIC_SITE_URL` 留空时会依次回退到 Vercel 注入的生产域名、`http://localhost:3000`。出现在 canonical 与 og:image 里的地址必须是对外可访问的域名，否则社交平台抓不到分享图。

> `.env.local` 已被 gitignore。不要把 Key 写进代码或提交历史。

## 部署到 Vercel + GitHub Actions

1. 新建 GitHub 仓库并推送本项目。
2. 在 Vercel 导入仓库，框架会自动识别为 Next.js，无需额外配置。
3. Vercel → Settings → Environment Variables 添加：
   - `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`
   - `NEXT_PUBLIC_SITE_URL`（正式域名，影响 canonical / 分享图 / RSS）
   - `UPSTASH_REDIS_REST_URL`、`UPSTASH_REDIS_REST_TOKEN`（生产环境持久化限流，缺失时助手拒绝请求）
   - 可选：`CRON_SECRET`、`GITHUB_REPO`、`GITHUB_TOKEN`（需要 `repo` + `workflow` 权限的 PAT）
4. 打开 GitHub 仓库 → Settings → Actions → General → Workflow permissions，选择 **Read and write permissions**。
5. 在 GitHub → Settings → Secrets and variables → Actions 添加：
   - Secret：`LLM_API_KEY`
   - Variables（可选）：`LLM_BASE_URL`、`LLM_MODEL`、`RSSHUB_BASE`、`NEXT_PUBLIC_SITE_URL`
   - 通知 Secrets（可选）：`TELEGRAM_BOT_TOKEN`、`TELEGRAM_CHAT_ID`、`FEISHU_WEBHOOK_URL`、`SLACK_WEBHOOK_URL`、`GENERIC_WEBHOOK_URL`、`RESEND_API_KEY`、`NOTIFY_EMAIL_TO`、`NOTIFY_EMAIL_FROM`
6. 进入 Actions → **Daily AI Report** → Run workflow，手动跑一次验证。
7. 之后每天北京时间 07:00 自动运行；提交数据后 Vercel 会自动重新部署。

> GitHub Actions 用仓库内置的 `GITHUB_TOKEN` 提交数据；Vercel 监听的是 git push，因此仍会正常触发构建。

### 手动触发刷新接口

配置 `CRON_SECRET`、`GITHUB_TOKEN`（PAT）、`GITHUB_REPO` 后：

```bash
curl -X POST https://your-site.vercel.app/api/refresh \
  -H "Authorization: Bearer $CRON_SECRET" \
  -H "Content-Type: application/json" \
  -d '{}'
```

该接口只负责向 GitHub 发起 `workflow_dispatch`，真正的抓取在 Actions 里执行。

也可以直接对站内助手说“更新今天的 AI 日报”。本地预览会启动 `scripts/pipeline.mjs`，线上环境会触发 GitHub Actions；助手轮询任务状态，成功后自动刷新页面，失败时保留旧内容。更新接口每个 IP 10 分钟最多触发一次，本地同时只允许一个任务。

## 项目结构

```
data/
  config.json            # 权重、单次调整上限、报告条数
  models.json            # 模型基线数据（站点唯一事实来源）
  leaderboard.json        # 由 models.json 重算的榜单快照
  meta.json              # 最近运行状态
  insights.json         # 周报、话题趋势与事件时间线
  source-health.json    # 逐源抓取健康快照
  github-trends.json    # GitHub 项目总 Star 与精确增速快照
  reports/
    index.json           # 日报索引
    YYYY-MM-DD.json      # 每日日报
scripts/
  pipeline.mjs           # 主流程：抓取 → 选稿 → 日报 → 榜单
  check-data.mjs         # 数据结构与跨文件一致性
  check-freshness.mjs    # 当天日报、来源健康与降级门禁
  check-sources.mjs      # 逐源试抓与健康快照
  build-insights.mjs     # 周报、趋势与事件时间线重算
  refresh-github-trends.mjs # GitHub Star 快照刷新
  notify.mjs             # 每日成功/失败通知
  lib/sources.mjs        # 抓取调度与统一 item 结构
  lib/bilibili.mjs       # B 站热榜 / 搜索
  lib/feeds.mjs          # RSS / Atom 解析
  lib/http.mjs           # 带超时与重试的 fetch
  lib/llm.mjs            # OpenAI 兼容客户端 + JSON 提取 + 重试
  lib/schemas.mjs        # zod 校验
  lib/leaderboard.mjs    # 综合分与三项基准榜单
  lib/utils.mjs          # 去重、归一化、日期、限流
assets/fonts/            # 分享图用的 Noto Sans SC（SIL OFL 1.1）
src/
  app/                   # Next.js App Router 页面
  app/feed.xml/route.ts  # RSS 2.0
  app/sitemap.ts         # 站点地图（含每期日报）
  app/robots.ts          # 爬虫规则
  app/opengraph-image.tsx# 动态分享卡（1200×630）
  components/            # 信息流、雷达图、榜单、表格等
  lib/                   # 类型、数据读取、格式化、站点常量
e2e/site.spec.ts         # Chromium 浏览器、接口与无障碍门禁
.github/workflows/ci.yml
.github/workflows/daily.yml
PRODUCT.md               # 产品事实（谁在用、边界、待定项）
DESIGN.md                # 设计令牌与规则
LICENSE                  # MIT 许可证
```

## 分发与 SEO

| 地址 | 内容 |
| --- | --- |
| `/feed.xml` | RSS 2.0，最近 30 期日报，每期一条 |
| `/sitemap.xml` | 首页 + 四个常驻页 + 每期日报，带 lastmod |
| `/robots.txt` | 允许抓取，屏蔽 `/api/`，声明 sitemap |
| `/opengraph-image` | 1200×630 分享卡，随最新一期内容生成 |

分享卡在构建时按最新一期渲染，字体走 `assets/fonts/` 本地文件（Noto Sans SC，SIL OFL 1.1，可随仓库分发）。新增页面时记得补 `alternates.canonical` 与 `openGraph.url`，否则会被规范到首页。

## 权威基准矩阵怎么维护

1. `data/models.json` 的 `models` 只收录三项成绩齐全的当前旗舰；每个分数必须保存 `benchmark`、`version`、`mode`、`sourceType`、`sourceUrl`、`observedAt`、`retrievedAt`。
2. 代码使用 FrontierCode-AA 2.0，工具调用使用 AutomationBench-AA，推理使用 HLE-Diamond；只接受 Artificial Analysis 独立评测。
3. 综合分 = 代码 40% + 推理 30% + 工具调用 30%；缺少同套件成绩的型号移入 `watchlist`，不参与排名。
4. LLM 不参与模型评分，日报流水线也不会修改模型分数。
5. 数据门禁会拒绝非独立评测域名、错误来源类型、缺项模型和重算不一致的榜单。

想加入新模型或更新成绩，先在 `data/models.json` 补齐可追溯基准，再运行 `npm run check:data` 和 `npm run build`。

## 增加数据源

编辑 `scripts/lib/sources.mjs`：

- RSS：在 `RSS_FEEDS` 数组里加 `{ id, name, url, filter, limit }`
- B 站：改 `fetchBilibili()` 中的榜单分区或关键词
- GitHub：`fetchGitHub()` 的 `queries` 控制主题检索（含 `topic:free llm` 专抓免费额度清单）；`fetchGitHubTrending()` 抓每日热榜页面
- Hacker News：`fetchHackerNews()` 里的查询组，含 agent 与 free tier 专项
- 知乎 / X：配置 `RSSHUB_BASE` 后会自动启用 `fetchRSSHub()` 里的路由
- 其他平台：新增一个 `fetchXxx()`，返回统一 item 结构，并加入 `collectAll()` 的 tasks

> InfoQ 中文 RSS 已移除：`www.infoq.cn/feed` 对非中国 IP 返回 451，GitHub Actions 上会每天固定报错一次。

统一 item 结构：

```js
{
  source: "rss",
  sourceName: "量子位",
  title: "标题",
  url: "https://...",
  publishedAt: "2026-11-24T01:00:00.000Z",
  excerpt: "正文摘要",
  heat: 1200,
  thumbnail: null,
  author: ""
}
```

## 搜索、B 站与趋势

- 顶部“搜索”或 `Ctrl/⌘ + K` 打开跨归档全文搜索；信息流支持来源、时间范围与分类筛选。
- 收藏、已读和阅读历史只保存在当前浏览器，可在搜索面板导入/导出 JSON，不需要账号。
- `/bilibili` 展示最近七天通过 AI 相关性筛选的 B 站内容；pipeline 在候选有效时保留至少 2 个 B 站名额。
- `/github` 展示 GitHub AI 项目总 Star、今日新增和精确 24h/7d 增速；首个快照没有历史差值时显示 `—`。
- `/weekly` 生成按原文链接去重的每周简报；`/trends` 展示近七天话题变化、跨来源事件时间线，以及证据、影响维度、判断边界和下一信号。
- `/status` 展示逐源抓取状态、条数、AI 含量、历史成功率、连续失败和最后成功时间。

## 公开 API 与 MCP

所有接口只读、无需 Key，返回公开日报数据，不包含凭证、日志或用户阅读状态：

- `GET /api/v1/daily/latest.json`
- `GET /api/v1/items.json?q=agent&days=7&limit=20`
- `GET /api/v1/items.json?include=Agent,Claude&exclude=招聘&sort=importance&limit=20&offset=0`：分页，返回 total / count / hasMore / nextOffset
- `GET /api/v1/reports.json?limit=30&offset=0`：日报目录
- `GET /api/v1/daily/{YYYY-MM-DD}.json`：历史日报
- `GET /api/v1/daily/latest.md` 或 `/api/v1/daily/{YYYY-MM-DD}.md`：Markdown 摘要
- `GET /api/v1/facets.json`：分类、来源与标签
- `GET /api/v1/models.json`、`GET /api/v1/leaderboard.json`：带来源的模型成绩与独立榜单
- `GET /api/v1/category/{category}.json`
- `GET /api/v1/trends.json`
- `GET /api/v1/events.json`
- `GET /api/v1/weekly/latest.json`
- `GET /api/v1/source-health.json`
- `GET /api/v1/github-trends.json`
- `GET /openapi-v1.json`：OpenAPI 3.1 描述
- `GET /llms.txt`：Agent 接入说明
- `POST /api/mcp`：Streamable HTTP MCP，工具包括 `get_latest_daily`、`search_news`、`get_trends`、`get_events`、`get_weekly`、`get_source_health`、`get_github_trends`

MCP 另提供 `get_daily`、`list_reports`、`get_facets`、`get_models`、`get_leaderboard`、`search_news_page`。旧 `search_news` 保持数组返回值，新分页工具返回总数和后续页游标（offset）。

`/feed.xml` 仍按每期日报订阅；`/feeds/items.xml` 为逐条 RSS 2.0，`/feeds/items.json` 为 JSON Feed 1.1，均支持同一组查询条件；`/feeds.opml` 可把本站分类目录一次导入阅读器。查询覆盖最近 60 期；`days` 按北京时间自然日计算，0 表示不限制天数。关注词与排除词用逗号分隔、忽略大小写，最多各 20 个词；关注词匹配任一词，排除词命中任一词即隐藏。公开订阅不包含个人收藏或已读状态。

## 每日更新通知

每日工作流无论成功或失败都会运行 `scripts/notify.mjs`。通知默认关闭，只有配置对应 GitHub Actions Secret 后才发送；支持 Telegram、飞书、Slack、通用 JSON Webhook 与 Resend 邮件，可同时配置多个渠道。密钥不会进入仓库、页面或日志。

## 纠错与隐私

- 发现摘要误读或事实错误时，在 `data/reports/YYYY-MM-DD.json` 对应条目的 `items[]` 追加 `correction: { note, correctedAt }`，保留原摘要与原文链接，再运行 `npm run check && npm run build`。页面会展示“更正 + 日期 + 说明”，变更进入 git 历史。
- 勘误只由维护者修改数据文件完成，公开站点不提供免认证编辑接口。
- 助手只在当前页面内存中保留对话，并把问题、最近六轮历史及本站上下文发送到所选模型服务商。本站不持久保存聊天；服务商的日志、训练与留存策略以其说明为准。

## 已知限制

- B 站 / 微博接口可能限流或改版；单个源失败不会影响整期日报。
- RSSHub 公共实例不稳定，建议自建或使用可信实例。
- LLM 可能误译或漏掉限定条件，重要结论请点原文核对。
- 基准结果可能滞后；三项成绩虽为统一独立评测，版本与 effort 不同仍会影响结果，比较前需看口径。
- 模型价格与上下文来自公开信息，可能滞后，采购前以厂商页面为准。
- 基准矩阵不构成投资、采购或选型建议。

## 安全

- API Key 只放在 `.env.local` 或平台环境变量中，绝不提交。
- 如果 Key 曾出现在聊天记录、截图或公开仓库里，请立即到服务商后台轮换。
- `CRON_SECRET` 建议使用 32 位以上随机字符串。
- 本地助手使用内存限流；Vercel 使用 Redis REST 持久化固定窗口限流，未配置、配置不完整或 Redis 不可用时失败关闭，避免多实例绕过或无限调用模型。
- 助手 POST 与日报刷新 POST 都校验同源请求；服务端只接受线路 ID，不接受客户端提交 URL、模型或 Key。

## License

MIT（代码）。资讯版权归原作者，本站仅做摘要与跳转。
