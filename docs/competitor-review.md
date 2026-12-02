# AI 日报：竞品能力对照与本次落地

核对日期：2026-12-01。以本项目源码、六个 GitHub 项目的公开 README 为依据。对照功能设计，未复制第三方源码。README 中的路线图与未来计划不计作已上线能力，也不把营销描述视为性能验证。

## 对照对象与证据

| 项目 | 选取原因 | 本次核对的公开资料 |
| --- | --- | --- |
| [TrendRadar](https://github.com/sansan0/TrendRadar) | 中文聚合、筛选、推送、MCP 与报告阅读 | [README 核心功能](https://github.com/sansan0/TrendRadar/blob/master/README.md)，blob `e925e8e78cd38c9772bc83329166ae0bb7ed521d` |
| [NewsNow](https://github.com/ourongxing/newsnow) | 热点频道与紧凑阅读 | [README Features](https://github.com/ourongxing/newsnow/blob/main/README.md)：实时热点、缓存、OAuth 同步、MCP；个性化与多语言部分列为 Roadmap |
| [Folo](https://github.com/RSSNext/Folo) | 成熟阅读器、订阅标准、阅读状态与外部工作流 | [README Features](https://github.com/RSSNext/Folo/blob/dev/README.md)：RSS/Atom/JSON Feed、OPML、跨端、AI 摘要、翻译、集成、快捷键 |
| [Horizon](https://github.com/Thysrael/Horizon) | 同类 AI 日报、内容画像、配额、证据上下文 | [README Features / Profiles](https://github.com/Thysrael/Horizon/blob/main/README.md)，blob `e4871d0f41bdc735670d69b600d658193ca8c1c2` |
| [Meridian](https://github.com/iliane5/meridian) | 聚类、连续事件与解释型简报 | [README Key Features / Status](https://github.com/iliane5/meridian/blob/main/README.md)，blob `dcbda37a28db932321564e481c52f482e376920c`；自动简报与 newsletter 在该版本中仍是计划 |
| [Latent Feed](https://github.com/r2m-ai/latent-feed) | 研究/工程读者、关键词与 Obsidian 日记导出 | [README What it does / Output](https://github.com/r2m-ai/latent-feed/blob/main/README.md)，blob `70b4cbbfc34deca6ac61667ed321ac63ffce5cfb` |

## 能力矩阵

| 维度 | 对标能力 | 项目修改前 | 本次结果 |
| --- | --- | --- | --- |
| 内容采集 | 多平台、RSS、HN、arXiv、GitHub | 已有；知乎/X 依赖 RSSHub 配置 | 保留来源规则和去重；未擅自开通外部服务 |
| 编辑质量 | 重要性、跨源合并、来源配额、降级 | 已有摘要、点评、可靠性上限、B 站最低配额 | 复用已有能力，没有额外 LLM 成本 |
| 事件解释 | 证据、上下文、影响、下一信号 | 已有周报、趋势和事件页 | 首页加入七日话题入口及统计日期 |
| 首页信息层级 | 高密度热点阅读 | 大标题、三张接近等权卡片、长信息流、右侧留空 | 主新闻 + 两条简报，编辑台工具集中，侧栏显示趋势、模型、订阅、来源与归档 |
| 阅读状态 | 未读、星标、历史、批处理 | 收藏、已读记录、历史已有，缺状态筛选和批量操作 | 未读/收藏视图、单条已读/未读、批量已读与撤销、本期阅读进度 |
| 个性化 | 关注词、排除词、保存偏好 | 仅临时搜索/分类/来源/日期筛选 | 本地关注/排除关键词，逗号分隔、任一词匹配；偏好随原阅读记录导入导出 |
| 阅读密度 | 紧凑与摘要展开 | 单一密度 | 默认紧凑，可切舒适阅读；选择本地保存，勘误始终保留 |
| 排序 | 最新 / 影响度 | 固定顺序 | 编辑台、公开查询和 MCP 支持稳定排序 |
| 搜索接口 | 分页与筛选元数据 | q/source/category/days/limit | 增加 offset、total、hasMore、nextOffset、include、exclude、sort 与 facets |
| 标准订阅 | RSS 与 JSON Feed，按条件订阅 | 仅每期日报 RSS | 保留整期 RSS，新增逐条 RSS 2.0 与 JSON Feed 1.1，同一查询逻辑；可视化生成地址、真实数据预览 |
| 阅读器迁移 | OPML | 无 | 导出整期、全部资讯与全部分类订阅目录 |
| 笔记集成 | Markdown / Obsidian | 只能导出阅读状态 JSON | 导出当前筛选摘要；按日期与最新一期下载 Markdown，保留来源、原文、编辑判断与勘误 |
| 日报归档 API | 日期读取与目录 | 只有最新日报 JSON | 历史日报 JSON、分页目录、Markdown 下载 |
| 模型开放接口 | 可追溯模型与榜单数据 | 页面已有，缺公开接口 | models + watchlist、leaderboard JSON；模型分数不变 |
| Agent 接入 | MCP、OpenAPI、llms.txt | 已有 7 个只读 MCP 工具 | 增加 6 个只读工具，共 13 个；旧 search_news 继续返回数组，新 search_news_page 提供分页元数据 |
| 可发现性 | 接入文档与可运行 API 示例 | 接口主要藏在 README | 独立订阅中心、首页/导航/页脚入口、API 试用台、同步 OpenAPI 与 llms.txt |
| 新鲜度 | 报告与来源状态可见 | 有状态页，但首页容易被当作今天 | 首页明确标注最新已生成日期；侧栏显示来源快照与归档统计日期 |
| 可访问性 | 键盘、窄屏、减少动效 | 已有门禁 | 增加跳到正文链接、筛选焦点、320/390/768/1440 宽度与订阅页验证 |
| 通知分发 | 多渠道通知 | Telegram/飞书/Slack/Webhook/邮件已有 | 不重复建设，不触发真实外发 |

## 不直接照搬的能力与仍存在的差距

- OAuth 账号、云同步、上传阅读记录：NewsNow/Folo 有此能力；本项目明确要求阅读状态仅保存在浏览器，因此采用本地持久化与导入导出。
- 实时热榜刷新、按平台动态自适应采集、复杂分时推送、ntfy/Bark/钉钉/企业微信：仍未实现。当前产品是每日编辑简报，已有定时流水线和通用 Webhook；新增专有通知渠道与调度需要单独设计、凭证配置与运行验证。
- 原生手机/桌面客户端、播客收件箱、语音朗读、跨语言全文翻译：Folo 等有完整客户端与内容设施，本次未引入。当前工程保留中文摘要与原文跳转的产品边界。
- 语义聚类、嵌入检索、联网补充讨论、每种内容独立编辑画像：Horizon/Meridian 有更深的处理链。本项目已有可追溯事件与关键词查询，本次没有引入未经验证的向量库或增加 LLM 调用。
- 用户任意添加抓取源、网页配置编辑器、写入型 MCP：当前公开 API 只读，本次订阅构建器仅过滤已有公开归档，不是采集配置后台。
- OPML 本次支持导出本站订阅，不支持把任意第三方 OPML 导入成服务器抓取源。Markdown 可保存到 Obsidian，但没有读取或自动写入用户本地 vault。
- JSON 查询和订阅最多检索最近 60 期，每页最多 200 条；收藏/已读不进入公开订阅地址。`days` 按北京时间自然日计算，`0` 表示不限制天数。

## 设计依据

读取并应用 WorkBuddy 的 `web-artifacts-builder`、`frontend-design` 和 `impeccable`：组件与交互分层、避免居中大标题/等权卡片/装饰渐变堆叠，保留 DESIGN.md 的深色、原字体与强调色。对首页使用面向阅读的层级与分隔线，不更换 UI 框架。没有执行 Vite 或 shadcn 初始化脚本。

## 验证入口

`npm run check`：类型、数据与单元测试。`npm run check:e2e`：生产构建、原有流程、新阅读流程、订阅预览、真实公开接口、MCP、XML 解析、键盘、减少动效、桌面与窄屏、严重无障碍问题与控制台检查。

实际执行结果及截图见 `docs/verification.md`。浏览器 A 通道未在本会话暴露，不声称完成双通道验证。
