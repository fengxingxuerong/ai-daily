import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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
