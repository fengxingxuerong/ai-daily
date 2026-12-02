# 本次功能与界面验收

日期：2026-12-01。项目：`C:\Users\Admin（无密码）\ai-daily`。基于生产构建运行，使用仓库原有公开数据，最新一期为 2026-11-26。

## 已执行的门禁

| 检查 | 结果 | 证据 |
| --- | --- | --- |
| `npm.cmd run check` | 退出码 0；类型、数据自洽、90 项单元测试通过，失败 0 | `tests/`，含新增 `reading.test.mjs` |
| `npm.cmd run check:e2e` | 退出码 0；生产构建成功，12 项浏览器/API 流程通过，失败 0 | `e2e/site.spec.ts`；`test-results/.last-run.json` 为 `status: passed`、`failedTests: []` |
| WorkBuddy `impeccable detect --json --changed` | `[]`，无剩余提示 | 本轮最终源码与 DESIGN.md |
| `git diff --check` | 退出码 0 | 无空白/冲突标记错误 |
| 构建产物核对 | 首页产物包含资讯编辑台、订阅入口、手机概览展开交互 | `.next/server/app/index.html`；本轮生成时间 `2026-12-01T10:34:09.364Z`，219692 字节 |
| 数据改动核对 | `git diff --name-only -- data` 为空 | 没有改写日报、健康快照或模型成绩 |

PowerShell 本机禁止直接执行 npm.ps1，因此使用等价的 npm.cmd 启动项目规定脚本。补装了项目对应的 Playwright Chromium 159 测试浏览器；没有切换项目依赖版本。

## 浏览器实际验证

- 页面：新首页、订阅中心，以及原有模型矩阵、榜单、搜索/收藏/导入导出、助手线路选择与隐私说明、归档 404、B 站、GitHub、周报、趋势和状态页。
- 新交互：批量已读后未读列表清空、撤销恢复、单条已读切换、关键词包含/排除、偏好刷新后保留、真实 Markdown 文件下载、手机概览展开/收起。
- 订阅：按分类与关键词生成链接，真实接口预览；切换 JSON Feed；零匹配空状态；API 试用结果可见。
- 接口：历史日报与目录、稳定分页、RSS/OPML 真实 XML 解析、JSON Feed、模型与榜单、OpenAPI、MCP 六个新增工具、无效参数 400 与缺失日期 404。
- 布局：320、390、768、1440 像素宽度下，首页与订阅页无页面级横向溢出；窄屏模型表保留原有横向滚动容器。
- 可访问性：跳到正文的键盘焦点可见，减少动效设置生效；所测页面 Axe 扫描未发现 serious/critical 问题。这是自动检查结果，不等于完整人工 WCAG 认证。
- 控制台：常规测试流程的 console error / pageerror 为 0；归档 404 流程单独允许预期的 404 资源消息。
- 独立 B 通道：使用专属 `ai-daily-review-8cf167994977` agent-browser 会话打开首页、实际点击进入订阅页、重新读取控件与加载完成的预览。`errors` 与 `console` 均无日志条目。
- 临时生产预览使用 `127.0.0.1:3100`；复查后已关闭该独立浏览器及本次启动的 PID 37700，未关闭其他进程。

## 截图

| 页面 | 桌面 | 手机 |
| --- | --- | --- |
| 首页首屏 | [1440px](../shots/e2e/home-1440-viewport.png) | [390px](../shots/e2e/home-390-viewport.png) |
| 首页整页 | [桌面](../shots/e2e/home-desktop.png) | [手机](../shots/e2e/home-mobile.png) |
| 订阅中心 | [桌面](../shots/e2e/subscribe-desktop.png) | [手机](../shots/e2e/subscribe-mobile.png) |
| 阅读工具 | [关键词与舒适模式](../shots/e2e/reading-personalized.png) | [批量已读状态](../shots/e2e/reading-all-read.png) |

截图按项目原有规则保存在被 Git 忽略的 `shots/e2e/`，文件实际存在于工作目录。

## 验证范围之外

- 本会话未暴露 `windows_computer_use_*` A 通道，仅完成 Playwright 与独立 agent-browser B 通道验证，不声称双通道验证。
- 没有执行新一轮资讯抓取、真实 LLM 聊天、消息推送或部署；没有调用 `check:freshness` 把旧快照当作当天日报验收。首页明确显示当前最新已生成日期。
- 没有验证第三方阅读器的实际安装导入、正式域名、生产凭证和线上限流设施。本地验证覆盖格式、内容和公开接口；部署域名仍由 `NEXT_PUBLIC_SITE_URL` 指定。
- 其他竞品尚未吸收的能力及原因见 [竞品对照](competitor-review.md)，包括跨端账号同步、原生客户端、语义聚类、复杂调度和新增专有通知渠道。
