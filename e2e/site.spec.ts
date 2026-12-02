import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { XMLParser, XMLValidator } from "fast-xml-parser";

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function expectNoSeriousA11yIssues(page: Page) {
  await page.evaluate(() => Promise.all(
    document.getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map((animation) => animation.finished.catch(() => undefined)),
  ));
  const result = await new AxeBuilder({ page }).analyze();
  const serious = result.violations.filter((violation) => ["serious", "critical"].includes(violation.impact || ""));
  expect(serious.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.length,
    examples: violation.nodes.slice(0, 6).map((node) => ({ target: node.target, summary: node.failureSummary })),
  }))).toEqual([]);
}

test("桌面首页、导航和无障碍门禁", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "模型矩阵" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "基准榜单" }).first()).toBeVisible();
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/home-desktop.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("助手 A/B 选择、隐私提示与刷新后记忆", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.getByRole("button", { name: /打开站内助手/ }).click();
  const selector = page.getByLabel("助手线路");
  await expect(selector.locator("option")).toHaveCount(2);
  await expect(selector.locator('option[value="primary"]')).toBeEnabled();
  await expect(selector.locator('option[value="secondary"]')).toBeEnabled();
  await selector.selectOption("secondary");
  await expect(selector).toHaveValue("secondary");
  await expect(page.getByText(/你发来的问题与最近对话会提交到所选模型服务商/)).toBeVisible();
  await page.screenshot({ path: "shots/e2e/assistant-ab.png", fullPage: true });

  await page.reload();
  await page.getByRole("button", { name: /打开站内助手/ }).click();
  await expect(page.getByLabel("助手线路")).toHaveValue("secondary");
  expect(errors).toEqual([]);
});

test("模型矩阵与榜单在移动端无页面级横向溢出", async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/models", "/leaderboard"]) {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  }
  await page.goto("/models");
  await page.screenshot({ path: "shots/e2e/models-mobile.png", fullPage: true });
  await page.getByRole("button", { name: /打开站内助手/ }).click();
  await expect(page.getByLabel("助手线路")).toBeVisible();
  await page.screenshot({ path: "shots/e2e/assistant-mobile.png" });
  expect(errors).toEqual([]);
});

test("助手公开配置不泄露 Key，接口拒绝跨源与非法线路", async ({ request }) => {
  const providers = await request.get("/api/assistant");
  expect(providers.ok()).toBe(true);
  const body = await providers.json();
  expect(body.providers).toHaveLength(2);
  expect(body.providers.every((provider: Record<string, unknown>) => !("key" in provider) && provider.ready === true)).toBe(true);

  const crossOrigin = await request.post("/api/assistant", {
    headers: { origin: "https://evil.example" },
    data: { question: "test", provider: "primary" },
  });
  expect(crossOrigin.status()).toBe(403);

  const unknownProvider = await request.post("/api/assistant", {
    data: { question: "test", provider: "unknown" },
  });
  expect(unknownProvider.status()).toBe(400);

  const crossOriginRefresh = await request.post("/api/assistant/refresh", {
    headers: { origin: "https://evil.example" },
    data: {},
  });
  expect(crossOriginRefresh.status()).toBe(403);
});

test("缺失归档显示可恢复的 404 页面", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/archive/1900-01-01");
  await expect(page.getByRole("heading", { name: "这一页不存在。" })).toBeVisible();
  await expect(page.getByRole("link", { name: "回到今日日报" })).toBeVisible();
  await page.screenshot({ path: "shots/e2e/not-found.png" });
  expect(errors.filter((message) => !message.includes("404 (Not Found)"))).toEqual([]);
});

test("资讯搜索、来源筛选、收藏与本地导入导出", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  const originalCount = await page.locator(".feed-item").count();
  const firstTitle = await page.locator(".feed-title").first().innerText();
  await page.getByLabel("筛选资讯").fill(firstTitle.slice(0, 12));
  await expect(page.locator(".feed-item").first()).toBeVisible();
  expect(await page.locator(".feed-item").count()).toBeLessThanOrEqual(originalCount);
  await page.getByLabel("筛选资讯").fill("");
  const sourceSelect = page.getByLabel("按来源筛选");
  const sourceValue = await sourceSelect.locator("option").nth(1).getAttribute("value");
  await sourceSelect.selectOption(sourceValue!);
  await expect(page.locator(".feed-item").first()).toBeVisible();

  const firstBookmark = page.locator(".inline-bookmark").first();
  await firstBookmark.click();
  await expect(firstBookmark).toHaveAttribute("aria-pressed", "true");
  const stored = await page.evaluate(() => window.localStorage.getItem("ai-daily-library-v1"));
  expect(stored).toBeTruthy();

  await page.getByRole("button", { name: /搜索，⌘K/ }).click();
  const dialog = page.getByRole("dialog", { name: "搜索与阅读工具" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("tab", { name: /收藏 1/ }).click();
  await expect(dialog.locator(".library-result")).toHaveCount(1);
  const downloadPromise = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "导出" }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/^ai-daily-reading-.*\.json$/);
  await dialog.getByRole("button", { name: "关闭搜索与阅读工具" }).click();

  await page.evaluate(() => window.localStorage.removeItem("ai-daily-library-v1"));
  await page.reload();
  await page.getByRole("button", { name: /搜索，⌘K/ }).click();
  await expect(page.getByRole("tab", { name: /收藏 0/ })).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({ name: "reading.json", mimeType: "application/json", buffer: Buffer.from(stored!) });
  await expect(page.getByRole("tab", { name: /收藏 1/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "搜索与阅读工具" })).toBeHidden();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog", { name: "搜索与阅读工具" })).toBeVisible();
  await page.screenshot({ path: "shots/e2e/library-command.png" });
  expect(errors).toEqual([]);
});

test("B 站、周报、趋势与渠道健康页面可用", async ({ page }) => {
  const errors = collectErrors(page);
  for (const [route, heading] of [
    ["/bilibili", "B 站 AI 频道"],
    ["/github", "哪些开源项目正在涨"],
    ["/weekly", "本周必读"],
    ["/trends", "哪些话题正在升温"],
    ["/status", "渠道与运行状态"],
  ] as const) {
    await page.goto(route);
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
  }
  await page.goto("/trends");
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/trends-desktop.png", fullPage: true });
  await page.goto("/status");
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/source-health.png", fullPage: true });
  await page.goto("/github");
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/github-trends.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("公开 JSON API、llms.txt、OpenAPI 与 MCP 只读工具", async ({ request }) => {
  const latest = await request.get("/api/v1/daily/latest.json");
  expect(latest.ok()).toBe(true);
  expect((await latest.json()).items.length).toBeGreaterThan(0);

  const items = await request.get("/api/v1/items.json?q=AI&days=30&limit=5");
  expect(items.ok()).toBe(true);
  const itemBody = await items.json();
  expect(itemBody.count).toBeLessThanOrEqual(5);
  expect(itemBody.items.length).toBe(itemBody.count);

  for (const route of ["/api/v1/trends.json", "/api/v1/events.json", "/api/v1/weekly/latest.json", "/api/v1/source-health.json", "/api/v1/github-trends.json", "/openapi-v1.json"]) {
    expect((await request.get(route)).ok()).toBe(true);
  }
  const category = await request.get(`/api/v1/category/${encodeURIComponent("智能体")}.json`);
  expect(category.ok()).toBe(true);

  const llms = await request.get("/llms.txt");
  expect(llms.ok()).toBe(true);
  expect(await llms.text()).toContain("/api/mcp");

  const init = await request.post("/api/mcp", { data: { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } } });
  expect(init.ok()).toBe(true);
  expect((await init.json()).result.serverInfo.name).toBe("ai-daily");

  const list = await request.post("/api/mcp", { data: { jsonrpc: "2.0", id: 2, method: "tools/list" } });
  const toolNames = (await list.json()).result.tools.map((tool: { name: string }) => tool.name);
  expect(toolNames).toEqual(expect.arrayContaining(["search_news", "get_events", "get_github_trends"]));

  const call = await request.post("/api/mcp", { data: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "search_news", arguments: { q: "AI", days: 30, limit: 3 } } } });
  const callBody = await call.json();
  expect(callBody.result.isError).toBe(false);
  expect(JSON.parse(callBody.result.content[0].text).length).toBeLessThanOrEqual(3);

  const events = await request.post("/api/mcp", { data: { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "get_events", arguments: {} } } });
  const eventList = JSON.parse((await events.json()).result.content[0].text);
  expect(eventList[0].evidence.length).toBeGreaterThan(0);
  expect(eventList[0].impact.length).toBeGreaterThan(0);
  expect(eventList[0].nextSignal.length).toBeGreaterThan(0);
});

test("未读、批量已读撤销、关键词偏好与 Markdown 下载可实际使用", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  const total = await page.locator(".feed-item").count();
  const title = await page.locator(".feed-title").first().innerText();
  await page.getByRole("button", { name: "未读", exact: true }).click();
  await page.getByRole("button", { name: "全部标为已读", exact: true }).click();
  await expect(page.locator(".feed-item")).toHaveCount(0);
  await expect(page.getByText("当前筛选下的资讯都已读完。")).toBeVisible();
  await page.screenshot({ path: "shots/e2e/reading-all-read.png" });
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(page.locator(".feed-item")).toHaveCount(total);
  await page.locator(".read-control").first().click();
  await expect(page.locator(".feed-item")).toHaveCount(total - 1);
  await page.getByRole("button", { name: "全部资讯", exact: true }).click();
  await expect(page.locator('.feed-item[data-read="true"]')).toHaveCount(1);
  await page.getByRole("button", { name: "紧凑阅读", exact: true }).click();
  await expect(page.locator(".feed")).toHaveAttribute("data-density", "comfortable");
  await page.locator(".feed-preferences summary").click();
  await page.getByLabel("关注关键词", { exact: true }).fill(title.slice(0, 8));
  await expect(page.locator(".feed-title").first()).toHaveText(title);
  const filteredCount = await page.locator(".feed-item").count();
  expect(filteredCount).toBeLessThanOrEqual(total);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出 Markdown", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^ai-daily-.*\.md$/);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const markdown = Buffer.concat(chunks).toString("utf8");
  expect(markdown).toContain("原文：https://");
  expect(markdown).toContain("来源：");
  await page.screenshot({ path: "shots/e2e/reading-personalized.png" });
  await page.reload();
  await expect(page.locator(".feed")).toHaveAttribute("data-density", "comfortable");
  await expect(page.locator(".feed-item")).toHaveCount(filteredCount);
  await page.locator(".feed-preferences summary").click();
  await expect(page.getByLabel("关注关键词", { exact: true })).toHaveValue(title.slice(0, 8));
  await page.getByLabel("排除关键词", { exact: true }).fill(title.slice(0, 8));
  await expect(page.locator(".feed-item")).toHaveCount(0);
  await page.getByRole("button", { name: "重置所有筛选" }).click();
  await expect(page.locator(".feed-item")).toHaveCount(total);
  expect(errors).toEqual([]);
});

test("订阅构建器真实筛选、JSON Feed 切换和接口试用", async ({ page, request }) => {
  const errors = collectErrors(page);
  const facets = await (await request.get("/api/v1/facets.json")).json();
  const category = facets.categories[0].name;
  await page.goto(`/subscribe?category=${encodeURIComponent(category)}`);
  await expect(page.getByLabel("订阅分类")).toHaveValue(category);
  await expect(page.locator(".subscription-preview")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".subscription-preview article").first()).toBeVisible();
  const firstRss = new URL(await page.getByLabel("订阅地址", { exact: true }).inputValue());
  expect(firstRss.pathname).toBe("/feeds/items.xml");
  expect(firstRss.searchParams.get("category")).toBe(category);
  await page.getByRole("button", { name: "JSON Feed", exact: true }).click();
  const feed = new URL(await page.getByLabel("订阅地址", { exact: true }).inputValue());
  expect(feed.pathname).toBe("/feeds/items.json");
  const response = await request.get(feed.pathname + feed.search);
  const json = await response.json();
  expect(json.version).toBe("https://jsonfeed.org/version/1.1");
  expect(json.items.every((item: { tags: string[] }) => item.tags.includes(category))).toBe(true);
  await page.getByLabel("包含任一关键词").fill("a-keyword-with-no-matching-news-72937");
  await expect(page.locator(".subscription-preview article")).toHaveCount(0);
  await expect(page.getByText("没有匹配内容。试试扩大时间范围或减少关键词。")).toBeVisible();
  await page.getByLabel("包含任一关键词").fill("");
  await expect(page.locator(".subscription-preview article").first()).toBeVisible();
  await page.getByLabel("接口示例").selectOption("current");
  await page.getByRole("button", { name: "运行接口示例" }).click();
  await expect(page.getByLabel("接口响应")).toContainText('"total"');
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/subscribe-desktop.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("归档、分页、订阅格式、模型公开接口与 MCP 扩展符合契约", async ({ request }) => {
  const index = await (await request.get("/api/v1/reports.json?limit=1")).json();
  expect(index.count).toBe(1);
  expect(index.total).toBeGreaterThanOrEqual(index.count);
  const date = index.reports[0].date;
  const report = await (await request.get(`/api/v1/daily/${date}.json`)).json();
  expect(report.date).toBe(date);
  const markdown = await request.get(`/api/v1/daily/${date}.md`);
  expect(markdown.headers()["content-type"]).toContain("text/markdown");
  expect(markdown.headers()["content-disposition"]).toContain(`ai-daily-${date}.md`);
  expect(await markdown.text()).toContain(report.headline.replace(/([\\`*_[\]<>#])/g, "\\$1"));
  const first = await (await request.get("/api/v1/items.json?limit=2&sort=importance")).json();
  const second = await (await request.get(`/api/v1/items.json?limit=2&sort=importance&offset=${first.nextOffset}`)).json();
  expect(first.total).toBe(second.total);
  expect(first.count).toBe(2);
  expect(second.items.every((item: { key: string }) => !first.items.some((old: { key: string }) => old.key === item.key))).toBe(true);
  const rss = await request.get("/feeds/items.xml?limit=2&sort=importance");
  const xml = await rss.text();
  expect(XMLValidator.validate(xml)).toBe(true);
  const parsed = new XMLParser().parse(xml);
  expect(parsed.rss.channel.item[0].title).toBe(first.items[0].title);
  const opml = await request.get("/feeds.opml");
  expect(XMLValidator.validate(await opml.text())).toBe(true);
  for (const route of ["/api/v1/models.json", "/api/v1/leaderboard.json", "/api/v1/facets.json"]) expect((await request.get(route)).ok()).toBe(true);
  for (const route of ["/api/v1/items.json?sort=invalid", "/api/v1/items.json?offset=1.2", "/feeds/items.xml?days=invalid"]) expect((await request.get(route)).status()).toBe(400);
  expect((await request.get("/api/v1/daily/1900-01-01.json")).status()).toBe(404);
  const schema = await (await request.get("/openapi-v1.json")).json();
  expect(schema.paths["/api/v1/models.json"]).toBeTruthy();
  expect(schema.paths["/feeds/items.json"]).toBeTruthy();
  for (const [tool, args] of [["get_daily", { date }], ["get_models", {}], ["get_facets", {}], ["get_leaderboard", {}], ["list_reports", { limit: 1 }], ["search_news_page", { days: 0, limit: 2 }]] as const) {
    const response = await request.post("/api/mcp", { data: { jsonrpc: "2.0", id: tool, method: "tools/call", params: { name: tool, arguments: args } } });
    const result = (await response.json()).result;
    expect(result.isError).toBe(false);
    if (tool === "search_news_page") expect(JSON.parse(result.content[0].text).items).toHaveLength(2);
  }
});

test("首页与订阅中心覆盖窄屏、平板、桌面、键盘焦点与减少动效", async ({ page }) => {
  const errors = collectErrors(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/", "/subscribe"]) {
      await page.goto(route);
      await expect(page.locator("h1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
      if (width === 390 || width === 1440) {
        if (route === "/subscribe") await expect(page.locator(".subscription-preview")).toHaveAttribute("aria-busy", "false");
        await page.screenshot({ path: `shots/e2e/${route === "/" ? "home" : "subscribe"}-${width}-viewport.png` });
      }
    }
  }
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "跳到主要内容" })).toBeFocused();
  expect(await page.locator(".live-dot").evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
  await page.setViewportSize({ width: 390, height: 844 });
  const overview = page.getByRole("button", { name: "展开本期概览" });
  await expect(overview).toHaveAttribute("aria-expanded", "false");
  await overview.click();
  await expect(page.getByRole("button", { name: "收起概览" })).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("button", { name: "收起概览" }).click();
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/home-mobile.png", fullPage: true });
  await page.goto("/subscribe");
  await expectNoSeriousA11yIssues(page);
  await page.screenshot({ path: "shots/e2e/subscribe-mobile.png", fullPage: true });
  expect(errors).toEqual([]);
});
