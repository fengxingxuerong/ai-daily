import { fetchJSON, fetchText } from "./http.mjs";
import { parseFeed, parseDateSafe } from "./feeds.mjs";
import { searchBilibiliVideos } from "./bilibili.mjs";
import {
  asArray,
  canonicalUrl,
  hashId,
  isAIRelevant,
  isoFromUnix,
  stripHtml,
  textOf,
  truncate,
} from "./utils.mjs";

const RSS_FEEDS = [
  { id: "qbitai", name: "量子位", url: "https://www.qbitai.com/feed", filter: false, limit: 8 },
  { id: "jiqizhixin", name: "机器之心", url: "https://www.jiqizhixin.com/rss", filter: false, limit: 8 },
  { id: "36kr", name: "36 氪", url: "https://36kr.com/feed", filter: true, limit: 8 },
  { id: "openai", name: "OpenAI", url: "https://openai.com/news/rss.xml", filter: false, limit: 6 },
  { id: "deepmind", name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml", filter: false, limit: 6 },
  { id: "techcrunch", name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/", filter: false, limit: 6 },
  { id: "verge", name: "The Verge AI", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", filter: false, limit: 6 },
];

function sourceErrorMessage(error) {
  return String(error?.message || error)
    .replace(/https?:\/\/\S+/gi, "[url]")
    .slice(0, 240);
}

function makeItem(partial) {
  const url = canonicalUrl(partial.url);
  return {
    id: hashId(url || partial.title),
    source: partial.source,
    sourceName: partial.sourceName,
    title: stripHtml(partial.title || "").slice(0, 180),
    url,
    publishedAt: partial.publishedAt || null,
    excerpt: truncate(stripHtml(partial.excerpt || ""), 420),
    heat: Number(partial.heat) || 0,
    thumbnail: partial.thumbnail || null,
    author: partial.author || "",
    ...(partial.repo ? { repo: partial.repo } : {}),
  };
}

async function fetchBilibili() {
  const urls = [
    "https://api.bilibili.com/x/web-interface/ranking/v2?rid=0&type=all",
    "https://api.bilibili.com/x/web-interface/ranking/v2?rid=188&type=all",
    "https://api.bilibili.com/x/web-interface/popular?ps=50&pn=1",
  ];
  const responses = await Promise.allSettled(urls.map((url) => fetchJSON(url)));
  const seen = new Set();
  const items = [];

  for (const response of responses) {
    if (response.status !== "fulfilled") continue;
    const list = asArray(response.value?.data?.list);
    for (const video of list) {
      const title = stripHtml(video.title || "");
      const desc = stripHtml(video.desc || "");
      if (!title || seen.has(video.bvid)) continue;
      if (!isAIRelevant(title, desc)) continue;
      seen.add(video.bvid);
      items.push(
        makeItem({
          source: "bilibili",
          sourceName: "B 站热榜",
          title,
          url: `https://www.bilibili.com/video/${video.bvid}`,
          publishedAt: isoFromUnix(video.pubdate),
          excerpt: desc || `${video.owner?.name || ""} · ${video.tname || ""}`,
          heat: video.stat?.view || 0,
          thumbnail: String(video.pic || "").replace(/^http:/, "https:"),
          author: video.owner?.name || "",
        }),
      );
    }
  }

  // 热榜里 AI 内容有限，再用搜索补一批最近发布的 AI 视频。
  try {
    const searched = await searchBilibiliVideos(["AI大模型", "AI早报", "DeepSeek"], 12);
    const existing = new Set(items.map((item) => item.url));
    for (const result of searched) {
      const item = makeItem(result);
      if (!existing.has(item.url)) {
        items.push(item);
        existing.add(item.url);
      }
    }
  } catch (error) {
    console.warn(`[bilibili] 搜索补充失败：${error.message}`);
  }

  return items.slice(0, 32);
}

async function fetchHackerNews() {
  const since = Math.floor(Date.now() / 1000) - 4 * 86400;
  const urls = [
    `https://hn.algolia.com/api/v1/search?query=AI&tags=story&hitsPerPage=40&numericFilters=created_at_i%3E${since},points%3E25`,
    `https://hn.algolia.com/api/v1/search_by_date?query=LLM&tags=story&hitsPerPage=30&numericFilters=created_at_i%3E${since}`,
    `https://hn.algolia.com/api/v1/search?query=OpenAI&tags=story&hitsPerPage=20&numericFilters=created_at_i%3E${since}`,
    // 智能体与「免费额度」是两个持续有货的方向，单独查一次，不靠关键词顺带命中。
    `https://hn.algolia.com/api/v1/search?query=agent&tags=story&hitsPerPage=25&numericFilters=created_at_i%3E${since},points%3E20`,
    `https://hn.algolia.com/api/v1/search?query=%22free%20tier%22&tags=story&hitsPerPage=15&numericFilters=created_at_i%3E${since},points%3E15`,
  ];
  const responses = await Promise.allSettled(urls.map((url) => fetchJSON(url, {}, 20000)));
  const seen = new Set();
  const items = [];

  for (const response of responses) {
    if (response.status !== "fulfilled") continue;
    for (const hit of asArray(response.value?.hits)) {
      if (!hit?.objectID || seen.has(hit.objectID)) continue;
      const title = hit.title || "";
      if (!title) continue;
      if (!isAIRelevant(title, hit.story_text || "")) continue;
      seen.add(hit.objectID);
      items.push(
        makeItem({
          source: "hackernews",
          sourceName: "Hacker News",
          title,
          url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
          publishedAt: hit.created_at || null,
          excerpt: hit.story_text || title,
          heat: hit.points || 0,
          author: hit.author || "",
        }),
      );
    }
  }
  return items.slice(0, 40);
}

async function fetchArxiv() {
  const url =
    "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=40";
  const xml = await fetchText(url, {}, 30000);
  const feed = parseFeed(xml);
  return feed.items
    .filter((entry) => entry.title && entry.link)
    .slice(0, 26)
    .map((entry) =>
      makeItem({
        source: "arxiv",
        sourceName: "arXiv",
        title: entry.title,
        url: entry.link,
        publishedAt: parseDateSafe(entry.pubDate),
        excerpt: entry.description,
        heat: 0,
        author: entry.author,
      }),
    );
}

async function fetchGitHub() {
  const since = new Date(Date.now() - 75 * 86400_000).toISOString().slice(0, 10);
  const headers = { accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) {
    headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const queries = [
    `topic:llm created:>${since}`,
    `topic:ai-agents created:>${since}`,
    `topic:mcp created:>${since}`,
    `topic:generative-ai created:>${since}`,
    // 白嫖 / 免费额度类仓库，awesome-free-llm-apis、free-coding-models 这类清单来自这里
    `topic:free llm`,
  ];
  const responses = await Promise.allSettled(
    queries.map((query) =>
      fetchJSON(
        `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&sort=stars&order=desc&per_page=12`,
        { headers },
        25000,
      ),
    ),
  );
  const seen = new Set();
  const items = [];
  // 每个查询轮流取一条，避免前几个查询把名额吃光——否则 topic:free 那批永远进不来。
  const buckets = responses.map((response) =>
    response.status === "fulfilled" ? asArray(response.value?.items) : [],
  );
  const limit = 32;
  for (let index = 0; items.length < limit; index += 1) {
    let progressed = false;
    for (const bucket of buckets) {
      const repo = bucket[index];
      if (!repo) continue;
      progressed = true;
      if (items.length >= limit) break;
      if (!repo?.full_name || seen.has(repo.full_name) || !repo.description) continue;
      seen.add(repo.full_name);
      items.push(
        makeItem({
          source: "github",
          sourceName: "GitHub 新项目",
          title: `${repo.full_name} · ${truncate(repo.description, 60)}`,
          url: repo.html_url,
          publishedAt: repo.pushed_at || repo.created_at || null,
          excerpt: `${repo.description}${repo.language ? ` · ${repo.language}` : ""} · ★ ${repo.stargazers_count}`,
          heat: repo.stargazers_count || 0,
          author: repo.owner?.login || "",
          repo: {
            fullName: repo.full_name,
            stars: repo.stargazers_count,
            description: repo.description,
            language: repo.language,
            createdAt: repo.created_at,
            pushedAt: repo.pushed_at,
            starsToday: null,
          },
        }),
      );
    }
    if (!progressed) break;
  }
  return items;
}

/**
 * GitHub 官方没有 trending API，只能抓页面。
 * 只依赖 <article class="Box-row"> 与几个稳定字段，取不到就返回空，不抛错。
 */
async function fetchGitHubTrending() {
  const html = await fetchText("https://github.com/trending?since=daily", {}, 25000);
  const blocks = html.match(/<article class="Box-row">[\s\S]*?<\/article>/g) || [];
  const now = new Date().toISOString();
  const items = [];
  const headers = process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};

  for (const block of blocks) {
    const name = block.match(/<h2[^>]*>[\s\S]*?href="\/([^"/]+\/[^"/]+)"/);
    if (!name) continue;
    const fullName = name[1].trim().replace(/\/$/, "");
    const descMatch = block.match(/<p class="[^"]*col-9[^"]*">\s*([\s\S]*?)<\/p>/);
    const language = block.match(/itemprop="programmingLanguage">([^<]+)</);
    const today = block.match(/([\d,]+)\s*stars today/);
    const description = descMatch ? stripHtml(descMatch[1]) : "";
    const starsToday = today ? Number(today[1].replace(/,/g, "")) : 0;
    const text = `${fullName} ${description}`;
    if (!isAIRelevant(text)) continue;

    const lang = language ? language[1].trim() : "";
    items.push(
      makeItem({
        source: "github",
        sourceName: "GitHub 热榜",
        title: `${fullName} · ${truncate(description || lang || "今日热榜", 56)}`,
        url: `https://github.com/${fullName}`,
        publishedAt: now,
        excerpt: `${description}${lang ? ` · ${lang}` : ""} · 今日 +${starsToday} star`,
        heat: starsToday,
        repo: {
          fullName,
          stars: null,
          description,
          language: lang,
          createdAt: null,
          pushedAt: null,
          starsToday,
        },
      }),
    );
  }

  const enriched = await Promise.all(items.map(async (item) => {
    try {
      const repo = await fetchJSON(`https://api.github.com/repos/${item.repo.fullName}`, { headers }, 12000);
      return {
        ...item,
        repo: {
          ...item.repo,
          stars: repo.stargazers_count,
          description: repo.description || item.repo.description,
          language: repo.language || item.repo.language,
          createdAt: repo.created_at,
          pushedAt: repo.pushed_at,
        },
      };
    } catch {
      return item;
    }
  }));
  return enriched.slice(0, 12);
}

export async function collectGitHub() {
  const results = await Promise.allSettled([fetchGitHub(), fetchGitHubTrending()]);
  const items = [];
  const errors = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") items.push(...result.value);
    else errors.push({ source: index === 0 ? "GitHub 新项目" : "GitHub 热榜", message: sourceErrorMessage(result.reason) });
  });
  return { items, errors };
}

async function fetchWeibo() {
  const json = await fetchJSON(
    "https://weibo.com/ajax/side/hotSearch",
    { headers: { referer: "https://weibo.com/", accept: "application/json" } },
    20000,
  );
  const items = [];
  for (const topic of asArray(json?.data?.realtime)) {
    const word = String(topic.word || "").replace(/^#|#$/g, "");
    if (!word || !isAIRelevant(word, topic.note || "")) continue;
    items.push(
      makeItem({
        source: "weibo",
        sourceName: "微博热搜",
        title: word,
        url: `https://s.weibo.com/weibo?q=${encodeURIComponent(`#${word}#`)}`,
        publishedAt: isoFromUnix(topic.onboard_time || topic.time),
        excerpt: topic.note || `微博热搜 · 热度 ${topic.num || "-"}`,
        heat: topic.num || 0,
      }),
    );
  }
  return items.slice(0, 10);
}

async function fetchRSSFeed(feed) {
  const xml = await fetchText(feed.url, {}, 25000);
  const parsed = parseFeed(xml);
  const now = Date.now();
  return parsed.items
    .filter((entry) => {
      if (!entry.title || !entry.link) return false;
      if (feed.filter && !isAIRelevant(entry.title, entry.description)) return false;
      const time = parseDateSafe(entry.pubDate);
      if (time && now - new Date(time).getTime() > 12 * 86400_000) return false;
      return true;
    })
    .slice(0, feed.limit)
    .map((entry) =>
      makeItem({
        source: "rss",
        sourceName: feed.name,
        title: entry.title,
        url: entry.link,
        publishedAt: parseDateSafe(entry.pubDate),
        excerpt: entry.description,
        author: entry.author,
      }),
    );
}

export async function collectAll() {
  const errors = [];
  const sourceRuns = [];
  const tasks = [
    { id: "bilibili", name: "B 站", run: fetchBilibili },
    { id: "hackernews", name: "Hacker News", run: fetchHackerNews },
    { id: "arxiv", name: "arXiv", run: fetchArxiv },
    { id: "github", name: "GitHub 新项目", run: fetchGitHub },
    { id: "github-trending", name: "GitHub 热榜", run: fetchGitHubTrending },
    { id: "weibo", name: "微博热搜", run: fetchWeibo },
    ...RSS_FEEDS.map((feed) => ({ id: feed.id, name: feed.name, run: () => fetchRSSFeed(feed) })),
  ];

  const rsshubBase = (process.env.RSSHUB_BASE || "").replace(/\/+$/, "");
  if (rsshubBase) {
    const routes = [
      { route: "/zhihu/hotlist", name: "知乎热榜" },
      { route: "/twitter/user/OpenAI", name: "X · OpenAI" },
      { route: "/twitter/user/AnthropicAI", name: "X · Anthropic" },
      { route: "/twitter/user/GoogleDeepMind", name: "X · DeepMind" },
      { route: "/twitter/user/Kimi_Moonshot", name: "X · Kimi" },
    ];
    for (const route of routes) {
      tasks.push({
        id: `rsshub:${route.route}`,
        name: route.name,
        run: async () => {
          const xml = await fetchText(`${rsshubBase}${route.route}`, {}, 18000);
          const parsed = parseFeed(xml);
          return parsed.items
            .filter((entry) => entry.title && entry.link && (!route.route.includes("zhihu") || isAIRelevant(entry.title, entry.description)))
            .slice(0, route.route.includes("twitter") ? 5 : 8)
            .map((entry) =>
              makeItem({
                source: route.route.includes("twitter") ? "x" : "zhihu",
                sourceName: route.name,
                title: entry.title,
                url: entry.link,
                publishedAt: parseDateSafe(entry.pubDate),
                excerpt: entry.description,
                author: entry.author,
              }),
            );
        },
      });
    }
  }

  async function runTask(task) {
    const startedAt = Date.now();
    try {
      const collected = await task.run();
      const relevantCount = collected.filter((item) => isAIRelevant(item.title, item.excerpt)).length;
      sourceRuns.push({
        id: task.id,
        name: task.name,
        status: collected.length ? "healthy" : "degraded",
        fetched: collected.length,
        relevantCount,
        durationMs: Date.now() - startedAt,
      });
      return collected;
    } catch (error) {
      const message = sourceErrorMessage(error);
      sourceRuns.push({
        id: task.id,
        name: task.name,
        status: "failed",
        fetched: 0,
        relevantCount: 0,
        durationMs: Date.now() - startedAt,
        error: message,
      });
      errors.push({ source: task.name, message });
      return [];
    }
  }

  const results = await Promise.all(tasks.map(runTask));
  return { items: results.flat(), errors, sourceRuns };
}
