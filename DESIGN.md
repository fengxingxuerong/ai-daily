---
name: AI 日报
description: 每日 AI 资讯与模型能力榜单
colors:
  # ── surface ──
  bg: "#080809"
  bg-soft: "#0b0b0e"
  panel: "#0e0e12"
  panel-2: "#121218"
  code-bg: "#0c0c10"
  panel-hover: "#101014"
  line: "#202027"
  line-2: "#30303a"
  line-3: "#26262e"
  scroll-thumb: "#2a2a33"
  scroll-thumb-hover: "#3a3a45"
  dot: "#40404a"
  # ── text ──
  text: "#f4f4ef"
  muted: "#9a9aa3"
  dim: "#7c7c86"
  dim-2: "#6f6f78"
  dim-3: "#7b7b85"
  dim-4: "#5f5f6a"
  body-soft: "#b9b9c1"
  mono-soft: "#a3a3ac"
  quote: "#c9c9a2"
  # ── palette ──
  acid: "#d9ff43"
  acid-2: "#b7dd2b"
  violet: "#9b8cff"
  teal: "#59e3c4"
  orange: "#ff8a5c"
  red: "#ff6b6b"
  blue: "#7cc4ff"
  pink: "#f0a6ff"
  warn: "#ffb86b"
  violet-soft: "#a99dff"
  teal-soft: "#6ee8cc"
  blue-soft: "#8cc9ff"
  orange-soft: "#ffc187"
  pink-soft: "#f3b3ff"
  red-soft: "#ff9585"
  # ── category ──
  cat-model: "#d9ff43"
  cat-product: "#9b8cff"
  cat-opensource: "#59e3c4"
  cat-paper: "#7cc4ff"
  cat-industry: "#ffb86b"
  cat-guide: "#f0a6ff"
  cat-hardware: "#ff7a68"
  cat-agent: "#ff8a5c"
  cat-free: "#b7dd2b"
  cat-agent-text: "#ffb08a"
  cat-free-text: "#c8ee5a"
  assistant-text: "#dcdce2"
  assistant-error: "#ffc2c2"
  assistant-notice: "#ffb3b3"
  # ── source brand ──
  src-bilibili: "#fb7299"
  src-hackernews: "#ff8a3d"
  src-arxiv: "#e26a6a"
  src-github: "#c9d1d9"
  src-weibo: "#ff8200"
  src-zhihu: "#4c9aff"
  src-x: "#e7e9ea"
  # ── vendor ──
  vendor-anthropic: "#d4a27f"
  vendor-openai: "#74d4a8"
  vendor-google: "#7cc4ff"
  vendor-alibaba: "#9b8cff"
  vendor-deepseek: "#5b8cff"
  vendor-moonshot: "#f0a6ff"
  vendor-xai: "#e7e9ea"
  vendor-zhipu: "#59e3c4"
  vendor-mistral: "#ffb86b"
  # ── category tint（描边 + 同色底的两件套）──
  cat-model-bg: "rgba(217, 255, 67, 0.08)"
  cat-model-line: "rgba(217, 255, 67, 0.26)"
  cat-product-bg: "rgba(155, 140, 255, 0.09)"
  cat-product-line: "rgba(155, 140, 255, 0.26)"
  cat-opensource-bg: "rgba(89, 227, 196, 0.08)"
  cat-opensource-line: "rgba(89, 227, 196, 0.25)"
  cat-paper-bg: "rgba(124, 196, 255, 0.08)"
  cat-paper-line: "rgba(124, 196, 255, 0.25)"
  cat-industry-bg: "rgba(255, 184, 107, 0.08)"
  cat-industry-line: "rgba(255, 184, 107, 0.25)"
  cat-guide-bg: "rgba(240, 166, 255, 0.08)"
  cat-guide-line: "rgba(240, 166, 255, 0.25)"
  cat-hardware-bg: "rgba(255, 122, 104, 0.08)"
  cat-hardware-line: "rgba(255, 122, 104, 0.25)"
  cat-agent-bg: "rgba(255, 138, 92, 0.09)"
  cat-agent-line: "rgba(255, 138, 92, 0.26)"
  cat-free-bg: "rgba(183, 221, 43, 0.09)"
  cat-free-line: "rgba(183, 221, 43, 0.26)"
  warn-bg: "rgba(255, 184, 107, 0.07)"
  warn-line: "rgba(255, 184, 107, 0.32)"
  # ── 半透明表面 ──
  header-veil: "rgba(8, 8, 9, 0.74)"
  surface-veil: "rgba(11, 11, 14, 0.6)"
  side-veil: "rgba(14, 14, 18, 0.7)"
  grid-line: "rgba(255,255,255,0.022)"
  overlay: "rgba(0, 0, 0, 0.22)"
typography:
  display:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(34px, 5vw, 64px)"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.045em"
  page-title:
    fontSize: "clamp(38px, 6vw, 68px)"
  hero-date:
    fontSize: "clamp(96px, 17vw, 228px)"
  hero-date-sm:
    fontSize: "clamp(84px, 22vw, 150px)"
  lead:
    fontSize: "clamp(14px, 1.35vw, 16.5px)"
  section-title:
    fontFamily: "Inter, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Inter, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: "0em"
  mono-label:
    fontFamily: "ui-monospace, 'SF Mono', 'Cascadia Code', 'JetBrains Mono', Menlo, Consolas, monospace"
    fontSize: "10.5px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.18em"
  # ── 字号阶梯（tailwind 任意值 + 组件内联都会取这里）──
  label-2xs:
    fontSize: "8px"
  label-xs:
    fontSize: "8.5px"
  label-sm:
    fontSize: "9px"
  label:
    fontSize: "9.5px"
  label-md:
    fontSize: "10px"
  label-lg:
    fontSize: "10.5px"
  meta:
    fontSize: "11px"
  meta-md:
    fontSize: "11.5px"
  caption:
    fontSize: "12px"
  caption-md:
    fontSize: "12.5px"
  body-sm:
    fontSize: "13px"
  body-md:
    fontSize: "14px"
  body-lg:
    fontSize: "14.5px"
  text:
    fontSize: "15px"
  text-md:
    fontSize: "15.5px"
  base:
    fontSize: "16px"
  subhead:
    fontSize: "17px"
  subhead-lg:
    fontSize: "18px"
  headline-sm:
    fontSize: "18.5px"
  headline:
    fontSize: "19px"
  headline-md:
    fontSize: "20px"
  title:
    fontSize: "23px"
  title-md:
    fontSize: "24px"
  stat:
    fontSize: "27px"
  display-sm:
    fontSize: "30px"
  display-md:
    fontSize: "38px"
  reading-display:
    fontSize: "48px"
rounded:
  hairline: "2px"
  xs: "3px"
  sm: "4px"
  mark: "7px"
  md: "8px"
  chip: "10px"
  node: "13px"
  bubble: "12px"
  lg: "14px"
  xl: "16px"
  pill: "999px"
  circle: "50%"
spacing:
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "10": "40px"
  "14": "56px"
  "16": "64px"
  "20": "80px"
components:
  card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.xl}"
    padding: "20px"
  chip:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.muted}"
    rounded: "{rounded.pill}"
    padding: "5px 11px"
  chip-active:
    backgroundColor: "{colors.acid}"
    textColor: "{colors.bg}"
    rounded: "{rounded.pill}"
    padding: "5px 11px"
  logo-mark:
    backgroundColor: "{colors.acid}"
    textColor: "{colors.bg}"
    rounded: "{rounded.md}"
    size: "30px"
  tag:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.dim}"
    rounded: "{rounded.xs}"
    padding: "2px 6px"
  button-primary:
    backgroundColor: "{colors.acid}"
    textColor: "{colors.bg}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
  button-ghost:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.muted}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
---

## Overview

一个中文 AI 日报站点：每日抓取、LLM 筛选改写、公开基准矩阵。界面是深色编辑台气质——近黑底、单一酸性绿强调色、等宽字体承担所有数据与元信息，正文用系统无衬线。视觉重心靠字号与留白拉开，不靠色块堆叠。

读者停留时间短，扫读为主：日期、期号、影响度分数、来源标记必须在第一眼可读。

## Colors

- `bg` 是全站底色，`panel` / `panel-2` 只用于卡片与内嵌面板，两者相差不超过 4% 亮度，靠 `line` 描边而非阴影区分层级。
- `acid`（#d9ff43）是唯一强调色：链接 hover、激活态、分数条、CTA 按钮。单屏出现面积控制在 5% 以内。
- `muted` 用于正文辅助信息，`dim` 用于等宽元信息标签。两者都按 ≥4.5:1 取色（`dim` 在 #080809 上约 4.8:1），不再用更低对比的表达层级——想区分主次靠字号和字距，不靠把字调暗。`dim-2` / `dim-3` / `dim-4` 是同一灰阶的余下档位，只在明确需要退后的装饰位使用。
- `cat-*` 是七个分类的固定色，`src-*` 是来源品牌色，`vendor-*` 是模型厂商色。它们只用于点、描边和小面积填充，不承载正文。
- `*-bg` / `*-line` 是各分类色的 8% 底与 25% 描边两件套；分类标签一律是这个组合，不用实心块。
- 半透明表面（`header-veil` / `surface-veil` / `side-veil` / `overlay`）用于头部毛玻璃、表格容器与封面遮罩。
- 页面背景只有两处品牌光晕，不再铺网格；`grid-line` 仅用于分享卡（`opengraph-image`）作封面纹理。

## Typography

- 标题用 `display`：负字距、紧凑行高、`text-wrap: balance`。
- 所有数据标签、时间、分数、期号、来源名用等宽体并加正字距（0.12–0.2em），与正文形成两套节奏。
- 中文正文行高 1.8–1.85，单段不超过 3 行；摘要控制在 50-90 字。
- 字号阶梯从 8px 到 68px 共 27 档，全部登记在 frontmatter。新增界面取最近一档，不要临时插值。

## Layout

首页阅读布局（2026-12）：以期号/日期形成报头，标题与概览为主栏，阅读进度与继续阅读为辅助栏；重点资讯采用一条主新闻配两条简报，靠排版与分隔线建立层级。资讯编辑台采用主栏 + 280px 侧栏；侧栏依次承接话题、模型、订阅、来源与归档。1024px 以下侧栏流回内容底部，640px 以下单列。新的首页不使用装饰性日期水印、等权卡片或区块序号。

`reading-display` 为每日阅读页标题补入 48px 阶梯，位于 38px 与 68px 之间；首页与订阅页统一使用 30–48px 响应范围。手机端概览默认四行，可展开阅读全文，避免长概览挤占重点新闻。

编辑台筛选、阅读状态与导出放在同一工具区。紧凑模式隐藏编辑点评和标签、摘要最多两行，勘误始终可见；舒适模式保留完整摘要与点评。偏好与阅读记录一起本地存储。订阅中心为设置/预览双栏，移动端设置在前、预览随后，保留真实加载/空结果/失败状态。正文入口和表单控件均有可见焦点。

- 容器 `.shell`：最大宽 1240px，左右 padding `clamp(18px, 4vw, 48px)`。
- 首页两栏：主栏自适应，右侧 280px 粘性侧栏（1024px 以上）；平板侧栏回到信息流之后，以两列呈现，手机为单列。归档页保留原有 320px 侧栏。
- 章节纵向间距 56–80px；同组元素 8–16px。移动端 hero 日期水印隐藏，信息流降为两栏（序号 + 内容），分数条移到第二行。
- 模型矩阵首屏四张指标卡：移动端两列（`grid-cols-2`），`lg` 起四列。

## Elevation & Depth

- 不用投影表达层级，用 1px 描边（`line` / `line-2`）+ 极低透明度渐变背景（`rgba(255,255,255,0.028)` → `0.008`）。
- 唯一的光效是页面顶部两处径向光晕（酸性绿 7%、紫 6%），以及 logo 的 24px 绿光。
- 粘性头部用 `backdrop-filter: blur(18px) saturate(140%)` + `header-veil`。

## Shapes

- 卡片 16px 圆角，内嵌面板 14px，标记 7–8px，标签 3–4px，胶囊 999px，圆点 50%。圆角随元素尺度递减。
- 分类标签是描边 + 8% 同色底，不是实心块。
- 分隔线一律 1px，颜色 `line`。

## Components

- `StoryCard`：归档与周报使用原有必读卡；首页使用 lead / brief 变体，一条主新闻跨两行、两条简报在旁，底部为影响度与原文入口。
- `ReportFeed`：单列信息流，三栏网格（序号 / 正文 / 分数）；分类、搜索、来源、日期、排序、未读与收藏都可筛选，关注/排除词与阅读密度保存到本地阅读记录。
- `RadarChart`：三项独立评测雷达，酸性绿描边 + 12% 填充，仅三项齐全的模型绘制。
- `BenchmarkShowcase`：首页模型区的三项基准切换器，一次展示当前维度的前三名、评测模式和日期，避免把三个维度挤成静态小卡。
- `MiniLeaderboard`：首页侧栏的旗舰覆盖摘要，区分全项旗舰与公开独立基准数量。
- `LeaderboardTabs`：综合 / 代码 / 推理 / 工具调用四个视角切换，行内条形宽度即分数百分比。
- `ModelTable`：完整对比表，首列 `sticky left:0` 并带右描边，数值右对齐等宽；窄屏上方有一行「左右滑动」提示。
- `Watchlist`：已发布但缺少同套件独立评测的旗舰，只展示原因与官方发布页，不参与排名。
- `Assistant`：除问答外可执行“更新今天的 AI 日报”；进行中显示真实任务阶段，成功后 `router.refresh()`，失败保留旧页面。

## Do's and Don'ts

- 不要把强调色用在超过两处相邻元素上；一个视图只有一个主 CTA。
- 不要引入第二套无衬线字体或圆体；中文回落固定为 PingFang / 微软雅黑 / Noto Sans SC。
- 不要用彩色小块承载正文信息；颜色只标记分类、厂商与趋势。
- 不要用阴影替代描边来表达 hover；hover 只改描边色、文字色或位移 2px。
- 日期、分数、期号必须等宽且制表对齐，不要用比例字体。
- 键盘焦点统一用 2px `acid` 描边 + 3px 偏移；`all: unset` 过的控件（如表格排序按钮）必须单独补一条焦点规则，否则键盘用户看不到焦点。
- 新增页面沿用 `.shell` + `PageHeader` + `SectionTitle` 三段结构，不另起布局体系。
