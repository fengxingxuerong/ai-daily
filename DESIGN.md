---
name: AI 日报
description: 每日 AI 资讯与模型能力榜单
colors:
  bg: "#080809"
  bg-soft: "#0b0b0e"
  panel: "#0e0e12"
  panel-2: "#121218"
  line: "#202027"
  line-2: "#30303a"
  text: "#f4f4ef"
  muted: "#9a9aa3"
  dim: "#66666f"
  acid: "#d9ff43"
  acid-2: "#b7dd2b"
  violet: "#9b8cff"
  orange: "#ff8a5c"
  teal: "#59e3c4"
  red: "#ff6b6b"
typography:
  display:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif"
    fontSize: "clamp(34px, 5vw, 64px)"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.045em"
  section-title:
    fontFamily: "Inter, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Inter, -apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.85
    letterSpacing: "0em"
  mono-label:
    fontFamily: "ui-monospace, 'SF Mono', 'Cascadia Code', 'JetBrains Mono', Menlo, Consolas, monospace"
    fontSize: "10.5px"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0.18em"
rounded:
  xs: "3px"
  sm: "4px"
  md: "8px"
  lg: "14px"
  xl: "16px"
  pill: "999px"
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

一个中文 AI 日报站点：每日抓取、LLM 筛选改写、榜单校准。界面是深色编辑台气质——近黑底、单一酸性绿强调色、等宽字体承担所有数据与元信息，正文用系统无衬线。视觉重心靠字号与留白拉开，不靠色块堆叠。

读者停留时间短，扫读为主：日期、期号、影响度分数、来源标记必须在第一眼可读。

## Colors

- `bg` 是全站底色，`panel` / `panel-2` 只用于卡片与内嵌面板，两者相差不超过 4% 亮度，靠 `line` 描边而非阴影区分层级。
- `acid`（#d9ff43）是唯一强调色：链接 hover、激活态、分数条、CTA 按钮。单屏出现面积控制在 5% 以内。
- `muted` 用于正文辅助信息，`dim` 用于等宽元信息标签。等宽小字允许低对比（≥3:1），正文必须 ≥4.5:1。
- `violet` / `orange` / `teal` / `red` 只用于模型厂商色点与趋势涨跌，不作为装饰。

## Typography

- 标题用 `display`：负字距、紧凑行高、`text-wrap: balance`。
- 所有数据标签、时间、分数、期号、来源名用等宽体并加正字距（0.12–0.2em），与正文形成两套节奏。
- 中文正文行高 1.85，单段不超过 3 行；摘要控制在 50-90 字。
- 页面标题层级：hero 64px → 章节 22px → 卡片标题 14.5–15.5px → 元信息 9.5–11px。

## Layout

- 容器 `.shell`：最大宽 1240px，左右 padding `clamp(18px, 4vw, 48px)`。
- 首页两栏：主栏自适应，右侧 320px 粘性侧栏（`lg:` 以上），侧栏最大高度 `calc(100vh - 100px)` 可滚动。
- 章节纵向间距 56–80px；同组元素 8–16px。移动端 hero 日期水印隐藏，信息流降为两栏（序号 + 内容），分数条移到第二行。

## Elevation & Depth

- 不用投影表达层级，用 1px 描边（`line` / `line-2`）+ 极低透明度渐变背景（`rgba(255,255,255,0.028)` → `0.008`）。
- 唯一的光效是页面顶部两处径向光晕（酸性绿 7%、紫 6%），以及 logo 的 24px 绿光。
- 粘性头部用 `backdrop-filter: blur(18px) saturate(140%)` + 74% 底色。

## Shapes

- 卡片 16px 圆角，内嵌面板 14px，标记 7–8px，标签 3–4px，胶囊 999px。圆角随元素尺度递减。
- 分类标签是描边 + 8% 同色底，不是实心块。
- 分隔线一律 1px，颜色 `line`。

## Components

- `StoryCard`：三列必读卡，top 行是排名 + 来源首字母标记，底部固定 impact 分数。
- `ReportFeed`：单列信息流，三栏网格（序号 / 正文 / 分数），分类 chip 过滤为客户端状态。
- `RadarChart`：八维雷达，酸性绿描边 + 12% 填充。
- `LeaderboardTabs`：九个视角切换，行内条形宽度即分数百分比。
- `ModelTable`：完整对比表，首列粘性，数值右对齐等宽。

## Do's and Don'ts

- 不要把强调色用在超过两处相邻元素上；一个视图只有一个主 CTA。
- 不要引入第二套无衬线字体或圆体；中文回落固定为 PingFang / 微软雅黑 / Noto Sans SC。
- 不要用彩色小块承载正文信息；颜色只标记分类、厂商与趋势。
- 不要用阴影替代描边来表达 hover；hover 只改描边色、文字色或位移 2px。
- 日期、分数、期号必须等宽且制表对齐，不要用比例字体。
- 新增页面沿用 `.shell` + `PageHeader` + `SectionTitle` 三段结构，不另起布局体系。
