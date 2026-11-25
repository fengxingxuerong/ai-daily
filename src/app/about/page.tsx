import type { Metadata } from "next";
import Link from "next/link";
import { getModels, getReports } from "@/lib/data";
import { PageHeader, SectionTitle } from "@/components/Layout";

const DESCRIPTION = "AI 日报的抓取、筛选、LLM 编辑与权威基准矩阵说明。";

export const metadata: Metadata = {
  title: "它是怎么自动运转的",
  description: DESCRIPTION,
  alternates: { canonical: "/about" },
  openGraph: { url: "/about", title: "它是怎么自动运转的", description: DESCRIPTION },
};

const STEPS = [
  {
    num: "01",
    title: "并发抓取",
    body: "B 站全站/科技区热榜、微博热搜、Hacker News、arXiv、GitHub 新项目、8 个 AI 媒体与官方博客 RSS。单个源失败不会阻塞整条流水线，错误会写进运行日志。",
  },
  {
    num: "02",
    title: "清洗与归一化",
    body: "去掉 HTML、解码实体、统一时间与链接，剥离 utm 等追踪参数。B 站与综合科技媒体会用关键词先做一轮 AI 相关性过滤。",
  },
  {
    num: "03",
    title: "去重与排序",
    body: "先按规范 URL 去重，再按标题相似度合并同一事件；随后用「时效 32% + 热度 26% + 来源权重 16% + 关键词 16%」排序，取前 60 条进模型池。",
  },
  {
    num: "04",
    title: "LLM 选稿",
    body: "候选按 18 条一批，交给编辑模型挑出最有价值的条目，翻译/改写中文标题，写 50-90 字摘要、分类、标签、影响分与一句点评。每批最多 8 条，避免灌水。",
  },
  {
    num: "05",
    title: "生成导语",
    body: "第二次调用只拿已选条目，写今日 headline、3-4 句 overview 与 2-4 条必读。所有内容必须来自给定材料，不允许补充原文没有的数字。",
  },
  {
    num: "06",
    title: "落盘与部署",
    body: "日报写入 data/reports/YYYY-MM-DD.json，更新索引与运行元数据；GitHub Actions 提交变更，Vercel 检测到 push 后自动构建静态页面。",
  },
  {
    num: "07",
    title: "基准矩阵",
    body: "模型矩阵只收录三项成绩齐全的当前旗舰，不使用 LLM 调分。代码采用 FrontierCode-AA 2.0，推理采用 HLE-Diamond，工具调用采用 AutomationBench-AA；成绩来自 Artificial Analysis 独立评测。",
  },
];

const SOURCES = [
  { name: "B 站热榜", type: "视频 / 社区", detail: "全站榜、科技区榜与热门列表，按 AI 关键词过滤" },
  { name: "微博热搜", type: "社交", detail: "公开热搜接口，只保留与 AI 相关的词条" },
  { name: "Hacker News", type: "技术社区", detail: "Algolia 搜索近 4 天 AI / LLM / OpenAI 故事，按 points 过滤" },
  { name: "arXiv", type: "论文", detail: "cs.AI / cs.CL / cs.LG 最新投稿" },
  { name: "GitHub", type: "开源", detail: "topic:llm、ai-agents、generative-ai 的新项目，按 star 排序" },
  { name: "量子位 / 机器之心", type: "中文媒体", detail: "RSS 全文源，保留最近 12 天" },
  { name: "36 氪", type: "科技媒体", detail: "综合 RSS，仅保留 AI 相关文章" },
  { name: "OpenAI / DeepMind", type: "官方博客", detail: "官方 RSS，模型与产品动态" },
  { name: "TechCrunch / The Verge", type: "英文科技媒体", detail: "AI 垂类 RSS，补充海外产品与融资动态" },
  { name: "知乎 / X", type: "可选", detail: "配置 RSSHUB_BASE 后启用，默认关闭以避免反爬不稳定" },
];

const GUARDRAILS = [
  {
    title: "来源必须可点",
    body: "每一条日报都保留原文链接，摘要不允许脱离原文；模型榜每次调整必须附上近期日报里的真实 URL，陌生链接会被丢弃。",
  },
  {
    title: "来源必须可追溯",
    body: "每个基准分数都保存原始指标、模型版本、评测模式、来源 URL 与观测日期；页面允许直接跳回官方来源核对。",
  },
  {
    title: "失败也要出报",
    body: "LLM 超时、限流或返回坏 JSON 时，流水线会退化为「自动摘录模式」，按热度输出原始标题与摘要，而不是让页面开天窗。",
  },
  {
    title: "所有判断留痕",
    body: "日报按日期存档；模型基准数据保存在 models.json，榜单由脚本从原始分数重算，不保留人工或 LLM 调整空间。",
  },
  {
    title: "纠错留痕",
    body: "发现摘要误读或事实错误时，在对应 JSON 条目追加 correction 勘误，保留原文并重新构建；页面会显示更正日期与说明，修改进入 git 历史。",
  },
  {
    title: "隐私边界",
    body: "助手只把问题、最近对话与本站上下文提交到所选模型服务商，不在本站持久保存聊天。服务商的日志与留存策略以其说明为准，请勿发送密钥或个人信息。",
  },
  {
    title: "静态优先",
    body: "页面在构建时生成，不依赖运行时数据库。资讯与分数就是仓库里的 JSON，随时可以 diff、回滚或迁移。",
  },
];

export default function AboutPage() {
  const models = getModels();
  const reports = getReports();

  return (
    <div>
      <PageHeader
        kicker="HOW IT WORKS · 自动化说明"
        title={
          <>
            没有编辑排班，
            <br className="hidden sm:block" />
            只有一条流水线。
          </>
        }
        description="这个站点每天自己抓取、自己选稿、自己写摘要，并用公开基准维护模型矩阵。下面是它完整的运转方式，以及我们给它上的几道锁。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">每天 07:00 更新</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">3-5 次 LLM 调用 / 天</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{models.length} 个模型 · {reports.length} 期日报</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">静态页面 + 动态助手</span>
        </div>
      </PageHeader>

      <section className="shell">
        <SectionTitle index="01" title="一条日报的旅程" desc="从公开网页到可读的日报，中间经过七道工序。" />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.num} className={`card p-5 ${index === 0 ? "border-[rgba(217,255,67,0.24)]" : ""}`}>
              <div className="flex items-center justify-between">
                <span className="step-num">STEP {step.num}</span>
                <span className="mono text-[9px] text-[var(--dim)]">{index < 6 ? "自动化" : "每周"}</span>
              </div>
              <h3 className="mt-3 text-[15px] font-semibold tracking-[-0.01em]">{step.title}</h3>
              <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">{step.body}</p>
            </div>
          ))}
          <div className="card flex flex-col justify-between border-dashed p-5">
            <div>
              <span className="step-num">OUTPUT</span>
              <h3 className="mt-3 text-[15px] font-semibold">今天的产物</h3>
              <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">
                JSON 数据、静态页面、一份可回滚的 git 提交，以及一张带证据链的模型榜。
              </p>
            </div>
            <Link href="/" className="mono mt-4 text-[10px] tracking-[0.1em] text-[var(--acid)]">
              看今日日报 →
            </Link>
          </div>
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="02" title="防止自动更新变成自动失控" desc="自动化最容易犯的错，是看起来很勤快。" />
        <div className="grid gap-3 md:grid-cols-2">
          {GUARDRAILS.map((item, index) => (
            <div key={item.title} className={`card p-5 ${index === GUARDRAILS.length - 1 ? "md:col-span-2" : ""}`}>
              <div className="flex items-center gap-3">
                <span className="mono text-[10px] text-[var(--acid)]">0{index + 1}</span>
                <h3 className="text-[14.5px] font-semibold">{item.title}</h3>
              </div>
              <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="03" title="数据源清单" desc="默认开启的来源如下；反爬较强或需要授权的平台默认关闭。" />
        <div className="table-wrap">
          <table className="model-table !min-w-[720px]">
            <thead>
              <tr>
                <th className="!text-left">来源</th>
                <th className="!text-left">类型</th>
                <th className="!text-left">抓取内容</th>
              </tr>
            </thead>
            <tbody>
              {SOURCES.map((source) => (
                <tr key={source.name}>
                  <td className="!text-left font-medium">{source.name}</td>
                  <td className="!text-left text-[var(--muted)]">{source.type}</td>
                  <td className="!text-left !whitespace-normal text-[11.5px] leading-6 text-[var(--muted)]">{source.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="04" title="它也会坏，以及坏了怎么办" />
        <div className="grid gap-3 md:grid-cols-2">
          <div className="card min-w-0 p-6">
            <h3 className="text-[15px] font-semibold">已知限制</h3>
            <ul className="mt-3 space-y-2.5 text-[12px] leading-6 text-[var(--muted)]">
              <li>· RSS 与热榜接口可能改版或限流，抓取失败会跳过该源，不保证每天来源齐全。</li>
              <li>· LLM 可能误译、漏掉限定条件，或把相关事件写成因果；重要结论请点原文核对。</li>
              <li>· 基准结果可能滞后；三项成绩虽为统一独立评测，effort 与版本不同仍会影响结果，比较前需看模式。</li>
              <li>· 收录不等于推荐，标题中的「最强」「颠覆」不代表本站立场。</li>
            </ul>
          </div>
          <div className="card min-w-0 p-6" id="trigger">
            <h3 className="text-[15px] font-semibold">手动触发一次更新</h3>
            <p className="mt-3 text-[12px] leading-6 text-[var(--muted)]">
              直接对站内助手说“更新今天的 AI 日报”即可。本地预览会运行本地流水线，线上环境在配置 <span className="mono text-[var(--text)]">GITHUB_TOKEN</span> 与{" "}
              <span className="mono text-[var(--text)]">GITHUB_REPO</span> 后会触发 GitHub Actions；助手轮询状态，成功后自动刷新页面。
            </p>
            <p className="mt-3 text-[12px] leading-6 text-[var(--muted)]">
              也可以手动调用刷新接口。配置 <span className="mono text-[var(--text)]">CRON_SECRET</span>、<span className="mono text-[var(--text)]">GITHUB_TOKEN</span> 与{" "}
              <span className="mono text-[var(--text)]">GITHUB_REPO</span> 后：
            </p>
            <pre className="mono mt-4 overflow-x-auto rounded-lg border border-[var(--line)] bg-black/50 p-4 text-[10.5px] leading-6 text-[var(--muted)]">
{`curl -X POST https://your-site.vercel.app/api/refresh \\
  -H "Authorization: Bearer $CRON_SECRET" \\
  -H "Content-Type: application/json" \\
  -d '{}'`}
            </pre>
            <p className="mt-3 text-[10px] leading-5 text-[var(--dim)]">
              注意：Vercel 上的 GITHUB_TOKEN 需要 repo + workflow 权限的 PAT；Actions 内部使用的是它自己的临时令牌。
            </p>
          </div>
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="05" title="技术栈与成本" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "前端", value: "Next.js 16", note: "App Router + 服务端读取 JSON" },
            { label: "部署", value: "Vercel", note: "push 即构建，全球 CDN" },
            { label: "定时任务", value: "GitHub Actions", note: "每天 23:00 UTC / 07:00 CST" },
            { label: "编辑模型", value: "bailu-2.8", note: "OpenAI 兼容接口，可替换" },
          ].map((item) => (
            <div key={item.label} className="card p-5">
              <p className="kicker">{item.label}</p>
              <p className="mt-2 text-[16px] font-semibold">{item.value}</p>
              <p className="mt-1 text-[10.5px] leading-5 text-[var(--dim)]">{item.note}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 text-[11px] leading-6 text-[var(--dim)]">
          数据完全存放在仓库的 data/ 目录，没有数据库。想迁移、自托管或换一个模型，只需要改环境变量和 pipeline 配置。
        </p>
      </section>
    </div>
  );
}
