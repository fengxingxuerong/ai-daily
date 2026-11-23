import { ImageResponse } from "next/og";
import fs from "node:fs/promises";
import path from "node:path";
import { getLatestReport, getReports } from "@/lib/data";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const runtime = "nodejs";
export const alt = `${SITE_NAME} · ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const ACID = "#d9ff43";
const TEXT = "#f4f4ef";
const MUTED = "#a3a3ac";
const DIM = "#6f6f78";
const LINE = "#26262e";

function toArrayBuffer(buffer: Buffer) {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

async function loadFonts() {
  const dir = path.join(process.cwd(), "assets", "fonts");
  const [regular, bold] = await Promise.all([
    fs.readFile(path.join(dir, "NotoSansSC-Regular.otf")),
    fs.readFile(path.join(dir, "NotoSansSC-Bold.otf")),
  ]);
  return [
    { name: "Noto Sans SC", data: toArrayBuffer(regular), weight: 400 as const, style: "normal" as const },
    { name: "Noto Sans SC", data: toArrayBuffer(bold), weight: 700 as const, style: "normal" as const },
  ];
}

/** 标题越长字号越小，保证最多三行、不压到底部数据行。 */
function titleSize(length: number) {
  if (length <= 12) return 78;
  if (length <= 18) return 68;
  if (length <= 26) return 60;
  return 52;
}

/** 导语最多两行，优先在句号/分号处收口，其次逗号，最后才硬截断。 */
function leadOf(text: string, limit = 96) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const head = clean.slice(0, limit);
  const strong = Math.max(head.lastIndexOf("。"), head.lastIndexOf("；"), head.lastIndexOf("！"));
  if (strong > limit * 0.45) return head.slice(0, strong + 1);
  const weak = Math.max(head.lastIndexOf("，"), head.lastIndexOf("："));
  if (weak > limit * 0.6) return `${head.slice(0, weak)}。`;
  return `${head}…`;
}

export default async function OpengraphImage() {
  const report = getLatestReport();
  const issue = String(getReports().length).padStart(3, "0");
  const headline = report?.headline ?? `${SITE_NAME} · ${SITE_TAGLINE}`;
  const lead = report ? leadOf(report.overview) : "每天 07:00 自动抓取、筛选、改写，并维护一份带证据的模型榜单。";
  const date = report?.date ?? "";
  const metrics = report
    ? [`${report.items.length} 条精选`, `${Object.keys(report.stats.sources).length} 个来源`, `抓取 ${report.stats.fetched} 条`]
    : [];
  const fonts = await loadFonts();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#080809",
          backgroundImage:
            "linear-gradient(118deg, rgba(217,255,67,0.085) 0%, rgba(8,8,9,0) 44%), linear-gradient(0deg, rgba(155,140,255,0.055) 0%, rgba(8,8,9,0) 34%)",
          fontFamily: "Noto Sans SC",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* 网格底纹：与站点的 64px 网格同构 */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.022) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.022) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />

        {/* 日期水印，压在右上角外沿 */}
        {date ? (
          <div
            style={{
              position: "absolute",
              right: -74,
              top: -52,
              display: "flex",
              fontSize: 262,
              fontWeight: 700,
              letterSpacing: "-0.07em",
              lineHeight: 1,
              color: "rgba(244,244,239,0.035)",
            }}
          >
            {date.slice(5).replace("-", ".")}
          </div>
        ) : null}

        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: "100%",
            padding: "54px 64px 48px",
          }}
        >
          {/* 顶栏 */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 52,
                  height: 52,
                  borderRadius: 13,
                  background: ACID,
                  color: "#080809",
                  fontSize: 21,
                  fontWeight: 700,
                  letterSpacing: "-0.05em",
                }}
              >
                AI
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: TEXT, letterSpacing: "-0.01em" }}>{SITE_NAME}</div>
                <div style={{ display: "flex", fontSize: 13, color: DIM, letterSpacing: "0.2em" }}>DAILY INTELLIGENCE</div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                border: `1px solid ${LINE}`,
                borderRadius: 999,
                padding: "9px 18px",
                fontSize: 15,
                color: MUTED,
                letterSpacing: "0.06em",
              }}
            >
              <div style={{ display: "flex", width: 7, height: 7, borderRadius: 999, background: ACID }} />
              {date ? `ISSUE ${issue} · ${date.replaceAll("-", ".")}` : "WAITING FOR ISSUE 001"}
            </div>
          </div>

          {/* 标题 + 导语 */}
          <div style={{ display: "flex", flex: 1, flexDirection: "column", gap: 24, maxWidth: 1030, justifyContent: "center", paddingBottom: 8 }}>
            <div
              style={{
                display: "flex",
                fontSize: titleSize(headline.length),
                fontWeight: 700,
                lineHeight: 1.16,
                letterSpacing: "-0.035em",
                color: TEXT,
              }}
            >
              {headline}
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 19,
                lineHeight: 1.72,
                color: MUTED,
                maxHeight: 68,
                overflow: "hidden",
              }}
            >
              {lead}
            </div>
          </div>

          {/* 底栏数据 */}
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", height: 1, background: LINE }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                {date ? <div style={{ display: "flex", fontSize: 16, color: MUTED, letterSpacing: "0.05em" }}>{date}</div> : null}
                {metrics.map((item) => (
                  <div key={item} style={{ display: "flex", alignItems: "center", gap: 18 }}>
                    <div style={{ display: "flex", width: 3, height: 3, borderRadius: 999, background: "#40404a" }} />
                    <div style={{ display: "flex", fontSize: 16, color: DIM, letterSpacing: "0.05em" }}>{item}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", fontSize: 15, color: DIM, letterSpacing: "0.02em" }}>
                {report?.generatedBy === "llm" ? `${report.model} 编辑` : "自动摘录"}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
