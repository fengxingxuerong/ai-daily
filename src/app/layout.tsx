import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Assistant } from "@/components/Assistant";
import { getAllItems, getMeta } from "@/lib/data";
import { LibraryProvider } from "@/components/NewsLibrary";
import { SITE_DESCRIPTION, SITE_LOCALE, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";

const TITLE = `${SITE_NAME} · ${SITE_TAGLINE}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: ["AI 日报", "大模型", "LLM", "AI 资讯", "模型榜单", "前端", "后端"],
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  alternates: {
    canonical: "/",
    types: {
      "application/rss+xml": [{ url: "/feed.xml", title: `${SITE_NAME} · RSS` }],
      "application/feed+json": [{ url: "/feeds/items.json", title: `${SITE_NAME} · JSON Feed` }],
    },
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    title: TITLE,
    description: "自动抓取、自动编辑的 AI 日报与可追溯的大模型基准矩阵。",
    locale: SITE_LOCALE,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: "自动抓取、自动编辑的 AI 日报与可追溯的大模型基准矩阵。",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#080809",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const meta = getMeta();
  const libraryItems = getAllItems();
  return (
    <html lang="zh-CN">
      <body>
        <a className="skip-link" href="#main-content">跳到主要内容</a>
        <div className="site-bg" aria-hidden="true" />
        <LibraryProvider items={libraryItems}>
          <SiteHeader lastReportDate={meta.lastReportDate} />
          <main id="main-content">{children}</main>
          <SiteFooter lastUpdated={meta.lastRunAt} />
          <Assistant />
        </LibraryProvider>
      </body>
    </html>
  );
}
