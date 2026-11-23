import crypto from "node:crypto";
import { fetchJSON } from "./http.mjs";
import { isAIRelevant, isoFromUnix, stripHtml } from "./utils.mjs";

const MIXIN_KEY_ENC_TAB = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49, 33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41,
  13, 37, 48, 7, 16, 24, 55, 40, 61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36, 20, 34,
  44, 52,
];

const HEADERS = {
  referer: "https://www.bilibili.com/",
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
};

let signingCache = null;

function md5(text) {
  return crypto.createHash("md5").update(text).digest("hex");
}

function mixinKey(original) {
  return MIXIN_KEY_ENC_TAB.map((index) => original[index]).join("").slice(0, 32);
}

async function getSigningContext() {
  if (signingCache) return signingCache;
  const [nav, spi] = await Promise.all([
    fetchJSON("https://api.bilibili.com/x/web-interface/nav", { headers: HEADERS }, 20000),
    fetchJSON("https://api.bilibili.com/x/frontend/finger/spi", { headers: HEADERS }, 20000),
  ]);
  const wbi = nav?.data?.wbi_img;
  if (!wbi?.img_url || !wbi?.sub_url) throw new Error("B 站 wbi key 获取失败");
  const imgKey = wbi.img_url.split("/").pop().split(".")[0];
  const subKey = wbi.sub_url.split("/").pop().split(".")[0];
  signingCache = {
    mixin: mixinKey(imgKey + subKey),
    cookie: `buvid3=${spi?.data?.b_3 || ""}; buvid4=${spi?.data?.b_4 || ""}`,
  };
  return signingCache;
}

async function signedQuery(params, mixin) {
  const sorted = Object.keys(params).sort();
  const query = sorted
    .map((key) => {
      const value = String(params[key]).replace(/[!'()*]/g, "");
      return `${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
    })
    .join("&");
  return `${query}&w_rid=${md5(query + mixin)}`;
}

/**
 * 通过 B 站搜索补充「热榜里没有、但确实在更新」的 AI 视频。
 * 搜索接口需要 wbi 签名；order=pubdate 是目前未登录状态下可用的排序。
 */
export async function searchBilibiliVideos(keywords = ["AI大模型", "AI早报"], limit = 12) {
  const { mixin, cookie } = await getSigningContext();
  const items = [];
  const seen = new Set();

  for (const keyword of keywords) {
    try {
      const params = {
        search_type: "video",
        keyword,
        page: 1,
        page_size: 20,
        order: "pubdate",
        platform: "pc",
        wts: Math.floor(Date.now() / 1000),
      };
      const query = await signedQuery(params, mixin);
      const json = await fetchJSON(
        `https://api.bilibili.com/x/web-interface/wbi/search/type?${query}`,
        { headers: { ...HEADERS, cookie } },
        25000,
      );
      for (const video of json?.data?.result || []) {
        const title = stripHtml(video.title || "");
        const description = stripHtml(video.description || "");
        if (!title || !video.bvid || seen.has(video.bvid)) continue;
        if (!isAIRelevant(title, description)) continue;
        seen.add(video.bvid);
        items.push({
          source: "bilibili",
          sourceName: "B 站搜索",
          title,
          url: `https://www.bilibili.com/video/${video.bvid}`,
          publishedAt: isoFromUnix(video.pubdate),
          excerpt: description || `${video.author || ""} · ${video.typename || ""}`,
          heat: Number(video.play) || 0,
          thumbnail: String(video.pic || "").replace(/^\/\//, "https://").replace(/^http:/, "https:"),
          author: video.author || "",
        });
      }
    } catch (error) {
      console.warn(`[bilibili] 搜索「${keyword}」失败：${error.message}`);
    }
  }

  return items
    .sort((a, b) => new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime())
    .slice(0, limit);
}
