"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="zh-CN">
      <body style={{ margin: 0, background: "#080809", color: "#f2f2f0", fontFamily: "system-ui, sans-serif" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "32px", textAlign: "center" }}>
          <div>
            <p style={{ color: "#d7ff3f", fontSize: "11px", letterSpacing: "0.2em" }}>SITE ERROR</p>
            <h1 style={{ margin: "20px 0 0", fontSize: "clamp(38px, 6vw, 68px)", lineHeight: 1.1 }}>网站暂时没有响应。</h1>
            <p style={{ maxWidth: "460px", margin: "20px auto 0", color: "#a1a1aa", fontSize: "14px", lineHeight: 1.8 }}>
              页面框架加载失败，请稍后重试。如果问题持续，请刷新浏览器或稍后再访问。
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ marginTop: "28px", border: 0, borderRadius: "999px", background: "#d7ff3f", color: "#080809", padding: "12px 22px", fontWeight: 600, cursor: "pointer" }}
            >
              重新加载
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
